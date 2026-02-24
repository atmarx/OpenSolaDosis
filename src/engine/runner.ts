import Decimal from "decimal.js";
import type {
  Protocol,
  Step,
  StepBranch,
  Constraint,
  RangeConstraint,
  CompareConstraint,
  ConstraintThreshold,
  Scope,
  ScopeValue,
  RunResult,
  GateResult,
  TranscriptEntry,
  ConstraintResult,
} from "./types";
import { parse } from "./parser";
import { evaluate, EvalError } from "./evaluator";
import { applyRounding } from "./rounding";
import { convert } from "./units";

// ─── Input Types ──────────────────────────────────────────────

export interface FieldInput {
  value: number | string | boolean;
  unit?: string;
}

export interface GateResponse {
  [gateId: string]: boolean | string | number;
}

export interface RunInput {
  protocol: Protocol;
  protocolHash: string;
  gates: GateResponse;
  fields: Record<string, FieldInput>;
}

// ─── UUID Generation ──────────────────────────────────────────

function generateUUID(): string {
  // crypto.randomUUID() requires a secure context (HTTPS).
  // Fall back to crypto.getRandomValues() which works on HTTP.
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 1
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// ─── Runner ───────────────────────────────────────────────────

export function run(input: RunInput): RunResult {
  const { protocol, protocolHash, gates, fields } = input;
  const sessionId = generateUUID();
  const timestamp = new Date().toISOString();

  // 1. Evaluate gates
  const gateResults = evaluateGates(protocol, gates, fields);
  const gateFailures = gateResults.filter((g) => !g.passed);

  // Build field inputs record for summary template
  const fieldInputDisplay: Record<string, { value: string; unit?: string }> = {};
  for (const field of protocol.fields) {
    const fi = fields[field.id];
    if (fi) {
      fieldInputDisplay[field.id] = {
        value: String(fi.value),
        unit: fi.unit || ((field.type === "number" || field.type === "integer") ? (field as { unit?: string }).unit : undefined),
      };
    }
  }

  if (gateFailures.length > 0) {
    return {
      sessionId,
      timestamp,
      protocolId: protocol.protocolId,
      protocolVersion: protocol.version,
      protocolHash,
      gateResults,
      fieldInputs: fieldInputDisplay,
      outputs: {},
      intermediates: {},
      transcript: [],
      constraintResults: [],
      warnings: [],
      hardStops: [],
      error: `Gate failures: ${gateFailures.map((g) => g.gateId).join(", ")}`,
    };
  }

  // 2. Build scope from constants
  const scope: Scope = new Map();
  for (const [key, constant] of Object.entries(protocol.constants)) {
    if (typeof constant.value === "number") {
      scope.set(key, new Decimal(String(constant.value)));
    } else {
      scope.set(key, constant.value);
    }
  }

  // 3. Process field inputs
  const conversionTranscript: string[] = [];
  for (const field of protocol.fields) {
    const input = fields[field.id];
    if (!input) {
      if (field.required) {
        return errorResult(
          sessionId,
          timestamp,
          protocol,
          protocolHash,
          gateResults,
          `Missing required field '${field.id}'`
        );
      }
      continue;
    }

    const value = input.value;
    const enteredUnit = input.unit;

    if (field.type === "number" || field.type === "integer") {
      const numericField = field;
      let decimal = new Decimal(String(value));

      // Unit conversion if needed
      if (
        enteredUnit &&
        "unit" in numericField &&
        numericField.unit &&
        enteredUnit !== numericField.unit
      ) {
        const { converted, factor } = convert(
          decimal,
          enteredUnit,
          numericField.unit
        );
        conversionTranscript.push(
          `${field.label}: ${value} ${enteredUnit} → ${converted.toString()} ${numericField.unit} (×${factor})`
        );
        decimal = converted;
      }

      scope.set(field.id, decimal);
    } else if (field.type === "boolean") {
      scope.set(field.id, value as boolean);
    } else {
      // enum or string
      scope.set(field.id, value as string);
    }
  }

  // 4. Execute steps
  const transcript: TranscriptEntry[] = [];
  const outputSteps: Record<string, ScopeValue> = {};
  const intermediateSteps: Record<string, ScopeValue> = {};

  for (const step of protocol.steps) {
    try {
      const entry = executeStep(step, scope);
      transcript.push(entry);

      // The scope always gets the unrounded value for subsequent steps (USP <1160>)
      // The unrounded value is already in scope from executeStep

      if (step.output) {
        // Output uses the rounded value if rounding exists
        outputSteps[step.id] = entry.rounded
          ? new Decimal(entry.rounded)
          : scope.get(step.id)!;
      } else {
        intermediateSteps[step.id] = scope.get(step.id)!;
      }
    } catch (e) {
      const message =
        e instanceof EvalError
          ? `${e.message} in step '${step.id}'`
          : `Error in step '${step.id}': ${e instanceof Error ? e.message : String(e)}`;
      return errorResult(
        sessionId,
        timestamp,
        protocol,
        protocolHash,
        gateResults,
        message
      );
    }
  }

  // 5. Evaluate constraints
  const constraintResults = evaluateConstraints(protocol.constraints, scope);
  const warnings = constraintResults
    .filter((c) => !c.passed && c.severity === "warning")
    .map((c) => c.constraintId);
  const hardStops = constraintResults
    .filter((c) => !c.passed && c.severity === "hardStop")
    .map((c) => c.constraintId);

  return {
    sessionId,
    timestamp,
    protocolId: protocol.protocolId,
    protocolVersion: protocol.version,
    protocolHash,
    gateResults,
    fieldInputs: fieldInputDisplay,
    outputs: outputSteps,
    intermediates: intermediateSteps,
    transcript,
    constraintResults,
    warnings,
    hardStops,
  };
}

// ─── Gate Evaluation ──────────────────────────────────────────

function evaluateGates(
  protocol: Protocol,
  responses: GateResponse,
  fields: Record<string, FieldInput>
): GateResult[] {
  return protocol.gates.map((gate) => {
    const response = responses[gate.id];

    switch (gate.type) {
      case "boolean": {
        const passed = response === gate.expected;
        return { gateId: gate.id, passed, response: response ?? false };
      }
      case "attestation": {
        const passed = response === gate.expectedText;
        return { gateId: gate.id, passed, response: response ?? "" };
      }
      case "numberCompare": {
        // The gate references a field — get the value from the field inputs
        const fieldInput = fields[gate.fieldRef];
        const fieldValue = fieldInput
          ? new Decimal(String(fieldInput.value))
          : null;
        if (!fieldValue) {
          return { gateId: gate.id, passed: false, response: 0 };
        }
        const threshold = new Decimal(String(gate.value));
        let passed: boolean;
        switch (gate.operator) {
          case "<":
            passed = fieldValue.lt(threshold);
            break;
          case ">":
            passed = fieldValue.gt(threshold);
            break;
          case "<=":
            passed = fieldValue.lte(threshold);
            break;
          case ">=":
            passed = fieldValue.gte(threshold);
            break;
          case "==":
            passed = fieldValue.eq(threshold);
            break;
          case "!=":
            passed = !fieldValue.eq(threshold);
            break;
        }
        return {
          gateId: gate.id,
          passed,
          response: fieldInput.value as number,
        };
      }
    }
  });
}

// ─── Step Execution ───────────────────────────────────────────

function executeStep(step: Step, scope: Scope): TranscriptEntry {
  if (step.type === "lookup") {
    const refValue = scope.get(step.ref);
    if (refValue === undefined) {
      throw new EvalError(
        `Lookup step '${step.id}' references '${step.ref}' which is not in scope`
      );
    }
    const key = String(refValue);
    if (!(key in step.table)) {
      throw new EvalError(
        `Lookup step '${step.id}': key '${key}' not found in table (available: ${Object.keys(step.table).join(", ")})`
      );
    }
    const result = new Decimal(String(step.table[key]));
    scope.set(step.id, result);

    return {
      stepId: step.id,
      label: step.label,
      expression: `lookup(${step.ref})`,
      substituted: `${step.ref} = "${key}" → ${result.toString()}`,
      result: result.toString(),
      explain: step.explain,
    };
  }

  if (step.type === "expression") {
    const ast = parse(step.expression);
    const { value, substituted } = evaluate(ast, scope);

    if (!(value instanceof Decimal)) {
      throw new EvalError(
        `Expression step '${step.id}' must produce a number, got ${typeof value}`
      );
    }

    // Add unrounded value to scope (USP <1160>)
    scope.set(step.id, value);

    const entry: TranscriptEntry = {
      stepId: step.id,
      label: step.label,
      expression: step.expression,
      substituted,
      result: value.toString(),
      explain: step.explain,
    };

    if (step.round) {
      const rounded = applyRounding(value, step.round);
      entry.rounded = rounded.toString();
      entry.roundingSpec = step.round;
    }

    return entry;
  }

  // Conditional step
  const condAst = parse(step.condition);
  const condResult = evaluate(condAst, scope);
  if (typeof condResult.value !== "boolean") {
    throw new EvalError(
      `Condition in step '${step.id}' must produce boolean, got ${typeof condResult.value}`
    );
  }

  const branch = condResult.value ? step.then : step.else;
  const branchTaken = condResult.value ? "then" : "else";
  const { value: branchValue, expression: branchExpr, substituted: branchSub } =
    evaluateBranch(branch, scope);

  // Conditional steps can produce non-numeric values (e.g., "chilled")
  scope.set(step.id, branchValue);

  const conditionDisplay = condResult.value
    ? `${condResult.substituted} → true`
    : `${condResult.substituted} → false`;

  const entry: TranscriptEntry = {
    stepId: step.id,
    label: step.label,
    expression: `${step.condition} ? ${branchExpr} : ...`,
    substituted: `${conditionDisplay}, using ${branchTaken}: ${branchSub}`,
    result: branchValue instanceof Decimal ? branchValue.toString() : String(branchValue),
    explain: step.explain,
    branchTaken,
  };

  if (step.round && branchValue instanceof Decimal) {
    const rounded = applyRounding(branchValue, step.round);
    entry.rounded = rounded.toString();
    entry.roundingSpec = step.round;
  }

  return entry;
}

function evaluateBranch(
  branch: StepBranch,
  scope: Scope
): { value: ScopeValue; expression: string; substituted: string } {
  if ("value" in branch) {
    const val = branch.value;
    if (typeof val === "number") {
      const d = new Decimal(String(val));
      return { value: d, expression: String(val), substituted: String(val) };
    }
    if (typeof val === "boolean") {
      return {
        value: val,
        expression: String(val),
        substituted: String(val),
      };
    }
    return { value: val as string, expression: `"${val}"`, substituted: `"${val}"` };
  }

  // Expression branch
  const ast = parse(branch.expression);
  const { value, substituted } = evaluate(ast, scope);
  return { value, expression: branch.expression, substituted };
}

// ─── Constraint Evaluation ────────────────────────────────────

function resolveThreshold(
  threshold: ConstraintThreshold,
  scope: Scope
): Decimal {
  if (typeof threshold === "number") {
    return new Decimal(String(threshold));
  }
  // String reference — look up in scope
  const value = scope.get(threshold);
  if (value === undefined) {
    throw new Error(
      `Constraint references unknown variable '${threshold}'`
    );
  }
  if (!(value instanceof Decimal)) {
    throw new Error(
      `Constraint references '${threshold}' which is not a number`
    );
  }
  return value;
}

function evaluateConstraints(
  constraints: Constraint[],
  scope: Scope
): ConstraintResult[] {
  return constraints.map((constraint) => {
    if (constraint.type === "range") {
      return evaluateRangeConstraint(constraint, scope);
    }
    return evaluateCompareConstraint(constraint, scope);
  });
}

function evaluateRangeConstraint(
  constraint: RangeConstraint,
  scope: Scope
): ConstraintResult {
  const refValue = scope.get(constraint.ref);
  if (refValue === undefined) {
    return {
      constraintId: constraint.id,
      passed: false,
      severity: constraint.severity,
      message: constraint.message,
      details: `Referenced value '${constraint.ref}' not found in scope`,
    };
  }

  if (!(refValue instanceof Decimal)) {
    return {
      constraintId: constraint.id,
      passed: false,
      severity: constraint.severity,
      message: constraint.message,
      details: `Referenced value '${constraint.ref}' is not numeric`,
    };
  }

  let passed = true;
  const parts: string[] = [];

  if (constraint.min !== undefined) {
    const min = resolveThreshold(constraint.min, scope);
    const minPassed = refValue.gte(min);
    if (!minPassed) passed = false;
    parts.push(
      `${constraint.ref} (${refValue}) >= ${typeof constraint.min === "string" ? `${constraint.min} (${min})` : min} — ${minPassed ? "pass" : "FAIL"}`
    );
  }

  if (constraint.max !== undefined) {
    const max = resolveThreshold(constraint.max, scope);
    const maxPassed = refValue.lte(max);
    if (!maxPassed) passed = false;
    parts.push(
      `${constraint.ref} (${refValue}) <= ${typeof constraint.max === "string" ? `${constraint.max} (${max})` : max} — ${maxPassed ? "pass" : "FAIL"}`
    );
  }

  return {
    constraintId: constraint.id,
    passed,
    severity: constraint.severity,
    message: constraint.message,
    details: parts.join("; "),
  };
}

function evaluateCompareConstraint(
  constraint: CompareConstraint,
  scope: Scope
): ConstraintResult {
  const leftValue = scope.get(constraint.left);
  if (leftValue === undefined || !(leftValue instanceof Decimal)) {
    return {
      constraintId: constraint.id,
      passed: false,
      severity: constraint.severity,
      message: constraint.message,
      details: `Left value '${constraint.left}' not found or not numeric`,
    };
  }

  const right = resolveThreshold(constraint.right, scope);
  let passed: boolean;

  switch (constraint.operator) {
    case "<":
      passed = leftValue.lt(right);
      break;
    case ">":
      passed = leftValue.gt(right);
      break;
    case "<=":
      passed = leftValue.lte(right);
      break;
    case ">=":
      passed = leftValue.gte(right);
      break;
    case "==":
      passed = leftValue.eq(right);
      break;
    case "!=":
      passed = !leftValue.eq(right);
      break;
  }

  return {
    constraintId: constraint.id,
    passed,
    severity: constraint.severity,
    message: constraint.message,
    details: `${constraint.left} (${leftValue}) ${constraint.operator} ${typeof constraint.right === "string" ? `${constraint.right} (${right})` : right} — ${passed ? "pass" : "FAIL"}`,
  };
}

// ─── Error Helper ─────────────────────────────────────────────

function errorResult(
  sessionId: string,
  timestamp: string,
  protocol: Protocol,
  protocolHash: string,
  gateResults: GateResult[],
  error: string
): RunResult {
  return {
    sessionId,
    timestamp,
    protocolId: protocol.protocolId,
    protocolVersion: protocol.version,
    protocolHash,
    gateResults,
    fieldInputs: {},
    outputs: {},
    intermediates: {},
    transcript: [],
    constraintResults: [],
    warnings: [],
    hardStops: [],
    error,
  };
}

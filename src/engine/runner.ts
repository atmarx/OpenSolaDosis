import Decimal from "./decimal";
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
  ConversionEntry,
  Field,
} from "./types";
import { parse } from "./parser";
import { evaluate, EvalError } from "./evaluator";
import { applyRounding } from "./rounding";
import { convert } from "./units";
import { display, settle, toDecimal } from "./decimal";
import { ENGINE_VERSION } from "./version";
import { INVISIBLE_CONTROLS } from "./strict-json";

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

  // 1. Validate and normalize field inputs (range, type, units) — before
  //    gates, because numberCompare gates read the normalized field value.
  const fieldInputDisplay: Record<string, { value: string; unit?: string }> = {};
  const conversions: ConversionEntry[] = [];
  const normalized = new Map<string, ScopeValue>();
  const fieldErrors: string[] = [];

  for (const field of protocol.fields) {
    const fi = fields[field.id];
    if (!fi || (typeof fi.value === "string" && fi.value.trim() === "")) {
      if (field.required) fieldErrors.push(`Missing required field '${field.label}'`);
      continue;
    }
    try {
      const { value, display: shown, unit, conversion } = normalizeField(field, fi);
      normalized.set(field.id, value);
      fieldInputDisplay[field.id] = { value: shown, unit };
      if (conversion) conversions.push(conversion);
    } catch (e) {
      fieldErrors.push(e instanceof Error ? e.message : String(e));
    }
  }


  // 2. Evaluate gates.  Only blocker gates stop the run; a failed
  //    non-blocker gate is carried forward as a warning.
  const gateResults = evaluateGates(protocol, gates, normalized);
  const blockingFailures = gateResults.filter((g) => !g.passed && g.blocker);
  const gateWarnings = gateResults.filter((g) => !g.passed && !g.blocker).map((g) => `gate:${g.gateId}`);

  if (blockingFailures.length > 0) {
    return {
      ...errorResult(sessionId, timestamp, protocol, protocolHash, gateResults,
        // Name the field problem too, so "Gate failures: ageCheck" isn't
        // the only clue when the real cause is what was typed.
        `Gate failures: ${blockingFailures.map((g) => g.gateId).join(", ")}` +
          (fieldErrors.length > 0 ? ` (${fieldErrors.join("; ")})` : "")),
      fieldInputs: fieldInputDisplay,
      conversions,
    };
  }

  if (fieldErrors.length > 0) {
    return {
      ...errorResult(sessionId, timestamp, protocol, protocolHash, gateResults, fieldErrors.join("; ")),
      fieldInputs: fieldInputDisplay,
      conversions,
    };
  }

  // 3. Build scope: constants, then normalized fields
  const scope: Scope = new Map();
  for (const [key, constant] of Object.entries(protocol.constants)) {
    if (typeof constant.value === "number") {
      scope.set(key, toDecimal(constant.value, `Constant '${key}'`));
    } else {
      scope.set(key, constant.value);
    }
  }
  for (const [id, value] of normalized) scope.set(id, value);

  // 4. Execute steps
  const transcript: TranscriptEntry[] = [];
  const outputSteps: Record<string, ScopeValue> = {};
  const intermediateSteps: Record<string, ScopeValue> = {};

  for (const step of protocol.steps) {
    try {
      const entry = executeStep(step, scope);
      transcript.push(entry);

      // The scope always gets the unrounded value for subsequent steps
      // The unrounded value is already in scope from executeStep

      if (step.output) {
        // Output is what the user is handed: rounded if a rule exists,
        // otherwise settled.  Constraints check this same value.
        const v = scope.get(step.id)!;
        outputSteps[step.id] = entry.rounded
          ? new Decimal(entry.rounded)
          : v instanceof Decimal ? settle(v) : v;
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

  // 5. Evaluate constraints against what's actually handed out: output steps
  //    use their rounded value, everything else its settled value.  A limit
  //    of 349.95 must stop a dose that rounds to 350.
  //    Later steps compute from the unrounded value, so a limit must hold
  //    for that too: increment rounding can make 52.4 mg read "50" while
  //    the volume poured carries the full 52.4.  Both must pass.
  const unroundedScope: Scope = new Map();
  for (const [k, v] of scope) unroundedScope.set(k, v instanceof Decimal ? settle(v) : v);
  const roundedScope: Scope = new Map(unroundedScope);
  for (const [k, v] of Object.entries(outputSteps)) roundedScope.set(k, v);
  const asHanded = evaluateConstraints(protocol.constraints, roundedScope);
  const asComputed = evaluateConstraints(protocol.constraints, unroundedScope);
  const constraintResults = asHanded.map((c, i) => {
    const u = asComputed[i];
    if (c.passed && !u.passed) return { ...u, details: `${u.details} (unrounded; rounded value passed)` };
    return c;
  });
  const warnings = [
    ...gateWarnings,
    ...constraintResults
      .filter((c) => !c.passed && c.severity === "warning")
      .map((c) => c.constraintId),
  ];
  const hardStops = constraintResults
    .filter((c) => !c.passed && c.severity === "hardStop")
    .map((c) => c.constraintId);

  // A hard stop withholds the outputs: nothing that reads `outputs` gets a
  // dose.  The values stay in `withheldOutputs` and in the transcript and
  // checks, because they are why the run stopped.
  const withheld = hardStops.length > 0;

  return {
    engineVersion: ENGINE_VERSION,
    sessionId,
    timestamp,
    protocolId: protocol.protocolId,
    protocolVersion: protocol.version,
    protocolHash,
    gateResults,
    fieldInputs: fieldInputDisplay,
    conversions,
    outputs: withheld ? {} : outputSteps,
    ...(withheld ? { withheldOutputs: outputSteps } : {}),
    intermediates: intermediateSteps,
    transcript,
    constraintResults,
    warnings,
    hardStops,
  };
}

// ─── Field Normalization ──────────────────────────────────────

function fieldError(field: Field, msg: string): Error {
  return new Error(`${field.label}: ${msg}`);
}

/**
 * Turn one raw input into its scope value, enforcing everything the
 * protocol declares about the field: type, allowed units, min/max (in the
 * canonical unit, after conversion), integer-ness, enum membership and
 * string length.  Throws with a user-facing message on any violation.
 */
/**
 * Check one input against its field declaration without running anything.
 * Returns a user-facing message, or undefined when the input is acceptable.
 * Intake forms use this so their fields obey the same rules as protocols.
 */
export function fieldInputError(field: Field, input: FieldInput): string | undefined {
  try {
    normalizeField(field, input);
    return undefined;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

function normalizeField(
  field: Field,
  input: FieldInput
): { value: ScopeValue; display: string; unit?: string; conversion?: ConversionEntry } {
  switch (field.type) {
    case "number":
    case "integer": {
      let d: Decimal;
      try {
        d = toDecimal(input.value, "value");
      } catch {
        throw fieldError(field, `'${String(input.value)}' is not a valid number`);
      }
      // Record the normalized value (0.5, not ".5"; 70, not "70." or
      // "0070"): ISMP's do-not-use list bans naked leading and trailing
      // decimal points.
      const shown = display(d);
      const canonical = field.unit;
      const entered = input.unit ?? canonical;
      let conversion: ConversionEntry | undefined;

      if (entered !== undefined && entered !== canonical) {
        const allowed = field.type === "number" ? field.allowedUnits ?? [] : [];
        if (!canonical) {
          throw fieldError(field, `takes no unit, got '${entered}'`);
        }
        if (!allowed.includes(entered)) {
          throw fieldError(field, `unit '${entered}' is not allowed (expected ${[canonical, ...allowed.filter((u) => u !== canonical)].filter(Boolean).join(", ")})`);
        }
        const { converted, factor } = convert(d, entered, canonical);
        conversion = {
          fieldId: field.id,
          label: field.label,
          enteredValue: shown,
          enteredUnit: entered,
          convertedValue: display(converted),
          canonicalUnit: canonical,
          factor,
        };
        d = converted;
      }

      if (field.type === "integer" && !d.isInteger()) {
        throw fieldError(field, `must be a whole number, got ${shown}`);
      }
      const unitLabel = canonical ? ` ${canonical}` : "";
      if (field.min !== undefined && d.lt(toDecimal(field.min, "min"))) {
        throw fieldError(field, `${display(d)}${unitLabel} is below the protocol minimum of ${field.min}${unitLabel}`);
      }
      if (field.max !== undefined && d.gt(toDecimal(field.max, "max"))) {
        throw fieldError(field, `${display(d)}${unitLabel} is above the protocol maximum of ${field.max}${unitLabel}`);
      }
      return { value: d, display: shown, unit: entered, conversion };
    }

    case "boolean": {
      if (typeof input.value !== "boolean") throw fieldError(field, "must be yes or no");
      return { value: input.value, display: String(input.value) };
    }

    case "enum": {
      const v = String(input.value);
      if (!field.options.some((o) => o.value === v)) {
        throw fieldError(field, `'${v}' is not one of the protocol's options`);
      }
      return { value: v, display: v };
    }

    case "string": {
      if (typeof input.value !== "string") throw fieldError(field, "must be text");
      // Invisible bidi / zero-width characters can visually reorder a name
      // or allergy line once pasted into a chart.
      if (INVISIBLE_CONTROLS.test(input.value)) throw fieldError(field, "contains invisible formatting characters");
      if (field.maxLength !== undefined && input.value.length > field.maxLength) {
        throw fieldError(field, `longer than ${field.maxLength} characters`);
      }
      return { value: input.value, display: input.value };
    }
  }
}

// ─── Gate Evaluation ──────────────────────────────────────────

function compare(a: Decimal, op: "<" | ">" | "<=" | ">=" | "==" | "!=", b: Decimal): boolean {
  switch (op) {
    case "<": return a.lt(b);
    case ">": return a.gt(b);
    case "<=": return a.lte(b);
    case ">=": return a.gte(b);
    case "==": return a.eq(b);
    case "!=": return !a.eq(b);
  }
}

function evaluateGates(
  protocol: Protocol,
  responses: GateResponse,
  normalized: Map<string, ScopeValue>
): GateResult[] {
  return protocol.gates.map((gate): GateResult => {
    const response = responses[gate.id];

    switch (gate.type) {
      case "boolean": {
        const passed = response === gate.expected;
        return { gateId: gate.id, passed, blocker: gate.blocker, response: response ?? false };
      }
      case "attestation": {
        const passed = response === gate.expectedText;
        return { gateId: gate.id, passed, blocker: gate.blocker, response: response ?? "" };
      }
      case "numberCompare": {
        // Re-checked against the field as actually entered, converted to the
        // field's canonical unit (the validator guarantees gate.unit matches
        // it).  The UI's copy of the gate answer is never trusted.
        const value = normalized.get(gate.fieldRef);
        if (!(value instanceof Decimal)) {
          return { gateId: gate.id, passed: false, blocker: gate.blocker, response: 0,
            details: `${gate.fieldRef} missing or invalid` };
        }
        const threshold = toDecimal(gate.value, `Gate '${gate.id}' value`);
        const passed = compare(value, gate.operator, threshold);
        return {
          gateId: gate.id,
          passed,
          blocker: gate.blocker,
          response: display(value),
          details: `${gate.fieldRef} (${display(value)} ${gate.unit}) ${gate.operator} ${display(threshold)} ${gate.unit} — ${passed ? "pass" : "FAIL"}`,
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
    const key = refValue instanceof Decimal ? display(refValue) : String(refValue);
    if (!Object.prototype.hasOwnProperty.call(step.table, key)) {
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
      substituted: `${step.ref} = "${key}" → ${display(result)}`,
      result: display(result),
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

    // Add unrounded value to scope; rounding applies to outputs only
    scope.set(step.id, value);

    const entry: TranscriptEntry = {
      stepId: step.id,
      label: step.label,
      expression: step.expression,
      substituted,
      result: display(value),
      explain: step.explain,
    };

    if (step.round) {
      const rounded = applyRounding(value, step.round);
      entry.rounded = display(rounded);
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
    result: branchValue instanceof Decimal ? display(branchValue) : String(branchValue),
    explain: step.explain,
    branchTaken,
  };

  if (step.round && branchValue instanceof Decimal) {
    const rounded = applyRounding(branchValue, step.round);
    entry.rounded = display(rounded);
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
      const d = toDecimal(val, "branch value");
      return { value: d, expression: String(val), substituted: display(d) };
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
    return toDecimal(threshold, "constraint threshold");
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
      `${constraint.ref} (${display(refValue)}) >= ${typeof constraint.min === "string" ? `${constraint.min} (${display(min)})` : display(min)} — ${minPassed ? "pass" : "FAIL"}`
    );
  }

  if (constraint.max !== undefined) {
    const max = resolveThreshold(constraint.max, scope);
    const maxPassed = refValue.lte(max);
    if (!maxPassed) passed = false;
    parts.push(
      `${constraint.ref} (${display(refValue)}) <= ${typeof constraint.max === "string" ? `${constraint.max} (${display(max)})` : display(max)} — ${maxPassed ? "pass" : "FAIL"}`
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
  const passed = compare(leftValue, constraint.operator, right);

  return {
    constraintId: constraint.id,
    passed,
    severity: constraint.severity,
    message: constraint.message,
    details: `${constraint.left} (${display(leftValue)}) ${constraint.operator} ${typeof constraint.right === "string" ? `${constraint.right} (${display(right)})` : display(right)} — ${passed ? "pass" : "FAIL"}`,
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
    engineVersion: ENGINE_VERSION,
    sessionId,
    timestamp,
    protocolId: protocol.protocolId,
    protocolVersion: protocol.version,
    protocolHash,
    gateResults,
    fieldInputs: {},
    conversions: [],
    outputs: {},
    intermediates: {},
    transcript: [],
    constraintResults: [],
    warnings: [],
    hardStops: [],
    error,
  };
}

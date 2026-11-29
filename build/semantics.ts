/**
 * Build-time semantic checks for protocols — everything the Zod schema
 * can't express: name collisions, undefined and forward references (in
 * every branch), unit compatibility, gate/field agreement.
 */
import { parse as parseExpression } from "../src/engine/parser";
import { canConvert } from "../src/engine/units";
import { identifiers } from "../src/engine/ast";
import type { Protocol, Step, StepBranch, ASTNode } from "../src/engine/types";

// ─── Semantic Validation ──────────────────────────────────────

export function validateSemantics(protocol: Protocol, filePath: string) {
  const errors: string[] = [];

  // Collect all identifiers
  const constantIds = new Set(Object.keys(protocol.constants));
  const fieldIds = new Set(protocol.fields.map((f) => f.id));
  const stepIds = new Set(protocol.steps.map((s) => s.id));
  const gateIds = new Set(protocol.gates.map((g) => g.id));
  const constraintIds = new Set(protocol.constraints.map((c) => c.id));

  // Check 1: No name collisions between constants, fields, and steps
  const allScopeNames = new Map<string, string>();
  for (const id of constantIds) {
    allScopeNames.set(id, "constant");
  }
  for (const id of fieldIds) {
    if (allScopeNames.has(id)) {
      errors.push(
        `Name collision: '${id}' is both a ${allScopeNames.get(id)} and a field`
      );
    }
    allScopeNames.set(id, "field");
  }
  for (const id of stepIds) {
    if (allScopeNames.has(id)) {
      errors.push(
        `Name collision: '${id}' is both a ${allScopeNames.get(id)} and a step`
      );
    }
    allScopeNames.set(id, "step");
  }

  // Check 2: Duplicate IDs within each category
  checkDuplicates(protocol.fields.map((f) => f.id), "field", errors);
  checkDuplicates(protocol.steps.map((s) => s.id), "step", errors);
  checkDuplicates(protocol.gates.map((g) => g.id), "gate", errors);
  checkDuplicates(
    protocol.constraints.map((c) => c.id),
    "constraint",
    errors
  );

  // Check 3: At least one output step
  if (!protocol.steps.some((s) => s.output)) {
    errors.push("At least one step must have output: true");
  }

  // Check 4: No forward references in steps
  const availableScope = new Set([...constantIds, ...fieldIds]);
  for (const step of protocol.steps) {
    validateStepReferences(step, availableScope, errors);
    availableScope.add(step.id);
  }

  // Check 5: All expressions parse + lookup validation
  for (const step of protocol.steps) {
    try {
      if (step.type === "expression") {
        parseExpression(step.expression);
      } else if (step.type === "conditional") {
        parseExpression(step.condition);
        validateBranchParseable(step.then, `step '${step.id}' then`, errors);
        validateBranchParseable(step.else, `step '${step.id}' else`, errors);
      } else if (step.type === "lookup") {
        // ref must be a known scope variable
        if (!availableScope.has(step.ref)) {
          errors.push(
            `Lookup step '${step.id}' references unknown variable '${step.ref}'`
          );
        }
        // If ref is an enum field, validate table coverage
        const refField = protocol.fields.find((f) => f.id === step.ref);
        if (refField && refField.type === "enum") {
          const enumValues = new Set(refField.options.map((o) => o.value));
          const tableKeys = new Set(Object.keys(step.table));
          for (const val of enumValues) {
            if (!tableKeys.has(val)) {
              errors.push(
                `Lookup step '${step.id}': enum option '${val}' from field '${step.ref}' has no table entry`
              );
            }
          }
          for (const key of tableKeys) {
            if (!enumValues.has(key)) {
              errors.push(
                `Lookup step '${step.id}': table key '${key}' does not match any enum option in field '${step.ref}'`
              );
            }
          }
        }
      }
    } catch (e) {
      errors.push(
        `Parse error in step '${step.id}': ${e instanceof Error ? e.message : String(e)}`
      );
    }
  }

  // Check 6: numberCompare gates reference valid fields
  for (const gate of protocol.gates) {
    if (gate.type === "numberCompare" && !fieldIds.has(gate.fieldRef)) {
      errors.push(
        `Gate '${gate.id}' references unknown field '${gate.fieldRef}'`
      );
    }
  }

  // Check 7: Constraint refs exist in scope
  for (const constraint of protocol.constraints) {
    if (constraint.type === "range") {
      if (!allScopeNames.has(constraint.ref)) {
        errors.push(
          `Constraint '${constraint.id}' references unknown value '${constraint.ref}'`
        );
      }
      validateThresholdRef(constraint.min, allScopeNames, constraint.id, errors);
      validateThresholdRef(constraint.max, allScopeNames, constraint.id, errors);
    } else {
      if (!allScopeNames.has(constraint.left)) {
        errors.push(
          `Constraint '${constraint.id}' references unknown left value '${constraint.left}'`
        );
      }
      validateThresholdRef(
        constraint.right,
        allScopeNames,
        constraint.id,
        errors
      );
    }
  }

  // Check 8: Unit conversions are available.  The canonical unit is
  // field.unit — what min/max, gates, and every step are written in.
  for (const field of protocol.fields) {
    if (field.type === "number" && field.allowedUnits) {
      if (!field.allowedUnits.includes(field.unit)) {
        errors.push(`Field '${field.id}': allowedUnits must include its canonical unit '${field.unit}'`);
      }
      for (const unit of field.allowedUnits) {
        if (unit !== field.unit && !canConvert(unit, field.unit)) {
          errors.push(`Field '${field.id}': no conversion from '${unit}' to '${field.unit}'`);
        }
      }
    }
    if ((field.type === "number" || field.type === "integer") && field.min !== undefined && field.max !== undefined && field.min > field.max) {
      errors.push(`Field '${field.id}': min ${field.min} is greater than max ${field.max}`);
    }
  }

  // Check 9: numberCompare gates compare in the field's canonical unit
  for (const gate of protocol.gates) {
    if (gate.type !== "numberCompare") continue;
    const field = protocol.fields.find((f) => f.id === gate.fieldRef);
    if (!field) continue; // reported by check 6
    if (field.type !== "number" && field.type !== "integer") {
      errors.push(`Gate '${gate.id}' compares non-numeric field '${field.id}'`);
    } else if ((field.unit ?? "") !== gate.unit) {
      errors.push(`Gate '${gate.id}' is in '${gate.unit}' but field '${field.id}' is in '${field.unit ?? "(no unit)"}'`);
    }
  }

  // Check 10: string literals compared against an enum field must be one of
  // its options.  `sweetness == "High"` against options [low, medium, high]
  // is always false, and the branch it guards silently never runs.
  const enumOptions = new Map(
    protocol.fields.filter((f) => f.type === "enum").map((f) => [f.id, new Set(f.options.map((o) => o.value))])
  );
  const checkLiterals = (node: ASTNode, where: string) => {
    if (node.type === "unary") checkLiterals(node.operand, where);
    if (node.type !== "binary") return;
    if (node.operator === "==" || node.operator === "!=") {
      for (const [a, b] of [[node.left, node.right], [node.right, node.left]] as const) {
        if (a.type === "identifier" && b.type === "string" && enumOptions.has(a.name) && !enumOptions.get(a.name)!.has(b.value)) {
          errors.push(`${where}: "${b.value}" is not an option of enum field '${a.name}' (options: ${[...enumOptions.get(a.name)!].join(", ")})`);
        }
      }
    }
    checkLiterals(node.left, where);
    checkLiterals(node.right, where);
  };
  for (const step of protocol.steps) {
    const exprs: string[] =
      step.type === "expression" ? [step.expression]
      : step.type === "conditional" ? [step.condition, ...[step.then, step.else].flatMap((b) => ("expression" in b ? [b.expression] : []))]
      : [];
    for (const e of exprs) {
      try { checkLiterals(parseExpression(e), `Step '${step.id}'`); } catch { /* reported by check 5 */ }
    }
  }

  // Check 11: an expression step must produce a number.  A comparison,
  // logical or '!' at the root can only produce a boolean.
  for (const step of protocol.steps) {
    if (step.type !== "expression") continue;
    try {
      const root = parseExpression(step.expression);
      const boolRoot =
        root.type === "boolean" ||
        (root.type === "unary" && root.operator === "!") ||
        (root.type === "binary" && ["==", "!=", "<", ">", "<=", ">=", "&&", "||"].includes(root.operator));
      if (boolRoot || root.type === "string") {
        errors.push(`Step '${step.id}' is an expression step but its expression can't produce a number`);
      }
    } catch { /* reported by check 5 */ }
  }

  // Check 12: summaryTemplate references resolve (forms already check this)
  if (protocol.summaryTemplate) {
    const builtins = new Set(["_protocolName", "_protocolVersion", "_protocolHash", "_sessionId", "_timestamp"]);
    const known = new Set([...fieldIds, ...stepIds]);
    for (const line of protocol.summaryTemplate) {
      for (const m of line.matchAll(/\{\{(\w+)\}\}/g)) {
        if (!builtins.has(m[1]) && !known.has(m[1])) errors.push(`summaryTemplate references unknown '${m[1]}'`);
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Semantic validation failed for ${filePath}:\n${errors.map((e) => `  - ${e}`).join("\n")}`
    );
  }
}

export function checkDuplicates(ids: string[], category: string, errors: string[]) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) {
      errors.push(`Duplicate ${category} ID: '${id}'`);
    }
    seen.add(id);
  }
}

function validateStepReferences(
  step: Step,
  available: Set<string>,
  errors: string[]
) {
  // Every identifier in every branch must already be in scope: constants,
  // fields, or an earlier step.  Both branches of a conditional are checked,
  // so a typo in the branch nobody exercised still fails the build.
  if (step.type === "lookup") {
    if (step.ref === step.id) errors.push(`Lookup step '${step.id}' references itself`);
    else if (!available.has(step.ref)) {
      errors.push(`Lookup step '${step.id}' references '${step.ref}', which is not a constant, field, or earlier step`);
    }
    return;
  }
  const sources: [string, string][] = [];
  if (step.type === "expression") sources.push(["expression", step.expression]);
  if (step.type === "conditional") {
    sources.push(["condition", step.condition]);
    if ("expression" in step.then) sources.push(["then", step.then.expression]);
    if ("expression" in step.else) sources.push(["else", step.else.expression]);
  }
  for (const [where, text] of sources) {
    let names: string[];
    try {
      names = identifiers(parseExpression(text));
    } catch {
      continue; // parse errors are reported by check 5
    }
    for (const name of names) {
      if (name === step.id) {
        errors.push(`Step '${step.id}' ${where} references itself`);
      } else if (!available.has(name)) {
        errors.push(`Step '${step.id}' ${where} references '${name}', which is not a constant, field, or earlier step`);
      }
    }
  }
}

function validateBranchParseable(
  branch: StepBranch,
  label: string,
  errors: string[]
) {
  if ("expression" in branch) {
    try {
      parseExpression(branch.expression);
    } catch (e) {
      errors.push(
        `Parse error in ${label}: ${e instanceof Error ? e.message : String(e)}`
      );
    }
  }
}

function validateThresholdRef(
  threshold: number | string | undefined,
  scopeNames: Map<string, string>,
  constraintId: string,
  errors: string[]
) {
  if (typeof threshold === "string" && !scopeNames.has(threshold)) {
    errors.push(
      `Constraint '${constraintId}' references unknown threshold '${threshold}'`
    );
  }
}


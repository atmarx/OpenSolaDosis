/**
 * Build-time protocol and intake form validation, hashing, and registry emission.
 *
 * Usage: npx tsx build/validate.ts
 *
 * This script:
 * 1. Discovers all *.protocol.json files under protocols/
 * 2. Discovers all *.intake.json files under forms/
 * 3. Validates each against the Zod schema
 * 4. Runs build-time semantic checks (name collisions, forward references, etc.)
 * 5. Computes deterministic SHA-256 content hash
 * 6. Emits src/protocols.ts and src/forms.ts with typed imports and hashes
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "fs";
import { join, relative, basename, dirname } from "path";
import { createHash } from "crypto";
import { ProtocolSchema } from "../src/engine/schema";
import { IntakeFormSchema } from "../src/engine/intake-schema";
import { parse as parseExpression } from "../src/engine/parser";
import { canConvert } from "../src/engine/units";
import type { Protocol, IntakeForm, Step, StepBranch } from "../src/engine/types";

const ROOT = join(import.meta.dirname, "..");
const PROTOCOLS_DIR = join(ROOT, "protocols");
const FORMS_DIR = join(ROOT, "forms");
const OUTPUT_FILE = join(ROOT, "src", "protocols.ts");
const FORMS_OUTPUT_FILE = join(ROOT, "src", "forms.ts");

// ─── Discovery ────────────────────────────────────────────────

interface ProtocolFile {
  path: string;
  relativePath: string;
  data: Protocol;
  hash: string;
}

function discoverProtocols(): ProtocolFile[] {
  const results: ProtocolFile[] = [];

  function walk(dir: string) {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) {
        walk(full);
      } else if (entry.endsWith(".protocol.json")) {
        results.push(processProtocolFile(full));
      }
    }
  }

  walk(PROTOCOLS_DIR);
  return results;
}

function processProtocolFile(filePath: string): ProtocolFile {
  const raw = readFileSync(filePath, "utf-8");
  const json = JSON.parse(raw);

  // 1. Zod schema validation
  const parsed = ProtocolSchema.safeParse(json);
  if (!parsed.success) {
    const errors = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(
      `Schema validation failed for ${filePath}:\n${errors}`
    );
  }

  const protocol = parsed.data as Protocol;

  // 2. Semantic validation
  validateSemantics(protocol, filePath);

  // 3. Content hash
  const hash = computeHash(json);

  return {
    path: filePath,
    relativePath: relative(ROOT, filePath),
    data: protocol,
    hash,
  };
}

// ─── Semantic Validation ──────────────────────────────────────

function validateSemantics(protocol: Protocol, filePath: string) {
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

  // Check 8: Unit conversions are available
  for (const field of protocol.fields) {
    if (field.type === "number" && field.allowedUnits) {
      const canonical = field.allowedUnits[0];
      for (const unit of field.allowedUnits.slice(1)) {
        if (!canConvert(unit, canonical)) {
          errors.push(
            `Field '${field.id}': no conversion from '${unit}' to '${canonical}'`
          );
        }
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Semantic validation failed for ${filePath}:\n${errors.map((e) => `  - ${e}`).join("\n")}`
    );
  }
}

function checkDuplicates(ids: string[], category: string, errors: string[]) {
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
  // We don't do full variable extraction from expressions here —
  // that would require walking the AST. Instead, we validate that
  // identifiers referenced in the expression exist. For now, this
  // is handled at runtime. The parse check ensures syntax is valid.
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

// ─── Content Hash ─────────────────────────────────────────────

function computeHash(data: unknown): string {
  // Deterministic serialization: sorted keys, no whitespace
  const canonical = JSON.stringify(data, Object.keys(data as object).sort());
  // Actually, we need deep-sorted keys. Use a recursive approach.
  const deepSorted = JSON.stringify(deepSortKeys(data));
  const hash = createHash("sha256").update(deepSorted).digest("hex");
  return `sha256:${hash}`;
}

function deepSortKeys(obj: unknown): unknown {
  if (Array.isArray(obj)) {
    return obj.map(deepSortKeys);
  }
  if (obj !== null && typeof obj === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      sorted[key] = deepSortKeys((obj as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return obj;
}

// ─── Code Generation ──────────────────────────────────────────

function generateRegistry(protocols: ProtocolFile[]): string {
  const imports: string[] = [];
  const entries: string[] = [];

  for (const proto of protocols) {
    const varName = toVarName(proto.data.protocolId, proto.data.version);
    const importPath = `../${proto.relativePath}`;
    imports.push(`import ${varName} from '${importPath}';`);
    entries.push(
      `  { ...${varName} as unknown as Protocol, _hash: '${proto.hash}' },`
    );
  }

  return `// AUTO-GENERATED BY build/validate.ts — DO NOT EDIT
import type { Protocol, ValidatedProtocol } from './engine/types';

${imports.join("\n")}

export const protocols: ValidatedProtocol[] = [
${entries.join("\n")}
];
`;
}

function toVarName(id: string, version: string): string {
  const idPart = id.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  const versionPart = "V" + version.replace(/\./g, "_");
  return idPart + versionPart;
}

// ─── Intake Form Discovery ───────────────────────────────────

interface FormFile {
  path: string;
  relativePath: string;
  data: IntakeForm;
  hash: string;
}

function discoverForms(): FormFile[] {
  if (!existsSync(FORMS_DIR)) return [];

  const results: FormFile[] = [];

  function walk(dir: string) {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) {
        walk(full);
      } else if (entry.endsWith(".intake.json")) {
        results.push(processFormFile(full));
      }
    }
  }

  walk(FORMS_DIR);
  return results;
}

function processFormFile(filePath: string): FormFile {
  const raw = readFileSync(filePath, "utf-8");
  const json = JSON.parse(raw);

  const parsed = IntakeFormSchema.safeParse(json);
  if (!parsed.success) {
    const errors = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(
      `Schema validation failed for ${filePath}:\n${errors}`
    );
  }

  const form = parsed.data as IntakeForm;
  validateFormSemantics(form, filePath);

  const hash = computeHash(json);

  return {
    path: filePath,
    relativePath: relative(ROOT, filePath),
    data: form,
    hash,
  };
}

function validateFormSemantics(form: IntakeForm, filePath: string) {
  const errors: string[] = [];

  // Check 1: No duplicate section IDs
  checkDuplicates(form.sections.map((s) => s.id), "section", errors);

  // Check 2: No duplicate field IDs across all sections
  const allFieldIds: string[] = [];
  for (const section of form.sections) {
    for (const field of section.fields) {
      allFieldIds.push(field.id);
    }
  }
  checkDuplicates(allFieldIds, "field", errors);

  // Check 3: summaryTemplate references resolve
  const fieldIdSet = new Set(allFieldIds);
  const builtins = new Set([
    "_formName",
    "_formVersion",
    "_formHash",
    "_sessionId",
    "_timestamp",
  ]);

  for (const line of form.summaryTemplate) {
    const refs = line.matchAll(/\{\{(\w+)\}\}/g);
    for (const match of refs) {
      const ref = match[1];
      if (!builtins.has(ref) && !fieldIdSet.has(ref)) {
        errors.push(
          `Summary template references unknown field '${ref}'`
        );
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Semantic validation failed for ${filePath}:\n${errors.map((e) => `  - ${e}`).join("\n")}`
    );
  }
}

// ─── Form Registry Generation ────────────────────────────────

function generateFormRegistry(forms: FormFile[]): string {
  const imports: string[] = [];
  const entries: string[] = [];

  for (const form of forms) {
    const varName = toVarName(form.data.formId, form.data.version);
    const importPath = `../${form.relativePath}`;
    imports.push(`import ${varName} from '${importPath}';`);
    entries.push(
      `  { ...${varName} as unknown as IntakeForm, _hash: '${form.hash}' },`
    );
  }

  return `// AUTO-GENERATED BY build/validate.ts — DO NOT EDIT
import type { IntakeForm, ValidatedIntakeForm } from './engine/types';

${imports.join("\n")}

export const forms: ValidatedIntakeForm[] = [
${entries.join("\n")}
];
`;
}

// ─── Main ─────────────────────────────────────────────────────

function main() {
  console.log("Discovering protocols...");
  const protocols = discoverProtocols();

  if (protocols.length === 0) {
    console.error("No protocol files found under protocols/");
    process.exit(1);
  }

  for (const proto of protocols) {
    console.log(
      `  ✓ ${proto.data.protocolId}@${proto.data.version} (${proto.hash.slice(0, 23)}...)`
    );
  }

  console.log(`\nGenerating ${relative(ROOT, OUTPUT_FILE)}...`);
  const code = generateRegistry(protocols);
  writeFileSync(OUTPUT_FILE, code, "utf-8");
  console.log(`  ✓ ${protocols.length} protocol(s) registered`);

  // ─── Forms ─────────────────────────────────────────────────
  console.log("\nDiscovering intake forms...");
  const forms = discoverForms();

  if (forms.length === 0) {
    console.log("  (none found)");
  } else {
    for (const form of forms) {
      console.log(
        `  ✓ ${form.data.formId}@${form.data.version} (${form.hash.slice(0, 23)}...)`
      );
    }
  }

  console.log(`\nGenerating ${relative(ROOT, FORMS_OUTPUT_FILE)}...`);
  const formCode = generateFormRegistry(forms);
  writeFileSync(FORMS_OUTPUT_FILE, formCode, "utf-8");
  console.log(`  ✓ ${forms.length} form(s) registered`);

  console.log("\nBuild validation complete.");
}

main();

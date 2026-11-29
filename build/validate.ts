/**
 * Build-time protocol and intake form validation, hashing, and registry emission.
 *
 * Usage: npx tsx build/validate.ts
 *
 * This script:
 * 1. Discovers all *.protocol.json files under protocols/
 * 2. Discovers all *.intake.json files under forms/
 * 3. Validates each against the Zod schema
 * 4. Runs build-time semantic checks (name collisions, undefined and forward
 *    references, unit compatibility, gate/field agreement)
 * 5. Runs every test vector under the protocol's tests/ through the engine;
 *    a protocol with no vectors, or any failing vector, fails the build
 * 6. Computes deterministic SHA-256 content hash
 * 7. Emits src/protocols.ts and src/forms.ts with typed imports and hashes
 *
 * All JSON goes through parseStrictJson first: duplicate keys and numbers
 * too precise for a double are build errors, not silent rewrites.
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "fs";
import { join, relative, dirname, sep } from "path";
import { createHash } from "crypto";
import { ProtocolSchema, TestVectorSchema } from "../src/engine/schema";
import { parseStrictJson } from "../src/engine/strict-json";
import { validateSemantics, checkDuplicates } from "./semantics";
import { checkVector } from "../src/engine/vectors";
import { canonicalJson } from "../src/engine/hash";
import { IntakeFormSchema } from "../src/engine/intake-schema";
import type { Protocol, IntakeForm, TestVector } from "../src/engine/types";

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
  vectorCount: number;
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
  const json = parseStrictJson(raw, filePath);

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
  checkLocation(filePath, PROTOCOLS_DIR, protocol.protocolId, protocol.version, ".protocol.json");

  // 2. Semantic validation
  validateSemantics(protocol, filePath);

  // 3. Test vectors
  const vectorCount = runVectors(protocol, filePath);

  // 4. Content hash
  const hash = computeHash(json);

  return {
    path: filePath,
    relativePath: relative(ROOT, filePath),
    data: protocol,
    hash,
    vectorCount,
  };
}

// ─── Test Vectors ─────────────────────────────────────────────

function runVectors(protocol: Protocol, protocolPath: string): number {
  const ref = `${protocol.protocolId}@${protocol.version}`;
  const testsDir = join(dirname(protocolPath), "tests");
  const files = existsSync(testsDir)
    ? readdirSync(testsDir).filter((f) => f.endsWith(".test.json")).sort()
    : [];

  const errors: string[] = [];
  let count = 0;
  for (const file of files) {
    const full = join(testsDir, file);
    let vector: TestVector;
    try {
      const parsed = TestVectorSchema.safeParse(parseStrictJson(readFileSync(full, "utf-8"), full));
      if (!parsed.success) {
        errors.push(`${file}: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
        continue;
      }
      vector = parsed.data as TestVector;
    } catch (e) {
      errors.push(`${file}: ${e instanceof Error ? e.message : String(e)}`);
      continue;
    }
    if (vector.protocolRef !== ref) continue; // another version in the same directory
    count++;
    for (const problem of checkVector(protocol, vector)) errors.push(`${file}: ${problem}`);
  }

  if (count === 0) errors.push(`no test vectors for ${ref} in ${relative(ROOT, testsDir)}/`);
  if (errors.length > 0) {
    throw new Error(`Test vectors failed for ${protocolPath}:\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  }
  return count;
}

// ─── Content Hash ─────────────────────────────────────────────

function computeHash(data: unknown): string {
  return `sha256:${createHash("sha256").update(canonicalJson(data)).digest("hex")}`;
}

// ─── Code Generation ──────────────────────────────────────────

function generateRegistry(protocols: ProtocolFile[]): string {
  const imports: string[] = [];
  const entries: string[] = [];

  // Nothing from a protocol file — not its path, id or version — is pasted
  // into code unquoted.  Identifiers are positional; strings are JSON.
  protocols.forEach((proto, i) => {
    imports.push(`import p${i} from ${JSON.stringify(`../${toPosix(proto.relativePath)}`)};`);
    entries.push(`  { ...(p${i} as unknown as Protocol), _hash: ${JSON.stringify(proto.hash)} },`);
  });

  return `// AUTO-GENERATED BY build/validate.ts — DO NOT EDIT
import type { Protocol, ValidatedProtocol } from './engine/types';

${imports.join("\n")}

export const protocols: ValidatedProtocol[] = [
${entries.join("\n")}
];
`;
}

function toPosix(path: string): string {
  return path.split(sep).join("/");
}

/**
 * A protocol lives at exactly protocols/<protocolId>/v<version>.protocol.json
 * (forms: forms/<formId>/v<version>.intake.json).  The id and version are
 * schema-restricted to [a-z0-9-] and N.N.N, so the path is too — and a
 * reviewer can tell what a file is from where it sits.
 */
function checkLocation(filePath: string, baseDir: string, id: string, version: string, suffix: string) {
  const expected = join(baseDir, id, `v${version}${suffix}`);
  if (filePath !== expected) {
    throw new Error(`${relative(ROOT, filePath)} must be at ${relative(ROOT, expected)} (from its id and version)`);
  }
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
  const json = parseStrictJson(raw, filePath);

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
  checkLocation(filePath, FORMS_DIR, form.formId, form.version, ".intake.json");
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

  forms.forEach((form, i) => {
    imports.push(`import f${i} from ${JSON.stringify(`../${toPosix(form.relativePath)}`)};`);
    entries.push(`  { ...(f${i} as unknown as IntakeForm), _hash: ${JSON.stringify(form.hash)} },`);
  });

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
      `  ✓ ${proto.data.protocolId}@${proto.data.version}  ${proto.vectorCount} vector(s)  ${proto.hash}`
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
        `  ✓ ${form.data.formId}@${form.data.version}  ${form.hash}`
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

# Open Sola Dosis — Build-Ready Specification

> **Historical document.**  This is the spec the engine was built from.  The November 2026 red-team rounds changed a lot of detail (units, rounding, strict schemas, gate semantics, the calculation record, build checks).  Where this file and the code disagree, the code and [docs/dev-guide.md](docs/dev-guide.md) win.  The engine's rounding rule is our design choice, not a USP <1160> requirement; see [the regulatory guidance](reports/regulatory-guidance-clinical-calculators.md).

A stateless, protocol-driven clinical calculation engine compiled as a static single-page application. Protocols are declarative JSON data validated at build time and interpreted at runtime by a deterministic expression evaluator. The application stores no data, produces auditable transcripts, and is substance-agnostic by design.

**Version:** 0.1.0-draft
**Date:** 2026-02-15

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Architecture](#2-architecture)
3. [Tech Stack](#3-tech-stack)
4. [Project Structure](#4-project-structure)
5. [Data Model](#5-data-model)
6. [Test Vector Schema](#6-test-vector-schema)
7. [Expression Engine](#7-expression-engine)
8. [Calculation Engine](#8-calculation-engine)
9. [Build Pipeline](#9-build-pipeline)
10. [UX Flow](#10-ux-flow)
11. [Output Formats](#11-output-formats)
12. [Accessibility](#12-accessibility)
13. [Print Support](#13-print-support)
14. [Demo Protocols](#14-demo-protocols)
15. [Unit Conversion Registry](#15-unit-conversion-registry)
16. [Build-Time Validation Checklist](#16-build-time-validation-checklist)

---

## 1. Product Overview

### 1.1 Purpose

A browser-based calculation tool that:

- Loads **protocol definitions** (declarative JSON compiled into the application)
- Presents **gated safety checks** required by the selected protocol
- Only after gates pass, renders a **calculator form** for the protocol's inputs
- Computes outputs using deterministic rules with **decimal arithmetic**
- Produces a **full transcript** showing every substitution, branch, and rounding decision
- Provides **copy-ready output** for clinicians to paste into their records system
- Stores **nothing** — no patient data, no session data, no user identity

### 1.2 Non-Goals

- No dosing recommendations or clinical guidance authored by the application
- No patient record storage, scheduling, outcomes tracking, or EHR integration
- No user accounts or authentication
- No server-side components
- No built-in medical protocols in the open-source distribution (demo protocols use juice)

### 1.3 Regulatory Posture

The application is designed to qualify as **Non-Device Clinical Decision Support** under the FDA's 2026 CDS Guidance by satisfying all four Cures Act criteria. See `reports/regulatory-guidance-clinical-calculators.md` for the full regulatory analysis. Key architectural decisions supporting this posture:

- **Criterion 4 (Transparency):** The transcript shows the complete calculation basis — formulas, substituted values, branch decisions, rounding — enabling independent clinician review
- **Stateless design:** Keeps the tool outside HIPAA, 21 CFR Part 11, and EPCS scope
- **Protocol immutability:** Confirmed protocols are content-hashed, providing tamper-evidence for audit contexts

---

## 2. Architecture

### 2.1 Compiled Static SPA

Protocols are validated at build time and shipped as typed modules within the compiled application. There is no runtime protocol loading, no admin mode, and no server.

```
┌─────────────────────────────────────────────────────────┐
│                     BUILD TIME                          │
│                                                         │
│  protocols/*.json ──→ schema validation                 │
│                   ──→ expression parsing                │
│                   ──→ variable resolution                │
│                   ──→ test vector execution              │
│                   ──→ SHA-256 hash computation           │
│                   ──→ typed protocol modules (.ts)       │
│                                                         │
│  src/ ──→ vite build ──→ static HTML/JS/CSS bundle      │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                     RUNTIME                             │
│                                                         │
│  Browser loads static bundle                            │
│  User selects protocol ──→ gates ──→ inputs ──→ compute │
│  Same expression evaluator interprets protocol JSON     │
│  Output: summary + transcript (in memory only)          │
│  User copies/exports ──→ pastes into EHR                │
│  Nothing stored. Tab close = gone.                      │
└─────────────────────────────────────────────────────────┘
```

### 2.2 Protocol Lifecycle via Git

There is no in-app protocol management. The git workflow IS the lifecycle:

| Protocol State | Git Equivalent |
|---|---|
| **Draft** | Protocol JSON on a feature branch |
| **Validated** | CI passes (schema valid, expressions parse, tests pass) |
| **Confirmed** | Merged to main, included in production build |
| **Retired** | Removed from `protocols/` on main (preserved in git history) |

This provides stronger auditability than a runtime admin panel: every protocol change has a commit hash, an author, a reviewer (via PR), and a timestamp.

### 2.3 Single Source of Truth

The protocol JSON is both the **audited artifact** and the **executed artifact**. The build step validates and hashes it; the runtime interprets it. There is no code generation step between them. What you hash is what you run.

---

## 3. Tech Stack

| Component | Choice | Rationale |
|---|---|---|
| Language | **TypeScript** (strict mode) | Non-negotiable for protocol schema type safety |
| Build tool | **Vite** | Fast builds, native TS support, static asset handling |
| Test runner | **Vitest** | Native Vite integration, same transform pipeline |
| UI framework | **Preact** | 3KB, React-compatible API, sufficient for a forms app |
| Decimal math | **Decimal.js** | Exact decimal arithmetic, 9 rounding modes, ~20KB |
| Schema validation | **Zod** | Runtime + build-time protocol schema validation |
| Hashing | **Web Crypto API** | Built-in SHA-256, no dependencies |
| Expression engine | **Custom recursive descent parser** | ~200-400 lines, zero supply-chain risk, total grammar control |
| CSS | **CSS Modules** | Scoped styles, no runtime overhead, no extra dependencies |

### 3.1 Why Not React / Solid / Svelte?

Any of these would work. The engine is framework-agnostic. Preact is recommended for its minimal footprint — this is a forms-and-calculations app, not a complex interactive UI. If the team is more comfortable with React, use React; the size difference is negligible for a clinical tool.

### 3.2 Why a Custom Expression Parser?

- **expr-eval** has a critical RCE vulnerability (CVE-2025-12735, CVSS 9.8). Do not use.
- **math.js** has had sandbox escape vulnerabilities and is ~700KB. Overkill for `+ - * / && || == <`.
- A custom parser for the restricted grammar is ~200-400 lines, auditable, testable, and has zero supply-chain attack surface. The grammar literally cannot express dangerous operations because the language doesn't have the concepts.

---

## 4. Project Structure

```
OpenSolaDosis/
├── protocols/
│   ├── grape-juice-oral/
│   │   ├── v1.0.0.protocol.json
│   │   └── tests/
│   │       ├── baseline-70kg.test.json
│   │       ├── unit-conversion-lbs.test.json
│   │       ├── max-volume-hardstop.test.json
│   │       ├── gate-fail-attestation.test.json
│   │       └── gate-fail-dragon.test.json
│   └── pomegranate-juice-oral/
│       ├── v1.0.0.protocol.json
│       └── tests/
│           ├── baseline-sweet-high.test.json
│           ├── no-syrup-branch.test.json
│           └── warning-threshold.test.json
├── src/
│   ├── engine/
│   │   ├── types.ts              # all TypeScript types
│   │   ├── schema.ts             # Zod schemas for protocol + test validation
│   │   ├── evaluator.ts          # expression parser + evaluator
│   │   ├── evaluator.test.ts     # exhaustive evaluator unit tests
│   │   ├── runner.ts             # protocol execution (gates → steps → constraints)
│   │   ├── runner.test.ts        # runner unit tests
│   │   ├── transcript.ts         # transcript builder
│   │   ├── hash.ts               # SHA-256 hashing utilities
│   │   ├── units.ts              # unit conversion registry
│   │   └── decimal.ts            # Decimal.js wrapper / helpers
│   ├── ui/
│   │   ├── App.tsx               # root: screen state machine
│   │   ├── ProtocolPicker.tsx    # Screen A
│   │   ├── Gates.tsx             # Screen B
│   │   ├── Calculator.tsx        # Screen C
│   │   ├── Output.tsx            # Screen D
│   │   └── components/
│   │       ├── gate/
│   │       │   ├── BooleanGate.tsx
│   │       │   ├── AttestationGate.tsx
│   │       │   └── NumberCompareGate.tsx
│   │       ├── field/
│   │       │   ├── NumberField.tsx
│   │       │   ├── BooleanField.tsx
│   │       │   ├── EnumField.tsx
│   │       │   └── StringField.tsx
│   │       ├── TranscriptView.tsx
│   │       ├── SummaryView.tsx
│   │       ├── CopyButton.tsx
│   │       ├── WarningBanner.tsx
│   │       ├── HardStopBanner.tsx
│   │       └── StaleIndicator.tsx
│   ├── protocols.ts              # generated: typed protocol registry (build output)
│   └── main.tsx                  # entry point
├── build/
│   └── validate.ts               # build-time validation script
├── reports/
│   └── regulatory-guidance-clinical-calculators.md
├── SPEC.md                       # this file
├── idea.md                       # original concept document
├── package.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

### 4.1 Generated File: `src/protocols.ts`

The build step (`build/validate.ts`) reads all `*.protocol.json` files, validates them, computes hashes, runs tests, and emits `src/protocols.ts`:

```typescript
// AUTO-GENERATED BY build/validate.ts — DO NOT EDIT
import type { ValidatedProtocol } from './engine/types';

import grapeJuiceOralV1 from '../protocols/grape-juice-oral/v1.0.1.protocol.json';
import pomegranateJuiceOralV1 from '../protocols/pomegranate-juice-oral/v1.0.1.protocol.json';

export const protocols: ValidatedProtocol[] = [
  { ...grapeJuiceOralV1, _hash: 'sha256:a1b2c3d4e5f6...' },
  { ...pomegranateJuiceOralV1, _hash: 'sha256:f6e5d4c3b2a1...' },
];
```

The JSON imports are typed via the Zod schema. The `_hash` is computed at build time and injected.

---

## 5. Data Model

All types below are expressed as TypeScript interfaces. The Zod schemas in `src/engine/schema.ts` mirror these exactly.

### 5.1 Protocol Definition

```typescript
interface Protocol {
  protocolId: string;            // kebab-case identifier, e.g. "grape-juice-oral"
  version: string;               // semver, e.g. "1.0.0"
  metadata: ProtocolMetadata;
  fields: Field[];               // inline, self-contained (not a global catalog)
  constants: Record<string, Constant>;
  gates: Gate[];                 // evaluated in array order
  steps: Step[];                 // executed in array order
  constraints: Constraint[];     // evaluated after all steps complete
  summaryTemplate?: string[];    // optional per-protocol summary format
}
```

### 5.2 Protocol Metadata

```typescript
interface ProtocolMetadata {
  displayName: string;           // human-readable name
  route: string;                 // e.g. "oral", "iv", "im", "sublingual"
  substanceLabel: string;        // e.g. "grape_juice" (not a clinical name)
  description: string;           // plain-language description of what this calculates
  jurisdictionTags: string[];    // e.g. ["DEMO"], ["PA", "CO"]

  // Regulatory metadata (optional, for clinical protocols)
  references?: string[];         // evidence source citations (guidelines, literature)
  evidenceBasis?: string;        // plain-language evidence description (FDA CDS Criterion 4)
  scheduleClass?: "I" | "II" | "III" | "IV" | "V" | "none";
  offLabel?: {
    isOffLabel: boolean;
    description?: string;
  };
  highAlertMedication?: boolean;
  hazardousDrug?: boolean;
}
```

### 5.3 Field Definitions

Fields are defined inline within each protocol. No global catalog — each protocol is self-contained.

```typescript
type Field = NumberField | IntegerField | BooleanField | EnumField | StringField;

interface NumberField {
  id: string;                    // unique within protocol; injected into expression scope
  label: string;                 // display label
  type: "number";
  unit: string;                  // canonical unit (used in calculations)
  allowedUnits?: string[];       // if present, first entry is canonical; others are converted
  required: boolean;
  min?: number;                  // input validation minimum
  max?: number;                  // input validation maximum
  precision?: number;            // input step size (e.g. 0.1)
  helpText?: string;
}

interface IntegerField {
  id: string;
  label: string;
  type: "integer";
  unit?: string;
  required: boolean;
  min?: number;
  max?: number;
  helpText?: string;
}

interface BooleanField {
  id: string;
  label: string;
  type: "boolean";
  required: boolean;
  helpText?: string;
}

interface EnumField {
  id: string;
  label: string;
  type: "enum";
  options: { value: string; label: string }[];
  required: boolean;
  helpText?: string;
}

interface StringField {
  id: string;
  label: string;
  type: "string";
  required: boolean;
  maxLength?: number;
  helpText?: string;
}
```

### 5.4 Gate Definitions

Gates are evaluated in array order. All blocker gates must pass before the calculator unlocks.

```typescript
type Gate = BooleanGate | AttestationGate | NumberCompareGate;

interface BooleanGate {
  id: string;
  label: string;                 // question displayed to the user
  type: "boolean";
  expected: boolean;             // which answer passes (typically true)
  blocker: boolean;              // if true, failure hides the calculator
  failMessage: string;           // shown when gate fails
}

interface AttestationGate {
  id: string;
  label: string;                 // e.g. "Type GRAPE to confirm this matches the Juice Order"
  type: "attestation";
  expectedText: string;          // user must type this exactly (case-sensitive)
  blocker: boolean;
  failMessage: string;
}

interface NumberCompareGate {
  id: string;
  label: string;
  type: "numberCompare";
  fieldRef: string;              // references a field ID (field must be rendered before gate)
  operator: "<" | ">" | "<=" | ">=" | "==" | "!=";
  value: number;                 // comparison threshold
  unit: string;                  // unit of the comparison value
  blocker: boolean;
  failMessage: string;
}
```

**Gate evaluation rules:**
- Gates display in array order
- Each gate requires an explicit user response
- A gate "fails" if the response doesn't match the expected value
- If any `blocker: true` gate fails or is unanswered, the calculator is hidden and the fail message is displayed
- Non-blocker gates that fail produce a warning but do not hide the calculator
- `numberCompare` gates reference a field that must be filled in before the gate can evaluate — the UI renders the referenced field's input above the gate

### 5.5 Constants

```typescript
interface Constant {
  value: number | string | boolean;
  unit?: string;                 // for transcript display
  label?: string;                // human-readable label for transcript
}
```

Constants are injected into the expression scope by their key name. A constant defined as `"baseMlPerKg": { "value": 4.0, "unit": "mL/kg" }` makes `baseMlPerKg` resolve to `4.0` in expressions.

### 5.6 Step Definitions

Steps execute in **array order**. Each step's output is added to scope under its `id` before the next step runs. Forward references are a build-time error.

```typescript
type Step = ExpressionStep | ConditionalStep;

interface ExpressionStep {
  id: string;                    // unique within protocol; added to scope after execution
  label: string;                 // human-readable label for transcript
  type: "expression";
  expression: string;            // evaluated by the expression engine
  unit?: string;                 // unit of the result
  output: boolean;               // true = shown in summary; false = intermediate only
  round?: RoundingSpec;
  explain: string;               // human-readable explanation for transcript
}

interface ConditionalStep {
  id: string;
  label: string;
  type: "conditional";
  condition: string;             // boolean expression
  then: StepBranch;
  else: StepBranch;
  unit?: string;
  output: boolean;
  round?: RoundingSpec;
  explain: string;
}

type StepBranch =
  | { value: number | string | boolean }   // literal value
  | { expression: string };                 // evaluated expression

interface RoundingSpec {
  mode: "halfUp" | "halfEven" | "floor" | "ceil" | "truncate";
  decimals?: number;             // round to N decimal places
  increment?: number;            // round to nearest increment (e.g. 0.25 for syringe)
}
```

**Rounding behavior:**
- If both `decimals` and `increment` are specified, `increment` takes precedence
- `increment` rounds to the nearest multiple of the value (e.g., `increment: 0.25` rounds 1.37 → 1.25)
- Rounding direction is determined by `mode`
- Internal calculations always use full Decimal.js precision; rounding applies only to the step's output value
- The transcript shows both pre-rounding and post-rounding values
- Per USP <1160>: intermediate step values used in subsequent calculations are the **unrounded** values; only the final output display is rounded

**Output flag:**
- Steps with `output: true` appear in both the Summary and the Transcript
- Steps with `output: false` (default) appear only in the Transcript's calculation section
- At least one step must have `output: true` (build-time validation)

### 5.7 Constraint Definitions

Constraints are evaluated **after all steps complete**. They check computed values against acceptable ranges.

```typescript
// Constraint thresholds can be a literal number or a string referencing
// a constant, field, or step ID. String references are resolved from scope
// at evaluation time. This prevents value duplication between constants
// and constraints — define a threshold once as a constant, reference it everywhere.
type ConstraintThreshold = number | string;

type Constraint = RangeConstraint | CompareConstraint;

interface RangeConstraint {
  id: string;
  type: "range";
  ref: string;                   // references a field ID or step ID
  min?: ConstraintThreshold;     // number = literal, string = resolve from scope
  max?: ConstraintThreshold;     // number = literal, string = resolve from scope
  severity: "warning" | "hardStop";
  message: string;               // shown when constraint is violated
}

interface CompareConstraint {
  id: string;
  type: "compare";
  left: string;                  // field or step ID
  operator: "<" | ">" | "<=" | ">=" | "==" | "!=";
  right: ConstraintThreshold;    // number = literal, string = resolve from scope
  severity: "warning" | "hardStop";
  message: string;
}
```

**Constraint threshold resolution:**
- If the value is a `number`, use it directly
- If the value is a `string`, look it up in scope (constants → fields → steps). If not found, build-time error.
- The transcript shows the resolved value: `"maxVolume: totalMl (279.4) ≤ maxAllowedMl (350) — within range"`

**Constraint behavior:**
- `warning`: The output is shown, but the warning message is displayed prominently alongside it
- `hardStop`: The output values are shown (for verification purposes), but a prominent STOP message is displayed. The summary is NOT copy-ready — the copy button is disabled and replaced with the hard stop message
- All constraints are evaluated (not short-circuited). The transcript records every constraint check with pass/fail

### 5.8 Summary Template

Protocols may optionally define a summary template for custom-formatted copy-ready output.

```typescript
// In the Protocol interface:
summaryTemplate?: string[];      // array of lines, each with {{variable}} interpolation
```

**Interpolation syntax:**
- `{{fieldId}}` → the field's entered value, formatted with its unit
- `{{stepId}}` → the step's computed value, formatted with its unit
- `{{_protocolName}}` → protocol display name
- `{{_protocolVersion}}` → version string
- `{{_protocolHash}}` → SHA-256 hash (first 16 hex characters)
- `{{_sessionId}}` → UUID v4 session identifier
- `{{_timestamp}}` → ISO 8601 timestamp with timezone offset

**If `summaryTemplate` is not defined**, the engine generates a default summary:

```
Protocol: {displayName} v{version}
Hash: {first 16 chars of SHA-256}
──────────────────────────────
Inputs:
  {field.label}: {value} {unit}
  ...
Outputs:
  {step.label}: {value} {unit}
  ...
──────────────────────────────
{ISO 8601 timestamp}
Session: {UUID v4}
```

---

## 6. Test Vector Schema

Test vectors are separate JSON files co-located with their protocol. They are not part of the protocol definition and are not included in the protocol hash.

```typescript
interface TestVector {
  id: string;                    // descriptive name, e.g. "baseline-70kg"
  protocolRef: string;           // "{protocolId}@{version}", e.g. "grape-juice-oral@1.0.0"
  description: string;           // what this test proves

  // Gate responses
  gates: Record<string, boolean | string>;

  // Field inputs
  inputs: Record<string, {
    value: number | string | boolean;
    unit?: string;               // if omitted, canonical unit is assumed
  }>;

  // Expected results
  expect: {
    // Final output step values (steps with output: true)
    outputs?: Record<string, number | string | boolean>;

    // Intermediate step values (optional, for extra verification)
    intermediates?: Record<string, number | string | boolean>;

    // Constraint IDs that should fire
    warnings?: string[];
    hardStops?: string[];

    // Gate IDs that should fail (for gate-failure test cases)
    gateFailures?: string[];
  };
}
```

### 6.1 Test Matching Rules

- Numeric values are compared using Decimal.js equality after applying the step's rounding spec. If the step rounds to 1 decimal place, the expected value `279.4` matches the computed value `279.4`.
- String values are compared exactly (case-sensitive)
- Boolean values are compared with strict equality
- If `expect.gateFailures` is specified, the test asserts that the listed gates fail and the calculator does NOT proceed to computation. `outputs` and `intermediates` are ignored in this case.
- If `expect.warnings` or `expect.hardStops` are empty arrays, the test asserts that NO warnings or hard stops fire
- An omitted field in `expect` is not checked (no assertion)

### 6.2 Test Discovery

The build step discovers test vectors by convention:
- Look in `protocols/{protocolId}/tests/`
- Match files ending in `.test.json`
- Parse each file against the TestVector Zod schema
- Match `protocolRef` against the protocol being validated
- A protocol with zero matching test vectors is a build error

---

## 7. Expression Engine

### 7.1 Grammar

```
Expression     = BooleanOr
BooleanOr      = BooleanAnd ( "||" BooleanAnd )*
BooleanAnd     = Comparison ( "&&" Comparison )*
Comparison     = Addition ( ( "==" | "!=" | "<" | ">" | "<=" | ">=" ) Addition )?
Addition       = Multiplication ( ( "+" | "-" ) Multiplication )*
Multiplication = Unary ( ( "*" | "/" ) Unary )*
Unary          = "!" Unary | "-" Unary | Primary
Primary        = Number | Boolean | String | Identifier | "(" Expression ")"

Number         = [0-9]+ ( "." [0-9]+ )?
Boolean        = "true" | "false"
String         = '"' [^"]* '"'
Identifier     = [a-zA-Z_][a-zA-Z0-9_]*
```

### 7.2 Operator Precedence

Highest to lowest:

| Precedence | Operators | Associativity | Description |
|---|---|---|---|
| 1 | `!` `-` (unary) | Right | Logical NOT, numeric negation |
| 2 | `*` `/` | Left | Multiplication, division |
| 3 | `+` `-` | Left | Addition, subtraction |
| 4 | `<` `>` `<=` `>=` | Left | Numeric comparison |
| 5 | `==` `!=` | Left | Equality (any type, same-type operands) |
| 6 | `&&` | Left | Logical AND |
| 7 | `||` | Left | Logical OR |

### 7.3 Type System

Three types: **number**, **boolean**, **string**. No implicit coercion. No `null`, no `undefined`.

| Operator | Required Operand Types | Result Type |
|---|---|---|
| `+` `-` `*` `/` | number, number | number |
| `-` (unary) | number | number |
| `<` `>` `<=` `>=` | number, number | boolean |
| `==` `!=` | same type, same type | boolean |
| `&&` `||` | boolean, boolean | boolean |
| `!` | boolean | boolean |

Any type mismatch is a hard error. `"hello" + 5` does not produce `"hello5"` — it halts computation with a type error.

### 7.4 Scope Resolution

The evaluator receives a flat `Record<string, Decimal | string | boolean>` scope map. When it encounters an identifier:

1. Look up the identifier in the scope map
2. If found, return the value
3. If not found, hard error: `Unknown variable '{name}'`

The scope map is built by the runner (Section 8) in this order:
1. **Constants** — from the protocol's `constants` map
2. **Field inputs** — user-entered values, already converted to canonical units, as Decimal instances for numeric fields
3. **Prior step outputs** — in step array order

**Name collision is a build-time error.** If a constant, field, and step share the name `weight`, the build fails. The evaluator never needs to disambiguate.

### 7.5 Error Behavior

Every error is a **hard stop**. No partial results. No NaN. No Infinity.

| Error | Behavior |
|---|---|
| Division by zero | Hard stop: `"Division by zero in step '{stepId}': {expression}"` |
| Undefined variable | Hard stop: `"Unknown variable '{name}' in step '{stepId}'"` |
| Type mismatch | Hard stop: `"Type error in step '{stepId}': cannot apply '{op}' to {leftType} and {rightType}"` |
| Parse error | Hard stop: `"Parse error in step '{stepId}': {details}"` |

When a calculation error occurs:
- No output is produced
- The transcript shows which step failed, the expression, the substituted values up to the point of failure, and the error message
- The UI shows a clear error state distinct from warnings and hard stops

### 7.6 Transcript Generation

The evaluator builds transcript entries as a side effect of evaluation. For each expression evaluation, the transcript captures:

1. The **original expression** as written in the protocol
2. The **substituted expression** with all variables replaced by their current values
3. The **result** (before rounding)
4. The **rounded result** (if rounding applies), with the rounding spec noted

This means transcript generation is built into the evaluator, not reconstructed after the fact. The evaluator returns both the computed value and the transcript entry.

### 7.7 What Is Intentionally Excluded

- **No function calls.** No `min()`, `max()`, `round()`, `abs()`. Rounding is step-level config. Min/max are conditional steps. This keeps the grammar trivially parseable.
- **No assignment.** Expressions are pure.
- **No property access.** No `obj.prop`. The scope is flat.
- **No ternary operator.** Branching is handled by conditional steps, which produce discrete transcript entries.
- **No string concatenation.** String assembly for output is the transcript formatter's job.
- **No comments.** Expressions are short and accompanied by the step's `explain` field.

---

## 8. Calculation Engine

### 8.1 Execution Pipeline

A "run" is one calculation execution. The runner processes a protocol + user inputs through this pipeline:

```
1. Generate session ID (UUID v4)
2. Capture timestamp (UTC)
3. Build initial scope from constants
4. Process field inputs:
   a. Validate each input against field spec (type, required, min/max)
   b. Convert to canonical units if needed (record conversion in transcript)
   c. Wrap numeric values as Decimal instances
   d. Add to scope under field ID
5. Check for name collisions (constant vs field) — should not happen if build validation passed
6. Execute steps in array order:
   a. For ExpressionStep: evaluate expression against current scope
   b. For ConditionalStep: evaluate condition, then evaluate the appropriate branch
   c. Apply rounding if specified (round the output; keep unrounded value in scope for subsequent steps)
   d. Record transcript entry
   e. Add step output to scope under step ID
7. Evaluate constraints against final scope:
   a. Record each constraint check in transcript (pass/fail)
   b. Collect warnings and hard stops
8. Assemble outputs (steps with output: true)
9. Build summary (from template or default format)
10. Build full transcript
11. Return RunResult
```

### 8.2 Unit Conversion

Unit conversion happens **before step execution**, at the field-input processing stage (step 4b above).

**Conversion behavior:**
- If a numeric field has `allowedUnits` and the user enters a value in a non-canonical unit:
  - The engine looks up the conversion in the built-in conversion registry (Section 15)
  - The value is converted to the canonical unit (first entry in `allowedUnits`)
  - The converted value (as a Decimal) is injected into scope
  - The transcript records: `"Weight: 154 lb → 69.8532 kg (×0.453592)"`
- If the user enters a value in the canonical unit, no conversion occurs
- If a conversion is requested but not found in the registry, it is a hard error

**The scope always contains canonical-unit values.** Steps never need to handle unit conversion.

**Original input preservation:** The runner stores the original entered value and unit separately from the scope. This is available to the summary template via `{{fieldId}}` (which formats as `"{value} {unit}"` using the entered unit if conversion occurred, followed by the canonical value).

Correction: To keep the template system simple, `{{fieldId}}` always shows the **canonical** value + canonical unit. The transcript shows both original and converted. For the summary, if a protocol wants to show the original entered value, it can note that in the `summaryTemplate` using `{{fieldId}}` — the auto-generated default summary shows both when conversion occurred.

### 8.3 Step Execution

**Expression steps:**
1. Parse the expression (or use cached AST from build-time parsing)
2. Evaluate against current scope using Decimal arithmetic
3. If `round` is specified:
   - Compute the rounded value
   - Record both unrounded and rounded values in the transcript
   - **Add the UNROUNDED value to scope** (per USP <1160>, subsequent calculations use full precision)
   - The rounded value is used only for **output display**
4. Add the step's result to scope under `step.id`

**Conditional steps:**
1. Evaluate `condition` (must produce boolean)
2. Based on result, select `then` or `else` branch
3. If the branch has a `value` property, use that literal
4. If the branch has an `expression` property, evaluate it
5. Record which branch was taken in the transcript
6. Apply rounding, add to scope (same rules as expression steps)

### 8.4 Constraint Evaluation

After all steps complete:
1. Iterate constraints in array order
2. For each constraint:
   - Look up the referenced value(s) in scope
   - Resolve any `ConstraintThreshold` string references from scope
   - Apply the constraint check (range or compare)
   - Record pass/fail in transcript (showing resolved threshold values)
3. Collect all failures, grouped by severity
4. Warnings: displayed alongside output, copy button remains enabled
5. Hard stops: displayed prominently, copy button **disabled**

### 8.5 Rounding Implementation

Using Decimal.js rounding modes:

| Spec Mode | Decimal.js Mode | Behavior |
|---|---|---|
| `halfUp` | `Decimal.ROUND_HALF_UP` | 0.5 rounds away from zero |
| `halfEven` | `Decimal.ROUND_HALF_EVEN` | 0.5 rounds to nearest even (banker's rounding) |
| `floor` | `Decimal.ROUND_FLOOR` | Toward negative infinity |
| `ceil` | `Decimal.ROUND_CEIL` | Toward positive infinity |
| `truncate` | `Decimal.ROUND_DOWN` | Toward zero |

**Decimal place rounding:**
```typescript
// decimals: 1, mode: halfUp
new Decimal('279.45').toDecimalPlaces(1, Decimal.ROUND_HALF_UP)  // → 279.5
```

**Increment rounding:**
```typescript
// increment: 0.25, mode: halfUp
const inc = new Decimal('0.25');
value.dividedBy(inc).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).times(inc)
// 1.37 → 1.37/0.25 = 5.48 → round to 5 → 5 * 0.25 = 1.25
```

### 8.6 Decimal Arithmetic Rules

- **All numeric values** in the engine are represented as `Decimal` instances. Never native `number`.
- **Construct from strings**, not floats: `new Decimal('0.1')`, never `new Decimal(0.1)`
- **User inputs** are converted to Decimal from their string representation at input processing time
- **Constants** in protocol JSON are numbers (JSON spec), but are converted to Decimal from their string representation: `new Decimal(String(constant.value))`
- **Comparison with test vectors:** Expected values in tests are converted to Decimal from their string representation for comparison

### 8.7 Run Result

```typescript
interface RunResult {
  sessionId: string;             // UUID v4
  timestamp: string;             // ISO 8601 with timezone offset
  protocolId: string;
  protocolVersion: string;
  protocolHash: string;          // SHA-256 hex

  gateResults: GateResult[];
  gatesPassed: boolean;

  inputs: InputRecord[];         // original + converted values
  stepResults: StepResult[];     // all steps with values + transcript entries
  constraintResults: ConstraintResult[];

  outputs: OutputEntry[];        // only steps with output: true
  warnings: ConstraintResult[];  // severity: warning that failed
  hardStops: ConstraintResult[];  // severity: hardStop that failed

  summary: string;               // formatted summary text
  transcript: string;            // full transcript text
}
```

---

## 9. Build Pipeline

The build step (`build/validate.ts`) runs before the Vite build and produces `src/protocols.ts`.

### 9.1 Execution Order

```
1. Discover protocols: glob protocols/*/v*.protocol.json
2. For each protocol:
   a. Parse JSON
   b. Validate against Zod schema
   c. Check name uniqueness (constants, fields, steps — no collisions)
   d. Parse every expression string using the expression engine parser
   e. Check variable resolution (every identifier resolves to a constant, field, or prior step)
   f. Check for forward references in steps (step N can only reference steps 0..N-1)
   g. Check gate fieldRef references (numberCompare gates reference valid fields)
   h. Check constraint ref references (valid field or step IDs)
   i. Check that at least one step has output: true
   j. Compute SHA-256 hash of the protocol JSON (deterministic serialization)
   k. Discover and run test vectors (all *.test.json in the protocol's tests/ directory)
   l. If ALL checks pass: include protocol in the registry
   m. If ANY check fails: build fails with detailed error message
3. Emit src/protocols.ts with all validated protocols and their hashes
```

### 9.2 Content Hashing

The SHA-256 hash is computed over the protocol JSON after **deterministic serialization**:
- Parse the JSON
- Re-serialize with `JSON.stringify(parsed, null, 0)` (no whitespace)
- Keys are sorted alphabetically at every level (use a recursive key-sort before serialization)
- Compute SHA-256 of the resulting string
- Store as hex: `sha256:{hex}`

This ensures the hash is stable regardless of source file formatting.

### 9.3 Test Vector Execution

For each test vector:
1. Parse the test JSON against the TestVector Zod schema
2. If `expect.gateFailures` is specified:
   - Run gate evaluation with the provided gate responses
   - Assert that the listed gates fail
   - Skip computation (gates failed, calculator would not unlock)
3. Otherwise:
   - Run the full computation pipeline with the provided gates and inputs
   - Compare `expect.outputs` against computed output step values
   - Compare `expect.intermediates` (if provided) against computed intermediate step values
   - Compare `expect.warnings` against constraint IDs that fired as warnings
   - Compare `expect.hardStops` against constraint IDs that fired as hard stops
4. On any mismatch: build fails with detailed comparison output

### 9.4 Protocol Emission

The emitted `src/protocols.ts` contains:
- Static JSON imports of each validated protocol file
- The computed SHA-256 hash for each protocol
- A typed array export (`ValidatedProtocol[]`) consumed by the UI

---

## 10. UX Flow

The application has four screens managed as a state machine. No URL routing — screen state is held in component state.

```
┌──────────┐   select    ┌──────────┐  all gates   ┌──────────┐  compute   ┌──────────┐
│ Protocol │ ──────────→ │  Gates   │ ──────────→  │Calculator│ ────────→ │  Output  │
│  Picker  │             │          │   pass       │          │           │          │
│ Screen A │             │ Screen B │              │ Screen C │           │ Screen D │
└──────────┘             └──────────┘              └──────────┘           └──────────┘
     ↑                        │                                                │
     │                   gate fails                                            │
     │                   ┌─────────┐                                           │
     │                   │  STOP   │                                           │
     │                   │  state  │                                           │
     │                   └─────────┘                                           │
     │                                                                         │
     └──────────────── "New Calculation" ──────────────────────────────────────┘
```

### 10.1 Screen A: Protocol Picker

**Displays:**
- Searchable list of all protocols in the build
- Each entry shows: display name, version, route, substance label
- Protocol description shown on selection (before proceeding)
- Protocol hash shown as a subtle monospace string

**Behavior:**
- Selecting a protocol and clicking "Continue" transitions to Screen B
- If only one protocol exists in the build, it can be auto-selected (but still shown for confirmation)

### 10.2 Screen B: Gates

**Displays:**
- Protocol name and version at the top
- Each gate rendered in array order, as the appropriate input type:
  - `boolean` → Yes/No radio buttons or toggle
  - `attestation` → text input field (with exact-match validation)
  - `numberCompare` → the referenced field's input (rendered inline), with automatic comparison
- Gate status indicators: unanswered (neutral), passed (green check), failed (red X)
- A "Continue to Calculator" button, disabled until all blocker gates pass

**STOP state:**
- If any blocker gate fails: hide the Continue button, show the gate's `failMessage` prominently
- The STOP message uses the protocol's defined text — the app does not add clinical guidance
- The user can change their gate responses to clear the STOP state

### 10.3 Screen C: Calculator

**Displayed only if all blocker gates have passed.**

**Displays:**
- Protocol name, version, and route at the top
- Each field rendered in array order, as the appropriate input type:
  - `number` / `integer` → numeric input with unit selector (if `allowedUnits`), min/max validation
  - `boolean` → checkbox or toggle
  - `enum` → dropdown or radio group
  - `string` → text input with maxLength
- Field-level validation feedback (required, min/max, type)
- "Compute" button, disabled until all required fields are valid

**Behavior:**
- Clicking "Compute" runs the calculation pipeline and transitions to Screen D
- If a calculation error occurs (expression failure), show the error on this screen without transitioning

### 10.4 Screen D: Output and Transcript

**Two sections:**

**Summary (copy-ready):**
- Rendered from the protocol's `summaryTemplate` or the default format
- Includes: protocol name/version/hash, inputs, output values, timestamp, session ID
- "Copy Summary" button → copies plain text to clipboard
- If hard stops fired: summary section shows a STOP banner, copy button is disabled

**Transcript (auditable):**
- Full detailed view:
  - Protocol metadata (name, version, hash, session ID, timestamp)
  - Gate results (each gate, response, pass/fail)
  - Input values (with unit conversion notes if applicable)
  - Step-by-step calculations (expression, substitution, result, rounding)
  - Constraint checks (each constraint, pass/fail)
  - Final outputs
- "Copy Transcript" button → copies plain text to clipboard
- "Export JSON" button → downloads the `RunResult` as a `.json` file

**Warnings:**
- Warning-severity constraint violations are shown as yellow/amber banners between the summary and transcript
- Include the constraint's message text
- Use icon + color + text (not color alone — see Section 12)

**Hard stops:**
- Hard-stop constraint violations are shown as red banners at the top of the output section
- The summary's copy button is disabled
- The transcript's copy button remains enabled (the transcript is still useful for understanding what happened)

**"New Calculation" button:**
- Prominently displayed
- Clears ALL state: selected protocol, gate responses, inputs, outputs
- Returns to Screen A
- No confirmation dialog (there is nothing to save)

### 10.5 Session Reset

Navigating "back" from any screen clears downstream state:
- Screen B → A: clears gate responses
- Screen C → B: clears inputs and outputs
- Screen D → C: clears outputs (inputs preserved for re-computation)

### 10.6 Stale Session Indicator

If Screen D has been displayed for more than **30 minutes**:
- Show a subtle indicator: "Calculated {N} minutes ago"
- Visual treatment: muted text, timestamp becomes amber after 30 min
- Not a blocker — just a visual reminder that this was computed in the past
- Resets if the user re-computes

---

## 11. Output Formats

### 11.1 Summary (Copy-Ready, Plain Text)

Default format when no `summaryTemplate` is defined:

```
Protocol: Grape Juice (Oral) v1.0.0
Hash: sha256:a1b2c3d4e5f6
────────────────────────────────
Inputs:
  Recipient weight: 70 kg
  Had breakfast: Yes
  Sweetness preference: medium

Outputs:
  Total juice volume: 280 mL
  Serving temperature: chilled
────────────────────────────────
2026-02-14T19:23:00-05:00
Session: 550e8400-e29b-41d4-a716-446655440000
```

If unit conversion occurred for an input, the summary shows both:
```
  Recipient weight: 154 lb (69.85 kg)
```

### 11.2 Full Transcript (Plain Text)

```
════════════════════════════════════════════════════
CALCULATION TRANSCRIPT
════════════════════════════════════════════════════

Protocol:  Grape Juice (Oral) v1.0.0
Hash:      sha256:a1b2c3d4e5f67890...
Session:   550e8400-e29b-41d4-a716-446655440000
Timestamp: 2026-02-14T19:23:00-05:00

────────────────────────────────────────────────────
GATES
────────────────────────────────────────────────────

[PASS] No dragon possession → Yes (expected: Yes)
[PASS] Attestation: matches order → "GRAPE" (expected: "GRAPE")

────────────────────────────────────────────────────
INPUTS
────────────────────────────────────────────────────

Recipient weight:      154 lb → 69.85 kg (×0.453592)
Had breakfast:         Yes
Sweetness preference:  medium

────────────────────────────────────────────────────
CONSTANTS
────────────────────────────────────────────────────

baseMlPerKg:           4 mL/kg

────────────────────────────────────────────────────
CALCULATIONS
────────────────────────────────────────────────────

Step: totalMl — Total juice volume
  Expression:  baseMlPerKg * weight
  Substituted: 4 × 69.85
  Raw result:  279.4
  Rounded:     279.4 mL (halfUp, 1 decimal — no change)

Step: temperature — Serving temperature [conditional]
  Condition:   hadBreakfast == true
  Substituted: true == true
  Evaluated:   true → branch THEN
  Result:      chilled

────────────────────────────────────────────────────
CONSTRAINTS
────────────────────────────────────────────────────

[PASS] maxVolume: totalMl (279.4) ≤ 350 — within range

────────────────────────────────────────────────────
OUTPUTS
────────────────────────────────────────────────────

Total juice volume:    279.4 mL
Serving temperature:   chilled

════════════════════════════════════════════════════
```

### 11.3 JSON Export

The `RunResult` object (Section 8.7) serialized as JSON. Numeric values are serialized as numbers (not Decimal instances). The file is named `{protocolId}-{sessionId}.json`.

---

## 12. Accessibility

This application is used in clinical settings. Accessibility is a requirement, not a nice-to-have.

### 12.1 Requirements

- **Keyboard navigation:** All inputs, buttons, and interactive elements reachable via Tab. Logical tab order follows the visual layout.
- **Focus management:** When transitioning between screens, focus moves to the first interactive element (or the screen heading). When a gate fails, focus moves to the fail message.
- **ARIA labels:** Dynamic form elements generated from protocol definitions must have proper `aria-label` or `aria-labelledby` attributes derived from the field/gate `label` property.
- **Severity indicators:** Warnings and hard stops use **color + icon + text**. Never color alone.
  - Warning: amber/yellow background + triangle-exclamation icon + text
  - Hard stop: red background + octagon-stop icon + text
  - Pass: green/neutral + checkmark icon
- **Screen reader announcements:** Gate pass/fail, calculation completion, warnings, and hard stops are announced via `aria-live` regions.
- **Contrast:** All text meets WCAG 2.1 AA contrast ratios (4.5:1 for normal text, 3:1 for large text).

---

## 13. Print Support

Clinicians print things. The output screen (Screen D) must be print-friendly.

### 13.1 Requirements

- Print stylesheet (`@media print`) that:
  - Hides navigation, "New Calculation" button, "Copy" buttons, and other chrome
  - Shows the full transcript in a single-column layout
  - Uses a serif or monospace font for legibility
  - Includes the protocol hash, session ID, and timestamp
  - Fits standard US Letter (8.5×11") at default margins
- A "Print" button on Screen D that triggers `window.print()`

---

## 14. Demo Protocols

The open-source distribution ships with two demo protocols that exercise every feature of the engine. They use juice, not clinical substances.

### 14.1 Grape Juice (Oral) v1.0.0

**Exercises:** boolean gate, attestation gate, expression steps, conditional step, unit conversion, hard stop constraint, rounding.

```json
{
  "protocolId": "grape-juice-oral",
  "version": "1.0.0",
  "metadata": {
    "displayName": "Grape Juice (Oral)",
    "route": "oral",
    "substanceLabel": "grape_juice",
    "description": "Demo protocol for grape juice dosing. Calculates total volume based on recipient weight, determines serving temperature based on breakfast status. Exercises gates, branching, unit conversion, and hard stop constraints.",
    "jurisdictionTags": ["DEMO"],
    "references": ["The Grape Juice Dosing Handbook, 3rd Edition (fictional)"],
    "evidenceBasis": "This is a demonstration protocol. Not based on clinical evidence."
  },
  "fields": [
    {
      "id": "weight",
      "label": "Recipient weight",
      "type": "number",
      "unit": "kg",
      "allowedUnits": ["kg", "lb"],
      "required": true,
      "min": 1,
      "max": 500,
      "precision": 0.1,
      "helpText": "Enter the recipient's weight. Pounds will be converted to kilograms."
    },
    {
      "id": "hadBreakfast",
      "label": "Recipient had breakfast today",
      "type": "boolean",
      "required": true,
      "helpText": "Determines serving temperature."
    },
    {
      "id": "sweetnessPreference",
      "label": "Sweetness preference",
      "type": "enum",
      "options": [
        { "value": "low", "label": "Low" },
        { "value": "medium", "label": "Medium" },
        { "value": "high", "label": "High" }
      ],
      "required": true,
      "helpText": "Recipient's preferred sweetness level."
    }
  ],
  "constants": {
    "baseMlPerKg": {
      "value": 4.0,
      "unit": "mL/kg",
      "label": "Base volume per kilogram"
    },
    "maxAllowedMl": {
      "value": 350,
      "unit": "mL",
      "label": "Maximum allowed volume"
    }
  },
  "gates": [
    {
      "id": "noDragonPossession",
      "label": "Recipient is NOT currently experiencing active dragon possession",
      "type": "boolean",
      "expected": true,
      "blocker": true,
      "failMessage": "STOP: Protocol criteria not met. Recipient may be under the influence of dragon possession. Follow your local grape safety policy."
    },
    {
      "id": "matchesOrder",
      "label": "Type GRAPE to confirm this matches the Juice Order",
      "type": "attestation",
      "expectedText": "GRAPE",
      "blocker": true,
      "failMessage": "Attestation required before calculations are shown. Type GRAPE exactly to proceed."
    }
  ],
  "steps": [
    {
      "id": "totalMl",
      "label": "Total juice volume",
      "type": "expression",
      "expression": "baseMlPerKg * weight",
      "unit": "mL",
      "output": true,
      "round": { "mode": "halfUp", "decimals": 1 },
      "explain": "Total volume = base mL/kg × recipient weight"
    },
    {
      "id": "temperature",
      "label": "Serving temperature",
      "type": "conditional",
      "condition": "hadBreakfast == true",
      "then": { "value": "chilled" },
      "else": { "value": "room_temp" },
      "unit": "",
      "output": true,
      "explain": "If recipient had breakfast → chilled; otherwise → room temperature"
    }
  ],
  "constraints": [
    {
      "id": "maxVolume",
      "type": "range",
      "ref": "totalMl",
      "max": "maxAllowedMl",
      "severity": "hardStop",
      "message": "Computed volume exceeds protocol maximum of 350 mL. Do not dispense. Consult supervising juicetender."
    }
  ],
  "summaryTemplate": [
    "Protocol: {{_protocolName}} v{{_protocolVersion}}",
    "Hash: {{_protocolHash}}",
    "──────────────────────────────────",
    "Recipient weight: {{weight}}",
    "Had breakfast: {{hadBreakfast}}",
    "Sweetness: {{sweetnessPreference}}",
    "",
    "Total volume: {{totalMl}}",
    "Serve: {{temperature}}",
    "──────────────────────────────────",
    "{{_timestamp}}",
    "Session: {{_sessionId}}"
  ]
}
```

### 14.2 Pomegranate Juice (Oral) v1.0.0

**Exercises:** numberCompare gate, integer fields, division in expressions, constants in conditional expressions, multi-step dependency chain (5 steps), senior age adjustment, per-serving calculations, increment-based rounding, warning constraint, constant-referenced constraint thresholds.

```json
{
  "protocolId": "pomegranate-juice-oral",
  "version": "1.0.0",
  "metadata": {
    "displayName": "Pomegranate Juice (Oral)",
    "route": "oral",
    "substanceLabel": "pomegranate_juice",
    "description": "Demo protocol for pomegranate juice dosing. Calculates total volume based on recipient weight, splits across servings, adjusts for senior recipients, and adds syrup for high sweetness.",
    "jurisdictionTags": ["DEMO"],
    "references": ["International Pomegranate Dispensing Guidelines, 2nd Edition (fictional)"],
    "evidenceBasis": "This is a demonstration protocol. Not based on clinical evidence."
  },
  "fields": [
    {
      "id": "weight",
      "label": "Recipient weight",
      "type": "number",
      "unit": "kg",
      "allowedUnits": ["kg", "lb"],
      "required": true,
      "min": 1,
      "max": 500,
      "precision": 0.1,
      "helpText": "Enter the recipient's weight. Pounds will be converted to kilograms."
    },
    {
      "id": "age",
      "label": "Recipient age",
      "type": "integer",
      "unit": "years",
      "required": true,
      "min": 3,
      "max": 120,
      "helpText": "Recipients under 3 are not eligible for this protocol."
    },
    {
      "id": "servingCount",
      "label": "Number of servings to prepare",
      "type": "integer",
      "required": true,
      "min": 1,
      "max": 4,
      "helpText": "Total volume will be divided equally across servings."
    },
    {
      "id": "sweetnessPreference",
      "label": "Sweetness preference",
      "type": "enum",
      "options": [
        { "value": "low", "label": "Low" },
        { "value": "medium", "label": "Medium" },
        { "value": "high", "label": "High" }
      ],
      "required": true,
      "helpText": "High sweetness adds pomegranate syrup to the preparation."
    }
  ],
  "constants": {
    "baseMlPerKg": {
      "value": 3.5,
      "unit": "mL/kg",
      "label": "Base volume per kilogram"
    },
    "syrupMlPerKg": {
      "value": 0.5,
      "unit": "mL/kg",
      "label": "Syrup addition per kilogram (high sweetness only)"
    },
    "seniorAgeThreshold": {
      "value": 65,
      "unit": "years",
      "label": "Age threshold for senior adjustment"
    },
    "seniorReductionFactor": {
      "value": 0.8,
      "label": "Senior serving reduction (20% reduction)"
    },
    "warningPerServingMl": {
      "value": 150,
      "unit": "mL",
      "label": "Per-serving volume warning threshold"
    },
    "maxPerServingMl": {
      "value": 200,
      "unit": "mL",
      "label": "Per-serving volume hard stop"
    }
  },
  "gates": [
    {
      "id": "noDragonPossession",
      "label": "Recipient is NOT currently experiencing active dragon possession",
      "type": "boolean",
      "expected": true,
      "blocker": true,
      "failMessage": "STOP: Protocol criteria not met. Follow your local pomegranate safety policy."
    },
    {
      "id": "ageCheck",
      "label": "Recipient is at least 3 years old",
      "type": "numberCompare",
      "fieldRef": "age",
      "operator": ">=",
      "value": 3,
      "unit": "years",
      "blocker": true,
      "failMessage": "STOP: Recipient is under 3 years old. This protocol is not approved for recipients under 3."
    },
    {
      "id": "matchesOrder",
      "label": "Type POMEGRANATE to confirm this matches the Juice Order",
      "type": "attestation",
      "expectedText": "POMEGRANATE",
      "blocker": true,
      "failMessage": "Attestation required before calculations are shown. Type POMEGRANATE exactly to proceed."
    }
  ],
  "steps": [
    {
      "id": "totalBaseMl",
      "label": "Base juice volume",
      "type": "expression",
      "expression": "baseMlPerKg * weight",
      "unit": "mL",
      "output": false,
      "explain": "Base volume = base mL/kg × recipient weight"
    },
    {
      "id": "syrupMl",
      "label": "Syrup addition",
      "type": "conditional",
      "condition": "sweetnessPreference == \"high\"",
      "then": { "expression": "syrupMlPerKg * weight" },
      "else": { "value": 0 },
      "unit": "mL",
      "output": true,
      "explain": "If sweetness preference is high → add syrup mL/kg × weight; otherwise → no syrup"
    },
    {
      "id": "totalMl",
      "label": "Total preparation volume",
      "type": "expression",
      "expression": "totalBaseMl + syrupMl",
      "unit": "mL",
      "output": true,
      "explain": "Total = base volume + syrup addition"
    },
    {
      "id": "perServingMl",
      "label": "Volume per serving (before adjustment)",
      "type": "expression",
      "expression": "totalMl / servingCount",
      "unit": "mL",
      "output": false,
      "explain": "Per serving = total volume ÷ number of servings"
    },
    {
      "id": "adjustedServingMl",
      "label": "Adjusted volume per serving",
      "type": "conditional",
      "condition": "age >= seniorAgeThreshold",
      "then": { "expression": "perServingMl * seniorReductionFactor" },
      "else": { "expression": "perServingMl" },
      "unit": "mL",
      "output": true,
      "round": { "mode": "halfUp", "increment": 0.5 },
      "explain": "If recipient age ≥ senior threshold → reduce per-serving volume by 20%; otherwise → no adjustment"
    }
  ],
  "constraints": [
    {
      "id": "perServingWarning",
      "type": "range",
      "ref": "adjustedServingMl",
      "max": "warningPerServingMl",
      "severity": "warning",
      "message": "Per-serving volume exceeds 150 mL. Verify order and consider increasing the number of servings."
    },
    {
      "id": "maxPerServing",
      "type": "range",
      "ref": "adjustedServingMl",
      "max": "maxPerServingMl",
      "severity": "hardStop",
      "message": "Per-serving volume exceeds protocol maximum of 200 mL. Do not dispense. Consult supervising juicetender."
    }
  ]
}
```

### 14.3 Feature Coverage Matrix

| Feature | Grape Juice | Pomegranate Juice |
|---|---|---|
| Boolean gate | Yes | Yes |
| Attestation gate | Yes (GRAPE) | Yes (POMEGRANATE) |
| numberCompare gate | No | Yes (age ≥ 3) |
| Number field with unit conversion | Yes (kg/lb) | Yes (kg/lb) |
| Integer field | No | Yes (age, servingCount) |
| Boolean field | Yes | No |
| Enum field | Yes | Yes |
| Expression step | Yes (totalMl) | Yes (totalBaseMl, totalMl, perServingMl) |
| Conditional step (literal branch) | Yes (temperature) | No |
| Conditional step (expression branch) | No | Yes (syrupMl, adjustedServingMl) |
| Division in expression | No | Yes (totalMl / servingCount) |
| Constants in conditions | No | Yes (seniorAgeThreshold) |
| Constants in expression branches | No | Yes (seniorReductionFactor) |
| Intermediate steps (output: false) | No | Yes (totalBaseMl, perServingMl) |
| Multi-step dependency chain (>2) | No | Yes (5 steps, chained) |
| Decimal place rounding | Yes | No |
| Increment rounding | No | Yes (0.5 mL) |
| Hard stop constraint | Yes | Yes |
| Warning constraint | No | Yes |
| Constraint references constant | Yes (maxAllowedMl) | Yes (warningPerServingMl, maxPerServingMl) |
| Summary template | Yes (custom) | No (default format) |

Together, the two demo protocols exercise every feature of the engine.

---

## 15. Unit Conversion Registry

The engine ships with a fixed set of conversions. These are built into the application, not defined per-protocol.

```typescript
interface UnitConversion {
  from: string;
  to: string;
  factor: string;    // stored as string for Decimal.js construction
}

const CONVERSIONS: UnitConversion[] = [
  // Weight
  { from: "lb",  to: "kg", factor: "0.45359237" },
  { from: "kg",  to: "lb", factor: "2.20462262" },

  // Volume
  { from: "oz",  to: "mL", factor: "29.5735296" },
  { from: "mL",  to: "oz", factor: "0.03381402" },
  { from: "L",   to: "mL", factor: "1000" },
  { from: "mL",  to: "L",  factor: "0.001" },

  // Length
  { from: "in",  to: "cm", factor: "2.54" },
  { from: "cm",  to: "in", factor: "0.39370079" },
  { from: "ft",  to: "cm", factor: "30.48" },
  { from: "cm",  to: "ft", factor: "0.03280840" },
];
```

**Conversion rules:**
- The first unit in a field's `allowedUnits` array is the canonical unit
- If the user selects a non-canonical unit, the engine looks up the `(from → to)` pair in the registry
- If the pair is not found, it is a hard error (should be caught at build time)
- The conversion factor is applied as a Decimal multiplication
- The transcript records the original value, the factor, and the converted value
- Conversion factors use string representations to avoid IEEE 754 artifacts

---

## 16. Build-Time Validation Checklist

Every check that must pass before a protocol is included in the build:

| # | Check | Error Message Pattern |
|---|---|---|
| 1 | Protocol JSON parses as valid JSON | `"Parse error in {file}: {details}"` |
| 2 | Protocol validates against Zod schema | `"Schema error in {protocolId}: {zodError}"` |
| 3 | `protocolId` matches directory name | `"Protocol ID mismatch: {protocolId} vs directory {dir}"` |
| 4 | `version` matches filename | `"Version mismatch: {version} vs filename {file}"` |
| 5 | No name collisions between constants, fields, and steps | `"Name collision in {protocolId}: '{name}' appears in {locations}"` |
| 6 | Every expression parses under the grammar | `"Expression parse error in {protocolId} step '{stepId}': {details}"` |
| 7 | Every identifier in every expression resolves | `"Unresolved variable '{name}' in {protocolId} step '{stepId}'"` |
| 8 | No forward references in steps | `"Forward reference in {protocolId}: step '{stepId}' references '{ref}' which is defined later"` |
| 9 | `numberCompare` gate `fieldRef` points to a valid field | `"Invalid gate fieldRef in {protocolId}: gate '{gateId}' references unknown field '{fieldRef}'"` |
| 10 | Constraint `ref` points to a valid field or step | `"Invalid constraint ref in {protocolId}: constraint '{constraintId}' references unknown '{ref}'"` |
| 11 | At least one step has `output: true` | `"No output steps in {protocolId}: at least one step must have output: true"` |
| 12 | Field `allowedUnits` conversions exist in the unit registry | `"Missing unit conversion in {protocolId}: field '{fieldId}' allows '{unit}' but no conversion to '{canonical}' exists"` |
| 13 | At least one test vector exists for the protocol | `"No test vectors found for {protocolId}@{version}"` |
| 14 | All test vectors pass | `"Test failure in {protocolId}: test '{testId}' — expected {field} = {expected}, got {actual}"` |
| 15 | SHA-256 hash computed successfully | `"Hash computation failed for {protocolId}"` |

If **any** check fails, the entire build fails. No partial protocol sets.

---

## Appendix A: Regulatory Design Decisions

The following table maps architectural decisions to the regulatory requirements they satisfy. See `reports/regulatory-guidance-clinical-calculators.md` for the full analysis.

| Decision | Satisfies |
|---|---|
| Full computation transcript | FDA CDS Criterion 4 (transparency), Joint Commission documentation, USP calculation records |
| SHA-256 content hash per protocol | ONC integrity criteria, tamper-evidence for DEA audit contexts |
| Decimal arithmetic (no IEEE 754 floats) | USP <1160> calculation accuracy, ISMP medication safety |
| Session ID + ISO 8601 timestamp per run | DEA record traceability, 21 CFR Part 11 downstream compatibility |
| Stateless / no storage | Keeps tool outside HIPAA, Part 11, EPCS scope |
| Immutable confirmed protocols | IEC 62304 configuration management (voluntary), audit reproducibility |
| Test vectors required for build | IEC 62304 verification (voluntary), GAMP 5 validation |
| Gate system with blocker semantics | ISMP pre-administration safety checks |
| Explicit rounding with transcript display | USP <1160>, pharmacy practice standards |
| Severity levels (warning vs hard stop) on constraints | ISMP dose range checking, differentiated clinical response |
| Unit conversion shown in transcript | ISMP unit conversion safety (kg/lb confusion prevention) |

---

## Appendix B: Future Considerations

Items explicitly out of scope for v1 but worth tracking:

1. **PDF export** — More defensible audit artifact than plain text clipboard content. Straightforward to add via browser print-to-PDF or a library like jsPDF.
2. **UCUM unit codes** — Align unit strings with the Unified Code for Units of Measure standard for FHIR interoperability.
3. **FHIR PlanDefinition export** — Generate a FHIR-compatible representation of each protocol for EHR integration contexts.
4. **Whitelisted expression functions** — If conditional steps prove too verbose for common patterns, consider adding `min(a, b)` and `max(a, b)` as whitelisted pure functions in the expression grammar.
5. **Multi-language / localization** — Number formatting (decimal separators) varies by locale. Currently assumes US English formatting.
6. **Protocol dependency chains** — A protocol that references another protocol's output (e.g., a compound preparation that depends on a base preparation calculation). Explicitly not supported in v1.
7. **Batch computation** — Running the same protocol against multiple input sets (e.g., a clinic preparing doses for the day). Would require a different UX but the engine supports it.

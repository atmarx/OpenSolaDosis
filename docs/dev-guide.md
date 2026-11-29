# Open Sola Dosis — Developer Guide

How to create, test, and deploy clinical calculation protocols.

---

## Architecture Overview

Protocols are **declarative JSON files** validated at build time and compiled into a static SPA.  There is no server, no database, and no admin interface.  The lifecycle is:

```
Author protocol JSON → Write test vectors → Run build →
  Build validates strict JSON + schema + semantics + test vectors →
    Emits src/protocols.ts → Vite bundles static site
```

Git is the protocol lifecycle manager:
- **Draft**: protocol on a feature branch
- **Validated**: CI build passes (strict JSON + schema + semantics + test vectors)
- **Confirmed**: merged to main
- **Retired**: removed from `protocols/` directory

The protocol hash covers the protocol data, not the interpreter.  The same hash and inputs can round or stop differently across engine releases, so every record names both the protocol hash and the engine version (`src/engine/version.ts`, kept equal to `package.json` by a test).

---

## Quick Start

Node 26 or newer is required (`engines` in `package.json`).  CI and the Docker build use `node:26.13.1-alpine`.

```bash
# Install dependencies
npm ci

# Validate protocols (strict JSON, schema, semantic checks, test vectors)
npm run validate

# Run all tests (engine unit tests + every protocol test vector)
npm test

# Start dev server with hot reload
npm run dev

# Full production build (validate → typecheck → vite build)
npm run build
```

The Docker build runs `npm test && npm run build`, so a failing test fails the image.

---

## Project Structure

```
protocols/
  {protocolId}/
    v{version}.protocol.json      ← protocol definition (path must match id + version)
    tests/
      {test-name}.test.json       ← test vectors (≥1 required per version)

forms/
  {formId}/
    v{version}.intake.json        ← intake form definition

src/
  engine/
    types.ts          ← all TypeScript interfaces
    schema.ts         ← Zod schemas (strict: unknown keys are errors)
    intake-schema.ts  ← Zod schema for intake forms
    strict-json.ts    ← pre-parse scan: duplicate keys, precision, Unicode, __proto__
    parser.ts         ← expression tokenizer + recursive descent parser
    ast.ts            ← AST helpers (identifier walk)
    evaluator.ts      ← AST evaluator (Decimal.js arithmetic)
    decimal.ts        ← Decimal config (40-digit working precision, settle to 30)
    runner.ts         ← protocol execution pipeline
    rounding.ts       ← output rounding modes
    units.ts          ← unit table (exact definitions against base units)
    record.ts         ← the copy/print record
    vectors.ts        ← test-vector checker (shared by build and vitest)
    hash.ts           ← canonical JSON + SHA-256 (build and browser)
    version.ts        ← ENGINE_VERSION
  ui/                 ← Preact components (4-screen state machine)
  protocols.ts        ← AUTO-GENERATED — do not edit
  forms.ts            ← AUTO-GENERATED — do not edit

build/
  validate.ts         ← discovery, schema, vectors, hashing, code generation
  semantics.ts        ← semantic checks the schema can't express
```

---

## Protocol JSON Structure

Every protocol is a single JSON file at exactly `protocols/<protocolId>/v<version>.protocol.json`.  The build refuses a file anywhere else.

The schema is **strict**: an unknown or misspelled key anywhere is a build error, not silently dropped.  (One exception today: `metadata.offLabel` is not strict.)

### Root Object

```jsonc
{
  "protocolId": "grape-juice-oral",       // lowercase slug: a-z, 0-9, single hyphens
  "version": "1.0.1",                     // MAJOR.MINOR.PATCH, digits only
  "metadata": { ... },                    // display info, jurisdiction, references
  "fields": [ ... ],                      // user input definitions
  "constants": { ... },                   // fixed values used in expressions
  "gates": [ ... ],                       // safety checks before calculation
  "steps": [ ... ],                       // computation steps (expression, conditional, lookup)
  "constraints": [ ... ],                 // output validation rules
  "summaryTemplate": [ ... ]              // optional header for the copy-ready record
}
```

Field, step, gate, and constraint `id`s and constant names must be plain identifiers (`^[A-Za-z_][A-Za-z0-9_]*$`).  They end up in expressions, file paths, and generated code, so they are restricted at the schema instead of escaped downstream.

### Metadata

```jsonc
{
  "displayName": "Grape Juice (Oral)",    // shown in UI
  "route": "oral",                        // administration route
  "substanceLabel": "grape_juice",        // internal identifier
  "description": "...",                   // brief description
  "jurisdictionTags": ["DEMO"],           // where this applies
  "references": ["Source 1", "Source 2"], // required unless demonstration: true
  "evidenceBasis": "...",                 // required unless demonstration: true
  "demonstration": true,                  // optional — fictional demo, not for clinical use
  "scheduleClass": "III",                 // optional: I, II, III, IV, V, or none
  "offLabel": {                           // optional
    "isOffLabel": true,
    "description": "..."
  },
  "highAlertMedication": false,           // optional ISMP flag
  "hazardousDrug": false                  // optional NIOSH flag
}
```

A protocol that is not a declared demonstration must have a non-empty `references` array and a non-blank `evidenceBasis`.  A clinician has to be able to see where the numbers come from.  `demonstration: true` exempts fictional demos, and the record they produce is stamped `[DEMONSTRATION PROTOCOL — NOT FOR CLINICAL USE]`.

### Fields

Five field types are supported.  Every field has `id`, `label`, `type`, and `required`.  The `id` becomes the variable name in expressions.

The engine enforces every field declaration at run time, not just the UI: `min`/`max`, whole numbers for integer fields, allowed units, enum membership, and `maxLength`.  A violation stops the run with a message naming the field.

Numeric input reaches the engine as the literal text the user typed and is parsed straight to Decimal.  It must be a plain decimal literal: optional sign, digits, optional fraction (`70`, `70.5`, `.5`).  Exponents (`1e2`), commas (`0,1` or `1,000`), hex, and blanks are refused.  No native float touches the value.

#### Number Field

```jsonc
{
  "id": "weight",
  "label": "Recipient weight",
  "type": "number",
  "unit": "kg",                    // canonical unit
  "allowedUnits": ["kg", "lb"],    // optional — enables unit picker; must include "unit"
  "required": true,
  "min": 1,                        // optional, in the canonical unit
  "max": 500,                      // optional, in the canonical unit
  "precision": 0.1,                // optional — accepted, not currently used by the UI
  "helpText": "Enter the recipient's weight."
}
```

**Unit conversion**: `unit` is the canonical unit.  It is what `min`/`max`, gates, and every step are written in.  `allowedUnits` must include it, and every other entry must convert to it (same dimension in `src/engine/units.ts`).  If the user enters a different unit, the engine converts to the canonical unit and records the conversion; `min`/`max` are checked after conversion.  A unit not in `allowedUnits` is refused.

#### Integer Field

```jsonc
{
  "id": "age",
  "label": "Recipient age",
  "type": "integer",
  "unit": "years",                 // optional, for display; no unit picker
  "required": true,
  "min": 3,
  "max": 120,
  "helpText": "..."
}
```

A non-whole value (`3.5`) is refused.  Integer fields take no `allowedUnits`.

#### Boolean Field

```jsonc
{
  "id": "hadBreakfast",
  "label": "Recipient had breakfast today",
  "type": "boolean",
  "required": true,
  "helpText": "..."
}
```

Rendered as a Yes/No choice.  In expressions, boolean fields evaluate to `true` or `false`.

#### Enum Field

```jsonc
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
  "helpText": "..."
}
```

In expressions, enum fields are strings.  Compare with: `sweetnessPreference == "high"`.  The build checks that every string literal compared against an enum field is one of its option values, so `sweetnessPreference == "High"` fails the build instead of silently never matching.

#### String Field

```jsonc
{
  "id": "notes",
  "label": "Clinical notes",
  "type": "string",
  "required": false,
  "maxLength": 500,                // optional, positive integer
  "helpText": "..."
}
```

String input containing invisible bidi or zero-width characters is refused; they can visually reorder a name or allergy line once pasted into a chart.

### Constants

Fixed values available in all expressions.  Constants cannot share names with fields or steps.

```jsonc
{
  "baseMlPerKg": {
    "value": 4.0,              // number, string, or boolean
    "unit": "mL/kg",           // optional, for documentation
    "label": "Base volume per kilogram"  // optional
  },
  "maxAllowedMl": {
    "value": 350,
    "unit": "mL",
    "label": "Maximum allowed volume"
  }
}
```

Constants can be referenced by name in expressions (`baseMlPerKg * weight`) and as constraint thresholds (`"max": "maxAllowedMl"` instead of `"max": 350`).  Using named references avoids duplicating magic numbers.

### Gates

Safety checks that must pass before the calculator is shown.  Gates are presented in array order.

A failed **blocker** gate stops the run.  A failed non-blocker gate does not; it is carried forward as a warning named `gate:<id>` and marked `[WARN]` in the record.

#### Boolean Gate

```jsonc
{
  "id": "noDragonPossession",
  "label": "Recipient is NOT currently experiencing active dragon possession",
  "type": "boolean",
  "expected": true,       // the answer that passes
  "blocker": true,        // must pass to proceed
  "failMessage": "STOP: Protocol criteria not met."
}
```

The UI asks an explicit Yes/No that answers the label literally.  The gate passes when the answer equals `expected`.  Write the label so the question is unambiguous: "Recipient took an MAOI in the last 14 days" with `expected: false` passes only on No.

#### Attestation Gate

```jsonc
{
  "id": "matchesOrder",
  "label": "Type GRAPE to confirm this matches the Juice Order",
  "type": "attestation",
  "expectedText": "GRAPE",  // exact match, case-sensitive
  "blocker": true,
  "failMessage": "Type GRAPE exactly to proceed."
}
```

#### Number Compare Gate

```jsonc
{
  "id": "ageCheck",
  "label": "Recipient is at least 3 years old",
  "type": "numberCompare",
  "fieldRef": "age",          // references a number or integer field by ID
  "operator": ">=",           // <, >, <=, >=, ==, !=
  "value": 3,
  "unit": "years",            // must equal the field's canonical unit
  "blocker": true,
  "failMessage": "Recipient is under 3 years old."
}
```

The `fieldRef` must point to a number or integer field, and `unit` must match that field's `unit` (both checked at build).  The gate renders the referenced field inline; the user enters the value at the gate stage, in the gate's unit, and it carries forward to the calculator.

The gate screen's pass/fail is a preview.  At run time the engine re-checks the gate against the field as finally entered on the calculator, converted to the canonical unit.  The UI's copy of the gate answer is never trusted.

### Steps

Computation steps executed in array order.  Each step's result is added to scope and available for subsequent steps.  **No forward references** — a step can only use constants, fields, and earlier steps.

#### Expression Step

```jsonc
{
  "id": "totalMl",
  "label": "Total juice volume",
  "type": "expression",
  "expression": "baseMlPerKg * weight",
  "unit": "mL",                           // optional, for display
  "output": true,                          // true = shown in the record's outputs
  "round": {                               // optional
    "mode": "halfUp",                      // halfUp, halfEven, floor, ceil, truncate
    "decimals": 1                          // OR "increment": 0.5 — exactly one
  },
  "explain": "Total volume = base mL/kg × recipient weight"
}
```

An expression step must produce a number.  The build rejects one whose root is a comparison, logical operator, `!`, or a string/boolean literal.  Use a conditional step for anything else.

#### Rounding

Unrounded intermediates, rounding only on final output.  That is our design choice, consistent with pharmacy practice: the unrounded value goes into scope and every later step uses it; `round` affects only what the step hands out.  (USP's general rounding rules are in General Notices 7.20; this engine doesn't claim to implement them.)

A `round` spec needs exactly one of:
- `"decimals"` — an integer from 0 to 20 (`"decimals": 1` → one decimal place)
- `"increment"` — a number greater than 0 (`"increment": 0.5` → nearest multiple of 0.5, computed as round(value ÷ increment) × increment)

Modes: `halfUp` (halves away from zero), `halfEven` (halves to even), `floor` (toward −∞), `ceil` (toward +∞), `truncate` (toward zero).

Arithmetic runs at 40 significant digits.  Before a value is rounded, compared against a constraint, or shown, it is settled to 30 significant digits.  That strips division residue, so `10 / 7 * 7` is 10 and a `floor` or `truncate` rule can't turn it into 9.9.  Rounding never returns negative zero.

#### Conditional Step

```jsonc
{
  "id": "temperature",
  "label": "Serving temperature",
  "type": "conditional",
  "condition": "hadBreakfast == true",
  "then": { "value": "chilled" },         // literal value
  "else": { "value": "room_temp" },
  "unit": "",
  "output": true,
  "explain": "If recipient had breakfast → chilled; otherwise → room temperature"
}
```

Branches can be literal values or expressions:

```jsonc
// Literal branch (string, number, or boolean)
"then": { "value": "chilled" }
"then": { "value": 0 }
"then": { "value": true }

// Expression branch
"then": { "expression": "perServingMl * seniorReductionFactor" }
```

The condition must evaluate to a boolean.  Both branches are checked at build for undefined and forward references, so a typo in the branch no test exercises still fails the build.  A conditional step may also take `round`; it applies only when the chosen branch is numeric.

#### Lookup Step

```jsonc
{
  "id": "whimsyMultiplier",
  "label": "Whimsy multiplier",
  "type": "lookup",
  "ref": "whimsyTier",                    // a field, constant, or step in scope
  "table": {                              // key → number
    "tier_1": 0.005,
    "tier_2": 0.01
  },
  "unit": "",
  "output": false,
  "explain": "Multiplier for the selected whimsy tier"
}
```

The value of `ref` (as text) selects a row of `table`; the result is that row's number.  A key that isn't in the table stops the run.  When `ref` is an enum field, the build requires the table keys to match the field's options exactly — no missing options, no extra keys.  Lookup steps take no `round`.

At least one step must have `"output": true`.

### Constraints

Post-calculation validation rules.  All constraints are evaluated (no short-circuiting).  Severity determines the UI response.

Constraints check what the user is handed: an output step is checked at its **rounded** value; everything else at its settled value.  A limit of 349.95 mL stops a dose that rounds to 350.

#### Range Constraint

```jsonc
{
  "id": "maxVolume",
  "type": "range",
  "ref": "totalMl",                // field or step ID to check
  "max": "maxAllowedMl",           // number literal or constant name
  "severity": "hardStop",          // "warning" or "hardStop"
  "message": "Volume exceeds maximum of 350 mL. Do not dispense."
}
```

You can specify `min`, `max`, or both.  Thresholds can be literal numbers or strings referencing constants/steps:

```jsonc
"max": 350          // literal
"max": "maxAllowedMl"  // resolves from constants/scope — avoids duplicating the number
```

#### Compare Constraint

```jsonc
{
  "id": "checkRatio",
  "type": "compare",
  "left": "computedRatio",         // scope variable
  "operator": "<=",                // <, >, <=, >=, ==, !=
  "right": 2.5,                    // literal or scope reference
  "severity": "warning",
  "message": "Ratio exceeds recommended limit."
}
```

**Severity levels:**
- `"warning"` — amber banner, message displayed, the record copies normally
- `"hardStop"` — red banner, message displayed prominently.  The record opens with `*** HARD STOP — DO NOT ADMINISTER ***` and the stop messages, and every output line reads `WITHHELD (hard stop)`.  The work (gates, conversions, steps, checks) stays visible so the refusal can be reviewed.  The copy button reads "Copy Hard-Stop Record".

### Summary Template

Optional.  If provided, it replaces the header of the copy-ready record.  Each array element is one line.

```jsonc
"summaryTemplate": [
  "Protocol: {{_protocolName}} v{{_protocolVersion}}",
  "Hash: {{_protocolHash}}",
  "──────────────────────────────────",
  "Recipient weight: {{weight}}",
  "Had breakfast: {{hadBreakfast}}",
  "",
  "Total volume: {{totalMl}}",
  "──────────────────────────────────",
  "{{_timestamp}}",
  "Session: {{_sessionId}}"
]
```

**Available template variables:**
- `{{fieldId}}` — the user's entered value and unit, as entered (e.g., "154 lb")
- `{{stepId}}` — the computed value + step unit, rounded for output steps (e.g., "280 mL"); `WITHHELD (hard stop)` for output steps when a hard stop fired
- `{{_protocolName}}` — protocol display name
- `{{_protocolVersion}}` — version
- `{{_protocolHash}}` — full SHA-256 content hash (`sha256:` + 64 hex digits)
- `{{_sessionId}}` — UUID v4 record ID
- `{{_timestamp}}` — ISO 8601 timestamp (UTC)

Every `{{…}}` reference must be a field, a step, or one of the built-ins above, or the build fails.

If `summaryTemplate` is omitted, the engine generates a default header: protocol name and version, then all inputs and outputs.

Either way, the template is only the header.  The record always continues with the work and a footer, built in `src/engine/record.ts`:
- gate outcomes (`[PASS]`, `[FAIL]`, `[WARN]`, with the compared value for number gates)
- unit conversions (`154 lb × 0.45359237 = 69.85322498 kg`)
- every step: expression, substituted values, result, and rounding applied
- every constraint check with thresholds
- protocol `id@version`, full protocol hash, engine version, timestamp, and record ID

The on-screen summary, the copied text, and the printout are the same string.

---

## Expression Language

The expression engine supports a restricted grammar designed for auditability.  No function calls, no assignment, no property access.

### Operators (by precedence, highest first)

| Precedence | Operators | Description |
|------------|-----------|-------------|
| 1 | `!` `-` (unary) | Logical NOT, negation |
| 2 | `*` `/` | Multiplication, division |
| 3 | `+` `-` | Addition, subtraction |
| 4 | `<` `>` `<=` `>=` | Comparison |
| 5 | `==` `!=` | Equality |
| 6 | `&&` | Logical AND |
| 7 | `\|\|` | Logical OR |

### Types

Three types: **number**, **boolean**, **string**.  No implicit coercion.  Type mismatches produce hard errors.

```
baseMlPerKg * weight            → number (number * number)
hadBreakfast == true             → boolean (boolean == boolean)
sweetnessPreference == "high"    → boolean (string == string)
age >= 65 && hadBreakfast == true → boolean
```

### Literals

- Numbers: `42`, `3.14`, `0.001`
- Booleans: `true`, `false`
- Strings: `"quoted text"`

### Identifiers

Bare names resolve from scope: `weight`, `baseMlPerKg`, `totalMl`.

Scope contains constants, field inputs (converted to canonical units), and earlier step outputs (unrounded).  Names can't collide, so there is no shadowing.

### Parentheses

Use parentheses for grouping: `(totalMl + syrupMl) / servingCount`.  The transcript's substituted line re-adds parentheses by precedence, so it re-parses to the same value.

### What's NOT supported

- Function calls: `min()`, `max()`, `round()`, `abs()`
- Ternary: `condition ? a : b` (use conditional steps instead)
- Assignment: `x = 5`
- Property access: `obj.field`
- String concatenation: `"a" + "b"`
- Comments (steps have an `explain` field for documentation)

---

## Test Vectors

Every protocol version must have at least one test vector.  Place them in `protocols/<protocolId>/tests/<name>.test.json`.

### Structure

```jsonc
{
  "id": "baseline-70kg",
  "protocolRef": "grape-juice-oral@1.0.1",    // must match protocolId@version
  "description": "Standard 70kg recipient, happy path.",
  "gates": {
    "noDragonPossession": true,                // gate responses by ID
    "matchesOrder": "GRAPE"
  },
  "inputs": {
    "weight": { "value": 70, "unit": "kg" },  // field values by ID (number or "70.5" string)
    "hadBreakfast": { "value": true },
    "sweetnessPreference": { "value": "medium" }
  },
  "expect": {
    "outputs": {                               // expected output values (rounded)
      "totalMl": 280.0,
      "temperature": "chilled"
    },
    "intermediates": {},                       // optional non-output step values (unrounded)
    "warnings": [],                            // constraint IDs and gate:<id> warnings
    "hardStops": [],                           // constraint IDs that should fire
    "gateFailures": []                         // blocker gate IDs that should fail
  }
}
```

Vectors use the same strict JSON and strict schema as protocols.

Rules the checker applies (`src/engine/vectors.ts`):
- Omitting `warnings` or `hardStops` means **none expected**.  A vector can't pass by forgetting to look.
- `warnings` and `hardStops` are compared as exact lists, in the order the engine reports them: failed non-blocker gates first (`gate:<id>`), then constraints in array order.
- When `gateFailures` is non-empty, the run must stop, the failed blocker gates must match exactly, and no outputs may be produced.  Outputs aren't checked.
- Expected numbers are compared as Decimals, so `280` and `280.0` are the same.
- A vector whose `protocolRef` names another version is skipped for this file (two versions can share a `tests/` directory).

### What to test

Write vectors for:

1. **Happy path** — standard inputs, all gates pass, no constraints hit
2. **Unit conversion** — enter weight in lb instead of kg
3. **Each conditional branch** — inputs that trigger then vs. else
4. **Warning boundary** — value just at/above the warning threshold
5. **Hard stop boundary** — value just at/above the hard stop threshold
6. **Gate failures** — incorrect gate responses (set `gateFailures` in expect)
7. **Rounding edge cases** — inputs that exercise rounding (e.g., .5 values for halfUp)

`build/validate.ts` runs every vector through the engine; a protocol with no vectors, or any failing vector, fails the build.  `npm test` runs the same checker over the same files (the vitest harness discovers them, nothing is hand-registered).

---

## Unit Conversions

The unit table lives in `src/engine/units.ts`.  Each unit is defined once, exactly, against the base unit of its dimension (NIST SP 811 Appendix B; the 1959 international yard and pound):

| Unit | Dimension | Size in base unit |
|------|-----------|-------------------|
| mcg | mass | 0.000001 g |
| mg | mass | 0.001 g |
| g | mass | 1 g (base) |
| kg | mass | 1000 g |
| lb | mass | 453.59237 g (exact by definition) |
| oz | mass | 28.349523125 g (avoirdupois, lb ÷ 16) |
| mL | volume | 1 mL (base) |
| L | volume | 1000 mL |
| us_fl_oz | volume | 29.5735295625 mL (exact, 231 in³ ÷ 128) |

Any two units in the same dimension convert; the factor is the ratio of their definitions, computed in Decimal.  There are no truncated reverse factors, so lb → kg → lb round-trips exactly.  Units of different dimensions never convert.

There is no `fl_oz`.  "fl oz" alone is ambiguous (US customary 29.57 mL, US nutrition labeling 30 mL, imperial 28.41 mL), so the US customary fluid ounce is `us_fl_oz`.

---

## Build Pipeline

`npm run build` runs: `tsx build/validate.ts && tsc && vite build`

### What the build checks

`build/validate.ts` and `build/semantics.ts`, per protocol file:

1. **Strict JSON** before parsing: duplicate keys (JSON.parse would keep the last one, so a trailing `"constraints": []` would wipe every hard stop), numbers with more than 15 significant digits (a double can't hold them), text that isn't Unicode NFC, invisible bidi/zero-width characters, and `__proto__` keys
2. **Schema** (Zod, strict): structure, types, unknown keys, ID formats, rounding specs, references/evidence basis for non-demonstration protocols
3. **Location**: the file sits at `protocols/<protocolId>/v<version>.protocol.json`
4. No duplicate IDs within fields, steps, gates, or constraints
5. No name collisions between constants, fields, and steps
6. At least one step has `output: true`
7. Every expression, condition, and branch parses under the grammar
8. Every identifier in every expression, condition, and branch is a constant, a field, or an earlier step (no undefined, forward, or self references)
9. Lookup steps reference a known name; tables over enum fields cover exactly the options
10. `numberCompare` gates reference a number or integer field and are written in its canonical unit
11. Constraint `ref`, `left`, and string `min`/`max`/`right` values exist in scope
12. `allowedUnits` include the field's canonical `unit`, and every other entry converts to it; field `min` ≤ `max`
13. String literals compared against an enum field are one of its options
14. Expression steps can produce a number (no boolean- or string-valued root)
15. `summaryTemplate` references resolve
16. Every test vector runs and passes; at least one per protocol version

Intake forms under `forms/` get the strict JSON scan, their schema (`formId` is a slug, `version` is N.N.N), the same location rule (`forms/<formId>/v<version>.intake.json`), duplicate-ID checks, and summary template checks.

If any check fails, the build aborts with a descriptive error.  No partial builds.

### Output

On success, validate.ts generates `src/protocols.ts` (and `src/forms.ts`).  Nothing from a protocol file — path, id, or version — is pasted into code unquoted: imports are positional and strings are JSON-quoted.

```typescript
// AUTO-GENERATED BY build/validate.ts — DO NOT EDIT
import type { Protocol, ValidatedProtocol } from './engine/types';

import p0 from "../protocols/grape-juice-oral/v1.0.1.protocol.json";
import p1 from "../protocols/moonberry-cordial-oral/v1.0.0.protocol.json";
import p2 from "../protocols/pomegranate-juice-oral/v1.0.1.protocol.json";

export const protocols: ValidatedProtocol[] = [
  { ...(p0 as unknown as Protocol), _hash: "sha256:ead64e5f…" },
  { ...(p1 as unknown as Protocol), _hash: "sha256:147f8778…" },
  { ...(p2 as unknown as Protocol), _hash: "sha256:6562ee54…" },
];
```

### Content Hashing

The SHA-256 hash is computed by `src/engine/hash.ts`:
1. Deep-sorting all JSON object keys alphabetically (recursive; array order is kept, since steps run in order)
2. Serializing to JSON with no whitespace
3. Computing SHA-256 and prefixing `sha256:`

This means the hash is stable regardless of how the source JSON is formatted (key order, indentation).

The same canonical form is hashed again in the browser.  The protocol picker re-hashes every bundled protocol with Web Crypto and refuses one that doesn't match its build hash.  Web Crypto needs a secure context, so on plain HTTP the card shows "unverified" instead of blocking.

---

## Encoding Manual Calculations Into Protocols

If you have an existing manual process or spreadsheet, here's how to convert it into a protocol.

### Step 1: Identify the inputs

Look at what values the clinician enters.  Each becomes a **field**:
- Weight → `NumberField` with `unit` and `allowedUnits`
- Age → `IntegerField`
- Yes/no questions → `BooleanField`
- Dropdowns/options → `EnumField`

### Step 2: Extract the constants

Find the fixed values in your formulas (dosing rates, thresholds, adjustment factors).  Each becomes a **constant** with a descriptive label and unit.

Write down where each number comes from.  A non-demonstration protocol won't build without `metadata.references` and `metadata.evidenceBasis`.

### Step 3: Map the safety checks

Identify any pre-conditions that must be verified before calculating:
- "Is the patient NPO?" → boolean gate
- "Confirm order matches" → attestation gate
- "Age ≥ 18" → numberCompare gate (in the field's canonical unit)

### Step 4: Trace the calculations

Walk through each formula step by step:
- Simple formulas → `ExpressionStep` (e.g., `baseDose * weight`)
- If/then logic → `ConditionalStep` (e.g., "if elderly, reduce by 20%")
- Tables keyed by a choice → `LookupStep`

Key rules:
- Steps execute in array order.  No forward references.
- Intermediate values that feed other steps can have `output: false`.
- Only the values the clinician needs to see should have `output: true`.
- Add `round` only to final output steps.  Intermediates should keep full precision.

### Step 5: Define the constraints

What limits should trigger warnings or hard stops?
- Soft limits → `severity: "warning"` (clinician can still use the result)
- Hard limits → `severity: "hardStop"` (outputs withheld, must not use)

Constraints check the rounded output, so set limits against the number the clinician will actually see.

Use named constant references for thresholds to avoid duplicating numbers:

```jsonc
// In constants:
"maxDose": { "value": 200, "unit": "mg", "label": "Maximum single dose" }

// In constraints:
{ "type": "range", "ref": "totalDose", "max": "maxDose", "severity": "hardStop", ... }
```

### Step 6: Write test vectors

At minimum:
- One happy-path test with expected outputs
- One test per conditional branch
- One test that triggers each constraint
- One test with unit conversion if applicable

### Step 7: Validate and iterate

```bash
npm run validate
```

Fix any errors.  The validator gives specific messages about what's wrong.

---

## Using Claude to Generate Protocols

You can use Claude (or another LLM) to convert existing documentation into protocol JSON.  Here's an effective approach:

### What to provide Claude

1. **This guide's "Protocol JSON Structure" and "Expression Language" sections** — the current data model and rules.  SPEC.md is the original design document and lags the code in places (units, rounding), so prefer this guide where they differ.
2. **An example protocol** — one of the demo protocols as a reference
3. **Your source material** — the manual steps, spreadsheet, or reference document you're encoding

### Example prompt

```
I need to create a protocol JSON for Open Sola Dosis. Here is the data model:

[paste this dev guide's "Protocol JSON Structure" and "Expression Language" sections]

Here is an example protocol for reference:

[paste protocols/grape-juice-oral/v1.0.1.protocol.json]

Here is the clinical procedure I need to encode:

[paste your manual steps, dosing chart, or spreadsheet logic]

Please create:
1. The protocol JSON file, with metadata.references and metadata.evidenceBasis
   citing where each number comes from
2. At least 5 test vectors covering: happy path, each conditional branch,
   warning threshold, hard stop threshold, and unit conversion

Use the expression language documented above (no function calls).
Use only the keys documented above; unknown keys fail the build.
Make sure step references only look backward (no forward references).
Use named constants for any value that appears in both a formula and a constraint.
```

### Review checklist

After Claude generates the protocol:

- [ ] File is at `protocols/<protocolId>/v<version>.protocol.json`; `protocolId` is a lowercase slug, `version` is N.N.N
- [ ] All IDs are plain identifiers, unique, and match what expressions reference
- [ ] Constants don't duplicate field or step IDs
- [ ] `references` and `evidenceBasis` are real and say where every number comes from (or `demonstration: true` for a fictional demo)
- [ ] Expression syntax is correct (no function calls, enum comparisons use exact option values)
- [ ] Conditional branches use the right syntax (`{ "value": ... }` or `{ "expression": "..." }`)
- [ ] Boolean gate labels read correctly as a Yes/No question, and `expected` is the answer that should pass
- [ ] `numberCompare` gates are in the field's canonical unit
- [ ] `allowedUnits` includes `unit`, and every unit is in the unit table
- [ ] Rounding is only on output steps, with exactly one of `decimals` or `increment`
- [ ] Constraint thresholds reference constants by name (not hardcoded numbers)
- [ ] Test vectors cover positive and negative cases
- [ ] `npm run validate` passes

The build catches structure and reference mistakes.  It can't tell you whether a dose is right.  A clinician has to check the numbers against the sources.

---

## Adding Unit Conversions

If your protocol needs a unit that isn't in the table:

1. Open `src/engine/units.ts`
2. Add one entry to `UNITS` with its exact size in the dimension's base unit, as a string:

```typescript
const UNITS: Record<string, UnitDef> = {
  // ... existing entries
  gr: { dimension: "mass", toBase: "0.06479891" }, // grain, exact
};
```

3. Use an exact definition from a primary source (NIST SP 811), not a rounded factor.  Use strings, not numbers, so the value never passes through a float.
4. Name it unambiguously (see `us_fl_oz`).
5. A new dimension (length, say) means extending the `dimension` union in `UnitDef`.
6. Add round-trip cases to `src/engine/units.test.ts`, then rebuild: `npm run build`

Conversions between every pair in the dimension come for free.  Don't add reverse factors.

---

## Versioning Protocols

A content change is a new version.  When updating a protocol:

1. Create a new version file: `protocols/<protocolId>/v<new-version>.protocol.json`
2. Update the `"version"` field inside the JSON to match the file name
3. Update `protocolRef` in the test vectors for the new version, and write vectors for any changed behavior
4. Run `npm run validate` to confirm every version present passes
5. Remove the old version file when ready to retire it

The SHA-256 hash changes with any modification to the protocol content, providing tamper-evidence.

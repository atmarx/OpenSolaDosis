# Open Sola Dosis — Developer Guide

How to create, test, and deploy clinical calculation protocols.

---

## Architecture Overview

Protocols are **declarative JSON files** validated at build time and compiled into a static SPA. There is no server, no database, and no admin interface. The lifecycle is:

```
Author protocol JSON → Write test vectors → Run build →
  Build validates schemas + semantics + tests →
    Emits src/protocols.ts → Vite bundles static site
```

Git is the protocol lifecycle manager:
- **Draft**: protocol on a feature branch
- **Validated**: CI build passes (schema + semantics + test vectors)
- **Confirmed**: merged to main
- **Retired**: removed from `protocols/` directory

---

## Quick Start

```bash
# Install dependencies
npm install

# Validate protocols (runs schema + semantic checks)
npm run validate

# Run all tests (engine unit tests + protocol test vectors)
npm test

# Start dev server with hot reload
npm run dev

# Full production build (validate → typecheck → vite build)
npm run build
```

---

## Project Structure

```
protocols/
  {protocol-id}/
    v{version}.protocol.json      ← protocol definition
    tests/
      {test-name}.test.json       ← test vectors (≥1 required)

src/
  engine/
    types.ts          ← all TypeScript interfaces
    schema.ts         ← Zod validation schemas
    parser.ts         ← expression tokenizer + recursive descent parser
    evaluator.ts      ← AST evaluator (Decimal.js arithmetic)
    runner.ts         ← protocol execution pipeline
    rounding.ts       ← USP <1160> rounding modes
    units.ts          ← unit conversion registry
  ui/                 ← Preact components (4-screen state machine)
  protocols.ts        ← AUTO-GENERATED — do not edit

build/
  validate.ts         ← build-time validation + code generation
```

---

## Protocol JSON Structure

Every protocol is a single JSON file at `protocols/{id}/v{version}.protocol.json`.

### Root Object

```jsonc
{
  "protocolId": "grape-juice-oral",       // kebab-case, must match directory name
  "version": "1.0.0",                     // semver
  "metadata": { ... },                    // display info, jurisdiction, references
  "fields": [ ... ],                      // user input definitions
  "constants": { ... },                   // fixed values used in expressions
  "gates": [ ... ],                       // safety checks before calculation
  "steps": [ ... ],                       // computation steps (expression or conditional)
  "constraints": [ ... ],                 // output validation rules
  "summaryTemplate": [ ... ]              // optional custom copy-ready output format
}
```

### Metadata

```jsonc
{
  "displayName": "Grape Juice (Oral)",    // shown in UI
  "route": "oral",                        // administration route
  "substanceLabel": "grape_juice",        // internal identifier
  "description": "...",                   // brief description
  "jurisdictionTags": ["CO"],             // where this applies
  "references": ["Source 1", "Source 2"], // optional citations
  "evidenceBasis": "...",                 // optional evidence note
  "scheduleClass": "III",                 // optional DEA schedule
  "offLabel": {                           // optional
    "isOffLabel": true,
    "description": "..."
  },
  "highAlertMedication": false,           // optional ISMP flag
  "hazardousDrug": false                  // optional NIOSH flag
}
```

### Fields

Five field types are supported. Every field has `id`, `label`, `type`, and `required`. The `id` becomes the variable name in expressions.

#### Number Field

```jsonc
{
  "id": "weight",
  "label": "Recipient weight",
  "type": "number",
  "unit": "kg",                    // canonical unit
  "allowedUnits": ["kg", "lb"],    // optional — enables unit picker
  "required": true,
  "min": 1,                        // optional
  "max": 500,                      // optional
  "precision": 0.1,                // optional — input step
  "helpText": "Enter the recipient's weight."
}
```

**Unit conversion**: The first entry in `allowedUnits` is canonical. If the user enters a different unit, the engine converts automatically. The conversion must exist in `src/engine/units.ts`.

#### Integer Field

```jsonc
{
  "id": "age",
  "label": "Recipient age",
  "type": "integer",
  "unit": "years",                 // optional, for display
  "required": true,
  "min": 3,
  "max": 120,
  "helpText": "..."
}
```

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

In expressions, boolean fields evaluate to `true` or `false`.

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

In expressions, enum fields are strings. Compare with: `sweetnessPreference == "high"`

#### String Field

```jsonc
{
  "id": "notes",
  "label": "Clinical notes",
  "type": "string",
  "required": false,
  "maxLength": 500,
  "helpText": "..."
}
```

### Constants

Fixed values available in all expressions. Constants cannot share names with fields or steps.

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

Constants can be referenced by name in expressions (`baseMlPerKg * weight`) and as constraint thresholds (`"max": "maxAllowedMl"` instead of `"max": 350`). Using named references avoids duplicating magic numbers.

### Gates

Safety checks that must pass before the calculator is shown. Gates are presented in array order.

#### Boolean Gate

```jsonc
{
  "id": "noDragonPossession",
  "label": "Recipient is NOT currently experiencing active dragon possession",
  "type": "boolean",
  "expected": true,       // what the checkbox must be for "pass"
  "blocker": true,        // must pass to proceed
  "failMessage": "STOP: Protocol criteria not met."
}
```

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
  "fieldRef": "age",          // references a field by ID
  "operator": ">=",           // <, >, <=, >=, ==, !=
  "value": 3,
  "unit": "years",
  "blocker": true,
  "failMessage": "Recipient is under 3 years old."
}
```

The `fieldRef` must point to a valid field ID. The gate renders the referenced field inline — the user enters the value at the gate stage, and it carries forward to the calculator.

### Steps

Computation steps executed in array order. Each step's result is added to scope and available for subsequent steps. **No forward references** — a step can only use constants, fields, and earlier steps.

#### Expression Step

```jsonc
{
  "id": "totalMl",
  "label": "Total juice volume",
  "type": "expression",
  "expression": "baseMlPerKg * weight",
  "unit": "mL",                           // optional, for display
  "output": true,                          // true = shown in summary
  "round": {                               // optional
    "mode": "halfUp",                      // halfUp, halfEven, floor, ceil, truncate
    "decimals": 1                          // OR "increment": 0.5
  },
  "explain": "Total volume = base mL/kg × recipient weight"
}
```

**Rounding** follows USP <1160>: the unrounded value is used in all subsequent calculations. Rounding affects only the displayed output. You can round by decimal places (`"decimals": 1`) or by increment (`"increment": 0.5` rounds to nearest 0.5).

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

At least one step must have `"output": true`.

### Constraints

Post-calculation validation rules. All constraints are evaluated (no short-circuiting). Severity determines the UI response.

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

You can specify `min`, `max`, or both. Thresholds can be literal numbers or strings referencing constants/steps:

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
- `"warning"` — amber banner, copy still enabled, message displayed
- `"hardStop"` — red banner, copy disabled, message displayed prominently

### Summary Template

Optional. If provided, defines the copy-ready output format. Each array element is one line.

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
- `{{fieldId}}` — the user's entered value + unit (e.g., "70 kg")
- `{{stepId}}` — the computed value + unit (e.g., "280 mL")
- `{{_protocolName}}` — protocol display name
- `{{_protocolVersion}}` — semver version
- `{{_protocolHash}}` — SHA-256 content hash (first 23 chars)
- `{{_sessionId}}` — UUID v4 session identifier
- `{{_timestamp}}` — ISO 8601 timestamp

If `summaryTemplate` is omitted, the engine generates a default format showing all inputs and outputs.

---

## Expression Language

The expression engine supports a restricted grammar designed for auditability. No function calls, no assignment, no property access.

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

Three types: **number**, **boolean**, **string**. No implicit coercion. Type mismatches produce hard errors.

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

Scope resolution order: constants → field inputs → earlier step outputs.

### Parentheses

Use parentheses for grouping: `(totalMl + syrupMl) / servingCount`

### What's NOT supported

- Function calls: `min()`, `max()`, `round()`, `abs()`
- Ternary: `condition ? a : b` (use conditional steps instead)
- Assignment: `x = 5`
- Property access: `obj.field`
- String concatenation: `"a" + "b"`
- Comments (steps have an `explain` field for documentation)

---

## Test Vectors

Every protocol must have at least one test vector. Place them in `protocols/{id}/tests/{name}.test.json`.

### Structure

```jsonc
{
  "id": "baseline-70kg",
  "protocolRef": "grape-juice-oral@1.0.0",    // must match protocolId@version
  "description": "Standard 70kg recipient, happy path.",
  "gates": {
    "noDragonPossession": true,                // gate responses by ID
    "matchesOrder": "GRAPE"
  },
  "inputs": {
    "weight": { "value": 70, "unit": "kg" },  // field values by ID
    "hadBreakfast": { "value": true },
    "sweetnessPreference": { "value": "medium" }
  },
  "expect": {
    "outputs": {                               // expected output step values
      "totalMl": 280.0,
      "temperature": "chilled"
    },
    "intermediates": {},                       // optional intermediate step values
    "warnings": [],                            // constraint IDs that should fire
    "hardStops": [],                           // constraint IDs that should fire
    "gateFailures": []                         // gate IDs that should fail
  }
}
```

### What to test

Write vectors for:

1. **Happy path** — standard inputs, all gates pass, no constraints hit
2. **Unit conversion** — enter weight in lb instead of kg
3. **Each conditional branch** — inputs that trigger then vs. else
4. **Warning boundary** — value just at/above the warning threshold
5. **Hard stop boundary** — value just at/above the hard stop threshold
6. **Gate failures** — incorrect gate responses (set `gateFailures` in expect)
7. **Rounding edge cases** — inputs that exercise rounding (e.g., .5 values for halfUp)

The build validates all test vectors against the engine. If any vector fails, the build fails.

---

## Unit Conversions

The conversion registry lives in `src/engine/units.ts`. Available conversions:

| From | To | Factor |
|------|----|--------|
| lb | kg | 0.45359237 |
| kg | lb | 2.20462262 |
| oz | g | 28.3495231 |
| g | oz | 0.03527396195 |
| mg | g | 0.001 |
| g | mg | 1000 |
| mcg | mg | 0.001 |
| mg | mcg | 1000 |
| mL | L | 0.001 |
| L | mL | 1000 |
| fl_oz | mL | 29.5735296 |
| mL | fl_oz | 0.033814023 |

To add a new conversion, add entries to the `CONVERSIONS` record in `units.ts`. Factors are stored as strings (not floats) to maintain Decimal.js precision.

---

## Build Pipeline

`npm run build` runs: `tsx build/validate.ts && tsc && vite build`

### What validate.ts checks

1. JSON parses correctly
2. Validates against Zod schema (structure, types, required fields)
3. No duplicate IDs within fields, steps, gates, or constraints
4. No name collisions between constants, fields, and steps
5. At least one step has `output: true`
6. Every expression string parses under the grammar
7. `numberCompare` gate `fieldRef` values point to valid fields
8. Constraint `ref`, `left`, `min`, `max`, `right` values exist in scope
9. All `allowedUnits` have conversions in the registry
10. All test vectors pass

If any check fails, the build aborts with a descriptive error. No partial builds.

### Output

On success, validate.ts generates `src/protocols.ts`:

```typescript
// AUTO-GENERATED BY build/validate.ts — DO NOT EDIT
import type { Protocol, ValidatedProtocol } from './engine/types';
import grapeJuiceOralV1_0_0 from '../protocols/grape-juice-oral/v1.0.0.protocol.json';

export const protocols: ValidatedProtocol[] = [
  { ...grapeJuiceOralV1_0_0 as unknown as Protocol, _hash: 'sha256:abc123...' },
];
```

### Content Hashing

The SHA-256 hash is computed by:
1. Deep-sorting all JSON keys alphabetically (recursive)
2. Serializing to JSON with no whitespace
3. Computing SHA-256

This means the hash is stable regardless of how the source JSON is formatted (key order, indentation).

---

## Encoding Manual Calculations Into Protocols

If you have an existing manual process or spreadsheet, here's how to convert it into a protocol.

### Step 1: Identify the inputs

Look at what values the clinician enters. Each becomes a **field**:
- Weight → `NumberField` with unit and allowedUnits
- Age → `IntegerField`
- Yes/no questions → `BooleanField`
- Dropdowns/options → `EnumField`

### Step 2: Extract the constants

Find the fixed values in your formulas (dosing rates, thresholds, adjustment factors). Each becomes a **constant** with a descriptive label and unit.

### Step 3: Map the safety checks

Identify any pre-conditions that must be verified before calculating:
- "Is the patient NPO?" → boolean gate
- "Confirm order matches" → attestation gate
- "Age ≥ 18" → numberCompare gate

### Step 4: Trace the calculations

Walk through each formula step by step:
- Simple formulas → `ExpressionStep` (e.g., `baseDose * weight`)
- If/then logic → `ConditionalStep` (e.g., "if elderly, reduce by 20%")

Key rules:
- Steps execute in array order. No forward references.
- Intermediate values that feed other steps can have `output: false`.
- Only the values the clinician needs to see should have `output: true`.
- Add `round` only to final output steps. Intermediates should keep full precision.

### Step 5: Define the constraints

What limits should trigger warnings or hard stops?
- Soft limits → `severity: "warning"` (clinician can still use the result)
- Hard limits → `severity: "hardStop"` (copy disabled, must not use)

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

Fix any errors. The validator gives specific messages about what's wrong.

---

## Using Claude to Generate Protocols

You can use Claude (or another LLM) to convert existing documentation into protocol JSON. Here's an effective approach:

### What to provide Claude

1. **The SPEC.md** — gives Claude the full data model and rules
2. **An example protocol** — one of the demo protocols as a reference
3. **Your source material** — the manual steps, spreadsheet, or reference document you're encoding

### Example prompt

```
I need to create a protocol JSON for Open Sola Dosis. Here is the specification:

[paste SPEC.md sections 5-8, or this dev guide's "Protocol JSON Structure" section]

Here is an example protocol for reference:

[paste grape-juice-oral/v1.0.0.protocol.json]

Here is the clinical procedure I need to encode:

[paste your manual steps, dosing chart, or spreadsheet logic]

Please create:
1. The protocol JSON file
2. At least 5 test vectors covering: happy path, each conditional branch,
   warning threshold, hard stop threshold, and unit conversion

Use the expression language documented above (no function calls).
Make sure step references only look backward (no forward references).
Use named constants for any value that appears in both a formula and a constraint.
```

### Review checklist

After Claude generates the protocol:

- [ ] All field IDs are unique and match what expressions reference
- [ ] Constants don't duplicate field or step IDs
- [ ] Expression syntax is correct (no function calls, proper string comparisons)
- [ ] Conditional branches use the right syntax (`{ "value": ... }` or `{ "expression": "..." }`)
- [ ] Rounding is only on output steps (intermediates keep full precision)
- [ ] Constraint thresholds reference constants by name (not hardcoded numbers)
- [ ] Test vectors cover positive and negative cases
- [ ] `npm run validate` passes

---

## Adding Unit Conversions

If your protocol needs a unit conversion not in the registry:

1. Open `src/engine/units.ts`
2. Add both directions to the `CONVERSIONS` record:

```typescript
const CONVERSIONS: Record<string, string> = {
  // ... existing entries
  "mg:mcg": "1000",
  "mcg:mg": "0.001",
};
```

3. Use string values (not numbers) for the factor to preserve decimal precision
4. Rebuild: `npm run build`

---

## Versioning Protocols

When updating a protocol:

1. Create a new version file: `protocols/{id}/v{new-version}.protocol.json`
2. Update the `"version"` field inside the JSON
3. Write test vectors for any changed behavior
4. Run `npm run validate` to confirm both versions pass
5. Remove the old version file when ready to retire it

The SHA-256 hash changes with any modification to the protocol content, providing tamper-evidence.

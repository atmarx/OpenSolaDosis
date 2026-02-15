Sweet. Let’s write a spec that (1) is implementable, (2) stays stateless/no-PHI, (3) is protocol-driven + immutable, and (4) ships with **Grape Juice (oral)** + **Pomegranate Juice (oral)** demo protocols that exercise every feature.

I’m going to phrase this like a mini “engineering PRD + technical spec” you can hand straight to Codex (or your own brain).

---

## 1) Product definition

### Purpose

A stateless, browser-based calculation tool that:

* Loads **protocol definitions** (data files).
* Presents **gated safety checks** (aka “pre-flight checklist”) required by the selected protocol.
* Only after gates pass, renders a **calculator form** for the protocol’s inputs.
* Computes outputs using deterministic rules.
* Produces a **full transcript** (“show your work”), including branch decisions and rounding.
* Provides **Copy** output for clinicians to paste into their official records system.
* Stores **no patient identifiers** and ideally stores **nothing at all** server-side.

### Non-goals

* No dosing recommendations, no clinical guidance logic authored by the app.
* No patient record storage, no scheduling, no outcomes tracking, no EHR integration (by design).
* No built-in medical defaults in open source distribution.

---

## 2) Core concepts

### Protocol (immutable once confirmed)

A protocol is a versioned definition that contains:

* Metadata (name, route, “substance label”, jurisdiction tags, etc.)
* Field selection (which inputs to show)
* Gates (required checklist items before calculator unlocks)
* Calculation steps (a sequence of deterministic expressions)
* Constraints & warnings (range checks, hard stops)
* Formatting rules for output/transcript
* Test vectors (validation cases)

### Field catalog

Reusable typed input definitions (number/boolean/enum/datetime/string). Protocol references fields by id.

### Run (stateless session)

A “run” is one calculation execution with:

* chosen protocol version
* entered inputs
* gate responses
* computed outputs + transcript

The run exists only in memory (unless user copies/export).

---

## 3) UX flow (screens)

### Screen A: Protocol picker

* Dropdown / searchable list of protocols.
* Display: Protocol name, version, route, “substance label”, status (Confirmed/Retired), last confirmed date.
* Default filter: show only Confirmed & not Retired.
* “Show retired” toggle (off by default).

When user selects a protocol:

* Show protocol summary (plain language).
* Show protocol version hash (optional but nice).

### Screen B: Gates (must pass)

* Render required gates for this protocol.
* Each gate requires an explicit response:

  * boolean yes/no OR
  * selection OR
  * numeric threshold check OR
  * attestation (“type GRAPE to confirm…”)
* If any “blocker” gate fails or is unassessed:

  * Show STOP state
  * Hide calculator section
  * Provide protocol-defined “fail message” (text only)

### Screen C: Calculator (unlocked only if gates pass)

* Render protocol fields dynamically.
* Each input displays unit and validation rules.
* Submit button: “Compute”
* On compute:

  * Show outputs + transcript
  * Show warnings (non-blocking) and hard-stop failures (blocking)

### Screen D: Output + Transcript + Copy

Two sections:

1. **Summary (copy-ready)**
2. **Transcript (auditable)**:

   * Inputs (with units)
   * Gate decisions
   * Branch decisions
   * Step-by-step equations with substituted values
   * Rounding notes
   * Final outputs with units
   * Protocol id/version/hash + timestamp

Buttons:

* Copy Summary
* Copy Full Transcript
* Export JSON (optional)
* Export “Protocol Certificate” (admin-only, on confirm)

---

## 4) Protocol lifecycle (admin-mode only)

Even if you keep this minimal, you need a tiny way to manage protocols.

### States

* Draft
* Validated
* Confirmed (locked, immutable)
* Retired (still viewable, not selectable by default)

### Actions

* Add Draft Protocol (upload JSON or edit in a basic form)
* Run Validation (execute test vectors)
* Confirm (lock immutably; record confirmer identity)
* Retire (hide from default list)

**Immutability rule:** once Confirmed, protocol content cannot be edited. Only superseded by a new version.

---

## 5) Data model (JSON-first)

### 5.1 Field definition

```json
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
  "helpText": "Enter weight. The calculator will convert units as needed."
}
```

Other types:

* boolean
* enum (single-select)
* string
* datetime
* integer

### 5.2 Gate definition

```json
{
  "id": "noPsychosis",
  "label": "Recipient not experiencing active dragon possession",
  "type": "boolean",
  "blocker": true,
  "failMessage": "Stop: protocol criteria not met. Follow your local grape safety policy.",
  "requiresAttestation": false
}
```

Attestation example:

```json
{
  "id": "matchesOrder",
  "label": "Type GRAPE to confirm this matches the Juice Order",
  "type": "attestation",
  "blocker": true,
  "expectedText": "GRAPE",
  "failMessage": "Attestation required before calculations are shown."
}
```

Numeric gate example:

```json
{
  "id": "heightCheck",
  "label": "Recipient height is less than 14 ft 7 in",
  "type": "numberCompare",
  "fieldRef": "height",
  "operator": "<",
  "value": 439.4,
  "unit": "cm",
  "blocker": true,
  "failMessage": "Stop: recipient exceeds max height for safe juice dispensing."
}
```

### 5.3 Step (calculation rule)

Each step produces a named value and a human-readable explanation. It may be conditional.

```json
{
  "id": "totalMl",
  "label": "Total juice volume",
  "expression": "baseMlPerKg * weightKg",
  "unit": "mL",
  "round": { "mode": "halfUp", "to": 1 },
  "explain": "Total = base mL/kg × weight"
}
```

Conditional branch step:

```json
{
  "id": "temperature",
  "label": "Serving temperature",
  "condition": "hadBreakfast == true",
  "then": { "value": "chilled" },
  "else": { "value": "room_temp" },
  "unit": "enum",
  "explain": "Branch: if breakfast eaten → chilled, else → room temp"
}
```

### 5.4 Constraints / warnings

```json
{
  "id": "maxVolume",
  "type": "range",
  "fieldOrStepRef": "totalMl",
  "min": 0,
  "max": 350,
  "severity": "hardStop",
  "message": "Computed volume exceeds protocol maximum."
}
```

### 5.5 Protocol definition

```json
{
  "protocolId": "grape-juice-oral",
  "version": "1.0.0",
  "status": "confirmed",
  "metadata": {
    "displayName": "Grape Juice (Oral)",
    "route": "oral",
    "substanceLabel": "grape_juice",
    "jurisdictionTags": ["DEMO"],
    "description": "Demo protocol for testing deterministic calculations and gate checks."
  },
  "fields": ["weight", "hadBreakfast", "sweetnessPreference"],
  "constants": {
    "baseMlPerKg": { "value": 4.0, "unit": "mL/kg" }
  },
  "gates": ["noDragonPossession", "matchesOrder"],
  "steps": ["weightKg", "totalMl", "temperature", "summaryLine"],
  "constraints": ["maxVolume"],
  "tests": ["testCase1", "testCase2"]
}
```

---

## 6) Expression engine requirements

Keep this boring and safe:

* Expressions are pure and deterministic.
* No network calls, no randomness.
* Supported ops: + - * /, parentheses, comparisons, boolean ops.
* Support unit conversion for allowedUnits (kg↔lb, mL↔oz if you want).
* All steps declare output units.
* Transcript must show:

  * original expression
  * substituted values
  * result before/after rounding

**Rounding spec**

* Each step can specify rounding.
* Display precision can differ from internal precision, but transcript shows both.

---

## 7) Validation harness (test vectors)

A test vector defines:

* gate responses
* inputs
* expected final outputs (and optionally intermediate steps)
* expected warnings/hard stops

```json
{
  "id": "testCase1",
  "protocolRef": "grape-juice-oral@1.0.0",
  "gates": { "noDragonPossession": true, "matchesOrder": "GRAPE" },
  "inputs": { "weight": { "value": 70, "unit": "kg" }, "hadBreakfast": true },
  "expect": {
    "outputs": { "totalMl": 280 },
    "warnings": [],
    "hardStops": []
  }
}
```

Validation must fail if:

* Any test case doesn’t match expected output.
* Any gate logic behaves unexpectedly.
* Any unit conversion mismatch occurs.

Only protocols with passing tests can be marked Validated → Confirmed.

---

## 8) Demo protocols to ship in OSS repo

### Demo Protocol 1: Grape Juice (Oral)

* Fields: weight, hadBreakfast, sweetnessPreference(enum)
* Gates: hairCountGate (boolean), matchesOrder(attestation)
* Steps:

  * convert weight to kg
  * compute total mL
  * serving temp branch
  * render summary line
* Constraint: max volume hard stop (forces UX stop path)

### Demo Protocol 2: Pomegranate Juice (Oral)

* Similar structure but different constant(s), plus an extra branch:

  * if sweetnessPreference = “high” → add syrupMl
* Include a warning-level constraint to demo warnings (not hard stop).

This gives you:

* gate types
* branching
* warnings vs hard stops
* unit conversions
* transcript output

---

## 9) Output format (copy-ready)

### Summary example (for juice)

* Protocol: Grape Juice (Oral) v1.0.0 (Confirmed)
* Inputs: Weight 70 kg; Breakfast: Yes
* Output: Total volume 280 mL; Serve chilled
* Timestamp: 2026-02-14 19:23 ET

### Transcript example elements

* Gate: “No dragon possession” → PASS
* Gate: Attestation → PASS (GRAPE)
* Step: totalMl = 4.0 mL/kg × 70 kg = 280 mL
* Constraint: maxVolume (<=350 mL) → PASS

---

## 10) Implementation notes (so Codex doesn’t go feral)

* Start as a single-page app (even a static site) that loads protocols from local JSON.
* “Admin mode” can simply be a separate page or build flag that allows:

  * upload protocol JSON
  * run tests
  * confirm + lock (write a new “confirmed” file with a hash)
* Consider generating a **content hash** (SHA-256) of the confirmed protocol JSON and embedding it in the output transcript. That gives tamper-evidence even without a database.
* No backend required for MVP.

---

If you want, next I can:

* write the **exact demo JSON files** for grape + pomegranate (fields, gates, steps, tests),
* define a minimal expression grammar (what functions/operators are allowed),
* and sketch the UI component list so you can code it quickly without inventing UX mid-flight.

Also: your “14’7” and “at least 1 hair” gates are chef’s-kiss perfect for proving the system handles absurd constraints while staying substance-agnostic.

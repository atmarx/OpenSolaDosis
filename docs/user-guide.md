# Open Sola Dosis — User Guide

A browser-based clinical calculation tool.  This guide walks through how to use the application from selecting a protocol through copying your results.

---

## Overview

Open Sola Dosis runs entirely in your browser.  It stores **no data** — no patient information, no session history, no user accounts.  Every calculation exists only in memory until you close the tab.  Results are copied to your clipboard, printed, or exported as JSON for pasting into your records system.

The application is protocol-driven: each calculation follows a pre-defined, validated protocol that specifies safety gates, input fields, computation steps, and output constraints.  Protocols are compiled into the app at build time and cannot be modified at runtime.

The protocols bundled with the public demo (Grape Juice, Pomegranate Juice, Moonberry Cordial) are fictional.  They exist to exercise the engine.  The demo is not for clinical use.

---

## The Four Screens

The application flows through four screens in order:

### 1. Protocol Picker

Select the protocol for your calculation.  Each card shows:

- **Name** — the protocol's display name (e.g., "Grape Juice (Oral)")
- **Route** — administration route
- **Version** — the protocol version (e.g., v1.0.1)
- **Jurisdiction tags** — where this protocol applies (the demo protocols are tagged "DEMO")
- **Description** — brief summary of what the protocol calculates

Click a protocol card to proceed.

Before a card can be selected, the app re-hashes the protocol in your browser and compares it with the hash recorded when the app was built.  A protocol that doesn't match is refused: its card is disabled and says the integrity check failed.  On a page that isn't a secure context (plain HTTP rather than HTTPS) the browser can't run the check, so the card shows an **unverified** tag and can still be used.

### 2. Safety Gates

Before any calculation can happen, you must pass the protocol's safety gates.  Gates appear in a fixed order defined by the protocol.  Types of gates:

- **Yes/No** — answer the statement literally (e.g., "Recipient is NOT currently experiencing active dragon possession" — answer Yes if that's true).  The gate passes when your answer is the one the protocol requires.  Read the label carefully: some gates pass on No.
- **Attestation** — type an exact phrase to confirm (e.g., type `GRAPE` exactly).  This is case-sensitive.
- **Number check** — enter a numeric value, in the unit shown, that must satisfy a condition (e.g., age must be ≥ 3 years).  The value carries forward to the calculator.

Gates marked as **blockers** must all pass before the "Proceed to Calculator" button becomes active.  If a blocker gate fails, its fail message appears and you cannot continue until the condition is met.

Non-blocker gates record your response but do not prevent you from proceeding.  A failed non-blocker gate is carried into the result as a warning and marked `[WARN]` in the record.

The pass/fail shown on a number check is a preview.  When you click Calculate, the engine re-checks the gate against the value on the calculator screen, converted to the gate's unit.  If you change the value there so it no longer passes, the calculation stops.

### 3. Calculator

Enter the values required by the protocol:

- **Number/Integer fields** — type a plain decimal number, using a period for the decimal point (`70`, `70.5`).  Commas (`0,1` or `1,000`), exponents (`1e2`), and other formats are refused, not guessed at.  Integer fields take whole numbers only.  If the field supports multiple units (e.g., kg or lb), use the unit dropdown to select your unit.  The engine converts to the protocol's unit and records the conversion.
- **Yes/No fields** — choose Yes or No.
- **Enum fields** — select from a dropdown.
- **String fields** — type free text.  Invisible formatting characters (bidi or zero-width) are refused.

Help text appears below each field when available.  **Calculate** becomes active once every required field has a value.

When you click **Calculate**, the engine checks every input against the protocol: required fields, minimum and maximum, whole numbers, allowed units, dropdown options, and text length.  Minimum and maximum are checked after unit conversion — 1200 lb is checked as 544.310844 kg against a kilogram limit.  If anything fails, a red banner names the field and the problem, and you stay on the calculator.

### 4. Results

The result screen shows:

#### Summary

The calculation record: a copy-ready text block that carries the whole argument, not just the answer.  It contains:

- the protocol name and version, and your inputs and computed outputs
- every gate and its outcome
- every unit conversion, with the exact factor used
- every calculation step: formula, substituted values, result, and any rounding applied
- every constraint check, with its threshold and pass/fail
- the protocol ID and version, the full SHA-256 protocol hash, the engine version, the timestamp, and a record ID

A demonstration protocol's record is stamped `[DEMONSTRATION PROTOCOL — NOT FOR CLINICAL USE]`.

- **Copy Record** — copies the full record to your clipboard
- **Export JSON** — downloads the full calculation result, including the record text, as a JSON file

Nothing is stored or sent anywhere.  Copy, print, and export do carry what you entered, though: once it's on the clipboard, in Downloads, or in a PDF, it's outside this tab and yours to protect.

#### Warnings and Hard Stops

- **Warnings** (amber banner) — the calculated value crossed a caution threshold.  The record copies normally.  Review the warning message and use clinical judgment.
- **Hard stops** (red banner) — the calculated value crossed a safety limit.  Do not use the calculated values.  Follow the guidance in the hard stop message.  The record opens with `*** HARD STOP — DO NOT ADMINISTER ***` and every output line reads `WITHHELD (hard stop)`.  The work — gates, conversions, steps, checks — stays visible so you can see why.  The copy button reads **Copy Hard-Stop Record** and copies that record of the refusal.

#### Constraint Checks

A list of all constraint checks with pass/fail status:
- ✓ (green) — constraint passed
- ⚠ (amber) — warning fired
- ✗ (red) — hard stop fired

Checks are made against the rounded output — the number you'd actually be handed.

#### Calculation Transcript

Click to expand the step-by-step transcript showing:
- Unit conversions (entered value × factor = converted value)
- The formula used at each step
- The actual values substituted in
- The computed result
- The rounded result, when rounding changed it
- Which branch was taken in conditional steps

The transcript and the record show the same work.  It shows exactly how the output was derived.

#### Navigation

- **New Calculation** — return to the safety gates for the same protocol.  Every gate is asked again; nothing carries over from the previous recipient.
- **Change Protocol** — return to the protocol picker to select a different protocol

---

## Settings

The settings bar in the top-right corner provides:

- **Theme toggle** — cycles between System (◐), Light (☀), and Dark (☾).  System follows your OS preference.
- **Background toggle** — show or hide the decorative background image.
- **Help [?]** — opens a short version of this guide inside the application.

Settings persist across sessions via your browser's local storage.  No data is sent anywhere.

---

## Printing

The result screen is print-friendly.  Use your browser's print function (Ctrl+P / Cmd+P) to print:

- The full record (the same text Copy Record copies)
- Constraint check results
- The transcript, if you've expanded it

Buttons, the progress breadcrumb, settings, and the background image are automatically hidden when printing.

---

## Understanding the Transcript

The record and transcript are designed for independent verification.  A pharmacist or clinician reading only the record should be able to:

1. Identify the exact protocol version (ID, version, and full SHA-256 hash) and the engine version that ran it
2. See every input value, with unit conversions shown
3. Trace each computation step (formula → substituted values → result)
4. Verify rounding decisions (mode, precision, and both rounded/unrounded values)
5. Confirm constraint checks (threshold values and pass/fail)

### Rounding

Unrounded intermediates, rounding only on final output.  That's a design choice of this tool, consistent with pharmacy practice:
- Intermediate calculations use **full decimal precision** (no rounding between steps)
- Rounding is applied **only** to final output values, and only when the protocol specifies it
- The transcript shows both the unrounded and rounded values

Arithmetic runs at 40 significant digits.  Values are settled to 30 significant digits before rounding, so division leftovers can't push a result across a rounding boundary.

### Unit Conversions

When you enter a value in a non-canonical unit (e.g., pounds when the protocol uses kilograms), the record shows:
- Your original value and unit
- The exact conversion factor used
- The converted value in canonical units

For example: `Recipient weight: 154 lb × 0.45359237 = 69.85322498 kg`.  Conversions use exact unit definitions, not rounded factors.

---

## Record ID and Timestamps

Every calculation generates:

- **Record ID** — a unique UUID v4 identifier for this specific calculation.  It isn't stored anywhere; it lets you match copies of the same record.
- **Timestamp** — ISO 8601 format, in UTC (e.g., `2026-11-29T05:37:48.123Z`)
- **Engine version** — the version of the calculation engine that produced the record

These appear in the record and help correlate a printed or pasted result back to the calculation event.

---

## Data Privacy

- No data leaves your browser
- No cookies, analytics, or telemetry
- No server-side components
- Closing the tab destroys all calculation data
- The only persistent data is your theme/background preference in localStorage
- Copy, print, and export put what you entered outside the tab — the clipboard, Downloads, a PDF — where it's yours to protect

---

## Troubleshooting

**Copy button doesn't work?**
Your browser may block clipboard access on non-HTTPS pages.  The app includes a fallback, but if it still fails, manually select the record text and copy.

**Copy button says "Copy Hard-Stop Record"?**
A hard stop constraint was triggered.  The calculated values should not be used.  Follow the guidance in the red banner.  The button copies the record of the refusal, with outputs withheld.

**My number was refused?**
Type a plain decimal with a period as the decimal point and no thousands separators: `1200.5`, not `1,200.5` or `1200,5`.  Check that the value is within the limits named in the error, in the protocol's unit.

**A protocol card is disabled, or says "unverified"?**
Disabled with an integrity message means the protocol no longer matches the hash recorded at build time, and it can't be used.  Contact whoever deploys the app.  "Unverified" means the page isn't served over HTTPS, so the browser couldn't re-check the hash.

**Calculation shows unexpected results?**
Expand the transcript and verify each step.  The transcript shows the exact formulas and values used.  If the protocol itself appears wrong, contact your protocol administrator.

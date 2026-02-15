# Open Sola Dosis — User Guide

A browser-based clinical calculation tool. This guide walks through how to use the application from selecting a protocol through copying your results.

---

## Overview

Open Sola Dosis runs entirely in your browser. It stores **no data** — no patient information, no session history, no user accounts. Every calculation exists only in memory until you close the tab. Results are copied to your clipboard or exported as JSON for pasting into your records system.

The application is protocol-driven: each calculation follows a pre-defined, validated protocol that specifies safety gates, input fields, computation steps, and output constraints. Protocols are compiled into the app at build time and cannot be modified at runtime.

---

## The Four Screens

The application flows through four screens in order:

### 1. Protocol Picker

Select the protocol for your calculation. Each card shows:

- **Name** — the protocol's display name (e.g., "Grape Juice (Oral)")
- **Route** — administration route
- **Description** — brief summary of what the protocol calculates
- **Jurisdiction tags** — where this protocol applies (e.g., "CO" for Colorado)

Click a protocol card to proceed.

### 2. Safety Gates

Before any calculation can happen, you must pass the protocol's safety gates. Gates appear in a fixed order defined by the protocol. Types of gates:

- **Checkbox** — confirm a yes/no condition (e.g., "Recipient is NOT currently experiencing active dragon possession"). Check the box to pass.
- **Attestation** — type an exact phrase to confirm (e.g., type `GRAPE` exactly). This is case-sensitive.
- **Number check** — enter a numeric value that must satisfy a condition (e.g., age must be ≥ 3 years).

Gates marked as **blockers** must all pass before the "Proceed to Calculator" button becomes active. If a blocker gate fails, its fail message will appear and you cannot continue until the condition is met.

Non-blocker gates record your response but do not prevent you from proceeding.

### 3. Calculator

Enter the values required by the protocol:

- **Number/Integer fields** — type a numeric value. If the field supports multiple units (e.g., kg or lb), use the unit dropdown to select your unit. The engine converts to the canonical unit automatically and records the conversion in the transcript.
- **Boolean fields** — check or uncheck.
- **Enum fields** — select from a dropdown.
- **String fields** — type free text.

Field constraints (min, max, required) are validated before calculation. Help text appears below each field when available.

Click **Calculate** to run the computation.

### 4. Results

The result screen shows:

#### Summary

A copy-ready text block containing the protocol name, version, hash, your inputs, and computed outputs. This is what you paste into your records system.

- **Copy Summary** — copies the summary text to your clipboard
- **Export JSON** — downloads the full calculation result as a JSON file

#### Warnings and Hard Stops

- **Warnings** (amber banner) — the calculated value exceeds a caution threshold. The summary can still be copied. Review the warning message and use clinical judgment.
- **Hard stops** (red banner) — the calculated value exceeds a safety maximum. The Copy Summary button is disabled. Do not use the calculated values. Follow the guidance in the hard stop message.

#### Constraint Checks

A list of all constraint checks with pass/fail status:
- ✓ (green) — constraint passed
- ⚠ (amber) — warning fired
- ✗ (red) — hard stop fired

#### Calculation Transcript

Click to expand the full step-by-step transcript showing:
- The formula used at each step
- The actual values substituted in
- The raw computed result
- Any rounding applied (with rounding mode noted)
- Which branch was taken in conditional steps

This transcript is the audit trail. It shows exactly how the output was derived.

#### Navigation

- **New Calculation** — return to the calculator with the same protocol and gates already passed (start a new calculation without re-doing gates)
- **Change Protocol** — return to the protocol picker to select a different protocol

---

## Settings

The settings bar in the top-right corner provides:

- **Theme toggle** — cycles between Light (☀), Dark (☾), and System (◐). System follows your OS preference.
- **Background toggle** — show or hide the decorative background image.
- **Help [?]** — opens this user guide inside the application.

Settings persist across sessions via your browser's local storage. No data is sent anywhere.

---

## Printing

The result screen is print-friendly. Use your browser's print function (Ctrl+P / Cmd+P) to generate a clean printout of:

- Protocol name, version, and hash
- All inputs and outputs
- Constraint check results
- Full transcript

Navigation, buttons, settings, and the background image are automatically hidden when printing.

---

## Understanding the Transcript

The transcript is designed for independent verification. A pharmacist or clinician reading only the transcript should be able to:

1. Identify the exact protocol version (name + SHA-256 hash)
2. See every input value (with unit conversions noted)
3. Trace each computation step (formula → substituted values → result)
4. Verify rounding decisions (mode, precision, and both rounded/unrounded values)
5. Confirm constraint checks (threshold values and pass/fail)

### Rounding

The engine follows USP <1160> principles:
- Intermediate calculations use **full decimal precision** (no rounding between steps)
- Rounding is applied **only** to final output values, and only when the protocol specifies it
- The transcript shows both the unrounded and rounded values

### Unit Conversions

When you enter a value in a non-canonical unit (e.g., pounds when the protocol uses kilograms), the transcript records:
- Your original value and unit
- The conversion factor used
- The converted value in canonical units

---

## Session ID and Timestamps

Every calculation generates:

- **Session ID** — a unique UUID v4 identifier for this specific calculation
- **Timestamp** — ISO 8601 format in your local timezone

These appear in the summary and help correlate a printed/pasted result back to the calculation event.

---

## Data Privacy

- No data leaves your browser
- No cookies, analytics, or telemetry
- No server-side components
- Closing the tab destroys all calculation data
- The only persistent data is your theme/background preference in localStorage

---

## Troubleshooting

**Copy button doesn't work?**
Your browser may block clipboard access on non-HTTPS pages. The app includes a fallback, but if it still fails, manually select the summary text and copy.

**Copy button is disabled?**
A hard stop constraint was triggered. The calculated values should not be used. Follow the guidance in the red banner.

**Calculation shows unexpected results?**
Expand the transcript and verify each step. The transcript shows the exact formulas and values used. If the protocol itself appears wrong, contact your protocol administrator.

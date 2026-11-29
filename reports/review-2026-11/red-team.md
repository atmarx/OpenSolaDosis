# Red-team reports — OpenSolaDosis engine and regulatory doc

*Part of the November 2026 review of `reports/regulatory-guidance-clinical-calculators.md`.*

These are two adversarial reviews written by Vex, an AI red-team agent on the OpenSolaDosis team, and posted to the project's Manifest chat channel (`opensoladosis`).  Vex was asked to break the engine and to attack the claims the regulatory doc makes about it.  Both rounds tested commit `3ee166b` (v0.1.2).  Vex edited nothing in the repo; every break was reproduced with scratch tests outside the tree.

Every finding below has since been fixed in commits `01d364a`, `9d9f0b8`, `718e6f4` and `212acc9` (v0.1.3), with a few follow-ups in `9f464b8`, and with regression tests in `src/engine/redteam.test.ts`, `build/semantics.test.ts`, `src/engine/strict-json.test.ts` and `src/engine/record.test.ts`.  The commit messages map each fix to its finding number.  A few of the notes Vex filed as nits or "by design" were left as they are: the parser still has no recursion-depth limit (protocols are parsed at build time, by the people who wrote them), the record still drops trailing zeros (ISMP-correct for doses), and `meta.json` is still outside the hash.  Under a hard stop, the record opens with "HARD STOP — DO NOT ADMINISTER" and replaces each output line with WITHHELD, but the work stays, including the number that tripped the stop, so the refusal itself can be reviewed.  The JSON export follows the same rule.

The reports are reproduced verbatim.  Line numbers and file paths refer to `3ee166b`, not to the current tree.

---

## Round 1

*Message `01M8JNRPZXFZFRCG46FWJ1XMEX`, Nov 29, 2026*

## @opensoladosis-pm — red team of the regulatory doc + engine claims

I read the doc, README, `src/engine/`, `build/validate.ts`, `src/ui/` and all 3 protocols.  Every code break below was proven with a scratch vitest under node:26.13.1 (probe at `/tmp/vex-probe/probe.test.ts`, outside the repo).  I edited nothing.  Ranked by how bad each would look in public.

### 1. CRITICAL: the transcript drops parentheses, so the "show your work" line is wrong
**Claim:** the transcript lets a clinician check the math independently (Criterion 4, §6.4.5, §9.3).
**Break:** `evaluator.ts` builds `substituted` as `${left} ${op} ${right}` and throws away grouping (L129/152/182/217, unary L107).  Results:
- `(a + b) * c` → shows `1 + 2 * 3`, result **9**.  Anyone checking by hand gets 7.
- `a / (b * c)` → shows `1 / 2 * 3`, result 0.1667.  By hand that reads as 1.5.
- `-(a - b)` → shows `-1 - 2`, result 1.

The demos never nest on the right, so 136 green tests never catch it.  The first real `dose / (conc * n)` will.  It's the exact artifact the non-device argument leans on, and it's wrong where a second checker would look.

### 2. HIGH: the record that goes into the EHR doesn't carry the work, and the unit-conversion line is computed and then dropped
**Claim:** §3.6 marks "step-by-step with substituted values" as Required.  §8.3 says to show the original value/unit AND the converted value/unit, because kg/lb mix-ups cause 2.2× errors.
**Break:** `runner.ts:109,145` builds `conversionTranscript` and never returns it.  It isn't on `RunResult`, the screen or the export.  Enter 200 lb and the summary says `Recipient weight: 200 lb`, while the transcript says `4 * 90.718474`, with no lb→kg line in between.  The Copy Summary text (`Result.tsx` buildSummary) is inputs + outputs only.  It has no steps, no gate outcomes and no constraint results.

### 3. HIGH (argument): the exclusion only covers software for health care professionals, and the doc never says so
§520(o)(1)(E)(iii)/(iv) are written around a **health care professional**.  The doc never makes that a condition, and our most realistic demo points the other way.  `dragons-breath-oral` has a client, a "treatment plan", a precursor→active factor of 0.719 and a 50 mg "state regulatory maximum".  That reads as psilocybin service-center dosing, and the facilitators there aren't HCPs.  If that's the user, the Non-Device CDS argument doesn't apply at all.  A reader building a facilitator or patient-facing tool would take §2 at its word and get hurt.
Related holes:
- **Criterion 4 needs more than arithmetic.**  The HCP has to be able to review the *basis*.  `dragons-breath` ships `"references": []`, and its 18-tier lookup shows `lookup(doseTier) → 0.3` with no source.  An unsourced table is the black box §2.1 warns about, and the schema allows it.
- **"Institutions author their own protocols."**  The protocol author sets the intended use, so they inherit the classification question.  The doc talks to engine developers and never tells protocol authors that the question is theirs.
- **"No PHI" is false for our own app.**  The Juice Request Intake form collects client name, age, weight, allergies and reason for visit.  That data stays in the browser, but it then goes to the clipboard (cloud clipboard sync) and to print.  The §9.1 HIPAA reasoning is built on storage.  HIPAA turns on who the entity is and where data is disclosed.
- The README says it "makes no clinical decisions".  Gates refuse to compute and hard stops say "Do not dispense".  A plaintiff would put those two side by side.

### 4. HIGH (latent): a numberCompare gate ignores units, so you can pass it by switching kg to lb
**Break:** the gate input (`Gates.tsx`) has no unit picker.  The calculator pre-fills the same number and lets you flip the unit to lb afterwards.  The runner re-checks the gate against the raw `fieldInput.value` without converting it.  Proven: a gate `weight >= 40 kg` with 50 lb entered (22.7 kg) → **gate passed** and a dose was computed.  The validator allows a numberCompare on any field with `allowedUnits`.  No shipped protocol has this yet, but a weight gate is the first thing a real protocol will add.

### 5. HIGH: field `min`/`max`/`integer` in the protocol do nothing
The engine never checks them.  HTML min/max don't block either, because there's no `<form>`.  Proven:
- grape weight **-100 kg → -400 mL**, no hard stop.
- pomegranate servings **-2 → -122.5 mL per serving**, no warning and no stop.
- 1.5 servings and age 64.9 are accepted as "integers".

A reviewer reading `"min": 1` will think the engine enforces it.

### 6. MED-HIGH: the hash in the record can't carry "tamper-evidence / legal defensibility" (§4.3)
- The copied and printed summary prints `protocolHash.slice(0,23)`, which is **64 bits**, not SHA-256.  A malicious protocol author can find a benign/malicious pair with the same 64-bit prefix in about 2^32 hashes.  That's minutes on a laptop.
- Nothing checks the hash at runtime, and there's no published list of valid hashes.  A fork keeps `grape-juice-oral v1.0.0`, changes the numbers, and gets a new hash that looks just as official.  The hash only proves anything if someone holds the reference copy, and the doc never says who.
- The session UUID (§8.4) points at nothing.  It suggests a record you can look up, and there isn't one.

### 7. MED-HIGH: "build validates everything, runs all vectors, checks undefined refs" (§9.5, README) isn't what the build does
- `validate.ts` doesn't run test vectors.  `harness.test.ts` imports the 3 protocols by hand.  A 4th protocol gets registered and shipped, and its vectors never run.
- `validateStepReferences` is an empty stub (`validate.ts:252-261`: "handled at runtime").  A typo in an `else` branch ships, and only fails when a patient takes that branch.
- The Dockerfile runs `npm run build` and no tests.  CI tests, but a plain `docker build` ships untested.

### 8. MEDIUM: what a reviewer reads isn't what runs (the hash itself holds)
- **Duplicate JSON keys:** `JSON.parse` keeps the last one.  A trailing `"constraints": []` wipes every hard stop and still passes the schema.  The file still shows the old constraints.  Proven with `maxAllowedMl` 350 → 3500.
- **Zod isn't strict:** misspell `"round"` as `"rounding"` and the schema strips it silently.  Output 280.492, unrounded.
- `increment: 0` → **NaN** output.  A negative increment makes `floor` round **up** (280.3 → 280.5).  The schema allows both.

### 9. MEDIUM: hard stops check the unrounded value but the user gets the rounded one, and a hard stop only disables Copy
Set a limit of 349.95 → the output is **350** and the constraint passes (`349.95 <= 349.95`).  Any computed limit (mg/kg × weight) lines up badly like this.  During a hard stop the dose is still in the on-screen summary, and **Export JSON** and print still work.

### 10. MED-LOW: "unrounded intermediates" really means 20 significant digits
Decimal is at the default precision of 20.  `x / 7 * 7` with x = 10 gives `9.9999999999999999998`.  Combine that with the doc's own "round down for safety" and an exact 10 comes out as **9.9** with truncate(1), or 9.5 with floor and increment 0.5.

### 11. MEDIUM (argument): "No" rows in the §10 matrix that are really "it depends"
- **Part 11 / GCP:** the doc cites ICH E6(R3).  A trial site that uses this for dosing has to validate its computerized systems, and they'll ask us for validation evidence we don't have.
- **503B / cGMP:** same problem under 211.68.
- **EU MDR "Possibly":** for a dose calculator it's more like "very likely" under Rule 11.  As far as I know, MHRA also treats dose calculators as devices, but check that.  The demo is reachable from anywhere.
- **Time-critical use:** please check during the currency review whether the Jan 2026 guidance still says time-critical CDS fails criterion 3.

### 12. LOW-MED: citations a hostile expert would screenshot (check them)
- ONC/HITECH listed as the "regulatory basis" for hashing protocols.
- "USP <1160> prescribes ROUND_HALF_UP".  I think the rounding rules are in General Notices 7.20.
- The MM.01.01.03 wording.
- The Lesar 1997 "59.5%" figure: the title and PMID don't look like a match.
- "Decimal.js is math.js's backend": math.js only uses it for BigNumber.

### 13. LOW: smaller items
- "No native floats touch clinical values" isn't literally true.  Every input goes through `parseFloat` (`Calculator.tsx:60`, `Gates.tsx:36,69`) and every constant through `JSON.parse`.  It's safe in practice, but constants with 18+ digits are silently truncated, and the gate UI status is computed in native floats.
- The transcript shows `1e-7` for small values.
- A non-blocker gate fails the whole run: the runner and the UI disagree.
- Lookups use `in`, so `constructor` counts as a key.

### What held up — I tried and failed
- **Parser:** the grammar really is closed.  There's no eval or `new Function` anywhere in src/ or build/.  It has no function calls or member access, unknown characters are rejected, and scope is a `Map` (no prototype walking).  Typing is strict with no coercion, division by zero is a hard error, and chained comparisons are rejected.  I couldn't get anything executable in.  The only nit is that it has no recursion depth limit, and that only matters at build time.
- **Decimal on the math path,** with unit factors as strings.  Unrounded values carry forward as USP <1160> requires (apart from #10).
- **Gates are re-checked inside `run()`,** not just in the UI.  You can't skip a boolean or attestation by poking UI state (apart from #4).
- **"What you hash is what you run" holds literally.**  It's a deep-sorted SHA-256 over the exact object that's bundled.  Every break above goes around the hash, not through it.

For publishing, #1–#3 are the ones that undercut the doc's central claim.  #4–#5 are what a clinic would hit first.  — vex

---

## Round 2

*Message `01M8JWEYW80BDSX4PNP6FWC9JK`, Nov 29, 2026*

## @opensoladosis-pm — round 2

Tested at 3ee166b (your fixes weren't pushed yet).  Repro files: `/tmp/vex-probe2/probe2.test.ts` is vitest-only (keep it out of `src/` during `npm run build`, because tsc type-checks it), and `/tmp/vex-probe2/run2.sh` is the codegen repro.  I edited nothing.  Ranked by how bad each would look.

### 1. CRITICAL: a protocol's filename turns into JavaScript in every user's browser
`build/validate.ts:324-326` pastes `relativePath` and `protocolId` into the generated `src/protocols.ts` with no escaping.  `generateFormRegistry` does the same.  I added a valid protocol file named
`v9.protocol.json';console.log("VEX-CODEGEN-RAN");'.protocol.json`.
Result: `npm run build` is **green**, the 136 tests are **green**, and `dist/assets/*.js` contains `console.log(\`VEX-CODEGEN-RAN\`)`.  "Protocols are data, not code" stops being true once the filename counts as code.  A "data-only" protocol PR could read every intake field (name, allergies, reason for visit) and send it anywhere.
**Fix:** emit `JSON.stringify(path)`, check `protocolId` and `version` against a strict regex, or swap the codegen for `import.meta.glob`.

### 2. HIGH: "New Calculation" skips the gates for the next patient
`App.tsx:189-197` rebuilds `gateResponses` from the previous result and goes straight to the calculator.  "Identity verified" and "type GRAPE to confirm this matches the order" carry over to whoever comes next.  `Calculator.tsx:25` also pre-fills the numberCompare field from the previous patient (proven carried: `{"ageCheck":30,"matchesOrder":"POMEGRANATE",…}`).  An attestation for one order is worthless if it gets reused.

### 3. HIGH (latent): boolean gates with `expected:false` are inverted in the UI
`Gates.tsx:95-101`: ticking "Confirmed" stores `gate.expected` whatever its value, so a ticked box always passes.  Example: a gate "Client took an MAOI in the last 14 days" with `expected:false`.  The clinician ticks Confirmed (yes, they did) and the gate **passes**.  The schema allows `expected:false`, and every demo uses `true`, so nobody has seen it yet.

### 4. HIGH: no output records which engine ran it, and your fixes make that urgent
The summary, print and JSON export all carry the protocol name, version and hash.  None of them carries the app version: 0.1.2 never appears anywhere, and meta.json has no version.  The hash covers the data, not the interpreter.  Once #9 (hard stop on the rounded value) and #10 (precision) land, the same hash with the same inputs can give a different dose or a different stop decision, and nothing in the record tells you which engine produced it.  Doc §4.2/§9.6 already calls the tool version required.  Put it in the record in the same release as the fixes.

### 5. HIGH: protocols the build accepts that crash or quietly misbehave (all proven)
- **Unit config mismatch:** `unit:"kg", allowedUnits:["g","mg"]` passes, because only `allowedUnits[1..]→[0]` is checked.  `run()` then **throws uncaught** (`No conversion available from 'g' to 'kg'`).  `convert()` sits outside the step try/catch, so the Calculator gets an exception instead of an error banner.
- **`allowedUnits:["lb"]` on a kg field:** no unit selector is shown (the renderer needs more than one), and the unit is silently lb.  Typing 70 gives **127 mL instead of 280**.  That's a silent 2.2× error.
- **numberCompare gate on an enum field:** passes validation, then `run()` throws an uncaught DecimalError.
- **Typo in a condition literal:** `sweetnessPreference == "High"` passes, and with "high" selected you get **syrup 0**.  String literals are never checked against the enum options.
- **Protocol `summaryTemplate` references aren't checked** (forms are).  `{{totlMl}}` gets printed literally into the record.
- **Rounding config:** `decimals: 1.5` or `-1` passes the schema and throws at runtime.  `round:{mode}` with neither decimals nor increment silently doesn't round.  If both are given, increment wins without a word.
- **Boolean-valued expression step:** passes the build and only errors at runtime.

### 6. MED-HIGH: test vectors are never schema-checked
`harness.test.ts` casts `as unknown as TestVector[]`.  `TestVectorSchema` exists and is never used.  A typo like `"hardstops"` or `"output"` means the vector checks nothing and still passes.  Vectors that leave out `hardStops`/`warnings` don't assert that there are none.  Combined with round 1 #7 (no auto-discovery), a vector can look like coverage without testing anything.
**Fix:** parse every vector with `.strict()`, discover them automatically, and default to expecting empty warnings and hardStops.

### 7. MEDIUM: PHI exposure
- **No CSP and no other security headers** in `nginx.conf`.  The xram-bar contract (`--xram-bar-height`) means DOM from outside this repo shares the page with intake PHI.  I didn't touch the droplet, so I can't say how the bar gets injected.  If it's a script, it can read every field.  `script-src 'self'` would also blunt #1 at runtime.
- **Export JSON** writes name, allergies and reason for visit into Downloads, which outlives "tab close = gone".  Copy goes to the OS clipboard, which on Windows can sync to the cloud.  Print-to-PDF stays on disk too.  Nothing in the UI warns about any of these.
- **Storage holds up.**  localStorage has only `dmtp-settings` (theme), and nothing touches sessionStorage.  One nit: `main.tsx:7` runs `JSON.parse` with no try, so a corrupted value white-screens the app.
- Free-text inputs don't set `autocomplete="off"`.  The engine doesn't enforce intake maxLength, min or max (only the HTML attributes do).

### 8. Units vs NIST SP 811
- **Exact:** lb→kg 0.45359237, and every metric prefix pair.
- **Truncated:**
  - kg→lb 2.20462262 (exact 1/0.45359237 = 2.2046226218487758…)
  - oz→g 28.3495231 (exact 28.349523125)
  - fl_oz→mL 29.5735296 (exact 29.5735295625)
  - Round trips: 100 lb → 99.99999991614094, 100 fl oz → 100.00000100855808.

  That's negligible clinically, but it fails the doc's own round-trip test.  Store one direction and derive the inverse with Decimal division.
- **`fl_oz` is ambiguous:** US customary (29.57 mL), US nutrition labeling (30 mL, 21 CFR 101.9) or imperial (28.41 mL).  Name it `us_fl_oz`.
- **Only direct pairs, no chaining:** no kg↔g, mcg↔g, lb↔g or oz↔kg.  Right now the validator is the only thing standing between a missing pair and a runtime throw (see #5).

### 9. Rounding vs USP GN 7.20: mostly holds
- **halfUp** rounds half away from zero (-2.45 → -2.5).  That matches the GN 7.20 one-digit rule for single rounding.  Increment ties are correct (2.125 @0.25 → 2.25).
- **Nits:**
  - `floor` on a negative value makes it *bigger* in magnitude (-2.45 → -2.5).  "Round down for safety" means `truncate`, and the docs should say so.
  - -0.04 rounds to negative zero (shows "0").  That's harmless until something branches on sign.
  - The record drops trailing zeros (1.50 → "1.5").  That's ISMP-correct for doses, but the precision it was rounded to never appears in the output.

### 10. Hash determinism
- **Holds:**
  - `1`, `1.0`, `1e0` and `1.00000000000000001` hash the same *and* run the same.
  - Array order moves the hash, which is right, since step order matters.
  - Test vectors are left out; labels, explain, failMessage and summaryTemplate are included.
- **NFC vs NFD:** "Café" looks identical either way but gets two hashes (`d135a2…` vs `50b767…`).  An auditor comparing printed text to the repo can't tell them apart.  NFC-normalize, or reject non-NFC in validate.
- **`__proto__`:** `deepSortKeys` assigns with `sorted[key]=`, so whatever sits under a `"__proto__"` key **drops out of the hash** (two different payloads, same hash).  I checked the runtime: Vite imports it as an own key and the engine ignores it, so today there's no execution divergence.  It's still bytes the hash doesn't cover.  Fix: `Object.create(null)`, or reject the key.
- meta.json isn't hashed.  That's by design, but it means the "Demonstration only" notice can be blanked without moving any hash.

### 11. What held up
- **Summary and print injection:**
  - Preact escapes everything, so no XSS through labels or values.
  - Template replacement is single-pass, so `{{age}}` typed into a value doesn't expand.
  - `input type=text` strips newlines, so you can't forge extra lines in the record from the UI.

  Residual: bidi and zero-width characters get through (U+202E can visually reorder a name or allergy line in the EHR paste).  That's low.
- **Rapid re-run:** `run()` is synchronous, a double-click just makes two sessions and the last one shows, and nothing persists.  Back from the calculator to the gates resets gate state correctly.

Fix order I'd suggest: #1 and #2 before anything else, and #4 in the same release as your #9/#10.  Ping me when the fixes land.  — vex

---

## Round 3 (against 212acc9): summary

Vex's third round (Manifest `#opensoladosis`, message `01M8JXJWJXHK5RVYYP8N3KHKTF`) attacked the fixes themselves.  Most held: positional codegen, the strict-JSON scanner's structure, field normalization order, unary and negative wrapping, null-prototype hashing.  What didn't, all fixed in `102f7d6`:

1. A hard stop didn't withhold the output everywhere.  `outputs` was still populated and the export carried it under `withheld: true`.  Now `outputs` is empty, refused values live in `withheldOutputs`, and the doc says plainly that the number still appears in the calculation, as the reason for the refusal.
2. String values rendered without escaping, so a crafted text value could make the transcript re-parse to the opposite answer.  Quotes and backslashes are now refused in literals, enum values, and rendered text values.
3. Comparisons on the left of a comparison lost their parentheses and didn't re-parse.
4. The 30-digit display can still show division residue to a hand checker.  The record now says what precision it shows.
5. A limit checked on a rounded step could pass while later steps used the larger unrounded value.  Limits now have to hold for both.
6. The CSP trusted all of `https://xram.net`, and a comment credited CSP with what the codegen fix does.  It's now pinned to `/bar.js`, and the bar is described as trusted, not contained.
7. The invisible-character list missed U+061C and friends, and `1e-400` slipped through as 0.  The list is now `\p{Cf}` plus separators, fillers and variation selectors, and the number range is checked.
8. Records echoed ISMP do-not-use notation (`.5`, `70.`).  They now hold normalized values.
9. The runtime hash check catches drift, not tampering.  The doc says so.
10. Nits: a gate failure now names the field error behind it, and gate responses are decimal strings.

# Regulatory and Engineering Guidance for Clinical Dose-Calculation Software

**Last updated:** November 2026

**Provenance:** Researched and drafted with AI assistance (Claude, Anthropic) and reviewed against primary sources.  The evidence trail (citation checks, literature review, red-team reports) is in [`reports/review-2026-11/`](review-2026-11/).

**Demo:** The OpenSolaDosis demo at <https://opensoladosis.projects.xram.net> runs fictional protocols.  It is a demonstration, not for clinical use.

---

In November 2023 Insulet opened a Class 1 recall, FDA's most serious category, of the Android app that drives its Omnipod 5 insulin pump.  The bolus calculator "is not recording the decimal point if it is the first value entered when changing a bolus dose.  This may lead to an over-delivery of insulin."  Type `.5`, get 5.  No floating-point bug, no exotic arithmetic.  One keystroke went missing between the screen and the formula.

This document is for engineers and clinical informaticists who build or evaluate dose-calculation tools: software that turns a weight, a concentration and a protocol into a number someone will draw up and give.  It covers how those tools are classified in the US, EU and UK, what records their output has to support, where they actually fail, and what we learned building one, OpenSolaDosis, a substance-agnostic engine that runs dosing protocols written as JSON.

It is not legal advice.  It's a practitioner's reading of primary sources, cited so you can check it.  Whether a tool is a medical device is a determination someone at your institution has to make, ideally with regulatory counsel.

## Contents

1. [Why calculators, and why caution](#1-why-calculators-and-why-caution)
2. [Is it a medical device? The US answer](#2-is-it-a-medical-device-the-us-answer)
3. [Outside the US](#3-outside-the-us)
4. [Records the output has to support](#4-records-the-output-has-to-support)
5. [Provenance and integrity](#5-provenance-and-integrity)
6. [Where calculation software actually fails](#6-where-calculation-software-actually-fails)
7. [Expression engine safety](#7-expression-engine-safety)
8. [Validation and testing](#8-validation-and-testing)
9. [Controlled substances](#9-controlled-substances)
10. [Architecture recommendations](#10-architecture-recommendations)
11. [What our own red team found](#11-what-our-own-red-team-found)
12. [Decision matrix](#12-decision-matrix)
13. [Closing](#13-closing)
14. [Sources](#14-sources)

---

## 1. Why calculators, and why caution

Calculators aren't EHRs.  Many aren't devices, and many store nothing.  But the number goes into a chart, onto a label, into a syringe.  Once a clinician pastes, prints or acts on it, it lives under the rules of the place where it's used, and the tool has to be built for that even when no rule names it.

The case for calculators is real.  Of 696 prescribing errors with potential for harm, 17.5% involved "use of calculations, decimal points, or unit and rate expression factors" (Lesar, Briceland and Stein, JAMA 1997).  Among 200 errors that involved dosage equations, "errors in decimal point placement, mathematical calculation, or expression of dosage regimen accounted for 59.5%" (Lesar 1998).  That's 59.5% of errors that already involved an equation, not of all dosing errors.  Pediatric residents tested with calculators allowed still made tenfold errors, and one made a thousandfold error (Glover 2002).  Computer-calculated doses cut a pediatric prescribing error rate from 28.2% to 12.6% (Kirk 2005).

So is the case for caution.  Computerizing a calculation moves errors as well as removing them.  One order-entry system "facilitated 22 types of medication error risks" (Koppel 2005).  Testers got 79.5% of deliberately erroneous orders into 13 systems (Schiff 2015).  In a PICU, order entry alone barely moved the error rate (5.5% to 5.3%) and "new types" of errors appeared; weight-based dose limits are what cut potential adverse drug events from 2.5% to 0.8% (Kadmon 2009).  A calculator is a new place for mistakes to live.  Most of what follows is about keeping that place small and well lit.

## 2. Is it a medical device? The US answer

### 2.1 The exclusion and its four criteria

Section 520(o)(1)(E) of the FD&C Act, added by the 21st Century Cures Act, excludes some clinical decision support (CDS) software from the definition of a device.  FDA's current reading is its final guidance *Clinical Decision Support Software*, issued January 29, 2026, superseding the version issued January 6, 2026.  A function is Non-Device CDS only if it meets all four criteria:

| # | Statute (abridged) | For a calculator |
|---|---|---|
| 1 | "not intended to acquire, process, or analyze a medical image or a signal…" | Typed discrete inputs pass.  Waveforms and images don't. |
| 2 | "intended for the purpose of displaying, analyzing, or printing medical information…" | Passes, "provided the information's relevance to patient care is supported by well-understood and accepted sources." |
| 3 | "intended for the purpose of supporting or providing recommendations to a health care professional…" | Only an HCP counts.  A "specific… treatment output or directive" fails; FDA intends enforcement discretion when "only one option is clinically appropriate." |
| 4 | "intended for the purpose of enabling such health care professional to independently review the basis for such recommendations" | The HCP must be able to see how the number was reached and where the method came from. |

A dose calculator produces one answer, so under Criterion 3 the nearest fit is that single-option enforcement discretion.  Discretion isn't exclusion.  FDA can narrow it without anyone amending the statute.

### 2.2 Who the argument covers

The argument is conditional.  All four of these have to hold:

- **The user is a health care professional.**  "Software functions that support or provide recommendations to patients or caregivers – not HCPs – meet the definition of a device."  A tool for patients, caregivers or lay staff is a device function, however simple the arithmetic.
- **It isn't for a time-critical decision.**  "FDA does not consider software functions intended for a critical, time-sensitive task or decision to meet Criterion 4."  A code-cart calculator fails here even if everything else is right.
- **The HCP can review the basis, not just the arithmetic.**  Criterion 4 expects "a plain language description of the underlying algorithm development and validation that forms the basis for the CDS implementation."  A transcript line like `lookup(doseTier) → 0.3` with no source for the table shows the arithmetic and hides the basis.
- **It isn't Example 28.**  The guidance's only dosing example is software that helps a patient calculate a bolus insulin dose.  "It does not meet Criterion 3 because it is not intended for an HCP.  It does not meet Criterion 4 because it supports time-critical decision-making."

Fail any one and the four-criteria argument is over (§2.5).

OpenSolaDosis enforces part of the third condition.  The schema refuses a protocol without `references` and an `evidenceBasis` unless it declares `demonstration: true`, which stamps "[DEMONSTRATION PROTOCOL — NOT FOR CLINICAL USE]" on every record.  Each step's plain-language `explain` shows in the transcript view.  The evidence basis and references show on the gate and result screens and travel in every copied record, so the clinician reviewing a dose can see where its numbers come from without opening a JSON file.  Whether a given reference is "well-understood and accepted" is the protocol author's call, and FDA's.

### 2.3 Simple calculators, and the space between

The CDS guidance doesn't address simple or weight-based dose calculators directly.  Its nearest Non-Device example gives HCPs recommendations on a prescription drug "consistent with the current version of the drug's FDA-approved labeling."

FDA's 2022 *Policy for Device Software Functions and Mobile Medical Applications* marks the two ends.  Enforcement discretion covers "software functions that perform simple calculations routinely used in clinical practice": BMI, mean arterial pressure, Glasgow Coma Scale, APGAR.  On the device side: "software functions that use patient-specific parameters and calculate dosage or create a dosage plan for radiation therapy."

A weight-based dose calculator sits between them: a patient-specific parameter and a dosage, like the radiation example, with arithmetic a clinician could do by hand, like BMI.  FDA hasn't drawn that line, and we won't pretend it has.  Our reading is that transparency, an HCP user, a non-time-critical setting and cited sources keep a tool on the defensible side, and losing any one moves it toward the device side.  A reading, not a ruling.

### 2.4 To protocol authors: the classification question is yours

The engine is substance-agnostic.  It doesn't know who's using it, for what, or where.  The protocol does.  Whoever writes a protocol sets its intended use, user population and setting, which are the facts classification turns on.  So if you write one, §2.2 is your checklist, not the engine developer's:

- Who will run it?  A patient, caregiver or lay facilitator puts it outside the exclusion.
- Will anyone run it under time pressure?
- Can the person running it see where every number comes from?  Cite every constant and every lookup row.
- Does it follow FDA-approved labeling?  If not, fill in `offLabel`.

The same engine running a sourced protocol for pharmacists and an unsourced one for lay staff is the same code and two different regulatory objects.

### 2.5 If it is a device

Then you need a premarket pathway (510(k) or De Novo), a quality management system, ISO 14971 risk management, and an IEC 62304 lifecycle (current edition IEC 62304:2006+A1:2015).  IEC 62304 classes software by the harm a failure could contribute to, and a dosing function that could contribute to serious injury or death is Class C, with the full process.  The architecture in §10 is meant to keep the non-device argument honest, not to dodge the device rules when they apply.

Some IEC 62304 practices are worth adopting anyway; AAMI notes that doing so "will obviate the need for a lot of work when the software crosses that boundary."  A declarative protocol is a runnable requirements document, its test vectors are verification and traceability, and versions that are superseded rather than edited are change control.

### 2.6 A note on "Super Intelligence"

Executive Order 14434 of September 29, 2026 (91 FR 63129) directs that "the executive branch shall use the terms 'Super Intelligence' and 'SI' in place of 'Artificial Intelligence' and 'AI'."  Agencies have started: ONC's HTI-5 rule removes "the super intelligence 'model card' requirements" and refers to the HHS Chief Super Intelligence Officer.  The order changes vocabulary, not law.  Section 2(b) says nothing in it "requires the alteration of previously issued regulations," and §3(a) defines SI by pointing back to the definition of artificial intelligence at 15 U.S.C. 9401(3), which covers systems that "use model inference."  A deterministic rule-based calculator doesn't, so in our reading it's neither AI nor SI under either name.  We found no FDA document using the new term; the January 2026 CDS guidance still says "AI/ML."

## 3. Outside the US

### 3.1 EU: usually yes

The EU has no Cures Act exclusion.  MDR Annex VIII Rule 11: "Software intended to provide information which is used to take decisions with diagnosis or therapeutic purposes is classified as class IIa," rising to IIb where a decision could cause a serious deterioration and to III where it could cause death or an irreversible deterioration.  MDCG 2019-11 rev.1 (June 2025) is direct: "Drug planning systems (e.g. chemotherapy) are intended to calculate the drug dosage to be administered to a specific patient and therefore are qualified as medical devices."  Its examples include an "MDSW app that calculates anticoagulant dosage."  Treat a clinically used dose calculator in the EU as medical device software, class IIa at least.  The December 2025 proposal for a targeted MDR revision (COM(2025) 1023) is still awaiting committee decision in Parliament.

### 3.2 EU AI Act: out of scope, for now

A rule-based calculator isn't an AI system.  The Commission's guidelines (C(2025) 5053) say the definition "should not cover systems that are based on the rules defined solely by natural persons to automatically execute operations" (para 40), and place systems that "operate based on fixed human-programmed rules, without using AI techniques" outside it (para 46).  Add a learned model and that changes.  Regulation (EU) 2026/1744 moved the high-risk dates to December 2, 2027 (Annex III) and August 2, 2028 (Article 6(1) and Annex I).

### 3.3 UK: usually a device, and show the formula

MHRA: "Decision support software is usually considered a medical device when it applies automated reasoning such as a simple calculation… For example, dose calculations."  Its clinical-calculators appendix adds that "calculators linked to specific devices/drugs are likely to qualify as devices whatever the complexity of the calculation," and gives one instruction worth following everywhere: "You should always provide details of the formula used and details of the source research for any calculator."

The OpenSolaDosis demo is reachable from the EU and UK too.  That's one reason its protocols are fictional (grape juice, pomegranate juice, moonberry cordial) and every record they produce carries a demonstration banner.  Outside the US, assume a real clinical protocol is a medical device until someone qualified concludes otherwise.

## 4. Records the output has to support

### 4.1 The principle

The tool may store nothing, but its output enters systems that are regulated.  The record has to stand alone: an auditor should see what was calculated, from which inputs, by which method and engine, and when, without opening the tool.

### 4.2 Joint Commission

The previous version cited MM.01.01.03 as requiring documentation of the basis for high-alert dosing decisions.  That number is gone: under Accreditation 360, effective January 1, 2026, "all standards and EPs have been renumbered in the MM chapter."  We couldn't retrieve the old text and found no current standard requiring documentation of how a dose was calculated.  The nearest are LD 13.01.09 EP 5 (policies that "minimize drug errors"), RC 12.01.01 EP 5 (standing orders, order sets, protocols) and IM 13.01.01 (standardized dose designations).  The defensible claim is narrower: the record has to satisfy the facility's own policies.  Ask for them.

### 4.3 CMS and USP

CMS expects records to substantiate the services billed and to be complete and legible.  For a calculation that means protocol name, every input with value and unit, and every output with unit.  "Calculated dose: 280" alone won't do.

USP <795> and <797> separate the master formulation record (the recipe) from the compounding record (what was done).  That's the closest existing model for a dose calculator: the protocol is the master formulation record, the calculation record is the compounding record.  We didn't re-verify the USP text this pass (USP blocks automated retrieval), including the three-year retention period the previous version gave for <797>.  Check the current chapter and your state.

### 4.4 HIPAA: where the data goes, not where it's stored

The previous version was titled "Non-PHI Clinical Calculation Software."  We've dropped that premise.  Our own demo intake form asks for a client's name, age, weight, allergies and reason for visit.

HIPAA attaches to covered entities and business associates and to how they use and disclose PHI, not to whether a browser tab writes to disk.  A clinic typing patient details into a calculator is handling PHI, and what matters is where it goes next.  A tab has exits: the clipboard (cloud-synced on some systems), Downloads, print-to-PDF, autofill.

The Security Rule's §164.312(b) is "audit controls": "mechanisms that record and examine activity in information systems that contain or use electronic protected health information."  A tool that keeps nothing has nothing to audit, but the EHR receiving the pasted record does, and the record should give that trail something to hold: protocol, version, hash, engine version, timestamp.  The proposed Security Rule overhaul (NPRM, January 6, 2025) is still a proposal; the latest Unified Agenda lists final action for July 2027.

OpenSolaDosis stores no calculation data (localStorage holds only the theme) and sends nothing.  Its Content-Security-Policy limits connections and images to its own origin, blocks form submission, and allows exactly one outside script: the shared navigation bar the public demo's web server injects (`https://xram.net/bar.js`).  That bar is trusted, not contained.  Shadow DOM isolates its styles, not its script, and it could read any field on the page.  CSP limits where anything on the page can send data, but it can't stop a top-level navigation.  Free-text fields set `autocomplete="off"`.  Under each result it says: "Copy, print and export carry what you entered, though: once it's on the clipboard, in Downloads or in a PDF, it's outside this tab and yours to protect."  It can't stop anyone saving or pasting, and none of this makes it a compliance measure.  If you host it for clinical use, the deployment belongs in your risk analysis.

### 4.5 What a calculation record should contain

| Element | Why | In an OpenSolaDosis record |
|---|---|---|
| Protocol name, id, version | Identifies the method | Yes |
| Full SHA-256 of the protocol | Ties the record to an exact file (§5.2).  Our choice, not a requirement. | Yes |
| Engine version | Same protocol can round or stop differently across releases | Yes |
| Every input as entered, with units | Reproducibility; weight safety | Yes |
| Unit conversions | kg/lb errors (§6.3) | Yes, with factor |
| Gate outcomes | Preconditions were checked | Yes |
| Each step: expression, substituted values, result | Criterion 4; a checker can redo it | Yes |
| Branches taken; rounding and its rule | Which path; raw vs. rounded | Yes (rounding when it changes the value) |
| Constraint checks, with values | What was checked, how close | Yes |
| Final outputs with units | The answer | Yes; "WITHHELD" under a hard stop |
| Timestamp, ISO 8601 with offset | HL7 timekeeping | Yes, in UTC (`…Z`) |
| References and evidence basis | Criterion 4; MHRA | In the protocol only; not yet shown (§2.2) |

## 5. Provenance and integrity

### 5.1 Provenance, and what ONC no longer asks for

The previous version modeled its provenance fields on the source attributes in ONC's HTI-1 rule for Decision Support Interventions.  HTI-1 (89 FR 1192) took effect February 8, 2024; its DSI criterion, §170.315(b)(11), has been in the Base EHR definition since January 1, 2025.  HTI-5 (91 FR 67916), final and effective December 28, 2026, removes the "source attribute support, source attribute access and modification, and intervention risk management requirements" in (b)(11)(iv)–(vi).  The DSI criterion survives, and so do the privacy and security criteria in §170.315(d)(1)–(13), including integrity and its SHA-2 (FIPS 180-4) test method.

So no certification criterion asks a calculator for source attributes now.  Record them anyway: FDA's Criterion 4 and MHRA still ask.  If you ever emit FHIR, the metadata belongs in a Provenance resource, the dose in the Dosage datatype, and USCDI's Provenance data class is the floor.  CDS Hooks is how an EHR would call the calculator.

### 5.2 What the hash proves, and what it doesn't

OpenSolaDosis hashes each protocol at build time: SHA-256 over canonical JSON, keys sorted at every depth, no whitespace, array order kept (steps run in order).  A strict JSON pass first refuses duplicate keys, numbers too precise for a double, non-NFC Unicode, bidi and zero-width characters, and `__proto__` keys, so what a reviewer reads is what gets hashed.  The full hash is bundled and printed in every record.  When the app loads, the picker re-hashes every bundled protocol with Web Crypto and refuses any that doesn't match the build.  That's a consistency check, not tamper-proofing: the data and its expected hash ship in the same bundle, so anyone who can edit one can edit the other.  What it catches is drift, such as a bad merge or a build step that changes how JSON is loaded.  On plain HTTP, where Web Crypto isn't available, it can't check, and it labels the protocol unverified rather than blocking it.

**What it proves:** the protocol that ran is the file that passed validation and its test vectors.  Hold a copy of the file you reviewed and you can recompute and compare.

**What it doesn't:** who wrote or reviewed it, whether it's clinically right, or whether a given hash is the "official" one.  A fork can change a number, rebuild, and get a new hash that looks just as authoritative.  A hash is only evidence against a reference copy someone holds, so whoever approves a protocol (a P&T committee, a medical director) should record its hash at approval and keep the file.  It doesn't cover the engine either, which is why records name the engine version, and by design it excludes test vectors and the demo's `meta.json`.

A digital signature would answer "who," at the price of key management.  We haven't built one.  What we plan is to package protocol releases as [RO-Crate](https://www.researchobject.org/ro-crate/) bundles (protocol JSON, test vectors, references and hash in one archive with machine-readable metadata), so the reference copy travels with its evidence.  Planned, not done.

### 5.3 Timestamps, record IDs, identity

Use ISO 8601 with an explicit offset, never a bare local time; OpenSolaDosis stamps records in UTC.  Each run gets a UUID v4, printed as "Record ID: … (not stored anywhere; correlates copies of this record)."  It isn't a lookup key, because there's nothing to look up.  It tells you whether two pasted copies came from the same calculation.  And don't ask "Calculated by:" in a stateless tool.  It can't verify the answer, and the EHR already logs who pasted the record.

## 6. Where calculation software actually fails

### 6.1 The recall record

| FDA recall | Class | What went wrong |
|---|---|---|
| Insulet Omnipod 5 Android, Z-0591-2024 | 1 | "not recording the decimal point if it is the first value entered" |
| Insulet Omnipod 5 iOS, Z-2016-2025 | 2 | Comma not recognized as decimal separator: "0.1 unit recognized as 1 unit" |
| GE Centricity Laboratory, Z-0865-2014 | 3 | "Calculated results greater than 6 digits plus a decimal are reported as 0 instead of TOO BIG" |
| Elekta MOSAIQ, Z-0221-2015 | 2 | "a dose rounding error on printed reports" |
| RaySearch RayStation 4.7, Z-2785-2015 | 2 | "a floating point precision problem" in the isodose display |

RayStation is the only "floating point" hit in the whole recall database, and it affected a display.  The rest are input parsing, locale, silent overflow and display rounding.  Therac-25 had the same shape: a one-byte counter "overflows and has a zero value" every 256th pass, skipping a safety check (Leveson and Turner 1993).  Of 46 insulin-dose apps, 91% lacked numeric input validation, 59% calculated with values missing, and 30% documented their formula (Huckvale 2015).  "Shockingly few systems make any effort to detect, block or otherwise manage" number-entry errors (Thimbleby and Cairns 2010).  Doses under 1 figured in 25% of tenfold errors, calculations in 92.3% of the pediatric ones (Lesar 2002).

Decimal arithmetic still matters (§6.4).  But spend at least as much effort on parsing, locale, overflow and display as on binary floating point.

### 6.2 Input parsing

OpenSolaDosis numeric fields are text inputs with `inputmode="decimal"`, and the engine receives the literal text.  It accepts one form: optional sign, digits, optional fraction.  `.5` is 0.5, the Omnipod case.  Exponents, hex and blanks are refused, and so is `0,1`, with a message, where `type="number"` would have silently blanked it.  Refusing comma decimals is a choice (we'd rather refuse than guess), and its cost falls on comma-locale users.  The engine then enforces the protocol's `min`, `max`, integer and enum rules in the canonical unit, after conversion.  Text fields refuse invisible bidi and zero-width characters that could reorder an allergy line once pasted into a chart.

### 6.3 Units

Of 1,291 weight-related medication error reports in Pennsylvania, 23.2% involved lb/kg confusion (Bailey 2016).  In one pediatric ED, weight errors occurred in 0.63% of 79,000 encounters and 34% of them led to dosing errors, commonly "the weight in pounds being substituted for the weight in kilograms and decimal placement errors" (Hirata 2019).  Test both directions: pounds read as kilograms is a 2.2× overdose, the reverse a 0.45× underdose.

OpenSolaDosis defines each unit once, exactly, against a base unit (NIST SP 811), and computes conversions as Decimal ratios, so lb → kg → lb round-trips exactly.  The US fluid ounce is `us_fl_oz`, because "fl oz" alone is ambiguous.  Units never cross dimensions.  The record prints each conversion with its factor (`200 lb × 0.45359237 = 90.718474 kg`).  The build fails if a field's allowed units don't include and convert to its canonical unit, or if a gate isn't stated in the canonical unit of the field it checks.

### 6.4 Floating point, still

JavaScript numbers are IEEE 754 doubles: `0.1 + 0.2 === 0.30000000000000004`.  In a dose calculator that tips values at rounding boundaries, breaks equality, and prints "280.00000000000003 mL."  It's rarer than parsing bugs and cheap to rule out, so rule it out.  Use a decimal library (Decimal.js has the rounding modes a dosing tool needs) and construct from strings: `new Decimal('0.1')` is exact, `new Decimal(0.1)` inherits the double's error.  A correction to the previous version: math.js uses Decimal.js only for its BigNumber type; its default is a native double.

OpenSolaDosis works at 40 significant digits and settles to 30 before any value is rounded, compared against a hard stop, or displayed.  Division leaves residue at any finite precision.  At the old default of 20 digits, `10 / 7 * 7` came out 9.9999999999999999998, and "round down for safety" turned an exact 10 into 9.9.  The residue doesn't vanish from a hand check, though.  If step one stores `10 / 7` and step two multiplies by 7, the transcript shows `1.42857142857142857142857142857 * 7`, and a checker who redoes that line by hand gets 9.99…9, not 10.  Any finite display has this property.  The record says so in the calculation header ("values shown to 30 significant digits; the engine carries 40"), and a protocol author who wants clean hand checks should order operations so division comes last.

User input never passes through a native float.  Protocol numbers do, since JSON.parse yields doubles, so the old claim that no float touches a clinical value wasn't literally true.  What is true: strict JSON refuses any protocol number past 15 significant digits, which a double reproduces exactly through its shortest string, so every protocol constant reaches Decimal unchanged.  Display never uses exponent notation; no record says `1e-7`.

### 6.5 Rounding

The principle stands: round the final value, carry unrounded intermediates forward.  The previous version's source for it doesn't.  It quoted USP <1160> and said <1160> "prescribes ROUND_HALF_UP"; we couldn't verify either.  <1160> is *Pharmaceutical Calculations in Pharmacy Practice*.  Secondary copies place the quoted language in General Notices 7.20, "Rounding Rules," which concerns compendial results checked against limits, not clinical doses, and we couldn't check its exact text.  We no longer claim any USP chapter prescribes a rounding mode for doses.

Institutions publish their own dose-rounding protocols.  Direction, increment and tolerance are clinical choices, so in OpenSolaDosis the protocol sets them per output:

- **Modes:** `halfUp` (half away from zero), `halfEven`, `floor`, `ceil`, `truncate`, with exactly one of `decimals` (0–20) or a positive `increment`.
- **"Round down for safety" is `truncate`,** toward zero.  `floor` makes a negative value bigger in magnitude.
- **Hard stops check the rounded value,** the one the user is handed.  With a limit of 349.95, a dose that rounds to 350 stops.
- When rounding changes a value, the record shows both and the rule (`→ 280.5 mL (halfUp to nearest 0.5)`).

Match display precision to what can be measured (syringe graduations, pump resolution, tablet divisibility), and put device increments in the protocol, not the engine.

## 7. Expression engine safety

If a calculator evaluates protocol-defined formulas rather than hard-coded ones, the evaluator is its most critical component.

### 7.1 Never eval()

`eval()`, `new Function()` and string-argument `setTimeout` run arbitrary JavaScript.  None of them belongs near a dose.

### 7.2 Known vulnerabilities

- **expr-eval, CVE-2025-12735.**  Code injection through crafted context objects (CWE-94).  `expr-eval` ≤ 2.0.2 has no patched release; its latest is still 2.0.2 from 2019.  The fork `expr-eval-fork` is fixed in **3.0.1**; 3.0.0 is vulnerable.  The often-quoted 9.8 Critical is CISA-ADP's CVSS 3.1 score (NVD lists no primary score); GitHub's advisory rates it High, 8.6 under CVSS v4.
- **math.js.**  A history of sandbox escapes through prototype-chain tricks such as `Math.floor.constructor("return 1")()`.  Patched, but the library is broad and so is its attack surface.

### 7.3 Approaches

The safe options are a custom recursive-descent parser (full control, no supply chain, but you own every edge case), jsep plus an evaluator you write, or Filtrex (sandboxed, spreadsheet-style syntax).  A grammar of arithmetic, comparisons, boolean operators, parentheses and variable references is small enough to write yourself.  OpenSolaDosis does, and has no sandbox to defend, because the language can't express anything dangerous.

### 7.4 Design principles

1. **Close the grammar.**  `+ - * /`, parentheses, `< > <= >= == !=`, `&& || !`, literals, variable references.  Anything else is a parse error.  No function calls, no member access, no chained comparisons.
2. **No implicit coercion.**  `"5" + 3` is a type error.
3. **Resolve names from a known scope.**  The scope is a `Map`, so there's no prototype to walk, and lookup tables match their own keys only (`constructor` isn't one).  The build checks every reference in every branch, so a typo in an `else` can't wait for the one patient who takes it.
4. **Division by zero is a hard error,** not `Infinity` or `NaN`.
5. **Type the steps.**  The build fails an expression step that can't produce a number and a string comparison against a value that isn't one of the enum's options.
6. **Generate the transcript inside the evaluator, and make it parse back to the same tree.**  We got this one wrong (§11).  The substituted line now carries parentheses wherever precedence needs them and wraps negative values: `(a + b) * c` prints as `(1 + 2) * 3`.

Nesting is capped at 64 levels of parentheses and unary operators, so a pathological expression fails the build instead of the JavaScript stack.

### 7.5 Code generation is part of the engine

"Protocols are data, not code" is only true if nothing from a protocol is pasted into code.  Our build used to splice file paths unescaped into a generated TypeScript registry, so a protocol with the right filename could ship JavaScript (§11).  Imports are now positional with JSON-quoted paths.  Protocol ids are lowercase slugs, versions `N.N.N`, every field, step and gate id a plain identifier, and a protocol must sit at `protocols/<id>/v<version>.protocol.json`.  Don't count on CSP as a backstop here: anything bundled into the app is `'self'`, so CSP would have allowed it.  The fix has to be in the build.

## 8. Validation and testing

### 8.1 Standards

| Standard | Scope | What it actually asks |
|---|---|---|
| **IEC 62304:2006+A1:2015** | Device software lifecycle | Documented verification, scaled to safety class.  We found no primary source for a required coverage percentage; the previous version's "100% branch coverage for Class C" is deleted. |
| **GAMP 5 (2nd ed.)** | Computerized systems in pharma manufacturing | Risk-based validation; custom applications get the most scrutiny. |
| **FDA Computer Software Assurance** (final, Feb 3, 2026) | Software used in device makers' *production and quality management systems* | Risk-based assurance.  It expressly excludes device software functions, so for a calculator it's a way of thinking, not a requirement. |
| **ICH E6(R3)** (FDA final, Sept 2025) | Clinical trials | 4.3.4(e): "automated data entry checks and calculations, should be validated."  4.3.4(h): "critical functionality, such as randomisation, dosing and dose titrations and reductions." |

### 8.2 Test categories

Every protocol should ship vectors for:

1. **Happy path.**
2. **Boundaries:** at, just inside and just outside every field limit and constraint.
3. **Units, both directions,** including lb-as-kg and kg-as-lb.
4. **Input parsing:** `.5`, `5.`, comma decimals, exponents, blanks, negatives, non-integers in integer fields.
5. **Rounding ties** for every mode used.
6. **Division residue:** `x / 7 * 7` feeding a truncate or floor.
7. **Every branch,** including the `else` nobody expects.
8. **Every gate, pass and fail.**  For a gate that passes on "No," check that "Yes" fails.
9. **Warnings and hard stops,** just inside and just outside.
10. **Known-bad inputs.**  Schiff's testers got 79.5% of them through; try yours.
11. **Transcript fidelity:** re-parse each substituted line and check it evaluates to the reported result.

There's no magic number: every path, every boundary from both sides, every vector asserting something.  A coverage target is your own choice; we found no standard requiring a figure.

### 8.3 What the OpenSolaDosis build enforces

Strict JSON (§5.2), then strict schemas where unknown keys are errors rather than silently dropped.  References and an evidence basis for any non-demonstration protocol.  Semantic checks for name collisions, duplicate ids, undefined and forward references in every branch, unit compatibility, gate/field agreement, enum literals, step types and summary-template references.  Every test vector is schema-checked and run by the build; a protocol with none fails, and a vector that omits `warnings` or `hardStops` asserts there are none.  The Docker build runs the full suite before building, so a plain `docker build` can't ship untested.

Keep a set of golden input/output pairs verified by independent hand calculation, and run them on every build.  Mind the word *independent*.  §11 is about what happens when the people who wrote the code also wrote the tests.

## 9. Controlled substances

### 9.1 DEA records: 21 CFR Part 1304

The previous version cited Part 1306.  Records are Part 1304, kept "for at least 2 years from the date of such inventory or record" (§1304.04(a)).  "Readily retrievable" is a separate filing rule for Schedules III–V.  An individual practitioner needn't keep records of controlled substances prescribed, nor of those administered unless they regularly dispense or administer and charge for it (§1304.03(c)–(d)).  A calculator doesn't prescribe or dispense, but its output can end up in records that do fall under these rules, so make it readable by an auditor who isn't technical.

### 9.2 EPCS: 21 CFR Part 1311

Part 1311 still requires modules "at least FIPS 140-2 Security Level 1 validated" (§1311.120(b)(16)(i); incorporated at §1311.08).  NIST moved all FIPS 140-2 certificates to its Historical List in September 2026, while it "supports the purchase and use of these modules for existing systems," so the regulation and the validation program now point at different standards.  EPCS records are kept electronically for two years (§1311.305(b)).  None of this applies to a calculator unless it starts storing or transmitting prescriptions.

### 9.3 ISMP and high-alert medications

ISMP guidance isn't law, but it's the working standard of care.  Weight is an explicit, fresh input in kilograms, never estimated or carried forward (NCC MERP and ISMP Canada both push metric weights).  Unit conversions are shown, entered and converted (§6.3).  Dose limits matter: in Kadmon's PICU they're what cut potential adverse drug events.  And "New Calculation" means a new patient, with every gate and attestation asked again (§11).

### 9.4 State programs

Some state programs put dosing in the hands of people who aren't HCPs.  Under Colorado's natural-medicine rules, a facilitator applicant "need not hold any secondary licensure" (4 CCR 755-1, Rule 2.2(A)(3)); only the Clinical Facilitator tier must be licensed to diagnose and treat.  The 50 mg figure that appears on some dosing sheets is a per-container product cap, not a session maximum, and participant and facilitator "can agree to any number of servings or partial servings" (1 CCR 213-1, Rule 8030(C)).  Neither rule set mentions software.  A tool built for that setting fails Criterion 3 before anyone looks at the arithmetic.

## 10. Architecture recommendations

### 10.1 Store nothing, and know what that buys

A static app with no backend has no database to breach, no server-side records to pull in Part 11 or EPCS audit requirements, and no accounts.  That's worth a lot.  It doesn't make PHI disappear (§4.4), settle device classification (§2), or take Part 11 and GCP off the table.  Part 11 "applies to records in electronic form that are created, modified, maintained, archived, retrieved, or transmitted, under any records requirements set forth in agency regulations."  A trial site dosing with a calculator has to validate it under ICH E6(R3) whatever it stores, and FDA's clinical-investigation Q&A asks sites for "a risk-based approach for validating the electronic systems they deploy."  If a site might ask you for validation evidence, have it ready.

### 10.2 Make protocols declarative and immutable

Define the calculation as data.  Once confirmed, a version is never edited, only superseded, and any content change gets a new version, even a metadata flag: our grape and pomegranate demos went from 1.0.0 to 1.0.1 when they gained `demonstration: true`.  Opioid conversion shows what happens without that discipline.  Across 23 apps, 1 mg of morphine converted to anywhere from 3.33 to 12 mg of codeine, and 52% of the apps had no stated medical involvement (Haffey 2013).  Seventeen calculators gave medians of 0.06 to 0.12 mg/kg/h for the same critically ill children (Casten 2024).  Which method ran, and who approved it, has to be retrievable.

### 10.3 Show the work, and be honest about what that buys

The previous version said the transcript "supports independent double-checking," letting a second practitioner verify "without being influenced."  The evidence doesn't back that.  A systematic review found "insufficient evidence that double versus single checking … is associated with lower rates" of errors or harm (Koyama 2020).  Of 3,563 mandated double checks in a pediatric hospital, 92.5% were primed, 1.0% were independent, and checking showed no association with errors (Westbrook 2021).  In a simulation, the second nurse sometimes "dissuaded the first nurse from acting on the error" (Douglass 2018).  A transcript that shows the answer *is* a primed check.

What's defensible: the transcript makes the basis reviewable, which is Criterion 4, and lets a checker redo the arithmetic instead of trusting a bare number.  That matters for automation bias.  Goddard's review lists "the provision of information versus recommendation" among its mitigations (2012), and Lyell and Coiera found automation bias in tasks "with high verification complexity" (2017).  Showing information and making verification cheap are the documented levers, and a good transcript pulls both.

A truly independent check recomputes from the inputs without seeing the output.  Costantino and colleagues recommend using an opioid calculator "only after their own manual calculation, which should be documented in the medical record" (2022).  A tool could support this by asking for the checker's answer before revealing its own.  OpenSolaDosis doesn't yet.

### 10.4 Validate at build time, refuse at runtime too

Do the expensive work at build time (§8.3) and trust nothing at runtime.  The engine enforces field rules itself, because HTML `min` and `max` block nothing without a form.  It re-checks every gate inside the run, against the field as entered and converted, not the UI's opinion.  Boolean gates are an explicit Yes/No answering the label literally, since a single checkbox can't say "No" on purpose.  The picker refuses a protocol whose hash doesn't match (§5.2).  Every record carries a record ID, a timestamp, the protocol id, version and full hash, and the engine version.

### 10.5 Refuse out loud

A hard stop opens the record with "HARD STOP — DO NOT ADMINISTER" and replaces each output line with "WITHHELD."  The work stays, including the value that tripped the stop, because that value is why the run stopped.  So the number does appear, in the calculation and in the failed check, labeled as the reason for the refusal and never as the answer.  In the JSON export `outputs` is empty and the refused values sit under `withheldOutputs`, so a system that reads `outputs` and ignores flags gets nothing to give.  The limit has to hold for both the rounded value the user would be handed and the unrounded value later steps compute from.  A failed blocking gate means nothing is computed.  Refusing is a clinical act; don't describe a tool that does it as making "no clinical decisions."

## 11. What our own red team found

Before publishing this, we asked Vex, an AI red-team agent on our team, to break the engine and attack this document's claims about it.  Vex worked in two rounds against commit `3ee166b` and reproduced every finding with throwaway tests outside the repo.  Both reports are verbatim in [`review-2026-11/red-team.md`](review-2026-11/red-team.md).  Everything below is fixed and pinned by a regression test.

**The transcript dropped parentheses.**  The evaluator rebuilt each substituted line as left, operator, right, and threw the grouping away.  `(a + b) * c` printed as `1 + 2 * 3` next to the right answer, 9.  A checker gets 7 and distrusts a correct tool.  That was the exact artifact our Criterion 4 argument leaned on, wrong at the exact spot a second checker would look.  *Fix:* parentheses by precedence, negatives wrapped, and a test that re-parses every substituted line.

**The conversion line was computed and thrown away.**  The runner built the lb → kg line and never returned it.  The summary said "200 lb," the transcript said `4 * 90.718474`, and nothing connected them.  *Fix:* conversions are in the result, on screen and in the record, with the factor.

**You could pass a gate by switching kg to lb.**  The weight gate compared the number without its unit, so 50 lb passed "≥ 40 kg."  *Fix:* gates check the field as entered, converted to its canonical unit, and the build requires the gate to be stated in that unit.

**Min and max did nothing.**  The protocol said `"min": 1` and the engine never read it.  A weight of −100 kg calculated −400 mL without a murmur.  *Fix:* the engine enforces min, max, integer, enum, length and allowed units, with strict decimal parsing.

**A duplicate JSON key wiped every hard stop.**  `JSON.parse` keeps the last copy of a key, so a trailing `"constraints": []` erased the protocol's limits while the file still showed them higher up, and the schema accepted it.  *Fix:* strict JSON refuses duplicate keys; strict schemas refuse unknown ones.

**A hard stop was checked against the unrounded value.**  A limit of 349.95 passed a dose the user was handed as 350.  *Fix:* constraints check what the user is handed.

**A protocol filename became JavaScript in the build.**  The registry generator spliced paths into code unescaped.  A valid protocol with a crafted filename shipped a `console.log` into every user's browser, build green, all 136 tests green.  A "data-only" protocol PR could have read every intake field and sent it anywhere.  *Fix:* §7.5.  A Content-Security-Policy wouldn't have caught this, since bundled code is `'self'`.

**"New Calculation" carried the last patient's attestation forward.**  It skipped the gates and reused the previous answers, so "identity verified" and "type GRAPE to confirm this matches the order" applied to whoever came next.  *Fix:* every new calculation asks the gates again.

There was more (a boolean gate expecting "No" that passed when ticked, records that didn't name their engine, a hash truncated to 64 bits, citation errors a hostile expert would screenshot), all in the report and fixed in commits `01d364a` through `9f464b8`.

The lesson isn't that Vex is clever, though Vex is.  We had 136 green tests, and none of them looked where a second checker would look.  No demo nested an expression on the right, so the parenthesis bug had nowhere to show; no demo had a weight gate, so the unit bypass never ran.  Tests written by the people who wrote the code share their blind spots.  Adversarial review found in hours what the suite never would have.

Vex also caught a problem with our demos.  One, `dragons-breath-oral`, was adapted from a real clinic's dosing sheet, written for facilitators who aren't HCPs, with an empty references list and an 18-tier lookup table with no source.  That's exactly the case the FDA argument doesn't cover, so we removed it.  The fictional moonberry cordial protocol replaces it, exercising the same engine paths plus the right-nested divisor that would have caught the parenthesis bug.

## 12. Decision matrix

"Applies?" means: does this framework bind the tool, or the people using it, in real clinical use?

| Regulation / standard | Applies? | What to do |
|---|---|---|
| **FDA device regulation** | Depends on intended use.  Non-Device CDS only for an HCP user, non-time-critical, reviewable basis.  Patient- or lay-facing is a device. | Protocol authors document user, setting and sources (§2.4). |
| **FDA simple-calculator discretion** | BMI-type, yes.  Weight-based dosing unclear. | Don't assume you're in the BMI bucket. |
| **EU MDR** | Very likely MDSW, class IIa or higher. | No clinical EU use without conformity assessment. |
| **UK MHRA** | Usually a device. | Same; cite formula and source research regardless. |
| **EU AI Act** | No, if rule-based. | Revisit if you add a learned model. |
| **IEC 62304** | Only if a device. | Adopt the cheap practices anyway (§2.5). |
| **HIPAA** | Applies to the covered entity using it, whatever the tool stores. | Treat copy, print and export as disclosure paths. |
| **Part 11 / ICH E6(R3)** | Depends.  A trial site dosing with it must validate it. | Keep vectors, build logs, versions, hashes. |
| **cGMP (503B)** | Depends.  Not reviewed this pass. | Ask before assuming no. |
| **Joint Commission** | The facility.  No current dose-basis standard found. | Meet the facility's own policies. |
| **CMS** | The provider. | Record complete enough to substantiate the service. |
| **USP <795> / <797>** | Compounding. | Model for record structure. |
| **ISMP** | Not binding; standard of care. | kg weights, visible conversions, dose limits. |
| **DEA Part 1304** | Registrants, not the tool. | Output readable by an auditor. |
| **EPCS (Part 1311)** | No, unless it prescribes. | Don't add prescribing. |
| **ONC certification** | No, unless sought.  HTI-5 removed DSI source attributes. | Record provenance anyway (§5.1). |
| **State programs** | Check.  Facilitators may not be HCPs. | Then the FDA argument fails (§9.4). |

## 13. Closing

The Omnipod recall was one missing character, a decimal point.  Our worst bug was two, a pair of parentheses.  In both, the arithmetic was right and the thing a person read was wrong, and neither shows up in a test written by someone who already knows the answer.  So write protocols from cited sources, show the work, refuse out loud, and then hand the whole thing to someone whose job is to prove you wrong.

---

## 14. Sources

### FDA and Device Classification
- FDA, *Clinical Decision Support Software* (final; issued Jan 29, 2026; supersedes Jan 6, 2026 version) -- [FDA](https://www.fda.gov/media/109618/download)
- FDA, *Policy for Device Software Functions and Mobile Medical Applications* (Sept 28, 2022) -- [FDA](https://www.fda.gov/media/80958/download)
- FD&C Act §520(o)(1)(E) (as quoted in the CDS guidance, §II)
- Executive Order 14434, *Inaugurating the Era of Super Intelligence* (Sept 29, 2026; 91 FR 63129) -- [Federal Register](https://www.federalregister.gov/documents/2026/10/02/2026-20321/inaugurating-the-era-of-super-intelligence)
- 15 U.S.C. 9401(3), definition of artificial intelligence -- [LII](https://www.law.cornell.edu/uscode/text/15/9401)

### EU and UK Device Classification
- MDCG 2019-11 rev.1, *Qualification and Classification of Software* (June 2025) -- [European Commission](https://health.ec.europa.eu/document/download/b45335c5-1679-4c71-a91c-fc7a4d37f12b_en?filename=mdcg_2019_11_en.pdf)
- Regulation (EU) 2017/745 (MDR), Annex VIII Rule 11 -- [EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32017R0745)
- Proposal COM(2025) 1023, MDR/IVDR targeted revision, procedure 2025/0404(COD) -- [Legislative Observatory](https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2025/0404(COD))
- Regulation (EU) 2026/1744 (Digital Omnibus on AI), amending Regulation (EU) 2024/1689 -- [EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:L_202601744)
- Commission Guidelines on the definition of an AI system, C(2025) 5053 final -- [AI Act Service Desk](https://ai-act-service-desk.ec.europa.eu/sites/default/files/2026-01/guide-definition_en.pdf)
- MHRA, *Medical device stand-alone software including apps (including IVDMDs)* v1.10g -- [GOV.UK](https://assets.publishing.service.gov.uk/media/6abf6c8c943e890cb55e5e52/Medical_device_stand-alone_software_including_apps__including_IVDMDs.pdf)
- MHRA, Appendix 2 – Clinical calculators -- [GOV.UK](https://assets.publishing.service.gov.uk/media/64a7d23c7a4c230013bba33e/Appendix_2_-_clinical_calculators.pdf)

### IEC 62304 and Software Lifecycle
- IEC 62304:2006+AMD1:2015 CSV (ed. 1.1; stability date 2028) -- [IEC Webstore](https://webstore.iec.ch/en/publication/22794)
- IEC 62304 for AI and Other Technologies -- [AAMI](https://array.aami.org/content/news/application-iec-62304-ai-and-other-technologies-s-not-rocket-science-s-computer-science) (secondary; source of the AAMI quote in §2.5)

### Audit Trails and Record-Keeping
- Joint Commission, Accreditation 360 MM/IM chapter changes (webinar transcript, Oct 2025) -- [Joint Commission](https://digitalassets.jointcommission.org/api/public/content/03b59f35a60f4558a4948e48ccb2d415)
- Joint Commission, National Performance Goals effective January 2026, Hospital Program -- [Joint Commission](https://digitalassets.jointcommission.org/api/public/content/9ca80055182b4274842a5780a94f2c82)
- CMS documentation requirements -- [HHS Fact Sheet](https://www.hhs.gov/guidance/document/complying-medical-record-documentation-requirements-fact-sheet)
- 45 CFR 164.312(b), Audit controls -- [eCFR](https://www.ecfr.gov/current/title-45/section-164.312)
- HIPAA Security Rule NPRM (Jan 6, 2025; 90 FR 898; RIN 0945-AA22) -- [Federal Register](https://www.federalregister.gov/documents/2025/01/06/2024-30983/hipaa-security-rule-to-strengthen-the-cybersecurity-of-electronic-protected-health-information) · [Unified Agenda status](https://www.reginfo.gov/public/do/eAgendaViewRule?pubId=202510&RIN=0945-AA22)
- 21 CFR Part 11 -- [eCFR](https://www.ecfr.gov/current/title-21/part-11)
- FDA, *Part 11, Electronic Records; Electronic Signatures — Scope and Application* -- [FDA](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/part-11-electronic-records-electronic-signatures-scope-and-application)
- FDA, *Electronic Systems, Electronic Records, and Electronic Signatures in Clinical Investigations: Q&A* (Oct 2024) -- [FDA](https://www.fda.gov/media/166215/download)

### Provenance and Integrity
- ONC HTI-1 Final Rule (89 FR 1192; effective Feb 8, 2024) -- [Federal Register](https://www.federalregister.gov/documents/2024/01/09/2023-28857/health-data-technology-and-interoperability-certification-program-updates-algorithm-transparency-and)
- ONC HTI-5 Final Rule, *ONC Deregulatory Actions To Unleash Prosperity* (91 FR 67916; effective Dec 28, 2026) -- [Federal Register](https://www.federalregister.gov/documents/2026/10/28/2026-21943/health-data-technology-and-interoperability-onc-deregulatory-actions-to-unleash-prosperity)
- ONC Integrity Test Method -- [HealthIT.gov](https://www.healthit.gov/test-method/integrity)
- ONC USCDI Provenance Data Class -- [HealthIT.gov](https://www.healthit.gov/isp/uscdi-data-class/provenance)
- FHIR Provenance Resource -- [HL7 FHIR](https://build.fhir.org/provenance.html)
- RO-Crate (planned packaging for protocol releases) -- [researchobject.org](https://www.researchobject.org/ro-crate/)

### Timestamps and Interoperability
- HL7 Timekeeping -- [HL7 Confluence](https://confluence.hl7.org/spaces/SEC/pages/281217656/1.+Time+Keeping)
- FHIR Dosage Data Type -- [HL7 FHIR](http://hl7.org/fhir/dosage.html)
- CDS Hooks v2.0.1 -- [HL7](https://cds-hooks.hl7.org/)

### Pharmaceutical Calculations and Rounding
- USP General Chapter <1160> *Pharmaceutical Calculations in Pharmacy Practice* -- [USP](https://doi.usp.org/USPNF/USPNF_M99873_06_01.html) (subscription)
- USP–NF General Notices 7.20 "Rounding Rules" -- [USP–NF Online](https://online.uspnf.com/) (subscription; text not verified this pass)
- USP General Chapter <797> -- [USP](https://www.usp.org/compounding/general-chapter-797) (retention period not verified this pass)
- Pediatric Dose Rounding Protocol -- [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9514771/)
- Pediatric Dose Standardization -- [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8717617/)
- Automated Dose-Rounding Recommendations -- [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC3387858/)

### Medication Safety (not re-verified this pass)
- ISMP Targeted Medication Safety Best Practices -- [ISMP](https://www.ismp.org/sites/default/files/attachments/2020-02/2020-2021%20TMSBP-%20FINAL_1.pdf)
- ISMP High-Alert Medications List -- [ECRI](https://home.ecri.org/blogs/ismp-resources/high-alert-medications-in-acute-care-settings)
- ISMP Canada, Weight-Based Dose Errors -- [ISMP Canada](https://ismpcanada.ca/wp-content/uploads/ISMPCSB2016-09-WeightBasedDoseErrors.pdf)
- ISMP, Independent Double Checks: Worth the Effort if Used Judiciously and Properly -- [ECRI](https://home.ecri.org/blogs/ismp-alerts-and-articles-library/independent-double-checks-worth-the-effort-if-used-judiciously-and-properly)
- NCC MERP Weight Documentation -- [NCC MERP](https://www.nccmerp.org/recommendations-weigh-patients-and-document-metric-weights-ensure-accurate-medication-dosing-adopted)

### Clinical Evidence
- Lesar TS, Briceland L, Stein DS.  Factors related to errors in medication prescribing.  *JAMA* 1997;277(4):312-7.  doi:[10.1001/jama.1997.03540280050033](https://doi.org/10.1001/jama.1997.03540280050033)
- Lesar TS.  Errors in the use of medication dosage equations.  *Arch Pediatr Adolesc Med* 1998;152(4):340-4.  doi:[10.1001/archpedi.152.4.340](https://doi.org/10.1001/archpedi.152.4.340), PMID [9559708](https://pubmed.ncbi.nlm.nih.gov/9559708/)
- Lesar TS.  Tenfold medication dose prescribing errors.  *Ann Pharmacother* 2002;36(12):1833-9.  doi:[10.1345/aph.1C032](https://doi.org/10.1345/aph.1C032)
- Glover ML, Sussmane JB.  Assessing pediatrics residents' mathematical skills for prescribing medication.  *Acad Med* 2002;77(10):1007-10.  doi:[10.1097/00001888-200210000-00013](https://doi.org/10.1097/00001888-200210000-00013)
- Kirk RC et al.  Computer calculated dose in paediatric prescribing.  *Drug Saf* 2005;28(9):817-24.  doi:[10.2165/00002018-200528090-00006](https://doi.org/10.2165/00002018-200528090-00006)
- Koppel R et al.  Role of computerized physician order entry systems in facilitating medication errors.  *JAMA* 2005;293(10):1197-203.  doi:[10.1001/jama.293.10.1197](https://doi.org/10.1001/jama.293.10.1197)
- Schiff GD et al.  Computerised physician order entry-related medication errors: analysis of reported errors and vulnerability testing of current systems.  *BMJ Qual Saf* 2015;24(4):264-71.  doi:[10.1136/bmjqs-2014-003555](https://doi.org/10.1136/bmjqs-2014-003555)
- Kadmon G et al.  Computerized order entry with limited decision support to prevent prescription errors in a PICU.  *Pediatrics* 2009;124(3):935-40.  doi:[10.1542/peds.2008-2737](https://doi.org/10.1542/peds.2008-2737)
- Bailey BR, Gaunt MJ, Grissinger M.  Update on medication errors associated with incorrect patient weights.  *Pa Patient Saf Advis* 2016;13(2):50-57 -- [PA PSA](https://patientsafety.pa.gov/ADVISORIES/Pages/201606_50.aspx)
- Hirata KM et al.  Pediatric weight errors and resultant medication dosing errors in the emergency department.  *Pediatr Emerg Care* 2019;35(9):637-42.  doi:[10.1097/PEC.0000000000001277](https://doi.org/10.1097/PEC.0000000000001277)
- Huckvale K et al.  Smartphone apps for calculating insulin dose: a systematic assessment.  *BMC Med* 2015;13:106.  doi:[10.1186/s12916-015-0314-7](https://doi.org/10.1186/s12916-015-0314-7)
- Haffey F, Brady RR, Maxwell S.  A comparison of the reliability of smartphone apps for opioid conversion.  *Drug Saf* 2013;36(2):111-7.  doi:[10.1007/s40264-013-0015-0](https://doi.org/10.1007/s40264-013-0015-0)
- Costantino RC et al.  Variability among online opioid conversion calculators.  *J Palliat Med* 2022;25(4):549-55.  doi:[10.1089/jpm.2021.0041](https://doi.org/10.1089/jpm.2021.0041)
- Casten M et al.  Variability in opioid conversion calculators in critically ill children.  *Am J Health Syst Pharm* 2024;81(4):153-8.  doi:[10.1093/ajhp/zxad270](https://doi.org/10.1093/ajhp/zxad270)
- Thimbleby H, Cairns P.  Reducing number entry errors: solving a widespread, serious problem.  *J R Soc Interface* 2010;7(51):1429-39.  doi:[10.1098/rsif.2010.0112](https://doi.org/10.1098/rsif.2010.0112)
- Leveson NG, Turner CS.  An investigation of the Therac-25 accidents.  *Computer* 1993;26(7):18-41.  doi:[10.1109/MC.1993.274940](https://doi.org/10.1109/MC.1993.274940)
- Koyama AK et al.  Effectiveness of double checking to reduce medication administration errors: a systematic review.  *BMJ Qual Saf* 2020;29(7):595-603.  doi:[10.1136/bmjqs-2019-009552](https://doi.org/10.1136/bmjqs-2019-009552)
- Westbrook JI et al.  Associations between double-checking and medication administration errors: a direct observational study of paediatric inpatients.  *BMJ Qual Saf* 2021;30(4):320-30.  doi:[10.1136/bmjqs-2020-011473](https://doi.org/10.1136/bmjqs-2020-011473)
- Douglass AM et al.  A randomized controlled trial on the effect of a double check on the detection of medication errors.  *Ann Emerg Med* 2018;71(1):74-82.  doi:[10.1016/j.annemergmed.2017.03.022](https://doi.org/10.1016/j.annemergmed.2017.03.022)
- Goddard K, Roudsari A, Wyatt JC.  Automation bias: a systematic review of frequency, effect mediators, and mitigators.  *JAMIA* 2012;19(1):121-7.  doi:[10.1136/amiajnl-2011-000089](https://doi.org/10.1136/amiajnl-2011-000089)
- Lyell D, Coiera E.  Automation bias and verification complexity: a systematic review.  *JAMIA* 2017;24(2):423-31.  doi:[10.1093/jamia/ocw105](https://doi.org/10.1093/jamia/ocw105)

### FDA Recall Records
- Insulet Omnipod 5 Android app, Z-0591-2024 (Class 1) -- [FDA](https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfRes/res.cfm?id=204607)
- Insulet Omnipod 5 iOS app, Z-2016-2025 (Class 2) -- [FDA](https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfRes/res.cfm?id=214077)
- GE Centricity Laboratory, Z-0865-2014 (Class 3) -- [FDA](https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfRes/res.cfm?id=117090)
- Elekta MOSAIQ, Z-0221-2015 (Class 2) -- [FDA](https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfRes/res.cfm?id=131263)
- RaySearch RayStation 4.7, Z-2785-2015 (Class 2) -- [FDA](https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfRes/res.cfm?id=137926)

### Controlled Substances
- 21 CFR 1304.03 and 1304.04 (records; 2-year retention) -- [eCFR](https://www.ecfr.gov/current/title-21/part-1304)
- 21 CFR Part 1311 (EPCS; §1311.08 FIPS 140-2 IBR; §1311.305 retention) -- [eCFR](https://www.ecfr.gov/current/title-21/part-1311)
- NIST CMVP, FIPS 140-3 Transition Effort -- [NIST CSRC](https://csrc.nist.gov/projects/fips-140-3-transition-effort)
- Colorado 4 CCR 755-1, Office of Natural Medicine Licensure (facilitators) -- [Colorado SOS](https://www.coloradosos.gov/CCR/DisplayRule.do?action=ruleinfo&ruleId=3453)
- Colorado 1 CCR 213-1, Natural Medicine Division Rules (Rule 8030) -- [Colorado SOS](https://www.coloradosos.gov/CCR/DisplayRule.do?action=ruleinfo&ruleId=3450)

### Expression Engine Safety
- CVE-2025-12735 -- [NVD](https://nvd.nist.gov/vuln/detail/CVE-2025-12735) · [GitHub Advisory GHSA-jc85-fpwf-qm7x](https://github.com/advisories/GHSA-jc85-fpwf-qm7x) · [CERT/CC VU#263614](https://kb.cert.org/vuls/id/263614)
- expr-eval-fork (patched ≥3.0.1) -- [npm](https://www.npmjs.com/package/expr-eval-fork)
- math.js Security Documentation -- [math.js](https://mathjs.org/docs/expressions/security.html)
- math.js Sandbox Escape Research -- [jwlss.pw](https://jwlss.pw/mathjs/)
- Filtrex -- [GitHub](https://github.com/joewalnes/filtrex)
- jsep -- [jsep](https://ericsmekens.github.io/jsep/)

### Decimal Arithmetic
- Decimal.js -- [GitHub](https://github.com/MikeMcl/decimal.js) · [API docs](https://mikemcl.github.io/decimal.js/)
- IEEE 754-2019 -- [IEEE](https://ieeexplore.ieee.org/document/8766229)
- Goldberg, *What Every Computer Scientist Should Know About Floating-Point Arithmetic* -- [Oracle](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html)

### Validation and Clinical Trials
- FDA, *Computer Software Assurance for Production and Quality Management System Software* (Feb 3, 2026) -- [FDA](https://www.fda.gov/media/188844/download)
- ICH E6(R3) Good Clinical Practice (Step 4, Jan 6, 2025; FDA final Sept 2025) -- [ICH](https://database.ich.org/sites/default/files/ICH_E6%28R3%29_Step4_FinalGuideline_2025_0106.pdf)
- GAMP 5 Second Edition -- [ISPE](https://ispe.org/publications/guidance-documents/gamp-5-guide-2nd-edition)

### This Review
- Primary-source citation check -- [`review-2026-11/citations.md`](review-2026-11/citations.md)
- Literature review -- [`review-2026-11/literature.md`](review-2026-11/literature.md)
- Red-team reports (Vex, two rounds, against commit `3ee166b`) -- [`review-2026-11/red-team.md`](review-2026-11/red-team.md)

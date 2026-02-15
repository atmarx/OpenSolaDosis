# Regulatory and Engineering Guidance for Non-PHI Clinical Calculation Software

**Audience:** Software developers, researchers, and technical leads building browser-based or standalone clinical calculators, dosing tools, and decision-support applets that do not store Protected Health Information (PHI).

**Scope:** This document covers the regulatory landscape, audit trail requirements, expression engine safety, floating-point arithmetic concerns, and validation standards relevant to stateless clinical calculation tools used in US healthcare settings.

**Last updated:** February 2026

---

## Table of Contents

1. [Why This Document Exists](#1-why-this-document-exists)
2. [Regulatory Classification: Is Your Tool a Medical Device?](#2-regulatory-classification-is-your-tool-a-medical-device)
3. [Audit Trail and Record-Keeping Standards](#3-audit-trail-and-record-keeping-standards)
4. [Timestamp, Provenance, and Integrity Standards](#4-timestamp-provenance-and-integrity-standards)
5. [Arithmetic Safety: Floating-Point and Rounding](#5-arithmetic-safety-floating-point-and-rounding)
6. [Expression Engine Safety](#6-expression-engine-safety)
7. [Validation and Testing Standards](#7-validation-and-testing-standards)
8. [Controlled Substance Considerations](#8-controlled-substance-considerations)
9. [Architecture Recommendations](#9-architecture-recommendations)
10. [Summary Decision Matrix](#10-summary-decision-matrix)
11. [Sources](#11-sources)

---

## 1. Why This Document Exists

Clinical calculators occupy an unusual regulatory position. They are not Electronic Health Records. They are not (usually) medical devices. They often store no patient data at all. Yet their outputs directly inform clinical decisions -- doses administered, preparations compounded, treatments selected.

This creates a gap: developers building these tools often assume that because the tool stores no PHI, no regulatory considerations apply. This is incorrect. While the tool itself may fall outside most regulatory frameworks, **its output becomes part of the clinical record** the moment a practitioner pastes it into an EHR, prints it, or acts on it. The output must therefore be designed to support the regulatory obligations of the clinical environment where it is used.

This document provides practical guidance for developers navigating this landscape.

---

## 2. Regulatory Classification: Is Your Tool a Medical Device?

### 2.1 The FDA's Clinical Decision Support Framework

The FDA regulates Clinical Decision Support (CDS) software under the framework established by the **21st Century Cures Act** (Section 520(o)(1)(E) of the FD&C Act). The controlling guidance document is the **FDA Revised CDS Guidance (January 2026)**.

Software is excluded from the definition of "device" (classified as **Non-Device CDS**) if it meets **all four criteria**:

| Criterion | Requirement | What It Means for Calculators |
|-----------|------------|-------------------------------|
| 1 | Does not acquire, process, or analyze medical images or signals | Calculators that take discrete inputs (weight, lab values) pass this criterion. Tools processing ECG waveforms, imaging data, or continuous monitoring signals do not. |
| 2 | Intended for displaying, analyzing, or printing medical information | Calculation results based on patient parameters qualify. The 2026 guidance broadened this -- information need only be relevant to patient care and supported by "well-understood and accepted sources." |
| 3 | Intended for supporting (not replacing) an HCP's decision | The tool provides calculation results; the clinician decides what to do with them. The 2026 update exercises enforcement discretion for single-output recommendations, eliminating the old pressure to artificially present multiple options. |
| 4 | Enables the HCP to independently review the basis for the output | **This is the key criterion for calculators.** The clinician must be able to see *how* the result was derived -- the formula, the substituted values, the logic. A "show your work" transcript directly satisfies this. |

**Practical implications:**

- A calculator that takes weight and concentration, applies a formula, and shows the formula alongside the result is in strong position for the Non-Device CDS exclusion.
- A tool that applies clinical branching logic (e.g., "for patients under 60 kg, use the reduced protocol") begins to look more like a recommender. The key defense is transparency: if the clinician can see the branching logic and independently evaluate it, Criterion 4 is likely satisfied.
- **Opaque or black-box algorithms** are unlikely to qualify. If your tool uses ML models, proprietary scoring, or any logic that cannot be shown to the clinician in plain language, you may fall into Device CDS territory.

### 2.2 What Happens If Your Tool IS a Medical Device?

If the CDS exclusion does not apply, the tool is regulated as Software as a Medical Device (SaMD). This triggers:

- **IEC 62304** compliance (medical device software lifecycle standard)
- **Safety classification** (Class A/B/C based on injury potential)
- For dosing calculations affecting treatment decisions: likely **Class C** (death or serious injury possible), requiring the full IEC 62304 process suite
- Potential **510(k)** or **De Novo** FDA submission requirements
- Mandatory **Quality Management System** (ISO 13485)
- Integration with **ISO 14971** risk management

This is a dramatically different (and more expensive) regulatory posture. The architectural choices described in this document are designed to keep tools on the Non-Device CDS side of the line.

### 2.3 IEC 62304: Worth Following Even When Not Required

IEC 62304 technically applies only to medical device software. However, as AAMI notes: "wise health software developers use an accepted health software standard when developing health software, as doing so will obviate the need for a lot of work when the software crosses that boundary and becomes a medical device."

Key IEC 62304 practices that cost little to adopt voluntarily:

- **Requirements documentation** (your protocol/formula definitions serve this role)
- **Verification through test cases** (test vectors for every calculation path)
- **Traceability** (linking requirements to tests)
- **Version control and change management** (immutable confirmed versions, superseded by new versions)

### 2.4 The EU MDR Perspective

The European Medical Device Regulation (EU MDR 2017/745) takes a **more aggressive stance** on software classification than the FDA. Tools that provide "information which is used to take decisions with diagnosis or therapeutic purposes" may be classified as medical devices under the EU MDR even if they qualify for the US CDS exclusion. If your tool will be used in EU jurisdictions, consult with EU regulatory counsel.

---

## 3. Audit Trail and Record-Keeping Standards

### 3.1 The Core Principle

Your tool may store nothing. But its output enters systems that are heavily regulated. Design your output to support the compliance obligations of those systems.

### 3.2 Joint Commission Documentation Standards

The Joint Commission evaluates clinical documentation on six dimensions: **presence, timeliness, legibility, accuracy, authentication, and completeness**. Under Medication Management standards (MM.01.01.03), organizations must document the basis for dosing decisions for high-alert medications.

**What this means for your output:** The copy-paste or exported output must be complete enough that an auditor can understand what was calculated, on what basis, and when, without needing access to the tool itself.

### 3.3 CMS Documentation Requirements

CMS requires that medical records substantiate services billed and that documentation be complete and legible. For medication-related documentation, CMS requires a direct connection between the medication and the clinical rationale.

**What this means for your output:** Include the protocol/formula name, all inputs with values and units, and the resulting calculated values. Generic labels like "calculated dose" without context are insufficient.

### 3.4 USP <795> and <797>: The Closest Analog

The United States Pharmacopeia's standards for compounding are the closest regulatory analog to what a clinical calculator produces. USP <795> (nonsterile compounding) and <797> (sterile compounding) require:

- **Master Formulation Records** specifying ingredients, quantities, and calculation steps
- **Compounding Records** documenting actual quantities used and any deviations
- **Calculations** to determine and verify quantities and/or concentrations
- Records that are **not alterable** and **retrievable for 3 years** (varies by state)

Your calculator's protocol definition maps to the Master Formulation Record. The calculation transcript maps to the Compounding Record. Design accordingly.

### 3.5 HIPAA: Why "No PHI" Doesn't Mean "No Obligations"

HIPAA's Security Rule (45 C.F.R. 164.312(b)) requires covered entities to maintain audit trails for systems containing ePHI. A stateless calculator that stores no PHI is not directly subject to this requirement.

However, the output that enters the EHR **is** subject to the EHR's HIPAA audit trail. Your output format should include enough metadata (timestamp, tool version, protocol version) that the EHR's audit trail can meaningfully reference it.

### 3.6 What an Auditable Calculation Record Must Contain

Synthesizing across all applicable standards:

| Element | Regulatory Basis | Classification |
|---------|-----------------|----------------|
| Protocol/formula name and version | USP, Joint Commission, CMS | Required |
| Content hash (SHA-256) of the protocol definition | ONC certification criteria, HITECH | Strongly recommended |
| All inputs with values and units | USP <795>, Joint Commission | Required |
| Safety check / gate outcomes | Joint Commission MM standards | Recommended |
| Step-by-step calculation with substituted values | USP <795>, FDA CDS Criterion 4 | Required |
| Final outputs with units | CMS, USP | Required |
| Rounding decisions (pre- and post-rounding values) | Pharmacy practice standards | Recommended |
| Branch/conditional decisions taken | Audit trail best practice | Recommended |
| Warnings and constraint check results | ISMP, Joint Commission | Recommended |
| Timestamp with timezone (ISO 8601) | HL7 FHIR, USCDI | Required |
| Tool name and version | USCDI Provenance, ONC DSI criteria | Recommended |
| Evidence basis / references for the formula | FDA CDS 2026 Criterion 4 | Recommended |

---

## 4. Timestamp, Provenance, and Integrity Standards

### 4.1 Timestamps

**Use ISO 8601 with explicit timezone offset.** This is not a suggestion -- it is the standard used by HL7 FHIR (`instant` and `dateTime` data types require timezone), USCDI, and virtually all health IT interoperability standards.

Format: `2026-02-14T19:23:00-05:00`

For human-readable copy-paste output, `2026-02-14 19:23 ET` is acceptable, but any machine-readable export (JSON, etc.) must use the full ISO 8601 representation.

**Implementation guidance:**
- Capture UTC at computation time (`new Date().toISOString()`)
- Display in the user's local timezone with explicit offset
- Never use bare times without timezone information

### 4.2 Software Provenance

The **ONC HTI-1 rule** (effective January 2025) requires certified health IT to expose source attributes for Decision Support Interventions, including algorithm details, data sources, and version information. While your tool likely does not need ONC certification, following this pattern makes your output interoperable with certified systems.

Every calculation output should include:
- **Tool name and version** (e.g., "MyClinicalCalc v1.2.0")
- **Protocol/formula identifier and version** (e.g., "weight-based-dosing@2.1.0")
- **Protocol content hash** (SHA-256, discussed below)

### 4.3 Content Hashing for Integrity Verification

The ONC Health IT Certification Program requires that certified modules verify information integrity using **SHA-2 family hashing** (FIPS Publication 180-4). Using SHA-256 to hash your protocol/formula definitions provides:

- **Tamper-evidence:** Any modification to the protocol changes the hash
- **Reproducibility:** An auditor can verify that the formula used for a past calculation matches the claimed version
- **Legal defensibility:** SHA-256 is the established standard for digital evidence authentication in both healthcare and legal contexts

**Content hash vs. digital signature:**

| Feature | Content Hash (SHA-256) | Digital Signature |
|---------|----------------------|-------------------|
| Proves content not altered | Yes | Yes |
| Proves who created/approved it | No | Yes |
| Requires PKI infrastructure | No | Yes |
| Appropriate for stateless tools | Yes | Difficult |

For most stateless clinical calculators, **SHA-256 hashing is sufficient**. Digital signatures add complexity without proportionate benefit when the tool does not maintain user identity.

### 4.4 Practitioner Identification

A stateless tool **should not** collect or store practitioner identity. The EHR's audit trail handles this: when a clinician pastes output into a patient record, the EHR logs who did it and when.

Your output should not include a "Calculated by:" field that the practitioner fills in within your tool. This creates a false sense of authentication without any of the safeguards (credential verification, tamper-proof logging) that a proper identity system provides.

---

## 5. Arithmetic Safety: Floating-Point and Rounding

### 5.1 The Problem with Native JavaScript Floats

JavaScript uses IEEE 754 double-precision binary floating-point arithmetic. The well-known consequence:

```javascript
0.1 + 0.2 === 0.30000000000000004  // true
```

In most applications, this is a cosmetic issue. **In clinical dosing calculations, it is a safety concern:**

- Values at rounding boundaries may round in the wrong direction
- Multi-step calculations accumulate representation errors
- Display artifacts ("280.00000000000003 mL") erode clinician trust
- Equality comparisons fail unexpectedly

Research shows that errors in decimal point placement and mathematical calculation account for **59.5% of dosage errors** (Lesar et al., 1997). While IEEE 754 representation errors are orders of magnitude smaller than human arithmetic errors, a tool that introduces *any* arithmetic artifact undermines its purpose.

### 5.2 Use a Decimal Arithmetic Library

**This is a strong recommendation, not optional for safety-critical calculations.** Use a library that represents decimal values exactly:

| Library | Size (min+gz) | Rounding Modes | Best For |
|---------|--------------|----------------|----------|
| **Decimal.js** | ~20 KB | 9 modes (including ROUND_HALF_UP, ROUND_DOWN) | Safety-critical applications with configurable rounding |
| **big.js** | ~6 KB | Basic rounding | Minimal footprint, basic arithmetic |
| **bignumber.js** | ~16 KB | Multiple modes | Financial applications |

**Decimal.js** is the recommended choice for clinical calculators because:
- It supports all clinically relevant rounding modes (see below)
- `new Decimal('0.1').plus('0.2').toString() === '0.3'` -- no artifacts
- Configurable precision (default 20 significant digits)
- It is the arithmetic backend used by math.js itself

**Critical implementation detail:** Always construct Decimal instances from **string representations**, not native floats. `new Decimal('0.1')` is exact. `new Decimal(0.1)` inherits the IEEE 754 representation error.

### 5.3 Rounding Standards in Clinical Contexts

#### USP <1160> (Pharmaceutical Calculations)

The governing standard for pharmaceutical rounding is **USP General Chapter <1160>**:

> "Numbers should not be rounded until the final calculations for the reportable value have been completed. Intermediate calculations may be rounded for reporting purposes, but the original (not rounded) value should be used for any additional required calculations."

This means:
- **Internal computation uses full precision throughout all intermediate steps**
- **Rounding is applied only to the final output**
- **Transcripts may show rounded intermediate values for readability, but the unrounded values must be used in subsequent calculations**

#### Standard Rounding Mode

USP <1160> prescribes **ROUND_HALF_UP**: if the digit to the right of the rounding position is 5 or greater, round up. This is the standard taught in pharmacy education.

#### "Round Down for Safety"

In certain clinical contexts, **rounding down** (toward zero) is standard practice:

- **Pediatric dosing:** Many institutions round down to prevent overdose, particularly for neonatal patients
- **Narrow therapeutic index drugs** (digoxin, insulin, chemotherapy agents): doses are either not rounded or rounded conservatively
- **General tolerance:** No greater than 115% or less than 90% of the ordered value; narrower (5% or less) for narrow therapeutic index drugs

Protocol/formula definitions should allow specifying the rounding mode per output, not hard-code a single mode.

#### Syringe Increment Rounding

Rounding to measurable syringe increments is common but **not universally standardized**. Increments depend on syringe size:

| Syringe Size | Measurable Increment |
|-------------|---------------------|
| 1 mL | 0.01 mL |
| 3 mL | 0.1 mL |
| 5 mL | 0.2 mL |
| 10 mL | 0.2 mL |
| 20 mL | 1 mL |

If your calculator produces volume outputs, consider allowing protocols to specify increment-based rounding in addition to decimal-place rounding.

### 5.4 Clinically Meaningful Precision by Calculation Type

There is no point computing to 20 decimal places if the clinical measurement is accurate to 1 decimal place. Match your **display precision** (not your internal precision) to clinical reality:

| Calculation Type | Display Precision | Rationale |
|-----------------|-------------------|-----------|
| Weight-based dose (mg) | 1-2 decimal places | Limited by scale accuracy (~0.1 kg) |
| Volume (oral liquid) | 0.1 mL (>1 mL); 0.01 mL (<1 mL) | Limited by syringe graduations |
| BSA-based dose | 2 decimal places on BSA (m^2) | BSA formulas themselves have ~5% inherent error |
| IV infusion rate | 0.1 mL/hr (volumetric pump) | Limited by pump resolution |
| Tablet doses | Whole or half tablets | Limited by physical divisibility |
| Concentration | 2-3 significant figures | Limited by assay precision |

---

## 6. Expression Engine Safety

If your calculator evaluates user-defined or protocol-defined formulas (as opposed to hard-coded calculations), the expression evaluation engine is the single most critical safety component.

### 6.1 Never Use eval() or new Function()

This should go without saying, but: **never evaluate formula strings using JavaScript's built-in code execution mechanisms.** `eval()`, `new Function()`, and `setTimeout` with string arguments all execute arbitrary JavaScript, creating both security vulnerabilities and non-deterministic behavior.

### 6.2 Known Vulnerabilities in Expression Libraries

Before choosing a library, be aware:

- **expr-eval:** CVE-2025-12735 (CVSS 9.8, Critical) -- remote code execution via crafted context objects. All versions through 2.0.2 are affected. The project is unmaintained with no fix. **Do not use.** A patched fork (expr-eval-fork v3.0.0+) exists.
- **math.js:** Historical sandbox escape vulnerabilities (e.g., via prototype chain traversal like `Math.floor.constructor("return 1")()`). The library has been patched, but the attack surface is large due to the library's breadth.

### 6.3 Recommended Approaches

For clinical calculators with a **restricted expression grammar** (arithmetic, comparisons, boolean logic, variable references), the following approaches are safe:

| Approach | Pros | Cons |
|----------|------|------|
| **Custom recursive descent parser** (~200-400 lines) | Total control over grammar; zero supply-chain risk; tiny bundle; deterministic by construction | Development and testing cost; must handle edge cases yourself |
| **jsep (parser) + custom evaluator** | Mature, well-tested parser; you control the evaluator; ~5 KB | Still requires writing the evaluator |
| **Filtrex** | Sandboxed compilation; no loops or recursion possible; ~10 KB | Spreadsheet-oriented syntax; less control over grammar |

For a restricted grammar (arithmetic operators, comparisons, boolean operators, parentheses, and variable references), a custom parser is **the strongest safety choice** for a clinical tool. The grammar is simple enough to be tractable, and it eliminates:
- Supply chain risk (no third-party CVEs)
- Sandbox escape risk (no sandbox to escape -- the language simply cannot express dangerous operations)
- Non-determinism (no hidden state, no closures over external scope)

### 6.4 Expression Engine Design Principles

Regardless of implementation approach:

1. **The grammar must be closed.** Define exactly which operations are allowed. Anything not explicitly allowed is a parse error. For most clinical calculators: `+ - * /`, parentheses, comparisons (`< > <= >= == !=`), boolean operators (`&& || !`), numeric/string/boolean literals, and variable references.

2. **No implicit type coercion.** `"5" + 3` should be a type error, not `"53"` or `8`. Explicit types prevent an entire class of subtle bugs.

3. **All variables must resolve from a known scope.** The evaluator should receive a flat scope map (constants, inputs, prior step outputs). Any reference to an undefined variable is a hard error, not `undefined` or `NaN`.

4. **Division by zero is a hard error.** Do not produce `Infinity` or `NaN`. Halt the calculation and report the error.

5. **Build transcript generation into the evaluator.** Each evaluation step should automatically capture the original expression, the substituted values, and the result. This is dramatically easier to do inside the evaluator than to reconstruct after the fact.

---

## 7. Validation and Testing Standards

### 7.1 Applicable Standards

| Standard | Scope | Key Requirement |
|----------|-------|----------------|
| **IEC 62304** (voluntary for non-device software) | Medical device software lifecycle | Documented verification including testing; 100% branch coverage for Class C |
| **GAMP 5** | Pharmaceutical computerized system validation | Risk-based validation; custom applications (Category 5) require the most extensive testing |
| **FDA Computer Software Assurance (CSA)** | FDA-regulated software | Risk-based critical thinking approach; focus testing effort on highest-risk functions |
| **USP <1160>** | Pharmaceutical calculations | Calculations must be verified for correctness |

### 7.2 Test Case Categories for Clinical Calculators

Every calculation protocol/formula should ship with test cases covering:

1. **Happy path:** Standard inputs producing expected outputs
2. **Boundary values:** For every numeric input and constraint:
   - At minimum, below minimum, just above minimum
   - At maximum, above maximum, just below maximum
   - At zero, negative values (if applicable)
3. **Unit conversions:** If the tool accepts multiple input units, test each conversion path. Include round-trip verification (convert to canonical unit and back).
4. **Rounding boundaries:** Values that fall exactly on rounding thresholds (e.g., x.x5 for ROUND_HALF_UP)
5. **Floating-point edge cases:** Inputs known to produce IEEE 754 artifacts (e.g., 33.33 kg with a 3 mL/kg rate)
6. **Branch coverage:** Every conditional path exercised
7. **Constraint triggers:** Values just inside and just outside each constraint boundary
8. **Safety check / gate logic:** Every gate type in pass and fail states
9. **Error conditions:** Division by zero, undefined variables, type mismatches
10. **Clinically implausible results:** Outputs that are mathematically correct but should trigger warnings or hard stops

### 7.3 How Many Test Cases?

There is no fixed number. The standard is **risk-based coverage:**

- Every execution path must be exercised by at least one test
- Every boundary condition must be tested from both sides
- For a protocol with N branches, you need at minimum N+1 tests plus boundary cases
- **100% branch coverage of the expression engine itself** is the IEC 62304 Class C standard and is achievable for a restricted grammar

### 7.4 Regression Testing

Include "golden" regression tests: specific input/output pairs **verified by independent hand calculation** that run on every build. These catch regressions in the expression engine, rounding logic, and unit conversion. They are the last line of defense against subtle changes in behavior.

---

## 8. Controlled Substance Considerations

If your calculator is used for controlled substance dosing, additional considerations apply.

### 8.1 DEA Record-Keeping (21 CFR Part 1306)

Every transaction involving a controlled substance must be accurately recorded. Records must show the flow from acquisition to administration to disposal. Records for Schedule III-V must be "readily retrievable" with a minimum 2-year retention.

**Your tool does not prescribe or dispense** -- it calculates. DEA record-keeping requirements do not apply to the tool itself. However, the calculation output will likely become part of DEA-auditable records in the clinical setting. Design the output to be self-contained and intelligible to a non-technical auditor.

### 8.2 EPCS (Electronic Prescribing for Controlled Substances)

21 CFR Part 1311 governs electronic prescribing of controlled substances, including two-factor authentication, FIPS 140-2 cryptographic compliance, and tamper-evident audit trails. **EPCS does not apply to calculators** -- only to prescribing systems.

However: **if your tool ever stores transcripts server-side, EPCS audit trail requirements could attach.** The stateless architecture is protective.

### 8.3 ISMP High-Alert Medication Requirements

The Institute for Safe Medication Practices classifies many controlled substances as **high-alert medications**. ISMP guidelines are not legally binding but represent the standard of care. Key requirements for high-alert medication tools:

- **Weight must be an explicit, validated input** -- not estimated or carried forward from a previous encounter
- **Unit conversion must be auditable** -- show original value/unit AND converted value/unit. ISMP documents multiple cases of kg/lb confusion causing 2.2x dosing errors.
- **Dose range checking is essential** -- hard stops for values exceeding safe ranges
- **The transcript supports independent double-checking** -- a second practitioner can verify inputs and outputs without being influenced by the first practitioner's expectations

### 8.4 Session Identification

Even in a stateless tool, each calculation "run" should generate a **unique session identifier** (UUID v4) included in the output. This allows clinical records to cross-reference specific calculations if questions arise during audit.

---

## 9. Architecture Recommendations

Based on the regulatory and safety research above, the following architectural patterns are recommended for non-PHI clinical calculators:

### 9.1 Be Stateless

Store nothing. No user accounts, no session data, no calculation history, no PHI. This keeps you outside:
- HIPAA Security Rule (no ePHI to protect)
- 21 CFR Part 11 (no electronic records to manage)
- EPCS audit trail requirements (no prescribing records)
- Data breach notification obligations (no data to breach)

The moment you add server-side storage, many of these frameworks potentially attach.

### 9.2 Make Protocols/Formulas Declarative and Immutable

Define calculation logic as data (e.g., JSON), not code. Once validated and confirmed, a protocol version is immutable -- never edited, only superseded by a new version. This provides:
- **Auditability:** The protocol that produced a past calculation can always be retrieved and verified
- **Reproducibility:** Given the same protocol version and inputs, the same output is guaranteed
- **Tamper-evidence:** SHA-256 hash of the protocol definition, embedded in every output transcript

### 9.3 Show Your Work

Every calculation output must include a full transcript: inputs with units, formula/expression with substituted values, intermediate results, rounding decisions, constraint checks, and final outputs. This is not a nice-to-have -- it directly satisfies FDA CDS Criterion 4 and supports virtually every downstream compliance obligation.

### 9.4 Use Decimal Arithmetic

Use a decimal arithmetic library (Decimal.js or equivalent) for all numeric computation. Never pass clinical values through native IEEE 754 floats. Construct decimal values from string representations of inputs.

### 9.5 Validate at Build Time, Interpret at Runtime

If your tool uses a protocol-driven architecture:
- **Build time:** Validate protocol schemas, parse all expressions, check for undefined variable references, run all test vectors, compute content hashes
- **Runtime:** The same expression evaluator interprets the same validated protocol JSON

This ensures no protocol ships without passing validation, while keeping a single source of truth (the protocol JSON) that is both the audited artifact and the executed artifact.

### 9.6 Generate Session IDs and Timestamps

Every calculation run should produce:
- A UUID v4 session identifier
- An ISO 8601 timestamp with timezone offset
- The protocol/formula version and content hash
- The tool name and version

These cost nothing to generate and provide the metadata needed for downstream audit trail integration.

---

## 10. Summary Decision Matrix

| Regulation / Standard | Applies to Stateless Non-PHI Calculator? | Action Required |
|----------------------|----------------------------------------|-----------------|
| **FDA Medical Device Regulation** | Likely excluded under Cures Act CDS exclusion | Design for Criterion 4 transparency (show your work) |
| **IEC 62304** | No (not a medical device if CDS exclusion applies) | Adopt voluntarily: test vectors, version control, traceability |
| **HIPAA Security Rule** | No (no ePHI stored) | Output format should be audit-trail-friendly |
| **21 CFR Part 11** | No (no electronic records maintained) | Do not add server-side storage or electronic signatures |
| **Joint Commission** | No (applies to the facility) | Output must support facility documentation compliance |
| **CMS Documentation** | No (applies to the provider) | Output must be complete enough for billing documentation |
| **USP <795> / <797>** | No (applies to pharmacy compounding) | Strongest model for calculation record format |
| **ISMP Best Practices** | No (applies to clinical practice) | High-alert medication tools should implement ISMP safeguards |
| **DEA Record-Keeping** | No (tool does not prescribe or dispense) | Output may enter DEA-auditable records; design accordingly |
| **EPCS (21 CFR 1311)** | No (tool does not prescribe) | Avoid adding features that would trigger applicability |
| **ONC Certification** | No (unless seeking certification) | SHA-256 and provenance align with certified HIT standards |
| **EU MDR** | Possibly (more aggressive classification) | Consult EU regulatory counsel if tool will be used in EU |

---

## 11. Sources

### FDA and Device Classification
- FDA Revised CDS Guidance, January 2026 -- [Covington Analysis](https://www.cov.com/en/news-and-insights/insights/2026/01/5-key-takeaways-from-fdas-revised-clinical-decision-support-cds-software-guidance)
- FDA CDS Guidance Updates -- [FDA Law Blog](https://www.thefdalawblog.com/2026/01/a-busy-day-in-the-cdrh-neighborhood-updates-to-the-cds-and-general-wellness-guidance-documents/)
- FDA 2026 CDS Compliance Expectations -- [CITI Program](https://about.citiprogram.org/blog/clinical-decision-support-compliance-fdas-2026-expectations/)
- FDA SaMD Risk Classification -- [OpenRegulatory](https://openregulatory.com/articles/fda-risk-classification-for-software-as-a-medical-device-samd)

### IEC 62304 and Software Lifecycle
- IEC 62304 In-Depth Guide -- [Jama Software](https://www.jamasoftware.com/blog/an-in-depth-guide-to-iec-62304-software-lifecycle-processes-for-medical-devices/)
- IEC 62304 for AI and Other Technologies -- [AAMI](https://array.aami.org/content/news/application-iec-62304-ai-and-other-technologies-s-not-rocket-science-s-computer-science)
- IEC 62304 Safety Classes -- [Johner Institute](https://blog.johner-institute.com/iec-62304-medical-software/safety-class-iec-62304/)

### Audit Trails and Record-Keeping
- Joint Commission Medical Record Documentation -- [Barrins & Associates](https://barrins-assoc.com/tjc-cms-blog/hospitals/closed-medical-records-reviews-tjc-survey-feedback/)
- CMS Documentation Requirements -- [HHS Fact Sheet](https://www.hhs.gov/guidance/document/complying-medical-record-documentation-requirements-fact-sheet)
- HIPAA Audit Trail Requirements -- [AuditBoard](https://auditboard.com/blog/hipaa-audit-trail-requirements)
- 21 CFR Part 11 Scope and Application -- [FDA Guidance](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/part-11-electronic-records-electronic-signatures-scope-and-application)
- 21 CFR Part 11 Applicability Assessment -- [SimplerQMS](https://simplerqms.com/21-cfr-part-11-applicability-assessment/)

### Provenance and Integrity
- ONC Integrity Test Method -- [HealthIT.gov](https://www.healthit.gov/test-method/integrity)
- ONC USCDI Provenance Data Class -- [HealthIT.gov](https://www.healthit.gov/isp/uscdi-data-class/provenance)
- ONC HTI-1 Final Rule -- [Federal Register](https://www.federalregister.gov/documents/2024/01/09/2023-28857/health-data-technology-and-interoperability-certification-program-updates-algorithm-transparency-and)
- ONC DSI Criterion Resource Guide -- [HealthIT.gov](https://www.healthit.gov/sites/default/files/page/2024-05/DSI-Criterion-Resource-Guide_508.pdf)
- FHIR Provenance Resource -- [HL7 FHIR](https://build.fhir.org/provenance.html)
- SHA-256 in Evidence Authentication -- [PageFreezer](https://blog.pagefreezer.com/sha-256-benefits-evidence-authentication)
- EMR Manipulation Detection -- [Evidence Solutions](https://evidencesolutions.com/digital-evidence-articles/electronic-medical-records-manipulation-detection-legal-ramifications)

### Timestamps and Interoperability
- HL7 Timekeeping -- [HL7 Confluence](https://confluence.hl7.org/spaces/SEC/pages/281217656/1.+Time+Keeping)
- HL7 Date/Time Formats -- [iMatix Guide](https://imatix.com/mastering-hl7-date-and-time-formats-a-guide-for-healthcare-integration)
- HL7 FHIR CPG Implementation Guide -- [HL7](https://hl7.org/fhir/uv/cpg/)
- FHIR Dosage Data Type -- [HL7 FHIR](http://hl7.org/fhir/dosage.html)
- CDS Hooks v2.0.1 -- [HL7](https://cds-hooks.hl7.org/)
- CDC Opioid Prescribing Guideline IG -- [HL7 Build](https://build.fhir.org/ig/cqframework/opioid-cds-r4/)

### Pharmaceutical Calculations and Rounding
- USP <1160> Pharmaceutical Calculations -- [USP](https://doi.usp.org/USPNF/USPNF_M99873_06_01.html)
- SafeMedicate Rounding Guidelines -- [SafeMedicate](https://safemedicate.com/downloads/resources/rounding.pdf)
- Pediatric Dose Rounding Protocol -- [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9514771/)
- Pediatric Dose Standardization -- [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8717617/)
- Automated Dose-Rounding Recommendations -- [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC3387858/)

### Medication Safety
- ISMP Targeted Medication Safety Best Practices -- [ISMP](https://www.ismp.org/sites/default/files/attachments/2020-02/2020-2021%20TMSBP-%20FINAL_1.pdf)
- ISMP High-Alert Medications List -- [ECRI](https://home.ecri.org/blogs/ismp-resources/high-alert-medications-in-acute-care-settings)
- ISMP Weight-Based Dose Errors -- [ISMP Canada](https://ismpcanada.ca/wp-content/uploads/ISMPCSB2016-09-WeightBasedDoseErrors.pdf)
- ISMP Independent Double Checks -- [ECRI](https://home.ecri.org/blogs/ismp-alerts-and-articles-library/independent-double-checks-worth-the-effort-if-used-judiciously-and-properly)
- NCC MERP Weight Documentation -- [NCC MERP](https://www.nccmerp.org/recommendations-weigh-patients-and-document-metric-weights-ensure-accurate-medication-dosing-adopted)
- ASHP Medication Error Prevention -- [ASHP](https://www.ashp.org/-/media/assets/policy-guidelines/docs/guidelines/preventing-medication-errors-hospitals.ashx)
- Errors in Medication Dosage Equations (Lesar et al., 1997) -- [PubMed](https://pubmed.ncbi.nlm.nih.gov/9559708/)

### Controlled Substances
- DEA EPCS Requirements -- [iBeta](https://www.ibeta.com/dea-epcs-requirements-a-clear-guide-for-prescriber-app-developers/)
- State EPCS Mandates -- [RXNT](https://www.rxnt.com/epcs-mandates/)
- Ketamine Regulatory Landscape -- [Innerwell](https://helloinnerwell.com/reflections/ketamine-laws-by-state)
- Ketamine Laws by State -- [Harris Sliwoski](https://harris-sliwoski.com/ketamine-map/)
- ASA Ketamine Safe Use Guidance -- [ASA](https://www.asahq.org/advocating-for-you/guidance/ketamine-safe-use)
- AANA Ketamine Infusion Checklist -- [AANA](https://www.aana.com/file-download/ketamine-infusion-therapy-checklist/)
- Ketamine Clinical Guidelines Review -- [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC11094435/)

### Expression Engine Safety
- math.js Security Documentation -- [math.js](https://mathjs.org/docs/expressions/security.html)
- math.js Sandbox Escape Research -- [jwlss.pw](https://jwlss.pw/mathjs/)
- CVE-2025-12735 (expr-eval RCE) -- [NVD](https://nvd.nist.gov/vuln/detail/CVE-2025-12735)
- Filtrex Safe Expression Compiler -- [GitHub](https://github.com/joewalnes/filtrex)
- jsep Expression Parser -- [GitHub](https://ericsmekens.github.io/jsep/)

### Decimal Arithmetic
- Decimal.js -- [GitHub](https://github.com/MikeMcl/decimal.js)
- Decimal.js API and Rounding Modes -- [Documentation](https://mikemcl.github.io/decimal.js/)
- IEEE 754-2019 -- [IEEE](https://ieeexplore.ieee.org/document/8766229)
- What Every Computer Scientist Should Know About Floating-Point Arithmetic -- [Oracle](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html)

### Validation and Functional Safety
- GAMP 5 Second Edition -- [ISPE](https://ispe.org/publications/guidance-documents/gamp-5-guide-2nd-edition)
- FDA Computer Software Assurance -- [ISPE](https://ispe.org/pharmaceutical-engineering/march-april-2024/computer-software-assurance-and-critical-thinking)
- IEC 61508 Functional Safety -- [Wikipedia](https://en.wikipedia.org/wiki/IEC_61508)
- ICH E6(R3) GCP Guideline -- [ICH](https://database.ich.org/sites/default/files/ICH_E6(R3)_Step4_FinalGuideline_2025_0106.pdf)

---

*This document was compiled from primary regulatory sources, industry standards, and published research. It is intended as technical guidance for software developers, not as legal or regulatory advice. Organizations deploying clinical calculation tools should consult with regulatory counsel for formal classification determinations.*

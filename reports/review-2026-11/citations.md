# Primary-source citation check — regulatory claims

*Research pass for the November 2026 review of `reports/regulatory-guidance-clinical-calculators.md`.  Produced by an AI research agent (Claude) on 2026-11-29 working from primary sources; reviewed by the opensoladosis PM agent.  Items marked UNVERIFIED could not be confirmed from a primary source and are not relied on in the guidance.*

I've checked all 14 items against primary sources where a primary source would load. Nothing in the repo was edited; the downloads are in `/tmp/cite/`. Five things matter most for the rewrite:

1. **The "Super Intelligence" executive order is real.** It is Executive Order 14434 of September 29, 2026 (91 FR 63129). ONC's HTI-5 final rule already uses the new term.
2. **HTI-5 removes the DSI source-attribute requirements** the doc builds on. The rule takes effect December 28, 2026.
3. **The "100% branch coverage for Class C" claim has no source I could find.** IEC 62304 clause 5.5 is behind a paywall. Drop the claim or present it as our own target.
4. **The patched fork is `expr-eval-fork` 3.0.1, not "3.0.0+".** Version 3.0.0 is itself listed as vulnerable.
5. **The Colorado "50 mg" is a per-container product cap, not a per-session dose maximum.** The same rule lets facilitator and participant agree to "any number of servings".

usp.org, uspnf.com, iec.ch, iso.org and jointcommission.org returned 403 to automated fetches, so every USP item, the IEC 62304 clause text and the old Joint Commission MM wording are marked UNVERIFIED. EUR-Lex was partly blocked, so I took the MDR Rule 11 text from MDCG 2019-11 rev.1, which quotes it. The "50 mg" demo claim isn't anywhere in the current repo tree. The report line numbers below refer to `reports/regulatory-guidance-clinical-calculators.md`.

### 1. FDA Clinical Decision Support (CDS) guidance

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| Reissued January 2026 | CORRECTED (more precise) | https://www.fda.gov/media/109618/download | "Document issued on January 29, 2026. This document supersedes 'Clinical Decision Support Software' issued on January 6, 2026." Docket FDA-2017-D-6569, Final. | 41, 480 |
| Four criteria of §520(o)(1)(E) | CONFIRMED | same | "(1) not intended to acquire, process, or analyze a medical image or a signal from an in vitro diagnostic device or a pattern or signal from a signal acquisition system… (2) intended for the purpose of displaying, analyzing, or printing medical information about a patient or other medical information… (3) intended for the purpose of supporting or providing recommendations to a health care professional about prevention, diagnosis, or treatment… (4) intended for the purpose of enabling such health care professional to independently review the basis for such recommendations…" | 43–50 |
| "Well-understood and accepted sources" (Criterion 2) | CONFIRMED | same | "provided the information's relevance to patient care is supported by well-understood and accepted sources" | 48 |
| Enforcement discretion for a single output | CONFIRMED, but reword | same | "If only one option is clinically appropriate and the software function otherwise meets all criteria… FDA intends to exercise enforcement discretion". Also: a "specific… treatment output or directive… fails Criterion 3". This is enforcement discretion, not a new exclusion. | 49 |
| Software for patients or caregivers is a device | CONFIRMED | same | "Software functions that support or provide recommendations to patients or caregivers – not HCPs – meet the definition of a device." | new |
| Time-critical functions fail Criterion 4 or 3? | CONFIRMED: **Criterion 4** | same, Criterion 4 item (a) | "FDA does not consider software functions intended for a critical, time-sensitive task or decision to meet Criterion 4… (As described in section IV (3), software functions that are intended to replace or direct the HCP's judgment would not meet Criterion 3.)" | 50, 55 |
| Plain-language description of the algorithm | CONFIRMED | same, Criterion 4 item (c) | "The software or labeling provide a plain language description of the underlying algorithm development and validation that forms the basis for the CDS implementation, sufficient for the intended HCP user to understand the basis of the recommendation" | 50, 57, 140, 432 |
| Example 28 (patient bolus insulin calculator) | CONFIRMED, fails **both** criteria | same, §V.C #28 | "…calculating bolus insulin dose… This software is a device function. It does not meet Criterion 3 because it is not intended for an HCP. It does not meet Criterion 4 because it supports time-critical decision-making." | new |
| Does it explicitly cover simple or weight-based dose calculators? | **No.** The CDS guidance's only dose example is #28. | same | Closest Non-Device example (V.A.3.a): "Software function that provides HCPs with recommendations on the use of a prescription drug for a disease… that are consistent with the current version of the drug's FDA-approved labeling." | 53–54 |
| Simple calculators are covered elsewhere | ADD | https://www.fda.gov/media/80958/download (Policy for Device Software Functions and Mobile Medical Applications, September 28, 2022) | Enforcement discretion: "Software functions that perform simple calculations routinely used in clinical practice… medical calculators for: Body Mass Index (BMI)… Mean arterial pressure; Glasgow Coma Scale score; APGAR score…". Device side: "software functions that use patient-specific parameters and calculate dosage or create a dosage plan for radiation therapy" | 53–57, 462 |

### 2. Joint Commission

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| MM.01.01.03 requires documenting the basis for high-alert dosing decisions | UNVERIFIED (site blocks bots). Recommend deleting. | — | No primary text retrieved. | 96, 132 |
| Accreditation 360 renumbering (effective January 1, 2026) | CONFIRMED | https://digitalassets.jointcommission.org/api/public/content/03b59f35a60f4558a4948e48ccb2d415 (TJC webinar transcript, October 2025) | "All standards and EPs have been renumbered in the MM chapter." The new chapter runs MM.11.01.01 to MM.18.01.01; "Standard MM 14.01.01 addresses medication orders." "MM 07.01.03 EP 1… moved… Standard LD 13.01.09, EP 5 requires hospitals to develop and implement policies and procedures that minimize drug errors." "MM 04.01.01 EP 15… RC 12.01.01, EP 5 covers… standing orders, order sets, and protocols." "IM 13.01.01 requires hospitals to use standardized terminology… and dose designations." | 96, 466, 491 |
| What replaced the high-alert standard? Is there a calculation-documentation standard? | UNVERIFIED / none found | https://digitalassets.jointcommission.org/api/public/content/9ca80055182b4274842a5780a94f2c82 (2026 Hospital NPGs) | Goal 14 is "The hospital has a medication management program that focuses on safety." NPG.14.01.01 to 14.06.01 cover pharmacy services, procurement, labeling, anticoagulants, medication information and stewardship. None mentions high-alert medications or dose calculation. | 96, 129–137 |

### 3. DEA record-keeping and EPCS

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| Records are under 21 CFR Part 1306 | CORRECTED: **Part 1304** | https://www.ecfr.gov/current/title-21/section-1304.04 (eCFR current to November 25, 2026) | §1304.04(a): "every inventory and other record required to be kept under this part must be kept by the registrant and be available… for at least 2 years from the date of such inventory or record." | 382, 384 |
| Schedule III–V "readily retrievable" with a 2-year minimum | CORRECTED (two rules conflated) | same | The 2-year period covers all Part 1304 records. "Readily retrievable" is a filing rule for III–V: "maintained either separately from all other records… or in such form that the information required is readily retrievable" (§1304.04(f)(2), (h)(3)). | 384 |
| Scope for practitioners | ADD | https://www.ecfr.gov/current/title-21/section-1304.03 | §1304.03(c): "a registered individual practitioner is not required to keep records of controlled substances… that are prescribed…"; (d) the same for "administered", unless they regularly dispense or administer and charge for it. | 386 |
| EPCS cites FIPS 140-2 | CONFIRMED | https://www.ecfr.gov/current/title-21/section-1311.120 and §1311.08 | §1311.120(b)(16)(i): "must be at least FIPS 140-2 Security Level 1 validated." §1311.08 incorporates "FIPS PUB 140-2… May 25, 2001". The same wording appears in §1311.205(b)(4)(i). | 390 |
| EPCS retention | ADD | https://www.ecfr.gov/current/title-21/section-1311.305 | "(b) Records required by this subpart must be maintained electronically for two years from the date of their creation or receipt." | 392 |
| Status of FIPS 140-2 certificates at NIST's validation program (CMVP) in 2026 | ADD | https://csrc.nist.gov/projects/fips-140-3-transition-effort | "FIPS 140-2 modules can remain active for 5 years after validation or until September 21, 2026, when the FIPS 140-2 validations will be moved to the historical list. Even on the historical list, CMVP supports the purchase and use of these modules for existing systems." The schedule says "September 22, 2026: All FIPS 140-2 certificates are placed on the Historical List". The page gives both dates. Part 1311 still cites 140-2. | 390 |

### 4. ONC HTI-1 and HTI-5

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| HTI-1 "effective January 2025" | CORRECTED | https://www.federalregister.gov/documents/2024/01/09/2023-28857 (89 FR 1192) | "This final rule is effective on February 8, 2024." Separately: "On and after January 1, 2025, only the DSI criterion in Sec. 170.315(b)(11) will be included in the Base EHR definition". | 161 |
| HTI-5 status | ADD: **final** | https://www.federalregister.gov/documents/2026/10/28/2026-21943 (91 FR 67916, RIN 0955-AA09) | "This final rule is effective on December 28, 2026, except for amendatory instructions 7, 10, and 12 which are effective January 1, 2027." | 161, 501 |
| What HTI-5 removed | ADD | same | "remove the source attribute support, source attribute access and modification, and intervention risk management requirements in Sec. 170.315(b)(11)(iv), (v), and (vi)". Also removed: (ii)(B) and the parenthetical "drug-drug and drug-allergy contraindication checking". | 139, 161–165, 472 |
| What HTI-5 retained | ADD | same | It kept §170.315(b)(11) itself and "requirements in Sec. 170.315(b)(11)(ii)(C) for evidence-based DSIs regarding electronic feedback data" (renumbered (ii)(B)). "We have not finalized the removal of the privacy and security related criteria in Sec. 170.315(d)(1) through (13)". So the integrity criterion and FIPS 180-4 stay. | 130, 170 |

### 5. HIPAA Security Rule proposed rule (NPRM)

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| NPRM status | CONFIRMED still proposed; final action slipped to 2027 | https://www.federalregister.gov/documents/2025/01/06/2024-30983 (90 FR 898, RIN 0945-AA22); https://www.reginfo.gov/public/do/eAgendaViewRule?pubId=202510&RIN=0945-AA22 | The Federal Register has only the NPRM for this RIN. The latest Unified Agenda ("Publication ID: 2026") puts it in "Long-Term Actions" with "Final Action 07/00/2027". | 117–121 |
| §164.312(b) wording | CORRECTED | https://www.ecfr.gov/current/title-45/section-164.312 | "Standard: Audit controls. Implement hardware, software, and/or procedural mechanisms that record and examine activity in information systems that contain or use electronic protected health information." It says "audit controls", not "audit trails". | 119 |

A separate HIPAA *Privacy* Rule final rule also exists: 91 FR 74848, November 19, 2026, effective January 19, 2027.

### 6. USP rounding and record retention

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| Title of <1160> | CORRECTED | https://doi.usp.org/USPNF/USPNF_M99873_06_01.html | "〈1160〉 Pharmaceutical Calculations in Pharmacy Practice" (2022). Preview only. | 234, 343, 515 |
| The rounding quote comes from <1160> | UNVERIFIED (USP blocks fetches) | — | Secondary copies place the quoted text in **General Notices 7.20 "Rounding Rules"** ("observed or calculated values shall be rounded off to the number of decimal places that is in agreement with the limit expression…"). That clause is about compendial results checked against limits, not clinical doses. | 236–243 |
| <1160> prescribes ROUND_HALF_UP | UNVERIFIED | — | Not confirmable from a primary source. | 247, 355 |
| <797> records kept 3 years | UNVERIFIED | — | No primary text retrieved. | 113 |

### 7. IEC 62304

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| Current edition | CONFIRMED | https://webstore.iec.ch/en/publication/22794 | "IEC 62304:2006+AMD1:2015 CSV", Edition 1.1, published 2015-06-26, stability date 2028. | 62–80, 485 |
| Second edition published or at final draft (FDIS)? | UNVERIFIED | — | IEC and ISO project pages were blocked. Secondary sources conflict: one says FDIS began May 2026, another expects a committee draft in August 2026. | — |
| "100% branch coverage for Class C" | UNVERIFIED, likely false. Recommend deleting. | — | Clause 5.5 isn't in the free previews, which stop at the table of contents. No primary source supports a coverage percentage. | 340, 370 |

### 8. FDA Computer Software Assurance (CSA)

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| Final date and 2026 supersession | ADD | https://www.fda.gov/media/188844/download | "Document issued on February 3, 2026. This document supersedes 'Computer Software Assurance for Production and Quality System Software,' issued September 24, 2025." It is retitled "…Quality Management System Software". | 342, 554 |
| Scope is "FDA-regulated software" | CORRECTED | same, §III | "computers or automated data processing systems used as part of production or the quality management system for medical devices… This guidance does not provide recommendations for the design and development verification or validation requirements for device software functions". | 342 |

### 9. 21 CFR Part 11 and ICH E6(R3)

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| Part 11 scope | CONFIRMED | https://www.ecfr.gov/current/title-21/section-11.1 | §11.1(b): "applies to records in electronic form that are created, modified, maintained, archived, retrieved, or transmitted, under any records requirements set forth in agency regulations." §11.10(a): "Validation of systems to ensure accuracy, reliability, consistent intended performance…" | 417, 465 |
| E6(R3) on dosing tools | ADD (the doc's "Part 11: No" row understates this) | https://database.ich.org/sites/default/files/ICH_E6%28R3%29_Step4_FinalGuideline_2025_0106.pdf; FDA adopted it as final, September 2025 (docket FDA-2023-D-1955) | 4.3.4(e): "protocol-specific configurations and customisations, including automated data entry checks and calculations, should be validated." 4.3.4(h): validation "especially for critical functionality, such as randomisation, dosing and dose titrations and reductions". 2.12.10(c): investigator-deployed systems must meet section 4 "proportionate to the risks". | 417, 465, 556 |
| FDA's clinical-investigation Q&A | ADD | https://www.fda.gov/media/166215/download (Final, October 2024) | Q7: use "a risk-based approach for validating the electronic systems they deploy". | 494–495 |

### 10. EU MDR and EU AI Act

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| Rule 11 | CONFIRMED (via MDCG, which quotes it) | https://health.ec.europa.eu/document/download/b45335c5-1679-4c71-a91c-fc7a4d37f12b_en?filename=mdcg_2019_11_en.pdf (MDCG 2019-11 rev.1, June 2025) | "Software intended to provide information which is used to take decisions with diagnosis or therapeutic purposes is classified as class IIa, except if… death or an irreversible deterioration… class III; or a serious deterioration… class IIb." | 84 |
| Is a dose calculator device software in the EU? | CONFIRMED: yes | same | "Drug planning systems (e.g. chemotherapy) are intended to calculate the drug dosage to be administered to a specific patient and therefore are qualified as medical devices." Also "MDSW app that calculates anticoagulant dosage…" and "MDSW that analyse patient-specific data to suggest dosage adjustments". | 84, 473 |
| MDR revision proposal | ADD | https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2025/0404(COD) | COM(2025) 1023, December 16, 2025. Parliament status "Awaiting committee decision"; indicative plenary January 18, 2027. | 82–84 |
| AI Act timelines | ADD | https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:L_202601744 (Reg. (EU) 2026/1744, adopted July 8, 2026, Official Journal July 24, 2026) | New Art. 113: high-risk rules apply "(i) 2 December 2027 as regards AI systems classified as high-risk pursuant to Article 6(2) and Annex III; and (ii) 2 August 2028 as regards… Article 6(1) and Annex I". It entered into force "on the third day following that of its publication", i.e. July 27, 2026. | new |
| Is a deterministic calculator an "AI system"? | ADD: outside the definition | https://ai-act-service-desk.ec.europa.eu/sites/default/files/2026-01/guide-definition_en.pdf (C(2025) 5053 final) | Para 40: "should not cover systems that are based on the rules defined solely by natural persons to automatically execute operations." Para 46: basic data processing systems "operate based on fixed human-programmed rules, without using AI techniques… standard spreadsheet software applications…" | new |

### 11. UK MHRA

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| MHRA position on dose calculators | ADD | https://assets.publishing.service.gov.uk/media/6abf6c8c943e890cb55e5e52/Medical_device_stand-alone_software_including_apps__including_IVDMDs.pdf (v1.10g; gov.uk page last updated July 1, 2023) | "Decision support software is usually considered a medical device when it applies automated reasoning such as a simple calculation… For example, dose calculations". "Software is most likely to be a device if: …It is intended to influence the actual treatment - dose". | new §2.x |
| MHRA clinical calculators appendix | ADD | https://assets.publishing.service.gov.uk/media/64a7d23c7a4c230013bba33e/Appendix_2_-_clinical_calculators.pdf | "Calculators linked to specific devices/drugs are likely to qualify as devices whatever the complexity of the calculation." Simple +, −, ×, ÷ calculations are "usually easily verified". "You should always provide details of the formula used and details of the source research for any calculator." | new |

### 12. expr-eval CVE-2025-12735

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| CVSS 9.8 Critical | CORRECTED (the score depends on the source) | https://nvd.nist.gov/vuln/detail/CVE-2025-12735 | NVD lists only a Secondary v3.1 score from CISA-ADP: 9.8, AV:N/AC:L/PR:N/UI:N. There is no NVD-primary score. CWE-94. CISA's prioritization (SSVC): exploitation "poc", automatable "yes", impact "total". | 300 |
| GitHub advisory score | ADD | https://github.com/advisories/GHSA-jc85-fpwf-qm7x | Severity "high", CVSS v4 **8.6** (CVSS:4.0/AV:L/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/…). | 300, 542 |
| Affected versions and fix | CORRECTED | same, plus the npm registry | `expr-eval` "<= 2.0.2", no patched version; the latest release is still 2.0.2 from 2019. `expr-eval-fork` "<= 3.0.0", first patched **3.0.1** (December 9, 2025); latest 3.0.3. NVD's affected-product list also flags fork 3.0.0. | 300 |

### 13. Colorado Natural Medicine (psilocybin) program

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| Facilitators are health care professionals | CORRECTED: not necessarily | https://www.coloradosos.gov/CCR/DisplayRule.do?action=ruleinfo&ruleId=3453 (4 CCR 755-1, effective December 5, 2025) | Rule 2.2(A)(3): "Applicants need not hold any secondary licensure." Rule 2.5(A)(1): a Clinical Facilitator "must hold current and active Colorado licensure in a profession that authorizes them to diagnose and treat". | not in this doc |
| "50 mg state regulatory maximum" | CORRECTED: a container cap, not a dose cap | https://www.coloradosos.gov/CCR/DisplayRule.do?action=ruleinfo&ruleId=3450 (1 CCR 213-1, emergency rule effective August 12, 2026) | Rule 8030(C): "A serving… no more than 10 milligrams of Total Psilocin… A container… no more than 50 milligrams of Total Psilocin… The Participant and Facilitator can agree to any number of servings or partial servings… during an Administration Session." 4 CCR 755-1 Rule 6.17(F) dosage must "meet the generally accepted professional standards of practice"; its top session-length tier is "between 10 and 50 milligrams". | demo only |
| State rule on dosing tools | None found | both rule sets | Neither rule set mentions calculation tools or software. | — |

### 14. "AI" renamed "Super Intelligence"

| Claim | Verdict | Primary URL | Operative quote | Report lines |
|---|---|---|---|---|
| The executive action exists | CONFIRMED | https://www.federalregister.gov/documents/2026/10/02/2026-20321/inaugurating-the-era-of-super-intelligence (EO 14434, September 29, 2026; 91 FR 63129) | §1: "the executive branch shall use the terms 'Super Intelligence' and 'SI' in place of 'Artificial Intelligence' and 'AI'". §2(b): "Nothing in this section requires the alteration of previously issued regulations…". §3(a): SI means the technologies covered by "'artificial intelligence' as defined in section 9401(3) of title 15". | 57 |
| Agencies are already using it | CONFIRMED | HTI-5 (item 4) | "fully remove the super intelligence 'model card' requirements"; "Office of the HHS Chief Super Intelligence Officer (previously Chief Artificial Intelligence Officer)". It cites EO 14434 in footnote 3. | 161 |
| Bearing on FDA terminology | No legal effect found; FDA adoption UNVERIFIED | — | The order is terminology-only and doesn't change legal definitions. The device exclusion in §520(o) says "software function", and the January 2026 CDS guidance still says "AI/ML techniques". I found no FDA document using "SI". The 15 USC 9401(3) definition requires "use model inference", which a rule-based calculator doesn't do (my reading; text via the LII mirror at https://www.law.cornell.edu/uscode/text/15/9401). | — |

---

### Revised §11 Sources (ready to paste)

```markdown
## 11. Sources

### FDA and Device Classification
- FDA, *Clinical Decision Support Software* (final; issued Jan 29, 2026; supersedes Jan 6, 2026 version) -- [FDA](https://www.fda.gov/media/109618/download)
- FDA, *Policy for Device Software Functions and Mobile Medical Applications* (Sept 28, 2022) -- [FDA](https://www.fda.gov/media/80958/download)
- FD&C Act §520(o)(1)(E) (as quoted in the CDS guidance, §II)
- Executive Order 14434, *Inaugurating the Era of Super Intelligence* (Sept 29, 2026; 91 FR 63129) -- [Federal Register](https://www.federalregister.gov/documents/2026/10/02/2026-20321/inaugurating-the-era-of-super-intelligence)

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
- IEC 62304 for AI and Other Technologies -- [AAMI](https://array.aami.org/content/news/application-iec-62304-ai-and-other-technologies-s-not-rocket-science-s-computer-science) (secondary; source of the AAMI quote in §2.3)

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

### Timestamps and Interoperability
- HL7 Timekeeping -- [HL7 Confluence](https://confluence.hl7.org/spaces/SEC/pages/281217656/1.+Time+Keeping)
- HL7 FHIR CPG Implementation Guide -- [HL7](https://hl7.org/fhir/uv/cpg/)
- FHIR Dosage Data Type -- [HL7 FHIR](http://hl7.org/fhir/dosage.html)
- CDS Hooks v2.0.1 -- [HL7](https://cds-hooks.hl7.org/)
- CDC Opioid Prescribing Guideline IG -- [HL7 Build](https://build.fhir.org/ig/cqframework/opioid-cds-r4/)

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
- NCC MERP Weight Documentation -- [NCC MERP](https://www.nccmerp.org/recommendations-weigh-patients-and-document-metric-weights-ensure-accurate-medication-dosing-adopted)
- Lesar et al., 1997 -- [PubMed](https://pubmed.ncbi.nlm.nih.gov/9559708/)

### Controlled Substances
- 21 CFR 1304.03 and 1304.04 (records; 2-year retention) -- [eCFR](https://www.ecfr.gov/current/title-21/part-1304)
- 21 CFR Part 1311 (EPCS; §1311.08 FIPS 140-2 IBR; §1311.305 retention) -- [eCFR](https://www.ecfr.gov/current/title-21/part-1311)
- NIST CMVP, FIPS 140-3 Transition Effort -- [NIST CSRC](https://csrc.nist.gov/projects/fips-140-3-transition-effort)
- Colorado 4 CCR 755-1, Office of Natural Medicine Licensure (facilitators) -- [Colorado SOS](https://www.coloradosos.gov/CCR/DisplayRule.do?action=ruleinfo&ruleId=3453)
- Colorado 1 CCR 213-1, Natural Medicine Division Rules (Rule 8030) -- [Colorado SOS](https://www.coloradosos.gov/CCR/DisplayRule.do?action=ruleinfo&ruleId=3450)
- ASA Ketamine Safe Use Guidance -- [ASA](https://www.asahq.org/advocating-for-you/guidance/ketamine-safe-use)

### Expression Engine Safety
- CVE-2025-12735 -- [NVD](https://nvd.nist.gov/vuln/detail/CVE-2025-12735) · [GitHub Advisory GHSA-jc85-fpwf-qm7x](https://github.com/advisories/GHSA-jc85-fpwf-qm7x) · [CERT/CC VU#263614](https://kb.cert.org/vuls/id/263614)
- expr-eval-fork (patched ≥3.0.1) -- [npm](https://www.npmjs.com/package/expr-eval-fork)
- math.js Security Documentation -- [math.js](https://mathjs.org/docs/expressions/security.html)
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
```

I dropped the secondary sources that primary sources now replace: Covington, FDA Law Blog, CITI, OpenRegulatory, Jama, Johner, Barrins, AuditBoard, SimplerQMS, iBeta, RXNT, PageFreezer, Evidence Solutions, iMatix, SafeMedicate, Wikipedia and the ketamine law blogs. Add any back if the prose still quotes them.

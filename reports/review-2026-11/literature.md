# Literature review — clinical calculation errors, double checks, calculator accuracy

*Research pass for the November 2026 review of `reports/regulatory-guidance-clinical-calculators.md`.  Produced by an AI research agent (Claude) on 2026-11-29 working from primary sources; reviewed by the opensoladosis PM agent.  Items marked UNVERIFIED could not be confirmed from a primary source and are not relied on in the guidance.*

I verified the Lesar citation and 29 sources for the seven claims. All PubMed records were pulled through NCBI E-utilities (`efetch`), which returns the same record as the PubMed page. Opening pubmed.ncbi.nlm.nih.gov directly hit a cookie wall, so treat each PubMed URL below as "record read via E-utilities". DOIs were checked to resolve at doi.org or with Crossref. I made no edits to the repo.

## Lesar: the reviewer is half right

**PMID 9559708 does contain the 59.5% figure, but the doc mis-cites it and overstates it.**

- **What the PMID actually is:** Lesar TS (sole author). "Errors in the use of medication dosage equations." *Arch Pediatr Adolesc Med* 1998;152(4):340-4. doi:10.1001/archpedi.152.4.340. PMID 9559708.
- **Exact abstract wording:** "Errors in decimal point placement, mathematical calculation, **or expression of dosage regimen** accounted for 59.5% of dosage errors. The dosage equation was wrong in 29.5%."
- **The denominator:** 200 consecutive prescribing errors that involved dosage equations, at one tertiary hospital. 69.5% of them involved children, and 42% put the patient at risk of serious harm.
- **What's wrong in the doc:**
  - It says "Lesar et al., 1997"; the paper is single-author, 1998.
  - The doc's list title is close but not exact.
  - It drops "expression of dosage regimen".
  - It implies 59.5% of *all* dosage errors. It's 59.5% of errors that already involved an equation.
- **The 1997 JAMA paper is a different paper with different numbers:** Lesar TS, Briceland L, Stein DS. "Factors related to errors in medication prescribing." *JAMA* 1997;277(4):312-7. doi:10.1001/jama.1997.03540280050033. PMID 9002494. Of 696 errors with potential for harm:
  - "incorrect dosage calculations (77 errors, 11.1%)"
  - "use of calculations, decimal points, or unit and rate expression factors (122 errors, 17.5%)"
  - Overall rate was 3.99 errors per 1000 orders.
- **Suggested fix:** either cite 1998/9559708 with the full wording and the "of equation-involving errors" scope, or cite JAMA 1997 with 17.5%. Citing both works well: 17.5% of all serious prescribing errors, and 59.5% of the ones that involve an equation.
- **A third Lesar paper is useful:** Lesar TS. "Tenfold medication dose prescribing errors." *Ann Pharmacother* 2002;36(12):1833-9. doi:10.1345/aph.1C032. PMID 12452740. Of 200 tenfold errors, 45% were potentially serious. Associated factors: "multiple zeroes in the dose (45%), use of equations or calculations to determine dose (27% total cases, 92.3% of pediatric cases), dose amount less than 1 (25%)". Good for §5.1 and §5.4.

## 1. How often dose calculation errors happen (pediatric, 10-fold)

| Citation | ID | Finding | Doc section |
|---|---|---|---|
| Kaushal R et al. Medication errors and adverse drug events in pediatric inpatients. *JAMA* 2001;285(16):2114-20 | doi:10.1001/jama.285.16.2114, PMID 11311101 | 616 errors in 10,778 orders (5.7%). The potential-ADE rate was "3 times higher" than in a prior adult study. Most occurred at ordering, most commonly as dosing errors. | §1, §5 |
| Wong IC et al. Incidence and nature of dosing errors in paediatric medications: a systematic review. *Drug Saf* 2004;27(9):661-70 | doi:10.2165/00002018-200427090-00004, PMID 15230647 | 11 of 16 studies found dosing errors the most common type, and "10-fold overdoses caused by calculation errors have led to serious consequences". | §1, §5 |
| Doherty C, Mc Donnell C. Tenfold medication errors: 5 years' experience… *Pediatrics* 2012;129(5):916-24 | doi:10.1542/peds.2011-2526, PMID 22473367 | 252 tenfold errors among 6,643 reports, 22 with harm. "Errors of dose calculation, documentation of decimal points, and confusion with zeroes were frequent contributing causes." | §5.1, §5.4 |
| Rowe C, Koren T, Koren G. Errors by paediatric residents in calculating drug doses. *Arch Dis Child* 1998;79(1):56-8 | doi:10.1136/adc.79.1.56, PMID 9771254 | Under written-test conditions, 3 of 34 (1993) and 4 of 30 (1995) residents made 10-fold errors. | §9.3 (why a calculator) |
| Glover ML, Sussmane JB. Assessing pediatrics residents' mathematical skills… *Acad Med* 2002;77(10):1007-10 | doi:10.1097/00001888-200210000-00013, PMID 12377676 | Mean score below 70% even **with calculators allowed**. "Seven residents committed tenfold dosing errors, and one resident committed a 1,000-fold dosing error." | §9.3 |

## 2. kg vs lb confusion

| Citation | ID / URL | Finding | Doc section |
|---|---|---|---|
| Bailey BR, Gaunt MJ, Grissinger M. Update on medication errors associated with incorrect patient weights. *Pa Patient Saf Advis* 2016;13(2):50-57 | https://patientsafety.pa.gov/ADVISORIES/Pages/201606_50.aspx (opened) | 1,291 reports from 2008 to 2015. 74.8% reached the patient. lb/kg confusion was 23.2% (n=300). 0.9% (n=11) caused harm. The 2009 advisory put lb/kg at 26.9% of 479 reports; I only saw that in search results, not on the page. | §8.3 |
| Hirata KM et al. Pediatric weight errors and resultant medication dosing errors in the ED. *Pediatr Emerg Care* 2019;35(9):637-42 | doi:10.1097/PEC.0000000000001277, PMID 28976456 | Weight errors appeared in 0.63% of 79,000 encounters, but 34% of those led to dosing errors. "Common weight errors included the weight in pounds being substituted for the weight in kilograms and decimal placement errors." | §8.3, §7.2 item 3 |
| Ward CE et al. Effect of documenting patient weight in kilograms on pediatric dosing errors in EMS. *Prehosp Emerg Care* 2023;27(2):263-8 | doi:10.1080/10903127.2022.2028045, PMID 35007470 | Dose error rate 22% with a documented kg weight vs 26% without. Epinephrine 34% vs 56%. | §8.3 |

## 3. CDS and calculators cut errors, and also create new ones

| Citation | ID | Finding | Doc section |
|---|---|---|---|
| Kirk RC et al. Computer calculated dose in paediatric prescribing. *Drug Saf* 2005;28(9):817-24 | doi:10.2165/00002018-200528090-00006, PMID 16119974 | Error rate 12.6% with computer-calculated doses vs 28.2% traditional (adjusted RR 0.436). | §1, §9 |
| Kadmon G et al. Computerized order entry with limited decision support to prevent prescription errors in a PICU. *Pediatrics* 2009;124(3):935-40 | doi:10.1542/peds.2008-2737, PMID 19706588 | Order entry alone barely helped (5.5% to 5.3%) and "new types of MPEs appeared". Adding weight-based dose limits cut potential ADEs from 2.5% to 0.8%. | §8.3 (range checks) |
| Rinke ML et al. Interventions to reduce pediatric medication errors: a systematic review. *Pediatrics* 2014;134(2):338-60 | doi:10.1542/peds.2013-3531, PMID 25022737 | Computerized order entry with decision support vs without: "36% to 87% reduction in prescribing errors". | §1 |
| Koppel R et al. Role of CPOE systems in facilitating medication errors. *JAMA* 2005;293(10):1197-203 | doi:10.1001/jama.293.10.1197, PMID 15755942 | One system "facilitated 22 types of medication error risks". Three quarters of house staff saw each weekly or more often. | §9 |
| Schiff GD et al. CPOE-related medication errors: analysis of reported errors and vulnerability testing. *BMJ Qual Saf* 2015;24(4):264-71 | doi:10.1136/bmjqs-2014-003555, PMID 25595599 | 63,040 order-entry-related reports in MEDMARX. In testing 13 systems, "298 (79.5%) of the erroneous orders were able to be entered". | §7.2 (test with known-bad inputs) |

## 4. Independent double checks

| Citation | ID | Finding | Doc section |
|---|---|---|---|
| Koyama AK et al. Effectiveness of double checking to reduce medication administration errors: a systematic review. *BMJ Qual Saf* 2020;29(7):595-603 | doi:10.1136/bmjqs-2019-009552, PMID 31391315 | 13 studies: "insufficient evidence that double versus single checking … is associated with lower rates of MAEs or reduced harm". Only 3 studies separated independent from primed checks. | §8.3, §9.3 |
| Westbrook JI et al. Associations between double-checking and medication administration errors… paediatric inpatients. *BMJ Qual Saf* 2021;30(4):320-30 | doi:10.1136/bmjqs-2020-011473, PMID 32769177 | Of 3,563 mandated checks, only 1.0% were independent and 92.5% were primed. Mandated checking showed no association with errors (OR 0.89, p=0.44). Each check took 6.4 min. | §8.3, §9.3 |
| Douglass AM et al. RCT on the effect of a double check on detection of medication errors. *Ann Emerg Med* 2018;71(1):74-82 | doi:10.1016/j.annemergmed.2017.03.022, PMID 28669554 | In simulation, the weight-based dose error was caught by 9% of single-check vs 33% of double-check nurses (CI crosses 1). "In some cases, the second nurse actually dissuaded the first nurse from acting on the error." | §8.3 |

## 5. Accuracy of calculator apps

| Citation | ID | Finding | Doc section |
|---|---|---|---|
| Huckvale K et al. Smartphone apps for calculating insulin dose: a systematic assessment. *BMC Med* 2015;13:106 | doi:10.1186/s12916-015-0314-7, PMID 25943590 | Of 46 apps: only 30% documented the formula, 91% lacked numeric input validation, 59% calculated with missing values, 9% lacked adequate numeric precision, and 67% risked an inappropriate dose. This is the strongest single cite for show-your-work, input validation and precision. | §5, §7.2, §9.3 |
| Bierbrier R, Lo V, Wu RC. Evaluation of the accuracy of smartphone medical calculation apps. *J Med Internet Res* 2014;16(2):e32 | doi:10.2196/jmir.3062, PMID 24491911 | 17 errors in 1,240 tests (98.6% accurate), concentrated in Child-Pugh and MELD; 8 of the 17 were clinically significant. These are general scoring calculators, **not opioid calculators** (the brief conflated the two). | §7 |
| Haffey F, Brady RR, Maxwell S. A comparison of the reliability of smartphone apps for opioid conversion. *Drug Saf* 2013;36(2):111-7 | doi:10.1007/s40264-013-0015-0, PMID 23322549 | This is the opioid conversion study. Across 23 apps, morphine 1 mg converted to codeine gave 3.33-12 mg and to methadone 0.05-0.67 mg. 52% had no stated medical involvement. | §9.2 (protocol provenance) |
| Costantino RC et al. Variability among online opioid conversion calculators… *J Palliat Med* 2022;25(4):549-55 | doi:10.1089/jpm.2021.0041, PMID 34668804 | Recommends using a calculator "only after their own manual calculation, which should be documented in the medical record". | §9.3 |
| Casten M et al. Variability in opioid conversion calculators in critically ill children… *Am J Health Syst Pharm* 2024;81(4):153-8 | doi:10.1093/ajhp/zxad270, PMID 37880811 | 17 calculators gave median rates of 0.06-0.12 mg/kg/h for the same children. | §9.2 |

## 6. Software arithmetic and number handling in real devices

All FDA recall records below were opened at `https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfRes/res.cfm?id=<id>`. The rest came from the openFDA recall API.

| Recall | Class | Finding (verbatim) | Doc section |
|---|---|---|---|
| Insulet Omnipod 5 Android app, Z-0591-2024, id=204607, initiated 2023-11-30 | **Class 1** | "The bolus calculator is not recording the decimal point if it is the first value entered when changing a bolus dose. This may lead to an over-delivery of insulin…" | §5, §7.2 (input parsing) |
| Insulet Omnipod 5 iOS app, Z-2016-2025, id=214077 | Class 2 | Comma not recognized as decimal separator: "0.1 unit recognized as 1 unit". | §7.2 (locale parsing) |
| GE Centricity Laboratory, Z-0865-2014, id=117090 | Class 3 | "Calculated results greater than 6 digits plus a decimal are reported as 0 instead of TOO BIG". | §6.4, §7.2 (silent overflow) |
| Elekta MOSAIQ, Z-0221-2015, id=131263 | Class 2 | "display of incorrect numeric data due to a dose rounding error on printed reports". | §5.3 |
| RaySearch RayStation 4.7, Z-2785-2015, id=137926 | Class 2 | "An error caused by a floating point precision problem" affected isodose display. It's the only "floating point" hit in the whole recall database. | §5.1 |
| ICU Medical LifeShield, Z-0966-2026 (openFDA only) | Class not checked on the FDA page | Concentration limits allowed only 0.1 precision instead of 0.001, "may result in over- or under-delivery". | §5.4 |

Two non-recall sources:

- **Leveson NG, Turner CS.** "An investigation of the Therac-25 accidents." *Computer* 1993;26(7):18-41. doi:10.1109/MC.1993.274940. I OCR'd the Stanford-hosted scan (https://web.stanford.edu/class/cs240/old/sp2014/readings/therac-25.pdf). By my estimate the passage is on p. 34; it's PDF page 17 of 24. Quote: "Since the Class3 variable is 1 byte, it can only contain a maximum value of 255 decimal. Thus, on every 256th pass through the Set-Up Test code, the variable overflows and has a zero value," so the collimator check was skipped. This is a real integer-overflow death case. Supports §5 and §6.
- **Thimbleby H, Cairns P.** "Reducing number entry errors: solving a widespread, serious problem." *J R Soc Interface* 2010;7(51):1429-39. doi:10.1098/rsif.2010.0112. PMID 20375037. Describes "out by 10" errors from a miskeyed decimal point or zero, and says "shockingly few systems make any effort to detect, block or otherwise manage errors". Better interface design halves them. Supports §5 and §7.2.

## 7. Automation bias

| Citation | ID | Finding | Doc section |
|---|---|---|---|
| Goddard K, Roudsari A, Wyatt JC. Automation bias: a systematic review… *JAMIA* 2012;19(1):121-7 | doi:10.1136/amiajnl-2011-000089, PMID 21685142 | 74 studies. Listed mitigations include "the provision of information versus recommendation", which directly backs a transcript over a bare number. | §9.3 |
| Lyell D, Coiera E. Automation bias and verification complexity: a systematic review. *JAMIA* 2017;24(2):423-31 | doi:10.1093/jamia/ocw105, PMID 27516495 | Automation bias was found in single tasks "with high verification complexity". A transcript that lowers verification cost is the design response. | §9.3 |
| Lyell D et al. Automation bias in electronic prescribing. *BMC Med Inform Decis Mak* 2017;17:28 | doi:10.1186/s12911-017-0425-5, PMID 28302112 | Correct decision support cut omission errors by 38-47%. Incorrect decision support *increased* them by 33.3% in low complexity (the other figures were cut off in my extract). | §1, §9.3 |
| Khera R, Simon MA, Ross JS. Automation bias and assistive AI. *JAMA* 2023;330(23):2255-7 | doi:10.1001/jama.2023.22557, PMID 38112824 | Viewpoint. **UNVERIFIED content:** it has no abstract, so I confirmed the metadata only. Use only as a recent framing cite. | optional |

## Where the evidence contradicts or should reshape the doc

1. **§5.1, Lesar:** the year is wrong, "et al." is wrong, the quote is truncated, and the scope is overstated. Details at the top.
2. **§8.3, "supports independent double-checking … without being influenced":** the evidence cuts against this as written.
   - Koyama found no proven benefit from double checks.
   - Westbrook found 92.5% of real checks were primed, with no benefit.
   - Douglass saw checkers talk colleagues out of a correct catch.
   - A transcript that shows the final answer *is* a primed check. For a truly independent check, the second person recomputes from the inputs without seeing the output.
   - The doc should claim "enables verification" and stop short of claiming that double checks are proven to work.
3. **§5.1 framing, "IEEE 754 errors are orders of magnitude smaller":** this is true, but the recall record shows the real software failures sit next to the arithmetic:
   - number parsing (a dropped leading decimal, the comma/period locale mix-up)
   - silent overflow or truncation to 0
   - display rounding and precision limits
   
   Only one floating-point recall exists, and it affected display. Decimal.js is still right. But §5 and §7.2 should weight input parsing, locale, overflow and display at least as heavily as binary float representation.
4. **§8.3, kg/lb at 2.2x:** supported. lb entered as kg gives a 2.2x overdose; the reverse gives a 0.45x underdose. Worth testing both directions.
5. **§9 overall:** Koppel, Schiff and Kadmon show that computerizing dose calculation also creates new error types. The doc currently presents calculators as unambiguously protective; one sentence acknowledging this would make it more credible.

# User Problem Research: Deep Evidence by Domain

**Stage:** 2 — Deep Real-World Opportunity Discovery  
**Date:** November 25, 2026

---

## 1. Domain A — Self-Represented Citizens: Housing, Wage & Benefits Notices

### Who Experiences It & How Frequently
- **Legal Services Corporation (LSC):** Low-income Americans receive no or insufficient legal help for **92%** of their substantial civil legal problems; **74%** of low-income households face at least one civil legal problem per year (eviction, wage disputes, debt, benefits termination).
- **Stanford / NCAJ Research:** **66% to 86%** of litigants in civil courts (eviction, debt collection, family) appear **pro se** (self-represented) against represented landlords/employers (>90% landlord representation).
- **Economic Policy Institute (EPI):** Employers steal **over \$50 billion annually** from low-wage workers through unpaid overtime, sub-minimum wages, and off-the-clock violations, while enforcement recovers under \$1B.
- **Global Context (World Justice Project):** **49%** of people globally experience a legal problem over a two-year period; **43%** suffer severe life/financial/health harm from unresolved issues.

### What Happens When Unsolved
- Missed 3-day / 5-day / 14-day statutory response deadlines cause automatic **default eviction judgments**.
- Uncontested wage theft or wrongful benefit termination ("benefit churn") triggers cascade failures: missed rent, utility shutoffs, shelter entry.
- Cost-benefit studies (NYU / Philadelphia / MA) estimate every \$1 in eviction prevention saves **\$3–\$12** in municipal shelter, foster care, and emergency healthcare costs.

### Why Existing Approaches Fail
- **Legal Aid Overcapacity:** Public legal aid turns away the majority of eligible callers due to funding limits.
- **Consumer AI Chatbots (ChatGPT, Claude, Gemini web):** Users must upload unredacted leases, paystubs, bank statements, immigration/public-benefit notices, or court summonses containing SSNs, home addresses, employer names, and child names. Legal scholars warn consumer AI prompts lack privilege and risk retention/exposure; meanwhile, cloud chatbots frequently hallucinate outdated local housing ordinances when ungrounded.
- **Static Self-Help Portals:** Overwhelming legalese; fail when users only have a photographed notice or zero/spotty connectivity on transit/library Wi-Fi.

---

## 2. Domain B — Family Caregivers & Post-Discharge Medication Safety

### Who Experiences It & How Frequently
- **Burnout & Cognitive Load:** Roughly **78%** of family caregivers report burnout, **87%** report high stress/anxiety, and **50%+** suffer weekly sleep disruption (SonderCare / Cleveland Clinic / A Place for Mom syntheses). Only **~25%** feel prepared at transition.
- **Medication Error Reality:** Clinical studies show home caregiver medication administration error rates between **30% and 89%** depending on polypharmacy complexity (NIH/AHRQ); caregivers self-report an average of **13.5 medication errors/year**.
- **Care Transition Breakdown:** Up to **38%** of discharged patients experience medication nonadherence or management errors post-discharge because rushed hospital paperwork fails to reconcile prior home meds with new prescriptions.

### What Happens When Unsolved
- Double-dosing, missed critical anticoagulants/insulin, unrecognized drug interactions → preventable ER visits and 30-day hospital readmissions.
- Family co-caregiver handoff failures (spouse → adult child → home aide) without an offline-accessible, plain-language source of truth.

### Why Existing Approaches Fail
- **Paper Discharge Packets:** 15–30 pages of dense clinical acronyms, often contradicting pill bottles already at home.
- **Consumer Chatbots:** Patients/caregivers rightly fear uploading raw discharge summaries, lab values, MRNs, and insurance IDs to consumer cloud AI (non-HIPAA, unclear retention).
- **Cloud-Only Med Apps:** Fail inside concrete hospital corridors, rural homes, or basements, and lack real-time reasoning over messy photos of actual pill bottles + handwritten instructions.

---

## 3. Domain C — Older Adults & Families Facing AI-Powered Scams

### Who Experiences It & How Frequently
- **FTC Report (*Protecting Older Consumers 2025–2026*):** Reported fraud losses by adults 60+ surged 5x from ~\$600M (2020) to **~\$3 billion** (2025), with estimated true economic cost up to **\$119.5 billion**.
- **Severity:** Adults 80+ suffered a **\$2,000 median individual loss** (up 21% YoY). Investment scams topped \$1B, government impostors \$448M, business impostors \$422M, romance scams \$384M.
- **Delivery:** Social media and SMS/phone calls; generative AI stripped away spelling/grammar clues that previously exposed phishing.

### Why Existing Approaches Fail
- **Cloud Screenshot Scanners:** Require uploading private SMS threads, bank alerts, family photos, and phone numbers to third-party servers—creating a privacy paradox for a group already terrified of tech-support scams.
- **Alarmist UX:** Technical security warnings cause panic or "false positive fatigue," leading seniors to disable protections.
- **Platform Gap for Web Hackathon:** Most senior smishing happens on mobile SMS/WhatsApp, whereas Chrome Desktop v139+ is primarily a laptop/desktop environment (though email/web/social scams happen on desktop).

---

## 4. Domain D — Parents Navigating Special Education (IEPs)

### Who Experiences It & How Frequently
- Millions of families navigate 20–60 page Individualized Education Programs (IEPs), 504 plans, and psychological evaluations filled with psychometric percentiles and IDEA compliance jargon (ACM DIS / Illinois HCI studies).
- **Power Asymmetry:** Parents face multidisciplinary school district teams alone; lower-income and non-native English families are disproportionately marginalized.

### Why Existing Approaches Fail
- **FERPA & Child Privacy:** Parents paste child names, birth dates, diagnoses, behavioral incidents, and school IDs into consumer ChatGPT—creating permanent commercial cloud records of a minor's disability.
- **Adversarial AI Outputs:** Unconstrained chatbots generate 20-page aggressive legal complaints that derail IEP meetings instead of constructive, IDEA-grounded questions.

---

## 5. Domain E — Medical Billing & Insurance EOB Error Auditing

### Who Experiences It & How Frequently
- Advocacy studies indicate **up to 50%+ of medical bills** contain coding, duplicate-charge, or coverage discrepancies.
- Patients audit itemized bills and Explanation of Benefits (EOBs) on home laptops/desktops—often alongside sensitive diagnoses, provider notes, policy numbers, and SSNs.

### Why Existing Approaches Fail
- Pasting itemized bills into cloud AI exposes full PHI/insurance identifiers; local-only small models cannot cross-check CPT/HCPCS billing rules, No Surprises Act protections, or multi-page EOB math.

---

## 6. Domain F — Investigative Journalists & Human Rights Field Workers

### Who Experiences It & How Frequently
- Field reporters, NGO researchers, and legal investigators handle leaked documents and source interviews where cloud logs or subpoenas destroy source protection.
- **Failure Mode:** Even "no-train" cloud APIs keep 30-day abuse/compliance logs vulnerable to legal process; meanwhile, local-only models miss cross-document verification and public-record grounding.

---

## 7. Cross-Cutting Pattern Observed Across Top Domains

Look closely at Domains A, B, D, E, and F: **they share a profound, concrete, unsolved architectural need**—a **Local-First Privacy Airlock + Hybrid Intelligence Workspace** (or a deeply specialized vertical built on it):
- High-stakes documents/photos (medical discharge & pill bottles, legal/eviction/wage notices, medical bills, IEPs) contain **toxic PII/PHI** that users are rightfully terrified to send to cloud AI—AND users often need to triage them **offline/immediately**.
- Yet **local 3B models alone cannot finish the job**: they have a **9,216-token ceiling**, no PDF/long-doc ingestion, no Google Search grounding for current laws/drug interactions/CPT codes, and weaker multi-step reasoning.
- **The Winning Insight:** When on-device AI acts as a **zero-egress Privacy Airlock, local OCR/vision extractor, and offline first-responder**, and cloud AI (`gemini-4-hydrogen`) acts *exclusively* on **locally-sanitized, user-inspected payloads** for deep multi-document reasoning and live grounded verification, **hybrid AI is not a feature—it is the core trust architecture.**

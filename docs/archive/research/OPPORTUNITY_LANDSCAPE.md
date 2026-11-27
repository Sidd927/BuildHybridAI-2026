# Opportunity Landscape: Cross-Domain Discovery

**Stage:** 2 — Deep Real-World Opportunity Discovery  
**Date:** November 25, 2026  
**Methodology:** Independent cross-sector literature and product investigation across 8 high-impact domains, filtered strictly by (1) verified real-world harm/frequency, (2) structural failure of cloud-only or local-only alternatives, and (3) fit with verified Firebase AI Logic Web Hybrid capabilities.

---

## 1. Macro Thesis: Where Hybrid AI Is Structurally Mandatory (Not Decorative)

Across our research, two recurring structural failures prevent standard cloud-only AI wrappers from serving high-stakes human workflows:

1. **The "Privacy-Before-Intelligence" Paradox:**  
   Millions of ordinary people—patients, family caregivers, tenants, low-wage workers, parents of neurodivergent children, older adults, and journalists—hold deeply sensitive documents or messages (SSNs, diagnoses, bank details, home addresses, eviction notices, paystubs, source identities). They desperately need frontier-class reasoning (1M-token context, statutory/medical grounding, multi-document synthesis) that small 3B-class on-device models cannot provide reliably. Yet pasting unredacted documents into cloud AI leaks irreversible PII/PHI/privileged records.
2. **The "Continuity Across Dead Zones" Paradox:**  
   Field responders, rural health workers, home caregivers in hospital basements/elevators, field inspectors, and travelers frequently operate with intermittent or zero connectivity during the *moment of capture/triage*, yet need heavy cloud synthesis, multi-document cross-checking, and persistent multi-party sync once connectivity returns.

A **Hybrid AI Architecture** resolves both paradoxes through **Asymmetric Split-Inference**:
- **Local Tier (`ONLY_ON_DEVICE` / `PREFER_ON_DEVICE` via Gemini Nano 4 / Chrome Prompt API):** Zero-telemetry, instant, zero-cost, offline-capable *triage, structured extraction, PII/PHI detection & local redaction/pseudonymization, and private draft lookup* within the 9,216-token local window.
- **Cloud Tier (`ONLY_IN_CLOUD` / `PREFER_IN_CLOUD` via `gemini-4-hydrogen` / `gemini-3.8-flash`):** 1,048,576-token multi-document synthesis, deep reasoning, up-to-date Google Search/Maps grounding, and multi-device persistence via Firestore—operating *only* on user-approved, locally-scrubbed payloads (or intentionally escalated non-sensitive queries).

---

## 2. Surveyed Domains Overview

| Domain | Verified Scale / Severity | Why Cloud-Only Fails | Why Local-Only Fails | Fit with Web/Chrome Hybrid Constraints |
|---|---|---|---|---|
| **1. Post-Discharge Family Caregiving & Med-Rec** | 78% caregiver burnout; 30–89% home med error rates; 38% post-discharge nonadherence | Raw EHRs/discharge papers contain PHI; hospital basements/rural homes drop signal; caregiver panic requires instant local lookup | Polypharmacy interaction checks, multi-doc reconciliation across 20-page PDFs, and drug grounding exceed 9.2k local tokens & local model reasoning | **Strong** — Caregivers/nurses use laptops/tablets/Chrome; local image+text triage works offline; cloud `gemini-4-hydrogen` handles multi-PDF synthesis |
| **2. Access to Justice: Tenant, Wage & Benefits Defense** | 92% of low-income US civil legal needs unassisted (LSC); 66–86% unrepresented in court; >\$50B/yr wage theft (EPI) | Paystubs, leases, eviction notices, IDs contain SSNs, addresses, bank accounts; uploading raw files waives privacy & creates breach fear | Local 9k-token model cannot read 40-page leases + municipal codes or ground against current state statutes & legal aid clinics | **Very Strong** — Local pass extracts/redacts PII & classifies deadlines offline; cloud pass grounds anonymized facts against current municipal/labor rules |
| **3. Elder Scam & Financial Fraud Shield** | FTC 2025–2026: \$3B reported elder losses (est. \$119.5B total cost); \$2k median loss for 80+ | Uploading SMS/email/bank screenshots exposes account numbers, family names, private chats | Sophisticated AI-written scams require live URL/domain/entity verification & current FTC/FBI scam pattern grounding | **Strong** — Desktop/web screenshot & message paste works well in Chrome, though elderly users often use phones rather than Chrome Desktop |
| **4. Special Education (IEP) Parent Advocacy** | 30+ page psych-evals & IEPs; severe comprehension & power asymmetry | Child names, DOBs, diagnoses, student IDs trigger severe FERPA/child-privacy fears | Multi-year 30–100 page IEP PDFs vastly exceed 9,216-token local window | **Strong** — Parents commonly review IEPs on desktop/laptop Chrome; PDF limitation on-device can be handled via local text/page extraction + cloud synthesis |
| **5. Investigative Journalism & Source Protection** | Cloud API logs/subpoenas strip reporter's privilege; high risk for whistleblowers | Any cloud transmission risks subpoena, retention logs, or metadata correlation | Complex multi-interview cross-referencing across leaks needs large-context reasoning | **Moderate-Strong** — Niche audience, high trust bar (harder for general hackathon judge empathy than everyday citizen/caregiver pain, plus Chrome flags still send fallback if misconfigured) |
| **6. Disaster / Emergency Field Triage & Reporting** | Infrastructure collapse breaks cloud apps; EOC command blind spots | Cell/power outages render cloud triage unusable during critical minutes | EOC incident synthesis, resource routing, and multi-responder correlation need cloud sync | **Moderate on Web** — Better suited to rugged Android/iOS native hardware than Chrome Desktop |
| **7. Smallholder Crop Diagnostics** | Rural dead zones; high mobile data cost; overlapping visual symptoms | No signal in fields; high bandwidth cost | Regional agronomy & local market remedies need up-to-date cloud grounding | **Weak on Web Desktop** — Target users rely on low-end Android phones, not Chrome Desktop v139+ |
| **8. Medical Billing & EOB Error Auditing** | Up to 50%+ of medical bills contain coding/billing errors; triggers medical debt | EOBs/itemized bills contain full PHI, insurance IDs, diagnoses | CPT/ICD-10 upcoding checks & No Surprises Act rules require 1M-token reasoning & search grounding | **Very Strong** — Patients audit medical bills at home on laptops/desktops in Chrome |

---

## 3. Verification Classification

- **Verified Facts:** Statistics cited from LSC (*Justice Gap Report*), World Justice Project, EPI (*Wage Theft*), FTC (*Protecting Older Consumers 2025–2026*), AHRQ / NIH / *npj Digital Medicine* studies, and official Firebase AI Logic documentation.
- **Evidence-Supported Observations:** Consumer hesitation to upload raw PHI/PII/legal files to cloud chatbots; failure of local small models on multi-page PDFs and statutory/clinical grounding; frequency of Chrome Desktop usage for document-heavy tasks (bills, leases, IEPs, care coordination).
- **Assumptions to Validate:** Which specific workflow delivers the cleanest, unmistakable "aha!" moment in a 3-minute demo and real-world judge test without requiring specialized hardware or niche domain knowledge.

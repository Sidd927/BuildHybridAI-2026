# Hybrid AI Opportunities: Architectural Mapping

**Stage:** 2 — Deep Real-World Opportunity Discovery  
**Date:** November 25, 2026

---

## 1. The Five Genuine Hybrid AI Patterns (Grounded in Firebase AI Logic Constraints)

Remember the verified technical constraints of Firebase AI Logic Web Hybrid:
- **On-Device (Chrome Prompt API / Gemini Nano 4):** Single-turn text & JPEG/PNG image input, JSON/Enum structured output, **9,216-token limit**, zero cloud telemetry, works offline, zero cost, requires Chrome 139+ & `initializeDeviceModel()` after user gesture.
- **In-Cloud (`gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`):** 1,048,576-token limit, PDFs/Office/Audio/Video, multi-turn chat, Google Search & Maps grounding, available free tier, protected by App Check.

We should ONLY pursue opportunities where **splitting work across these two exact capability profiles** produces a strictly superior product:

### Pattern 1: Privacy Airlock (Local Redact/Abstract → Cloud Deep Grounded Synthesis)
- **Local (`ONLY_ON_DEVICE`):** Ingests sensitive text or photographed documents (JPEG/PNG), extracts structured facts + identifies PII/PHI spans locally without a single byte touching the network. Replaces names, SSNs, addresses, MRNs, account numbers with reversible local tokens (`[PERSON_1]`, `[ADDR_1]`, `[ACCT_1]`).
- **Cloud (`ONLY_IN_CLOUD` with `gemini-4-hydrogen` + Search Grounding):** Receives *only* the sanitized, de-identified structure + user's question to perform heavy statutory/clinical/billing analysis, cross-check 20+ page reference PDFs or live web statutes, and return cited action steps.
- **Local Re-Hydration:** Browser re-inserts the real names/dates locally into the generated action plan/letter so the user gets a personalized output without the cloud ever seeing their identity!

### Pattern 2: Offline Immediate Triage → Online Deep Reconciliation
- **Local (`PREFER_ON_DEVICE` / `ONLY_ON_DEVICE`):** Instant offline extraction of deadlines, dosages, severity flags, or checklists in dead zones/transit/hospitals.
- **Cloud (`ONLY_IN_CLOUD`):** Asynchronous enrichment when connectivity returns—full multi-document conflict detection, interaction checking, or multi-party Firestore sync.

### Pattern 3: Sub-9k Local Chunking → 1M-Token Cloud Synthesis
- **Local:** Processes single pages/photos/entries privately within the 9,216-token ceiling.
- **Cloud:** Aggregates sanitized multi-document timelines (e.g., 6 months of paystubs + lease + notice, or 5 discharge summaries + 12 med bottles) inside `gemini-4-hydrogen`'s 1M-token window.

### Pattern 4: Zero-Cost High-Frequency Local Pass → Selective Cloud Escalation
- **Local:** Handles routine classification, formatting, reading-level simplification, and draft refinement at \$0 API cost and zero quota drain.
- **Cloud:** Invoked only when complexity, confidence gaps, or external grounding demands frontier intelligence.

### Pattern 5: Graceful Capability Degradation Across Browsers
- On Chrome 139+ with Gemini Nano 4: full local privacy airlock + offline mode.
- On unsupported browsers (for judging/fallback): transparent device capability banner + client-side deterministic regex/NER privacy scrubber fallback + `PREFER_ON_DEVICE` cloud routing (`gemini-3.5-flash-lite` / `gemini-4-hydrogen`), ensuring **never-broken usability** while **never lying** about `inferenceSource` (`ON_DEVICE` vs `IN_CLOUD`).

---

## 2. Top Problem Spaces Ranked by Hybrid AI Necessity

1. **Self-Represented Citizen / Worker / Tenant Notice & Document Advocate** (Eviction notices, wage/paystub discrepancies, medical/benefit denial letters) — *Needs Privacy Airlock (SSNs, wages, addresses) + Offline Triage (courtroom/transit/library) + Grounded Cloud Law/Rights Lookup (`gemini-4-hydrogen` + Search Grounding) + Local Re-Hydration of response letters.*
2. **Post-Discharge Family Caregiver & Medication Safety Hub** — *Needs Offline Instant Med-Card & Pill-Bottle Triage + PHI Airlock (patient names, MRNs, diagnoses) + Cloud Multi-Doc Med Reconciliation & Drug Interaction Grounding + Shared Co-Caregiver Firestore Sync.*
3. **Medical Billing & Insurance EOB Error Auditor** — *Needs Local PHI Scrubbing (member IDs, SSNs, DOBs, clinic names) + Cloud CPT/No-Surprises-Act Auditing & Appeal Letter Generation.*
4. **Special Education (IEP) Parent Co-Pilot** — *Needs Local Child-PII De-identification (FERPA protection) + Cloud 1M-Token Multi-Year IEP Gap Analysis & Collaborative Meeting Prep.*
5. **Elder Digital Fraud & Phishing Airlock** — *Needs Local Screenshot/Email PII Stripping + Cloud Live URL/Domain/FTC Scam Grounding.*
6. **Investigative Journalist Zero-Trust Source Vault** — *Needs `ONLY_ON_DEVICE` Source Pseudonymization + Cloud Cross-Document Contradiction & Public Record Grounding.*

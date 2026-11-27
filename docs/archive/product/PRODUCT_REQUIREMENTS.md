# Product Requirements Document (PRD): **ShieldDocket**

**Version:** 1.0  
**Stage:** 7 — Product Definition  
**Platform:** Web (Chrome Desktop v139+ w/ Gemini Nano 4 + Responsive Offline-First PWA)

---

## 1. Product Summary
**ShieldDocket** is an offline-resilient, privacy-preserving citizen, tenant, and worker document-defense workspace. Users scan or upload high-stakes personal records (eviction/housing notices, leases, paystubs, public-benefit verification letters, collection notices) into a browser-local vault. On-device AI (`ONLY_ON_DEVICE`) extracts deadlines, computes deterministic wage/threshold checks, and detects/masks PII **before** anything ever leaves the device. After inspecting a side-by-side **Privacy Airlock Diff**, users optionally send *only* the sanitized payload to cloud `gemini-4-hydrogen` with Google Search grounding for municipal/state statutory context and verified local legal-aid referrals—then re-hydrate personalized action packets locally.

---

## 2. Functional Requirements (Prioritized)

### P0 — Core Mission-Critical Flows
1. **Multi-Format Local Ingestion (Zero Upload):**
   - Drag-and-drop / file picker for PNG, JPEG images (`inlineData`), plain text paste, and client-side PDF text extraction (`pdfjs-dist`).
   - Built-in **3 Real-World Case Bundles** (single-click demo fixtures modeled after real citizen cases: *Medicaid Community Engagement Packet [Notice + Paystub + Volunteer Letter]*, *72-Hour Eviction / Nonpayment Notice + Lease Snippet*, and *Hourly Overtime & Paystub Audit*) + custom user documents.
2. **Two-Layer Local Privacy Airlock (`ONLY_ON_DEVICE` + Deterministic Regex):**
   - Layer A (Deterministic): Regex + pattern detectors for SSNs (`XXX-XX-XXXX` / masked variants), bank account/routing numbers, emails, phone numbers, case/employee IDs, and street addresses.
   - Layer B (Semantic On-Device AI): `InferenceMode.ONLY_ON_DEVICE` (with graceful local-fallback disclosure if Chrome Prompt API is unavailable) identifies contextual names, employers, landlords, agencies, and dates, plus extracts structured document fields (dates, deadlines, dollar totals, hours).
   - Token Vault maps every entity deterministically (`[PERSON_1]`, `[EMPLOYER_1]`, `[ADDR_1]`, `[ID_1]`, `[ACCT_1]`) strictly inside browser memory/IndexedDB.
3. **Interactive Airlock Diff Gate:**
   - Side-by-side view: **Original (Locked in Browser)** vs. **Sanitized Payload (Cleared for Cloud)**.
   - Users can click any detected entity to toggle redaction on/off or add a custom redacted phrase before clicking **"Approve & Send Sanitized Brief to Cloud"**.
4. **Deterministic Math & Deadline Engine (Zero-Hallucination Verification):**
   - **Deadline Clock:** Computes exact days remaining from document deadlines (`Dec 9, 2026` → `14 days left` urgency banner).
   - **Paystub & Threshold Math Verifier:** Verifies `regular_hours * regular_rate + overtime_hours * overtime_rate === gross_pay`, `gross_pay - total_deductions === net_pay`, and reconciles multi-document thresholds (e.g., `48.50 work hrs + 20.00 volunteer hrs = 68.50 hrs vs 80 hr req`, while `$705.39 gross ≥ $580 income threshold`!).
5. **Grounded Cloud Legal & Agency Synthesis (`ONLY_IN_CLOUD` via `gemini-4-hydrogen`):**
   - Receives *strictly* the sanitized JSON + broad jurisdiction (City/State).
   - Uses `tools: [{ googleSearch: {} }]` to ground applicable rules, affirmative/administrative options, step-by-step action checklist, and real legal-aid / agency contact paths—returning clickable `GroundingChunk` web citations.
6. **Local Re-Hydration & Printable Action Packet:**
   - Replaces `[PERSON_1]`, `[CASE_1]`, `[EMPLOYER_1]` locally in the generated response letter / hearing request / wage-claim worksheet.
   - Clean `@media print` stylesheet for 1-click PDF/paper printing + Copy button.
7. **Live Hybrid Telemetry Inspector:**
   - Displays real `result.response.inferenceSource` (`"on_device"` vs `"in_cloud"`), model name, latency, token count estimate, PII bytes withheld locally, and Chrome Prompt API availability status.

### P1 — High-Value Firebase & Resilience Features
8. **Offline-First Workspace & Queued Cloud Sync:**
   - IndexedDB persistence (`shielddocket_vault`) stores cases, documents, and cached grounded checklists offline.
   - When offline, users still perform full local triage, redaction, deadline/math checks, and plain-language simplification (`ONLY_ON_DEVICE`), and queue cloud grounding for automatic or 1-click sync once online.
9. **Firebase Authentication + Cloud Firestore Sanitized Case Sync + Intake Handoff:**
   - Optional Anonymous or Google sign-in via Firebase Auth.
   - Saves **strictly sanitized** case timelines & checklists to Cloud Firestore (enforced by Firestore Security Rules + client guard verifying zero PII tokens).
   - Generates a read-only **Sanitized Legal-Aid Intake Share Code** so a volunteer navigator can view the anonymized facts and deadlines without seeing raw documents or SSNs.
10. **Firebase App Check Integration:**
    - Supports `ReCaptchaEnterpriseProvider` for production and `FIREBASE_APPCHECK_DEBUG_TOKEN` strictly gated in local development.
11. **Plain-Language Readability & Spoken Audio Readout:**
    - `PREFER_ON_DEVICE` plain-English 6th-grade summary toggle (works offline!) + optional `gemini-3.8-flash-tts` spoken summary when online (with browser `speechSynthesis` offline fallback).

### P2 — Nice-to-Have Polish (Only if P0/P1 Verified Solid)
- Multi-document cross-file comparison matrix (comparing multiple uploaded paystubs/letters side by side).
- "Panic Purge Local Vault" 1-click wipe of all IndexedDB raw records & token maps.

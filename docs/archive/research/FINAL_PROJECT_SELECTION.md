# Stage 5 — Final Project Selection: **ShieldDocket**

**Selected Concept:** **ShieldDocket** — *Privacy-First Civic, Tenant & Worker Rights Airlock*  
**Platform:** Web (Chrome Desktop v139+ with Gemini Nano 4 via Firebase AI Logic + Responsive Offline-First PWA)  
**Date:** November 25, 2026

---

## 1. What Exactly Are We Building?

**ShieldDocket** is an offline-capable, privacy-preserving document triage and legal-aid preparation workspace for people navigating high-stakes everyday notices and records—**housing/eviction notices & leases, wage/paystub discrepancies, and public-benefit or agency/volunteer verification letters**—without exposing their SSNs, bank accounts, home addresses, or identities to cloud servers.

It implements a visible, auditable **Two-Stage Privacy Airlock + Local Re-Hydration Pipeline** powered by **Firebase AI Logic**:
1. **Stage 1 — Local Vault & Triage (`ONLY_ON_DEVICE` / Offline-Capable):**
   - Accepts photos/scans (JPEG/PNG), pasted text, or local client-parsed PDFs (`pdfjs-dist`).
   - Runs **on-device Gemini Nano 4** (plus deterministic regex patterns for SSNs, EINs, routing/account numbers, phones, emails) completely inside the browser—zero bytes sent over the network, works offline on transit/library/courthouse dead zones.
   - Outputs **structured JSON** (`onDeviceParams.promptOptions.responseConstraint`): document classification, statutory/action **deadlines & countdown**, deterministic **wage/fee arithmetic check**, plain-language summary, and **contextual PII/sensitive entity spans**.
2. **Stage 2 — Interactive Privacy Airlock Diff (Human-in-the-Loop Gate):**
   - Users visually inspect side-by-side what stays **Locked in Browser Vault** (`[PERSON_1]`, `[ADDR_1]`, `[EMPLOYER_1]`, `[ACCT_1]`, `[SSN_1]`) vs. the **Sanitized Payload** cleared for cloud reasoning. Users can toggle/add/remove any masked entity before egress.
3. **Stage 3 — Grounded Cloud Synthesis (`ONLY_IN_CLOUD` via `gemini-4-hydrogen` + Google Search Grounding):**
   - Sends *only* the sanitized abstract payload + broad jurisdiction (e.g., city/state) to `gemini-4-hydrogen` via Firebase AI Logic (protected by App Check).
   - Uses `gemini-4-hydrogen`'s 1M-token window and **Google Search grounding** to cross-check multi-document timelines (e.g., 3 paystubs + employer notice, or lease + 3-day notice), surface relevant state/municipal tenant or labor statutes with clickable official `.gov` citations, and locate nearby free legal-aid clinics / labor boards.
4. **Stage 4 — Local Re-Hydration & Safe Legal-Aid Handoff:**
   - The browser locally re-inserts the user's real names/dates into a **print-ready Response Letter, Evidence Checklist, or Wage Claim Worksheet**.
   - Optionally syncs **strictly sanitized** (zero-PII) case timelines and checklists to **Cloud Firestore**, generating a shareable **Anonymized Legal-Aid Intake Packet** link for a navigator or family helper without leaking raw PII.

---

## 2. Why This Product Deserves to Exist

- **Verified Crisis Scale:**
  - **92%** of substantial civil legal problems among low-income Americans receive no or insufficient legal help (Legal Services Corporation).
  - **66%–86%** of civil court litigants (eviction, debt, wage claims) appear unrepresented (*pro se*) against represented landlords/employers.
  - **>\$50 billion/year** in wage theft hits low-wage workers in the U.S. alone (Economic Policy Institute).
  - Every **\$1** invested in eviction defense returns **\$3–\$12** in avoided shelter, emergency healthcare, and social costs (NYU / municipal studies).
- **Why Existing Solutions Fail:**
  - **Consumer Cloud AI (ChatGPT/Claude/Gemini):** Requires uploading raw SSNs, paystubs, bank accounts, and eviction notices to cloud servers without privilege, leaks PII into logs, fails offline, and often hallucinates local ordinances when ungrounded.
  - **Rigid Court Wizards:** Break on real-world messy photos, paystubs, or multi-document discrepancies.
  - **Local-Only AI:** Cannot read 30-page PDF leases (9,216-token ceiling), cannot verify current 2026 city/state ordinances or legal-aid phone numbers (no Search grounding), and lacks multi-device/legal-aid sharing.

---

## 3. Why Hybrid AI & Firebase AI Logic Are Central (Not Bolted On)

| Requirement | On-Device (`ONLY_ON_DEVICE` / `PREFER_ON_DEVICE`) | In-Cloud (`ONLY_IN_CLOUD` / `gemini-4-hydrogen`) |
|---|---|---|
| **PII / Wage / Address Isolation** | **Required:** Zero cloud telemetry; raw docs stay in browser memory/IndexedDB | Never sees raw SSNs, names, addresses, or account numbers |
| **Offline Dead-Zone Triage** | **Required:** Works on bus, basement, courtroom hallway with Wi-Fi off | Queued seamlessly until connectivity returns |
| **Context & Multi-Doc Depth** | Capped at 9,216 tokens (handles single notice/page chunks) | **Required:** 1,048,576 tokens across multi-paystub + lease packets |
| **Current Law & Clinic Citations** | Static 3B weights cannot cite live 2026 statutes or clinics | **Required:** Google Search grounding produces verifiable `.gov` citations |
| **Telemetry Integrity** | Exposes genuine `response.inferenceSource === "ON_DEVICE"` | Exposes genuine `response.inferenceSource === "IN_CLOUD"` |

---

## 4. Honest Assessment of Remaining Risks & Weaknesses

1. **Judge Browser Compatibility Risk:** Some judges may test in Safari, Firefox, or Chrome without `#prompt-api-for-gemini-nano-multimodal-input` enabled.
   - *Mitigation:* Build a **Capability Detection & Honest Fallback Engine**—when Chrome Prompt API (`LanguageModel`) is unavailable, ShieldDocket (a) displays an authentic hardware badge (*"On-Device Gemini Nano unavailable in this browser — using Local Deterministic Privacy Scrubber + Cloud Fallback"*), (b) STILL protects PII locally using our deterministic regex + heuristic NER scrubber before any cloud call, and (c) allows full end-to-end testing via `IN_CLOUD` (`gemini-3.5-flash-lite` / `gemini-4-hydrogen`) while showcasing real `ON_DEVICE` execution on Chrome 158 in our video and verification logs!
2. **Small-Model (3B) PII Misses or OCR Noise:** Gemini Nano might miss an unconventional name or misread a tiny paystub digit.
   - *Mitigation:* Combine **two-layer local detection** (deterministic regex for SSNs/phones/emails/currency/dates + Gemini Nano contextual NER for names/employers/addresses) AND enforce a **mandatory visual Airlock Diff Review** where the user sees and verifies highlighted redactions and arithmetic inputs before cloud escalation.
3. **Unauthorized Practice of Law (UPL) Risk:** Legal-adjacent tools must never impersonate an attorney.
   - *Mitigation:* Explicit, calm "Educational & Document-Preparation Aid — Not Legal Advice" framing, clickable `.gov` grounded citations, and direct referral handoff to real local legal aid organizations.
4. **Live Firebase Project Auth:** Firebase CLI on this machine currently has no logged-in account.
   - *Mitigation:* Build full Firebase configuration (`firebase.json`, `firestore.rules`, `src/lib/firebase.ts` with App Check + Auth + Firestore + AI Logic) supporting both Firebase Local Emulator Suite AND live Firebase Hosting deployment once user signs in / provides project config.

# Phase C — Independent Technical Audit (Full Codebase Inspection)

**Audit Date:** November 25, 2026  
**Scope:** Inspected every file in `src/`, `public/`, `firebase.json`, `firestore.rules`, `package.json`, `vite.config.ts`, `node_modules/@firebase/ai/dist/`.

---

## Verification Against README & Documentation Claims

| Claim | Actual Code Reality | Verdict |
|---|---|---|
| "Extracts deadlines & wage/threshold math deterministically" | Works on single paystub + Medicaid + housing, **but** fails if 2+ paystubs exist (`RegExp.exec` finds only first!), fails on `"within N days"` relative deadlines, and `parseFlexibleDate` doesn't catch invalid calendar dates like Feb 30 | **PARTIALLY TRUE — NEEDS FIX** |
| "Two-layer PII scrubber guarantees zero SSNs/names/addresses leave browser" | **FALSE FOR EDGE CASES:** (1) `alreadySubsumed` drops `"Alvarez"` when `"Maria L. Alvarez"` is present, leaving `"Ms. Alvarez"` unredacted; (2) `"P.O. Box 18820"` is not matched; (3) `recomputeSanitizedDiff` in `App.tsx` does NOT re-redact `triage.documentSummary` or `triage.extractedFacts` when the user adds a custom mask! | **CRITICAL DEFECT** |
| "On-device Gemini Nano 4 multimodal image inspection" | Only sends **1st** image (`documents.find(...)`), passes `Schema.object` directly instead of `.toJSON()` plain JSON schema, and does NOT merge extracted image text back into `sanitizedDocuments` when user uploads a raw PNG without text | **HIGH DEFECT** |
| "Google Search grounding with clickable `.gov` citations" | Extracts `groundingChunks` URLs, **but ignores `groundingMetadata.searchEntryPoint.renderedContent`**, violating Google Search Grounding display requirements, and ignores `webSearchQueries` | **HIGH DEFECT** |
| "Zero-PII Firestore intake share codes (`sd_...`)" | Writes `/intakePackets/{shareCode}` cleanly in `firestoreCases.ts`, **but** there is NO UI or `?intake=` route to open/view a share code, and `syncSanitizedCaseToFirestore` sends `record.triage.documentSummary` which could hold unmasked custom phrases (see PII bug above) | **HIGH DEFECT** |
| "Service Worker offline support" | `public/sw.js` caches static shell + fixtures + same-origin GETs cleanly; IndexedDB (`vaultDb.ts`) persists cases cleanly | **VERIFIED (Code-Level)** |
| "Client-side PDF extraction (`pdfjs-dist`)" | Dynamically imported on PDF upload; worker URL bundled via Vite (`?url`); **not yet unit-tested** and lacks file-size ceiling guard against huge malicious files | **MEDIUM GAP** |

---

## Prioritized Technical Findings Register

### CRITICAL
1. **C-01 — Surname / Sub-Entity Redaction Drop (`src/domain/piiAirlock.ts`):**  
   `mergePiiEntities()` drops `"Alvarez"` via `alreadySubsumed` because `"Maria L. Alvarez"` contains `"alvarez"`. Consequently, `"Ms. Alvarez"` in `volunteer-letter.png` stays plaintext in `sanitizedText`!  
   *Fix:* Retain shorter surname/alias matches (or automatically generate surname redactions for multi-word person names) and run case-insensitive token replacement for person/org/address/email entities.
2. **C-02 — Stale `documentSummary` / `extractedFacts` After User Custom Mask (`src/App.tsx`):**  
   `recomputeSanitizedDiff()` updates `sanitizedDocuments` and `tokenVault`, but leaves `triage.documentSummary`, `triage.plainLanguageSummary`, and `triage.extractedFacts` untouched—meaning a custom phrase masked by the user in Step 2 can still leak into `syncSanitizedCaseToFirestore()` and `createSanitizedIntakePacket()`.  
   *Fix:* Store `rawDocumentSummary`, `rawPlainLanguageSummary`, `rawExtractedFacts` on `LocalTriageResult` (local-only, omitted from Firestore writes) and recompute sanitized strings whenever `entities` change, plus run `assertNoRawPii` across all fields.

### HIGH
3. **H-01 — Missing Required `searchEntryPoint` Display for Google Search Grounding (`src/services/hybridAi.ts`, `src/components/StepGroundedPlan.tsx`):**  
   Official Firebase AI Logic Search Grounding docs require rendering `groundingMetadata.searchEntryPoint.renderedContent` whenever present.  
   *Fix:* Capture `searchEntryPointHtml` + `webSearchQueries` on `GroundedSynthesis` and render `searchEntryPointHtml` safely inside a sandboxed `<iframe srcDoc={...} sandbox="allow-popups allow-popups-to-escape-sandbox" />`.
4. **H-02 — `ONLY_ON_DEVICE` Multimodal Loop & `Schema` Serialization (`src/services/hybridAi.ts`):**  
   Currently passes `Schema.object(...)` directly (instead of `.toJSON()`) into `responseConstraint`, inspects only the first PNG/JPEG, and discards OCR text extracted from custom image uploads.  
   *Fix:* Use `LOCAL_TRIAGE_SCHEMA.toJSON()` plain JSON Schema, extract text/entities across up to 3 image documents sequentially on-device, and populate `rawText` / `sanitizedDocuments` for image-only uploads.
5. **H-03 — Missing `try/catch` Error Handling in `handleRunLocalTriage` (`src/App.tsx`):**  
   Unhandled exceptions in `runLocalAirlockTriage` silently fail without alerting the user.  
   *Fix:* Add `localError` state + accessible `role="alert"` banner in `StepIntake.tsx`.
6. **H-04 — Missing Read-Only Intake Packet Viewer (`src/App.tsx`, `src/components/IntakeViewer.tsx`):**  
   `StepActionPacket.tsx` creates Firestore share codes (`sd_...`) that have no viewer in the app.  
   *Fix:* Support `?intake=<shareCode>` URL loading + 1-click **"Preview Zero-PII Intake Packet"** modal so judges & legal-aid clinics can inspect the anonymized Firestore record directly.

### MEDIUM
7. **M-01 — Single-Paystub & Relative Deadline Gaps (`src/domain/mathVerifier.ts`):**  
   Only first paystub match is parsed (`RegExp.exec` without `/g`); relative `"within N days"` deadlines relative to notice date are ignored; `parseFlexibleDate` doesn't reject impossible calendar dates (e.g., Feb 30).  
   *Fix:* Sum all paystub matches across multiple uploaded paystubs, parse `"within N days"` relative to notice date, and validate calendar day/month round-trip.
8. **M-02 — Missing File Size & Upload Guards (`src/components/StepIntake.tsx`):**  
   Very large (>15 MB) images/PDFs or >20 pages could freeze the browser tab or exceed base64 limits.  
   *Fix:* Enforce a 15 MB per-file / 40-page PDF safety cap with clear user error message.
9. **M-03 — Unredacted Emails/Phones/P.O. Boxes in `piiAirlock.ts`:**  
   `P.O. Box \d+` is not matched by address regex, and `assertNoRawPii` does not independently check raw email/phone/P.O. Box regexes if a user omits them from `entities`.  
   *Fix:* Add `P.O. Box` pattern to `PATTERNS` and add email/P.O. Box defense checks to `assertNoRawPii`.
10. **M-04 — `HybridInspector` Timestamp & Navigation UX (`src/App.tsx`, `src/components/TopBar.tsx`):**  
    No error retry button on cloud failures, and no in-app explanation of Chrome flags for judges testing on unflagged Chrome.  
    *Fix:* Add retry button + clear `"On-Device Setup Guide"` popover/disclosure.

### LOW / INFORMATIONAL
11. **L-01 — Production Bundle Chunk Size (`dist/assets/index-*.js` ~983 kB):**  
    `firebase` + `react` land in one chunk; adding Vite `manualChunks` for `firebase` improves caching and eliminates Vite's 500 kB chunk warning.
12. **L-02 — Vitest Coverage Gaps:**  
    Needs explicit tests for prompt-injection resilience, malformed documents, multi-paystub sums, relative deadlines, surname leakage, `localStorage`/IndexedDB failure safety, and PDF extraction error paths.

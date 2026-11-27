# Phase H — Winning-Product Refinement Plan

**Prioritization Formula:** `User Impact × Judge Impact × Demo Impact × Feasibility × Reliability`

---

## 1. MUST FIX BEFORE DEMO (Critical & High Defects)

1. **Bulletproof Privacy Airlock (`src/domain/piiAirlock.ts` & `src/App.tsx`):**
   - *Why:* A single leaked surname (`"Ms. Alvarez"`), `"P.O. Box"`, or unmasked custom phrase in `documentSummary` invalidates ShieldDocket's core promise.
   - *Fix:* Never drop surname/alias entities; auto-add surname variants for multi-word person names; add `P.O. Box` detection; make token replacement case-insensitive for names/orgs/addresses/emails; store local `rawDocumentSummary` / `rawPlainLanguageSummary` / `rawExtractedFacts` and re-sanitize everything (plus recalculate `bytesRedacted`) on every toggle/custom edit; add `assertNoRawPii` checks for raw emails/P.O. Boxes too.
2. **Google Search Grounding Compliance (`src/services/hybridAi.ts`, `src/components/StepGroundedPlan.tsx`):**
   - *Why:* Official Firebase AI Logic docs *require* rendering `groundingMetadata.searchEntryPoint.renderedContent` when present; showing `webSearchQueries` proves live Search grounding visually.
   - *Fix:* Capture `searchEntryPointHtml` + `webSearchQueries` and render `searchEntryPointHtml` safely inside a strict `sandbox="allow-popups allow-popups-to-escape-sandbox"` `<iframe>`.
3. **True Multi-Image & Schema-Safe `ONLY_ON_DEVICE` Execution (`src/services/hybridAi.ts`):**
   - *Why:* Passes plain JSON Schema (`LOCAL_TRIAGE_SCHEMA.toJSON()`), loops over up to 3 uploaded PNG/JPEG images sequentially on-device, and populates extracted image text back into the local Airlock Diff when users upload raw screenshots/photos without typing text.
4. **Prompt-Injection Defense & Upload Safety Caps (`src/services/hybridAi.ts`, `src/components/StepIntake.tsx`):**
   - *Why:* Prevents hostile uploaded text from hijacking cloud synthesis; prevents >15 MB / >40-page files from freezing the browser.
5. **Close the `handleRunLocalTriage` Error Handling Gap (`src/App.tsx`, `src/components/StepIntake.tsx`):**
   - *Why:* Silent `finally` without `catch` leaves users guessing if local extraction fails.

## 2. HIGH-IMPACT WINNING IMPROVEMENTS

6. **Complete the Legal-Aid Zero-PII Intake Handoff Loop (`src/components/IntakeViewerModal.tsx`, `src/App.tsx`):**
   - *Why:* Right now `sd_...` Share Code is just a dead string. Adding a **"Preview Zero-PII Intake View"** `<dialog>` AND `?intake=<shareCode>` URL loader lets a judge click once and see *exactly* what a legal-aid clinic receives (timeline, math anomalies, grounded checklist—ZERO SSNs/names/raw files!).
7. **Multi-Paystub Sum & Relative Deadline Engine (`src/domain/mathVerifier.ts`):**
   - *Why:* Handles real-world multi-paystub packets (2+ paystubs in one month!), `"within 3 days"` relative deadlines anchored to notice date, and strict calendar date validation.
8. **Richer Offline Local Action Packet (`src/components/StepActionPacket.tsx`):**
   - *Why:* Even before Cloud Gemini 4 Hydrogen runs (or while completely offline), Step 4 generates a structured, track-aware cover letter embedding verified deadlines and deterministic math findings—making offline utility undeniable.
9. **Drag-and-Drop Intake + Lightbox Image Zoom + "On-Device AI Setup Guide" (`StepIntake.tsx`, `TopBar.tsx`):**
   - *Why:* Judges testing in Chrome immediately know how to verify/enable `#prompt-api-for-gemini-nano-multimodal-input`, can inspect uploaded document images full-size, and can drag-and-drop files naturally. Also add **"Auto-Purge on Tab Close (Public PC Mode)"** toggle for library/kiosk privacy!
10. **Vite Chunk Optimization (`vite.config.ts`):**
    - *Why:* Split `firebase` into its own vendor chunk (`manualChunks`) to eliminate Vite's >500 kB warning and speed up repeat loads.

## 3. NICE TO HAVE (Keep Small & Clean)
- Show entity source badge (`On-Device AI` vs `Regex` vs `You`) inside Airlock chips tooltip/label so judges see what Gemini Nano caught vs deterministic regex!

## 4. DO NOT BUILD (Avoid Bloat)
- Do NOT add fake local inference, fake cloud responses, Cloud TTS audio streaming, multi-language translation tabs, or a generic multi-turn chatbot sidebar—none improve winning probability as much as making the core 4-step Privacy Airlock airtight and verified.

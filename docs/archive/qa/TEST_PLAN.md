# QA Test Plan: **ShieldDocket** (Phase 2 Expanded)

1. **PII Airlock & Security Boundary Tests (`src/domain/__tests__/piiAirlock.test.ts`):**
   - Full SSN, masked SSN (`XXX-XX-4821`), routing/account numbers, `P.O. Box`, street addresses, phones, emails, Case/Employee IDs, full names, AND auto-derived surname aliases (`Ms. Alvarez`).
   - Case-insensitive redaction & `assertNoRawPii()` hard-block checks on SSNs, routing numbers, raw emails, P.O. Boxes, and active TokenVault entries.
   - User toggle-off behavior and local `rehydrateText()`.
2. **Deterministic Math & Deadline Engine (`src/domain/__tests__/mathVerifier.test.ts`):**
   - Medicaid hours (`68.50 < 80`) + alternative income (`$705.39 >= $580`) reconciliation.
   - Multi-paystub aggregation across 2+ paystubs in a packet.
   - Straight-time overtime discrepancy detection (`$76.50` shortfall).
   - Housing late-fee ratio check (`23.91%`).
   - Relative `"within N days"` / `"N-day notice"` deadline calculation, impossible calendar date rejection (`February 30, 2026`), and empty/malformed document safety.
3. **Hybrid AI Orchestration & Browser Adapter (`src/services/__tests__/hybridAi.test.ts`):**
   - `AirlockViolationError` enforcement before outbound cloud synthesis.
   - Missing `.env.local` Firebase configuration handling.
   - Runtime `window.LanguageModel` crash recovery -> `local_deterministic` fallback (zero silent leak).
   - Real `@firebase/ai` browser ESM `ChromeAdapterImpl` routing for `ONLY_ON_DEVICE` and `PREFER_ON_DEVICE` (with mocked `window.LanguageModel`), confirming `inferenceSource === "on_device"` and post-AI summary scrubbing.
   - Zero-PII `buildLocalIntakePreview()` verification.
4. **End-to-End UI, Accessibility & Resilience (`src/components/__tests__/App.test.tsx`):**
   - Semantic landmarks (`<header>`, 2×`<nav>`, `<main>`, `<aside>`) and single visible `<h1>`.
   - Unsupported `.exe` upload rejection and >15 MB file size rejection.
   - Step 1 → Step 2 Airlock Diff → custom phrase masking re-scrubbing summary + Intake Preview (`"Eastside Community Food Pantry"`, `"Alvarez"`, `"XXX-XX-4821"` all absent!) → Step 4 Action Packet.
   - Offline queuing & Online recovery banner.
   - Chrome AI Setup `<dialog>` and Purge Vault `<dialog>` confirmation reset.
5. **Live Browser & Cloud Manual/E2E Checks (Pending External Setup):**
   - Real Chrome Desktop v139+ Gemini Nano 4 download + live `ONLY_ON_DEVICE` PNG multimodal run.
   - Live Firebase project `.env.local` App Check + `gemini-4-hydrogen` + Google Search `searchEntryPoint` + Firestore write/readback.

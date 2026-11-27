# Implementation Plan & Milestones

**Target Completion:** Before Nov 30, 2026 @ 2:00 PM PST  

1. **Stage 6 — Technical Proof of Concept (Immediate Gate):**
   - Configure Vite + TypeScript + `firebase/ai` (`13.4.0`).
   - Run real Chrome 158 browser test via `browser` subagent to check `window.LanguageModel.availability()`, test `model.initializeDeviceModel()`, and execute a live `InferenceMode.ONLY_ON_DEVICE` structured JSON prompt on `samples/paystub.png` + text, verifying real `inferenceSource === "on_device"`.
   - Document verified results in `engineering/TECHNICAL_PROOF_OF_CONCEPT.md`, `engineering/DEVICE_COMPATIBILITY.md`, and `engineering/INFERENCE_VALIDATION.md`.
2. **Stage 8 — End-to-End Implementation:**
   - **Core Domain Engine:** `piiAirlock.ts` (regex + LLM entity merger + TokenVault + re-hydrator + `assertNoRawPii`), `mathVerifier.ts` (paystub arithmetic + threshold reconciliation + deadline countdown), `pdfLocal.ts`, `vaultDb.ts`.
   - **Firebase & Hybrid AI Layer:** `firebase.ts` (App Check, Auth, Firestore w/ offline persistence, AI Logic), `hybridAi.ts` (`ONLY_ON_DEVICE`, `PREFER_ON_DEVICE`, `ONLY_IN_CLOUD` `gemini-4-hydrogen` + Google Search grounding, `gemini-3.8-flash-tts` + Web Speech fallback, offline queue).
   - **UI & Design:** Complete 3-zone Civic Desk (`TopBar`, `CaseRail`, 4-step guided workflow, `HybridInspector`, accessible `<dialog>` modals, clean `@media print` output, responsive PWA manifest + Service Worker).
3. **Stage 9 — QA, Security & UX Audits:**
   - Automated unit tests (`vitest`) for `piiAirlock.ts`, `mathVerifier.ts`, and `assertNoRawPii()`.
   - Real browser E2E testing in Chrome 158 (online, offline DevTools emulation, sample cases, custom uploads, keyboard accessibility, Lighthouse/contrast check).
   - Security audit + UX audit + fixes.
4. **Stage 10 — Deployment & Competition Submission:**
   - Coordinate Firebase project creation/login + live Hosting deployment if user connects Firebase account (or provide verified Firebase config + emulator/live parity).
   - Produce README, Apache-2.0 LICENSE, Architecture Diagrams, Screenshot Plan, 3-Minute Demo Script, and Final Devpost Submission Copy.

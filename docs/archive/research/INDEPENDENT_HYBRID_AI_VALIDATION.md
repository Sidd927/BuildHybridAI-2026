# Phase D — Independent Hybrid AI Validation

**Audit Date:** November 25, 2026  
**Honesty Standard:** Strictly distinguishes **VERIFIED** (proven by execution/inspection), **CODE-VERIFIED / RUNTIME-UNVERIFIED**, **MOCKED**, and **FALLBACK**.

---

## 1. End-to-End Hybrid Workflow Trace & Proof

```text
USER ACTION (Upload PNG/PDF/Text or Sample Packet)
  │
  ▼  [VERIFIED IN CODE + VITEST]
LOCAL PROCESSING (Zero Network)
  • pdfjs-dist extracts PDF text locally (`src/lib/pdfLocal.ts`)
  • `detectDeterministicPii()` + `extractDeadlinesDeterministic()` + `verifyDeterministicMath()`
  • IndexedDB (`shielddocket_local_vault_v1`) persists raw docs locally
  │
  ▼  [CODE-VERIFIED; LIVE CHROME 158 RUNTIME UNVERIFIED (DevToolsActivePort ENOENT)]
LOCAL AI, IF AVAILABLE (`InferenceMode.ONLY_ON_DEVICE`)
  • Checks `window.LanguageModel.availability()`
  • On click: `model.initializeDeviceModel(progressCb)`
  • Single-turn structured JSON (`Schema.object`) + PNG/JPEG `inlineData` (<= 9,216 tokens)
  • Returns `result.response.inferenceSource === "on_device"`
  • If unavailable: Explicit fallback to `local_deterministic` (ZERO silent cloud leak!)
  │
  ▼  [VERIFIED IN CODE + VITEST]
PRIVACY REVIEW (Human-in-the-Loop Airlock Diff)
  • Side-by-side Raw Locked vs Cloud-Cleared Diff (`StepAirlock.tsx`)
  • User toggles chips or adds custom phrases (`applyAirlockRedactions`)
  │
  ▼  [VERIFIED IN CODE + VITEST]
APPROVED SANITIZED REQUEST (`assertNoRawPii`)
  • Hard-blocks SSNs, routing numbers, and active TokenVault strings
  │
  ▼  [CODE-VERIFIED; LIVE FIREBASE CLOUD RUNTIME UNVERIFIED (.env.local absent)]
CLOUD AI, IF REQUIRED (`InferenceMode.ONLY_IN_CLOUD` & `PREFER_ON_DEVICE`)
  • `gemini-4-hydrogen` + `tools: [{ googleSearch: {} }]` on sanitized brief + City/State
  • `PREFER_ON_DEVICE` plain-language simplifier (`gemini-3.5-flash-lite` cloud fallback)
  • Offline: Queued in IndexedDB (`queuedForCloudSync: true`)
  │
  ▼  [CODE-VERIFIED; DEFECT IDENTIFIED & SCHEDULED IN PHASE I]
GROUNDED RESULT
  • Extracts `groundingChunks` clickable links (`.gov` / legal aid)
  • Phase I Fix Required: Also render required `searchEntryPoint.renderedContent` & `webSearchQueries`
  │
  ▼  [VERIFIED IN CODE + VITEST]
LOCAL REHYDRATION → USER ACTION
  • `rehydrateText()` restores `[PERSON_1]`, `[ID_1]` inside browser (`StepActionPacket.tsx`)
  • Print / Copy / Local SpeechSynthesis / Zero-PII Firestore Intake Share Code
```

---

## 2. Capability Validation Matrix

| Capability | Code Evidence | Runtime Evidence | Verified? | Limitations & Gaps |
|---|---|---|---|---|
| **Chrome Prompt API Availability Check** | `checkOnDeviceCapability()` (`src/services/hybridAi.ts:36`) | Compiled; jsdom test mocks `LanguageModel` absent (`local_deterministic` path) | **Fallback Verified / Live Chrome Unverified** | Requires Chrome Desktop v139+ with `#prompt-api-for-gemini-nano-multimodal-input` enabled; `chrome_devtools` MCP blocked on `DevToolsActivePort` |
| **On-Device Model Init (`initializeDeviceModel`)** | `triggerOnDeviceModelDownload()` (`hybridAi.ts:87`) | Confirmed against `@firebase/ai/dist/index.cjs.js:3317` | **Code-Verified Only** | Must be triggered by user click; download can take several minutes |
| **`ONLY_ON_DEVICE` Structured JSON + Image** | `runLocalAirlockTriage()` (`hybridAi.ts:168`) | `ChromeAdapterImpl` inspected (`index.cjs.js:1023`) | **Code-Verified (Defect H-02 Found)** | Currently converts only 1st image, uses `Schema` instance instead of `.toJSON()`, and doesn't merge image OCR back to Airlock Diff |
| **`PREFER_ON_DEVICE` Clause Simplifier** | `runPlainLanguageSimplify()` (`hybridAi.ts:321`) | Unconfigured `.env.local` path tested in Vitest | **Fallback Verified / Live Unverified** | Requires Chrome Nano or live Firebase config for AI rewrite |
| **`ONLY_IN_CLOUD` (`gemini-4-hydrogen`) + Search Grounding** | `runCloudGroundedSynthesis()` (`hybridAi.ts:440`) | `assertNoRawPii` & missing-config errors verified in Vitest (`hybridAi.test.ts`) | **Guard Verified / Live Cloud Unverified** | Model `gemini-4-hydrogen` verified current in live Firebase docs (Nov 2026); missing `searchEntryPoint` display (Defect H-01) |
| **Deterministic Regex, Math & Deadlines** | `piiAirlock.ts`, `mathVerifier.ts` | Verified in Vitest (`mathVerifier.test.ts`, `piiAirlock.test.ts`) | **VERIFIED (Defects C-01, M-01 Found)** | Surname subsumption bug & single-paystub limit found in audit; fixing in Phase I |
| **Offline Queue & Online Recovery** | `App.tsx`, `vaultDb.ts`, `public/sw.js` | Verified in `App.test.tsx` (`offline` / `online` events) | **VERIFIED (DOM/SW Code)** | Real network drop test in Chrome pending live browser session |

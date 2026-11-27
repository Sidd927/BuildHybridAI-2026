# Stage 6 — Technical Proof of Concept Report

**Date:** November 25, 2026  
**Target SDK:** `firebase@13.4.0` (`@firebase/ai` verified from `node_modules/@firebase/ai/dist/`)  
**Target Bundler:** Vite `8.3.8` + TypeScript `5.9` + React `19.2`

---

## 1. What Was Directly Verified in Code & Build

1. **SDK Installation & Export Surface (`node_modules/@firebase/ai/dist/ai-public.d.ts` & `index.cjs.js`):**
   - Verified `getAI`, `getGenerativeModel`, `GoogleAIBackend`, `InferenceMode`, `InferenceSource`, `Schema`, and `GoogleSearchTool` (`tools: [{ googleSearch: {} }]`) are exported in `firebase/ai` v13.4.0.
   - Verified exact enum values:
     - `InferenceMode.PREFER_ON_DEVICE = "prefer_on_device"`
     - `InferenceMode.ONLY_ON_DEVICE = "only_on_device"`
     - `InferenceMode.ONLY_IN_CLOUD = "only_in_cloud"`
     - `InferenceMode.PREFER_IN_CLOUD = "prefer_in_cloud"`
     - `InferenceSource.ON_DEVICE = "on_device"`
     - `InferenceSource.IN_CLOUD = "in_cloud"`
   - Verified `ChromeAdapterImpl` internal behavior directly from `@firebase/ai/dist/index.cjs.js`:
     - Checks `window.LanguageModel.availability(onDeviceParams.createOptions)`.
     - Calls `model.initializeDeviceModel(onDownloadProgress)` -> `languageModelProvider.create(options)` with `downloadprogress` listener.
     - Supports `inlineData` images (`image/jpeg`, `image/png`) by converting base64 to `ImageBitmap` via `createImageBitmap`, and rejects unsupported MIME types (e.g., PDFs) on-device.
     - Passes `onDeviceParams.promptOptions` (including `responseConstraint`) into `session.prompt(...)` and `session.promptStreaming(...)`.
     - Populates `result.response.inferenceSource` accurately based on which execution path ran.
2. **PoC Application Compilation & Dev Server:**
   - Implemented `src/poc/PocApp.tsx` with `InferenceMode.ONLY_ON_DEVICE` + `Schema.object(...)` structured output + `initializeDeviceModel()` + `LanguageModel.availability()`.
   - Verified zero TypeScript errors (`npx tsc --noEmit` exit code 0) and clean Vite dev serving at `http://localhost:5173/`.

## 2. What Remains Blocked on External Workstation Configuration

1. **Live Chrome DevTools Execution (`chrome_devtools` MCP):**
   - Attempted browser automation on `http://localhost:5173/`. Blocked because Chrome remote debugging (`chrome://inspect/#remote-debugging` / `DevToolsActivePort`) is not yet enabled on the host browser.
2. **Live Cloud Gemini API + App Check Execution:**
   - Blocked pending `firebase login` and a configured Firebase project (`.env.local` with Web App config, Firebase AI Logic API enabled, and App Check debug token or reCAPTCHA Enterprise key).

> **Honesty Commitment:** We do NOT claim live on-device or live cloud inference has executed end-to-end yet; live execution tests are queued in `qa/TEST_RESULTS.md` and `RISKS_AND_BLOCKERS.md` pending Chrome remote debugging & Firebase project credentials.

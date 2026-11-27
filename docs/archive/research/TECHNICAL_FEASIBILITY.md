# Technical Feasibility Assessment: Firebase AI Logic Hybrid Inference

**Last Verified Against Live Docs:** November 25, 2026  
**Primary Sources:**
- `https://firebase.google.com/docs/ai-logic`
- `https://firebase.google.com/docs/ai-logic/hybrid`
- `https://firebase.google.com/docs/ai-logic/hybrid/web/get-started`
- `https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options`
- `https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output`
- `https://firebase.google.com/docs/ai-logic/models`
- `https://firebase.google.com/docs/ai-logic/app-check`
- `https://firebase.google.com/docs/ai-logic/security-checklist`

---

## 1. Environment Reality Check (Local Workstation)

| Tool / Platform | Local Status | Implication |
|---|---|---|
| OS | macOS (Apple Silicon / Darwin) | Full Web + Chrome testing; no Android emulator or full Xcode IDE |
| Node.js / npm | Installed; `firebase` npm latest is **`13.4.0`** | Supports full Web Hybrid AI Logic SDK (`v12.5.0+` / `v13.0.0+`) |
| Google Chrome | **`158.0.8127.37`** installed | Exceeds minimum **Chrome Desktop v139+** for Prompt API / Gemini Nano 4 |
| Firebase CLI | **`15.37.0`** installed (currently unauthenticated) | Can run Firebase Emulator Suite locally; live deployment requires `firebase login` by user |
| Android / Flutter / Xcode | Not installed (`xcodebuild` lacks Xcode.app; no `adb`/`flutter`) | Cannot compile or verify native Android APK or iOS IPA locally |

**Strategic Platform Decision:** Target **Web (Chrome Desktop v139+ with Gemini Nano 4 + Progressive Web App / Offline-first architecture)** as the primary, 100% end-to-end verified deliverable, competing for the **Grand Prize ($10,000)** and **Best Web/Chrome App ($3,000)**. Do NOT fabricate uncompiled Android/iOS builds. Design the architecture cleanly (shared schemas/prompts/Firebase backend) so it is genuinely real and verifiable on Web.

---

## 2. Exact Firebase AI Logic Web Hybrid SDK Capabilities & Constraints

### 2.1 SDK Imports & Initialization (`firebase` v13.4.0)
```js
import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, Schema } from "firebase/ai";
```
- **Inference Modes (`InferenceMode`):**
  - `PREFER_ON_DEVICE`: Run on-device via Chrome Prompt API (Gemini Nano) if available; automatically fall back to `inCloudParams.model` (defaults to `gemini-3.5-flash-lite` in SDK v13.0.0+ if omitted) when unavailable.
  - `ONLY_ON_DEVICE`: Strictly local; throws exception if local model unavailable (or waits during initial download if triggered).
  - `PREFER_IN_CLOUD`: Run cloud model if reachable; fall back to on-device if offline/unavailable.
  - `ONLY_IN_CLOUD`: Strictly cloud; throws exception if offline or blocked.
- **Execution Source Telemetry (`result.response.inferenceSource`):**
  - Available in JS SDK v12.5.0+.
  - Returns exact string: `"ON_DEVICE"` or `"IN_CLOUD"`.
  - Crucial for building an honest, verifiable hybrid execution indicator and diagnostics!
- **On-Device Model Activation Requirement:**
  - `model.initializeDeviceModel(progressCallback)` **must** be called on or after an end-user gesture (e.g., button click) due to Chrome's user-activation requirement.
  - Chrome Prompt API requires Chrome Desktop **v139+** with `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` enabled and model downloaded via `LanguageModel.availability()` / `LanguageModel.create()`.
  - If the on-device model is not downloaded yet when `PREFER_ON_DEVICE` runs, it does NOT block the first request—it falls back immediately to `IN_CLOUD` while downloading in the background!

### 2.2 What On-Device Web Inference ACTUALLY Supports vs. What It Does NOT

| Capability | On-Device (Chrome Prompt API / Gemini Nano) | In-Cloud (Firebase AI Logic Gateway) | Design Implication |
|---|---|---|---|
| Single-turn text generation (`generateContent` / `generateContentStream`) | **Supported** | **Supported** | Core shared primitive for hybrid mode |
| Text + Image input (`inlineData`) | **Supported (JPEG and PNG ONLY)** | **Supported** (JPEG, PNG, WebP, HEIC, etc.) | Convert/normalize canvas captures to JPEG/PNG for on-device multimodal |
| Structured Output (JSON Schema & Enums) | **Supported** (`onDeviceParams.promptOptions.responseConstraint`) | **Supported** (`inCloudParams.generationConfig.responseSchema` + `responseMimeType`) | Must configure BOTH `inCloudParams` and `onDeviceParams` |
| Max Context / Token Limit | **9,216 tokens** | **1,048,576 tokens** (`gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`) | Long documents/multi-doc synthesis MUST route to Cloud (`ONLY_IN_CLOUD` / `PREFER_IN_CLOUD`) or be chunked locally! |
| PDF / Office / Audio / Video Inputs | **NOT supported on-device** (falls back to cloud in `PREFER_ON_DEVICE`; errors in `ONLY_ON_DEVICE`) | **Supported** (up to 900 PDFs / 50MB; Office/ODF on 4.x; Audio/Video) | Route PDF/Audio directly to cloud OR extract text/images locally first for private on-device pass! |
| Multi-turn Chat (`startChat`) | **NOT supported on-device** (falls back to cloud; errors in `ONLY_ON_DEVICE`) | **Supported** | Manage conversation history in app state and pass concise context in single-turn calls when running locally |
| Function Calling / Search & Maps Grounding / URL Context / Code Execution | **NOT supported on-device** | **Supported** | Use cloud models for grounded/tool-augmented verification & deep reasoning |
| Gemini Live API (bidirectional audio/video) | **NOT supported in hybrid** | **Supported** (`gemini-3.1-flash-live-preview`, free tier) | Keep separate from hybrid `GenerativeModel` instances |
| Text-to-Speech (TTS) | **NOT supported on-device** (Web Speech API is browser native, separate) | **Supported** (`gemini-3.8-flash-tts`, free tier) | Optional cloud TTS + browser Web Speech offline fallback |
| Image Generation (`gemini-nano-banana-2.1`) | **NOT supported on-device** | **Supported (billing required)** | **Avoid** billing-required image generation so judges never hit paywalls |
| AI Monitoring in Firebase Console | **Not logged** (zero telemetry leaves device) | **Logged** (latency, tokens, errors) | Genuine privacy guarantee for on-device execution |

---

## 3. Cloud Models Available Without Billing (Verified Nov 2026)

Per `https://firebase.google.com/docs/ai-logic/models`:
- **`gemini-4-hydrogen`** (`billing not required`): Flagship efficiency, 1M context, multimodal (PDF/Office/Image/Audio/Video), Thinking, structured JSON, grounding.
- **`gemini-3.8-flash`** (`billing not required`): Fast frontier-class performance, 1M context.
- **`gemini-3.5-flash-lite`** (`billing not required`): Ultra-fast, default hybrid cloud fallback model.
- **`gemini-3.8-flash-tts`** / **`gemini-3.8-flash-lite-tts`** (`billing not required`): Expressive TTS.
- **`gemini-3.1-flash-live-preview`** (`billing not required`): Real-time bidirectional voice/video via Live API.

> **Deprecation Alert:** Gemini 2.5 general-use models are deprecated/shut down (auto-routed starting Dec 1, 2026). **Never use Gemini 2.5 models.** Use `gemini-4-hydrogen`, `gemini-3.8-flash`, and `gemini-3.5-flash-lite`.

---

## 4. Security & App Check Realities

1. **App Check Auto-Enforcement:** Since **November 2, 2026**, Firebase enforces App Check for Firebase AI Logic on all projects by default.
   - Production web deployment: `ReCaptchaEnterpriseProvider` (or `ReCaptchaV3Provider` if configured) registered for the Firebase Hosting domain.
   - Local development (`localhost`): `self.FIREBASE_APPCHECK_DEBUG_TOKEN = true` (NEVER commit hardcoded debug tokens to Git; read from local env or runtime debug flag gated to `import.meta.env.DEV`).
2. **Data Governance & Privacy Architecture:**
   - Calling `ONLY_ON_DEVICE` ensures **zero bytes** leave the browser—even Firebase AI Monitoring sees nothing.
   - Calling `PREFER_ON_DEVICE` risks silently leaking sensitive input to the cloud if the local model is unavailable or not yet downloaded!
   - **Critical Architectural Insight:** A truly privacy-respecting hybrid app MUST NOT blindly pass unredacted PII/sensitive data into `PREFER_ON_DEVICE`! Instead, sensitive local tasks should either:
     - Use `ONLY_ON_DEVICE` when strict privacy is required, OR
     - Run a local **privacy-preserving extraction / redaction / triage pass** (`ONLY_ON_DEVICE` or `PREFER_ON_DEVICE` with user-visible badge/consent) before optionally sending anonymized/scoped queries to `ONLY_IN_CLOUD` (`gemini-4-hydrogen`), OR
     - Explicitly distinguish **Local-Only Vault Mode** (`ONLY_ON_DEVICE`) vs. **Hybrid Cloud Escalation** (`PREFER_ON_DEVICE` / `ONLY_IN_CLOUD`) with transparent routing indicators!

---

## 5. Key Technical Risks & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| Judge opens app in Safari/Firefox or Chrome without Gemini Nano downloaded | **High** | Detect `LanguageModel.availability()` cleanly; show honest device status; seamlessly use cloud fallback (`PREFER_ON_DEVICE` / `IN_CLOUD`) so every judge gets a 100% working product, while clearly demonstrating real `ON_DEVICE` execution on supported Chrome 139+ in the demo video & live test |
| `PREFER_ON_DEVICE` silently falling back to cloud with sensitive data | **High** | Never rely on silent fallback for sensitive PII! Enforce explicit Privacy Shield / `ONLY_ON_DEVICE` mode for sensitive local passes and explicit user consent + redaction before any cloud escalation |
| On-device 9,216 token limit exceeded on long documents/inputs | **Medium** | Measure character/token budget locally; split/summarize chunks locally within 9k tokens OR transparently route large multi-page inputs to `gemini-4-hydrogen` (1M tokens) when online |
| App Check blocking requests on localhost or unconfigured deployments | **High** | Support `.env.local` Firebase config + `VITE_APPCHECK_DEBUG_TOKEN` strictly in dev, production reCAPTCHA Enterprise key for Hosting, plus graceful fallback messaging if unconfigured |
| Offline persistence loss | **Medium** | Use IndexedDB (local-first storage) + Service Worker / PWA caching + Firestore offline persistence (`persistentLocalCache`) when signed in |

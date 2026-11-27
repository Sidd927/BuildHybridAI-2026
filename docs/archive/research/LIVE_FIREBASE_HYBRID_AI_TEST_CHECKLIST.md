# Live Firebase & Hybrid AI Testing Checklist

**Goal:** Transition ShieldDocket from local-verified code to 100% live-verified on-device Gemini Nano 4 + cloud `gemini-4-hydrogen` + Google Search grounding + App Check + Firestore.

---

## Part 1: Actions YOU Must Perform (External Accounts & Browser Settings)

### A. Enable Chrome On-Device Gemini Nano & Remote Debugging
- [ ] Open Google Chrome (`v158.0.8127.37` installed on your Mac).
- [ ] Navigate to `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, set to **Enabled**, and relaunch Chrome.
- [ ] *(Optional for automated walkthrough/screenshots by me)* Navigate to `chrome://inspect/#remote-debugging` and enable remote debugging so `DevToolsActivePort` is active.
- [ ] *(Optional manual pre-check)* Open DevTools Console in Chrome and run `await LanguageModel.availability()` — or simply click **Enable Local AI** inside ShieldDocket once open.

### B. Authenticate Firebase CLI & Create/Select Project
- [ ] Run `firebase login` in your terminal and sign in with your Google account.
- [ ] In the [Firebase Console](https://console.firebase.google.com/), create a new Firebase project (or select an existing one).
- [ ] Enable **Firebase AI Logic** → choose **Gemini Developer API** provider (**Free Tier** — zero billing required for `gemini-4-hydrogen` and `gemini-3.5-flash-lite`!).
- [ ] Register a **Web App** in Project Settings and copy its `firebaseConfig` values (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
- [ ] Enable **Firebase Authentication** → Sign-in method: enable **Anonymous** (and optionally **Google**).
- [ ] Enable **Cloud Firestore** (Standard / Native mode, production rules).
- [ ] Configure **App Check** (enforced by default on Firebase AI Logic since Nov 2, 2026):
  - For **local dev (`localhost:5173`)**: visit `http://localhost:5173/` after filling `.env.local` with `VITE_APPCHECK_DEBUG_TOKEN=true`, copy the debug token UUID printed in the Chrome console, and register it under **Firebase Console → App Check → Apps → Manage debug tokens**. *(Never commit this token to Git.)*
  - For **public Hosting deployment**: register a **reCAPTCHA Enterprise** site key for your `.web.app` / `.firebaseapp.com` domain and put it in `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY`.

### C. Provide Local Configuration (Without Committing Secrets)
- [ ] Copy `.env.example` to `.env.local` (gitignored) and paste your Web App `VITE_FIREBASE_*` values and App Check config.

---

## Part 2: Actions I Can Perform Locally Once You Confirm Part 1

- [ ] Validate `.env.local` keys are populated (without printing secrets) and verify `firebase use <project-id>`.
- [ ] Re-run `npm test` and `npm run build` against the configured environment.
- [ ] Deploy Firestore rules (`firestore.rules`) and Hosting (`dist/`) **only after your explicit approval**.
- [ ] Drive live Chrome via DevTools MCP across Desktop (`1440×900`) and Mobile (`390×844`) viewports, capture real screenshots for Devpost (`submission/PROJECT_SCREENSHOT_PLAN.md`), and verify zero console errors.

---

## Part 3: Live End-to-End Verification Checklist

- [ ] **Real On-Device Execution:** On Step 2 of Sample 1, verify Hybrid Inspector logs `actualSource: "on_device"`, model `Gemini Nano 4 (Chrome Prompt API • ONLY_ON_DEVICE)`, and multimodal image extraction on `notice.png` / `paystub.png` / `volunteer-letter.png`.
- [ ] **Real `PREFER_ON_DEVICE` Execution:** Click `Plain-Language Rewrite (PREFER_ON_DEVICE)` and verify real `on_device` (or `in_cloud` fallback when Nano disabled) telemetry.
- [ ] **Real Cloud Grounded Synthesis:** Click `Approve Sanitized Brief & Run Cloud Grounding` and verify `actualSource: "in_cloud"`, `gemini-4-hydrogen`, clickable `.gov` `groundingChunks` links, `webSearchQueries` chips, and the `Google Search Suggestions` (`searchEntryPoint`) widget.
- [ ] **Real App Check Protection:** Confirm cloud requests succeed with App Check enforced and zero 401/403 rejections.
- [ ] **Real Firestore Zero-PII Write & Readback:** Click `Sync & Create Zero-PII Intake Code` in Step 4, open `/?intake=<shareCode>` in a new tab, and verify the anonymized Intake Packet loads from Firestore with zero raw SSNs/addresses.
- [ ] **Real Offline Drop & Recovery:** Toggle Chrome DevTools to **Offline**, verify Step 1–2 local triage + queueing still work, restore **Online**, and run the queued grounded check.

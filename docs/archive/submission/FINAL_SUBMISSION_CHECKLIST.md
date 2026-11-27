# Final Competition Submission Checklist (#BuildHybridAI 2026)

**Deadline:** Monday, November 30, 2026 @ 2:00 PM PST (December 1, 2026 @ 3:30 AM IST)

## Verified & Completed Locally + Live Firebase (`shielddocket-2026`)
- [x] Real runtime `firebase/ai` (`^13.4.0`) hybrid integration (`ONLY_ON_DEVICE`, `PREFER_ON_DEVICE`, `ONLY_IN_CLOUD`, `inferenceSource`, plain JSON Schema `responseConstraint`, `googleSearch` with Free-Tier 429 ungrounded fallback disclosure, `25s`/`30s` bounded timeouts).
- [x] Firebase project `shielddocket-2026` linked (`.firebaserc`), `.env.local` configured with matching live keys (`VITE_USE_FIREBASE_EMULATORS=false`), Anonymous Auth enabled & live-verified.
- [x] Hardened [firestore.rules](file:///Users/siddhant_patil/Projects/BuildHybridAI-2026/firestore.rules) deployed to `shielddocket-2026` (`(default)`, `asia-south1`) and verified live against adversarial writes/updates/enumerations (`npm run test:live`).
- [x] Hosting security/cache headers configured in [firebase.json](file:///Users/siddhant_patil/Projects/BuildHybridAI-2026/firebase.json), production `dist/` built cleanly (`tsc -b && vite build`), PWA offline reload verified.
- [x] Zero secrets, API keys, or App Check debug tokens committed in Git (`.gitignore` protects `.env.local` and `.env.backup.local`).
- [x] Open-source `LICENSE` (Apache-2.0) at repo root, updated `README.md`, `qa/` audits, `research/` docs, and `submission/` assets.

## Remaining External User Actions Before Clicking Submit on Devpost
- [ ] **Register Chrome App Check Debug Token:** Open `http://localhost:5173/` in Chrome, copy `Firebase App Check debug token: <uuid>` from DevTools Console, and add it in Firebase Console -> **App Check -> Apps -> `ShieldDocket Web` -> Manage debug tokens**.
- [ ] **Add Production reCAPTCHA Enterprise Key (Required before Hosting deploy):** Create a reCAPTCHA Enterprise site key for `shielddocket-2026.web.app`, register in App Check, set `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY` in `.env.local`, rebuild (`npm run build`), and run `npx firebase deploy --only hosting --project shielddocket-2026`.
- [ ] **(Optional for Google Search Citations):** Attach a Cloud Billing account to `shielddocket-2026` if live `.gov` Search Grounding (`tools: [{ googleSearch: {} }]`) chunks are desired (Free Tier allows ungrounded `gemini-4-hydrogen` only).
- [ ] **Chrome Desktop Gemini Nano Verification & Video Recording:** Verify `window.LanguageModel` live on Chrome Desktop v139+ (`chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`) and record the ≤ 3-minute YouTube demo video following [DEMO_VIDEO_SCRIPT.md](file:///Users/siddhant_patil/Projects/BuildHybridAI-2026/submission/DEMO_VIDEO_SCRIPT.md).
- [ ] **Commit & Publish Repo + Submit on Devpost:** Review `git status`, push clean repo (with `LICENSE`), and submit repo URL, Hosting URL, and video link before **Nov 30, 2026 @ 2:00 PM PST**.

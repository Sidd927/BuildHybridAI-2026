# ShieldDocket — Live Firebase & Chrome Hybrid AI Setup Guide

## 1. Current Verified State (`shielddocket-2026`)
- **Project Linked:** `.firebaserc` -> `shielddocket-2026` (`235746397020`), Web App `1:235746397020:web:742787739f1a25d9c70f99`, Hosting site `https://shielddocket-2026.web.app` (**Hosting not deployed yet**).
- **Verified Against Live Firebase (`shielddocket-2026`):**
  - Firebase Authentication **Anonymous Sign-In** enabled and verified live.
  - Cloud Firestore `(default)` (`FIRESTORE_NATIVE`, `asia-south1`) active; hardened `firestore.rules` deployed and verified live against cross-user, raw-SSN/email/phone, enumeration, and `intakePackets` mutation-bypass probes.
  - `.env.local` configured and verified (`MATCH` against Firebase Web SDK config, `VITE_USE_FIREBASE_EMULATORS=false`, `VITE_APPCHECK_DEBUG_TOKEN=true`).
  - Firebase AI Logic (`GoogleAIBackend`): Live `gemini-4-hydrogen` (ungrounded) and `gemini-3.5-flash-lite` (`PREFER_ON_DEVICE` fallback) calls succeeded using an ephemeral CLI debug token; `tools: [{ googleSearch: {} }]` returned HTTP `429` Free-Tier quota limit (Google Search Grounding requires Cloud Billing).

## 2. Remaining Setup Steps Requiring Human Action

### A. Register Your Browser's Localhost App Check Debug Token (`http://localhost:5173/`)
1. Open `http://localhost:5173/` in Google Chrome and open **DevTools -> Console**.
2. Copy the UUID printed by `@firebase/app-check` on `Firebase App Check debug token: <uuid>`.
3. Go to **Firebase Console -> `shielddocket-2026` -> Build -> App Check -> Apps -> `ShieldDocket Web` -> `⋮` -> Manage debug tokens -> Add debug token**, paste the UUID, and save.

### B. (Optional for Live Web Citations) Enable Cloud Billing for Google Search Grounding
- Per Google Gemini API terms, **Grounding with Google Search (`tools: [{ googleSearch: {} }]`)** returns `429` quota limit on Free Tier projects until Cloud Billing (Blaze) is linked (includes 5,000 free search requests/month once enabled).
- **Automatic Free-Tier Fallback:** If Google Search Grounding hits `429`, `runCloudGroundedSynthesis()` transparently retries ungrounded `gemini-4-hydrogen` (`ONLY_IN_CLOUD`) with zero fake citations and discloses the billing requirement in Step 3.

### C. Required Before Public Firebase Hosting Deployment (`firebase deploy --only hosting`)
1. Create a score-based **reCAPTCHA Enterprise** web site key allowing `shielddocket-2026.web.app` and `shielddocket-2026.firebaseapp.com`.
2. Register that site key under **App Check -> Apps -> `ShieldDocket Web` -> reCAPTCHA Enterprise**.
3. Add `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY=<your-site-key>` into `.env.local`. *(Production `vite build` disables debug tokens via `import.meta.env.DEV` gating, so `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY` is required for Hosting App Check.)*

### D. Enable Chrome Desktop On-Device Gemini Nano 4
1. Open **Google Chrome Desktop v139+** and visit `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`.
2. Set to **Enabled** and relaunch Chrome (~22 GB free space, >=16 GB RAM, >=4 GB VRAM for multimodal vision extraction).
3. Inside ShieldDocket, click **Enable Local AI** if Gemini Nano shows `Downloadable`, then inspect `Hybrid AI Inspector` for `actualSource: "on_device"`.

## 3. Verification Commands
- `npm run check:env` — Safe readiness & config completeness check (never prints secrets)
- `npm test` — Offline isolated unit/component/Airlock suite (blocked from live network calls)
- `npm run test:live` — Opt-in live Firebase Auth + Firestore rules verification (creates & deletes synthetic test data cleanly)
- `npm run build` — Production TypeScript + Vite bundle build (`tsc -b && vite build`)

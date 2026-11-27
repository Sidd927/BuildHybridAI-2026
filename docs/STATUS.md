# Status — November 28, 2026

**Deadline:** November 30, 2026, 2:00 PM PT (Devpost). Judging Dec 10–16; the app must stay available and free until then. Commits pushed after the deadline are not evaluated.

## Ready

- Product flow: documents → answer (on-device, exact, source-linked) → confirm uncertain figures → privacy check → optional cloud research → verified response letter → de-identified share link → erase.
- Extraction that handles real pay-stub layouts and never turns an uncertain reading into a confident verdict (35-case adversarial corpus).
- Sensitivity-gated routing across `ONLY_ON_DEVICE`, `PREFER_ON_DEVICE`, `ONLY_IN_CLOUD`, enforced in code and tests.
- Privacy fixes: Unicode bypass, truncated-identifier leak, orphaned cloud copies, shared-computer mode, memory-only Firestore cache, self-hosted fonts, patched PDF.js.
- Round 3 (Nov 28): letters never state what the person didn't say; deadline kinds with source sentences and days counted from today; OT-premium and column-order handling; Medicaid exemption checklist (private, letter-only); visible on-device/cloud handoff strip; landing privacy check runs the real engine; plain-language cloud errors; mobile top bar.
- 154 tests passing; production build passing; CSP verified with the hosting emulator; offline (including real-PDF reading) verified in Chromium; axe-core WCAG 2.1 AA: 0 violations on 10 screen states; Firestore share/erase verified live.
- Docs: README, architecture, privacy & security, testing evidence, demo script, Devpost text.

## Blocked on you (in order of importance)

| # | What | Why I couldn't | Exact action | Critical? |
|---|---|---|---|---|
| 0 | **Submit a Devpost draft now** | Devpost's Nov 26 update: "A started draft isn't submitted. Hit Submit now, then keep editing until the deadline." | Open the project on firebasehybridaihackathon.devpost.com → fill the required fields from `docs/SUBMISSION.md` → **Submit**. You can keep editing until Nov 30, 2:00 PM PT. | **Yes** |
| 1 | **Push the repo to public GitHub** | Publishing is outward-facing; needs your OK. Repo has a local commit only. | `git push -u origin main`, then make `Sidd927/BuildHybridAI-2026` public (Settings → General → Danger zone → Change visibility). Confirm the Apache-2.0 license shows in the About panel. | **Yes** — required for submission |
| 2 | **App Check for local cloud calls** | Registering a debug token is a credential change; my attempt was blocked by the session's safety classifier. | `firebase appcheck:debugtokens:create --app 1:235746397020:web:742787739f1a25d9c70f99 --display-name local-dev` → copy the printed UUID into `.env.local` as `VITE_APPCHECK_DEBUG_TOKEN=<uuid>` → restart `npm run dev`. | **Yes** for recording the cloud step |
| 3 | **App Check for the hosted build** | Needs a reCAPTCHA key created under your Google account. | Create a reCAPTCHA **v3** key at google.com/recaptcha/admin (domains: `shielddocket-2026.web.app`, `shielddocket-2026.firebaseapp.com`, `localhost`) → Firebase Console → App Check → Apps → Web → register **reCAPTCHA v3** with the secret key → add `VITE_RECAPTCHA_V3_SITE_KEY=<site key>` to `.env.local`. | **Yes** for judges to use cloud features on the hosted URL |
| 4 | **Deploy hosting** | Publishing a public site is outward-facing; needs your OK. | `npm run build && firebase deploy --only hosting` (rules are already deployed). Then open the URL and run the Medicaid example end to end. | **Yes** — "hosted project highly encouraged" |
| 5 | **Verify Gemini Nano on your Chrome** | No browser here has the on-device model (the Claude in-app browser exposes the Prompt API but reports it "unavailable"); Claude in Chrome was not connected. | Chrome 139+ → enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` → relaunch → open the app → **Download Gemini Nano** → Check my documents → the ledger should show "On-device · Gemini Nano". | Strongly recommended for the video |
| 6 | **Record and upload the ≤3-min video** | Requires your screen and voice. | Follow `docs/DEMO_SCRIPT.md`; upload to YouTube as Public; English captions. Devpost's Nov 28 update asks to "make Firebase AI Logic and the on-device/cloud handoff easy to see" — the handoff strip and privacy ledger are built for that shot. | **Yes** |
| 7 | **Fill in the Devpost form** | Your account. | Paste from `docs/SUBMISSION.md`; add repo, hosted URL, video; confirm the start date stated there; choose platform "Web/Chrome". | **Yes** |
| 8 | Optional: Google Search grounding | Likely needs billing on the Gemini API; I won't change billing. | Only if you want live citations: enable billing or use the hackathon Google Account Quota. The app already labels answers "not web-verified" without it. | No |

## Known limitations (also stated in the app)

- Without Gemini Nano, photos need their key lines typed; detection is pattern-based (the person reviews before anything is sent).
- Cloud research quality depends on Gemini and on Search grounding availability.
- Anonymous Auth accounts created by sharing remain in Firebase Auth after sign-out (they own no data after deletion).
- Not legal advice.

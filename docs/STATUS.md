# Status — November 28, 2026

**Deadline:** Monday, November 30, 2026, 2:00 PM PT (Devpost). Judging Dec 10–16; the app must stay available and free until then. Commits pushed after the deadline are not evaluated. Full checklist with sources: [`FINAL_COMPETITION_REQUIREMENTS.md`](FINAL_COMPETITION_REQUIREMENTS.md).

## Ready

- Product flow: documents → answer (on-device, exact, source-linked) → confirm uncertain figures → privacy check → optional cloud research → verified, editable response letter → de-identified share link → erase.
- Extraction that handles real pay-stub layouts and never turns an uncertain reading into a confident verdict (35-case adversarial corpus plus round-3/4 red-team cases).
- Sensitivity-gated routing across `ONLY_ON_DEVICE`, `PREFER_ON_DEVICE`, `ONLY_IN_CLOUD`, enforced in code and tests.
- Round 3: letters never state what the person didn't say; deadline kinds counted from today; Medicaid exemptions; handoff strip; landing privacy check runs the real engine.
- Round 4 (Nov 28):
  - **Fixed a latent credential leak:** the production bundle inlined every `VITE_*` value, so a registered App Check debug token in `.env.local` would have been published on deploy. Env values are now read statically, and a build guard fails any build that contains the token.
  - **Cloud fallback now asks first:** "Explain it more simply" runs on Gemini Nano when available; otherwise it shows what would be sent (bytes) and waits for approval.
  - **The ledger and handoff strip never under-report:** a refused or timed-out cloud request is recorded with its bytes (verified with a real App Check 401). Cloud status comes from what happened, not from configuration. The engine is named honestly when Search grounding was unavailable.
  - **The letter check catches invented links, phone numbers, and legal citations** in AI drafts; links count only if Google Search returned that site.
  - **The person can edit the letter;** the check re-runs on their edits.
  - **App Check tokens are fetched only when a cloud step runs** (no background refresh at page load).
  - **Accessibility fix:** hovering the current step no longer drops its subtitle to 2.2:1 contrast.
  - Service worker cache v6.
- 175 tests passing; TypeScript clean; production build passing (with the bundle guard); CSP, offline reload, and axe-core (0 violations on 10 states) verified on the production build.

## Blocked on you (in order of importance)

| # | What | Why I couldn't | Exact action | Critical? |
|---|---|---|---|---|
| 0 | **Submit a Devpost draft now** | Your account. Devpost: "A started draft isn't submitted. Hit Submit now, then keep editing until the deadline." | firebasehybridaihackathon.devpost.com → your project → fill the required fields from `docs/SUBMISSION.md` → **Submit**. Editable until Nov 30, 2:00 PM PT. | **Yes** |
| 1 | **Push the repo and make it public** | Publishing is outward-facing. `origin/main` doesn't exist yet (the branch shows `[gone]`). | `git push -u origin main`, then GitHub → Settings → General → Change visibility → Public. Confirm Apache-2.0 shows in the About panel. | **Yes** — Stage One requirement |
| 2 | **App Check debug token for local cloud calls** | Registering a credential is your call. Confirmed none is registered (`firebase appcheck:debugtokens:list` → "No App Check debug tokens found"). | `npm run appcheck:dev-token -- --yes` (registers a token named `shielddocket-local-dev` and writes it to `.env.local` without printing it) → restart `npm run dev`. Verify: `node scripts/verify-live-firebase.mjs --with-ai` prints `[PASS][AI_CLOUD…]`. Revoke later with `firebase appcheck:debugtokens:delete`. | **Yes** for the cloud step in the video |
| 3 | **App Check for the hosted site** | Needs a reCAPTCHA key under your Google account. | Create a reCAPTCHA **v3** key at google.com/recaptcha/admin with domains `shielddocket-2026.web.app` and `shielddocket-2026.firebaseapp.com` (**not** `localhost` — Firebase's docs warn against it; use the debug token locally) → Firebase Console → App Check → Apps → your web app → reCAPTCHA v3 → paste the **secret** key → add `VITE_RECAPTCHA_V3_SITE_KEY=<site key>` to `.env.local` → rebuild. | **Yes** for judges to use cloud features on the hosted URL |
| 4 | **Deploy hosting** | Publishing a public site is outward-facing. | `npm run build && firebase deploy --only hosting` (rules are already deployed). Then run the Medicaid example end to end on the live URL. | **Yes** — "hosted project highly encouraged" |
| 5 | **Verify Gemini Nano on your Chrome** | No browser here has the model (the Claude in-app browser exposes the Prompt API but reports it "unavailable"). | Chrome 139+ desktop → `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` → Enabled → relaunch → app top bar **Turn on** → wait for the download → **Check my documents** → the ledger should show "On-device · Gemini Nano"; **Explain it more simply** should run without asking. | Strongly recommended |
| 6 | **Record and upload the ≤3-min video** | Your screen and voice. | Follow `docs/FINAL_DEMO_PLAN.md`; YouTube, Public, English captions. | **Yes** |
| 7 | **Complete the Devpost form** | Your account. | Paste from `docs/SUBMISSION.md`; add the repo URL, hosted URL, and video; platform "Web/Chrome"; say it is a new project built with AI coding assistants. | **Yes** |
| 8 | Optional: Google Search grounding | Likely needs billing; I won't change billing. | Only if you want live citations. Without it the app says "Not web-verified" and the strip says "Gemini, no web search". | No |

## Known limitations (also stated in the app)

- Without Gemini Nano, photos need their key lines typed; detection is pattern-based (the person reviews before anything is sent).
- Medical details inside documents are not detected automatically; the person can hide them with "Hide something else".
- With a reCAPTCHA site key, opening the hosted app loads Google's reCAPTCHA script (no case data). Tokens are fetched only when a cloud step runs.
- Cloud research quality depends on Gemini and on Search grounding availability.
- Anonymous Auth accounts created by sharing remain in Firebase Auth after erase (they own no data after deletion).
- Not legal advice.

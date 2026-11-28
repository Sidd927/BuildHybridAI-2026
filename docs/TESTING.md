# Testing & Verification Evidence

Last full run: **November 28, 2026**. Labels: **VERIFIED LIVE** (real Firebase project), **VERIFIED IN BROWSER** (real Chromium against the production build), **VERIFIED (unit)**, **MOCKED**, **NOT VERIFIED**, **BLOCKED**.

## Automated tests — `npm test`

**175 tests in 18 files, all passing** (Vitest 4.1, jsdom). Unit tests are isolated from `.env.local`, and a network guard fails any test that tries to reach Firebase or Google.

| File | Covers |
|---|---|
| `domain/__tests__/documentCorpus.test.ts` | **35-case realistic/adversarial corpus:** ADP-style YTD columns, "Hours Rate" headers, `46.50 @ $14.25`, one-line PDF text, full-width digits, weekly ×4, semimonthly pairs; duplicates, wrong month, straddling periods, overlapping conflicts, net > gross, OCR errors, YTD-only gross, injected "pay" letters; parse failures never reported as shortfalls; federal-default thresholds; "income tax" never read as the requirement; date formats; OCR repair |
| `domain/__tests__/consequentialClaims.test.ts` | **Round-3 red-team of what letters and answers assert:** a later date on a pay stub can't hide a passed notice deadline; rent due dates aren't response deadlines; second deadlines disclosed; deadline source sentences quoted; days left recomputed from today; a landlord's "you have not paid", repair scheduling, landlord first-person access requests, and bounced checks never become tenant statements; tenant first-person notes used with source lines; verbal vs. written repair requests; unpaid meal-break policy is not off-the-clock work; "hours, then rate" columns and OT-premium lines; overtime wording; shift-differential/leave hours not counted as work; exemption paragraph and its exclusion from cloud facts |
| `domain/__tests__/privacyBoundary.test.ts` | Unicode bypasses (full-width, zero-width, NBSP, Arabic-Indic); **red-team identifiers** (DOB, `Name:`, Medicaid ID, driver's license, passport, bare 9-digit SSN, bare account numbers, unmasked account last-4); no false positives on internal IDs; truncated-fragment regression; routing-policy invariants |
| `domain/__tests__/piiAirlock.test.ts` | Detection, redaction, re-hydration, egress guard, adversarial formats |
| `domain/__tests__/assessmentAndLetter.test.ts` | The answer for all three examples (with source lines); supportive-only letters; every figure in every rule-based letter traces to the documents; figure check flags invented figures and placeholders |
| `domain/__tests__/mathVerifier.test.ts` | Pay arithmetic, overtime multiplier, hours/income thresholds, late-fee ratio, deadlines |
| `services/__tests__/routingEnforcement.test.ts` | The `InferenceMode` passed to `getGenerativeModel` per task; raw-document models carry no `inCloudParams`; egress ledger; Search-grounded research scrubbing and link flagging; **Gemini Nano photo transcription is tagged as AI output and always requires confirmation** |
| `services/__tests__/hybridAi.test.ts`, `hybridAiCloud.mock.test.ts` | Guard blocks leaking prompts; on-device failure falls back to rules; hybrid routing through the real Firebase `ChromeAdapter` with mocked `window.LanguageModel`; mocked cloud failure matrix (malformed JSON, safety block, timeout, 429 → "not web-verified", App Check 403, offline); **round 4: a refused request is still recorded in the ledger with its exact bytes and payload; a failed Search-grounded attempt plus its ungrounded retry are both recorded; errors raised before any request record nothing** |
| `services/__tests__/firestoreCases.test.ts` | Anonymous auth, payload scrubbing, **explicit field allow-list (no raw source lines in Firestore)**, **exemption answers never written to Firestore**, share codes, offline deletion queue + retry, ledger payload = `setDoc` payload |
| `domain/__tests__/letterReferences.test.ts` | **Round 4:** the figure check flags invented phone numbers, links, and legal citations (CFR, U.S.C., state codes, `§`, dotted "Section 1923.04"); accepts ones present in the documents; links only trusted if Google Search returned that host (look-alike domains rejected); case numbers, dates, SSN shapes, and "Section 8" are not mistaken for references; every built-in example's rule-based letter has no unverifiable reference |
| `build/__tests__/forbidDevSecrets.test.ts` | **Round 4:** the production-build guard fails on an App Check debug token value or an inlined env object; passes clean bundles; build-only |
| `components/__tests__/hybridTruthfulness.test.tsx` | **Round 4:** handoff strip states come from the ledger — a refused cloud request shows "Tried · no answer · 2.3 KB sent" and never "Nothing has left this device"; honest engine name when Search was unavailable; the plain-language cloud fallback appears as its own cloud step; the letter check is shown as still to come. Ledger says "last request got no answer" / "not used for this case" instead of "reachable". "Explain it more simply" runs directly with Nano and asks first (showing bytes) without it |
| `lib/__tests__/pdfLines.test.ts` | PDF.js text items → visual lines → pay stub parsed with high confidence |
| `lib/__tests__/speech.test.ts` | Read-aloud uses only on-device voices; refuses when only network voices exist |
| `lib/__tests__/firebase.test.ts` | Config validation; App Check modes incl. reCAPTCHA v3; debug tokens never honored in production builds; App Check initialized without background token refresh |
| `components/__tests__/*` | UI flows for all three examples with zero-leak checks, the handoff strip's state, an exemption reaching the letter, the landing privacy check running the real engine (guard blocks an un-hidden SSN), shared-computer mode, offline queueing, erase-everything, uploads, share viewer, clipboard failure, **editing the letter re-runs the check (an added phone number and CFR citation are flagged; discarding restores "passed")** |

`npx tsc -b`: **clean**. `npm run build`: **passing**, including the bundle guard (`src/build/forbidDevSecrets.ts`). A build with a fake debug token in the environment (`VITE_APPCHECK_DEBUG_TOKEN=00000000-…-beef npx vite build`) produced a bundle with neither the value nor the env object — before the fix, `dist/` contained `VITE_APPCHECK_DEBUG_TOKEN:"…"` verbatim.

## Verification matrix

| Claim | Status | Evidence |
|---|---|---|
| Checking documents makes no network requests | **VERIFIED IN BROWSER** | Production build: Resource Timing and network log empty between click and answer |
| Works fully offline, including PDF reading | **VERIFIED IN BROWSER** (round 2; rounds 3 and 4 re-checked offline reload → answer with each new build, 0 external requests; round 4: SW `shielddocket-shell-v6` active, 22 files precached) | Playwright Chromium, hosting emulator: SW precached 22 files incl. PDF.js chunk + worker; offline reload → add real PDF → answer "$1,275.39" from both stubs; 0 external requests |
| CSP and security headers don't break the app | **VERIFIED IN BROWSER** | Hosting emulator with `firebase.json` headers: 0 CSP violations through the full flow, PDF parsing included |
| Real column-layout PDF is read correctly | **VERIFIED IN BROWSER** | Synthetic ADP-style PDFs through the real file input and PDF.js: current-period gross chosen over the YTD column ($1,561.50 vs $29,610), high confidence. With `samples/paystub-oct-1-15.pdf` added to the Medicaid example: answer combines both stubs and **0 of 10 identifier markers** remain in the de-identified text (an unmasked "account ending 4417" leak was found and fixed during this test) |
| Uncertain figures require confirmation | **VERIFIED IN BROWSER** | Typed OCR-damaged stub → "Please confirm" with the exact source line → confirm → "likely meets"; undo available |
| Accessibility (WCAG 2.1 A/AA, automated) | **VERIFIED IN BROWSER** | Round 2: axe-core on landing, answer, confirm panel, letter, purge dialog, share viewer at 1440/375 px — 0 violations. Round 3: landing, guard blocking, answer + handoff + exemptions, letter, housing, letter at 375 px — 0 violations. **Round 4** (production build, hosting emulator, Playwright Chromium): landing, answer, cloud-approval prompt, letter while editing, letter and answer at 375 px, housing answer, and each step button while hovered — **0 violations** after fixing a real bug: hovering the *current* step turned its background light while its subtitle stayed light grey (2.18:1). Round 3 had attributed this to a color transition. Focus moves into the approval prompt and back to its button on cancel. Manual screen-reader testing **NOT VERIFIED** |
| Handoff strip shows where each step ran | **VERIFIED IN BROWSER** + unit | Round 4, dev build against the live project: approve "Explain it more simply" → real `exchangeDebugToken` 403 + `gemini-3.5-flash-lite:generateContent` **401** → strip shows "Explain it simply · Tried · no answer · 2.6 KB sent", gate "done", header "2.6 KB left this device, de-identified" (before round 4 it would have said "Nothing has left this device"). Letter check shown as still to come. 3-, 2-column layouts at narrow widths |
| Landing privacy check is the real engine | **VERIFIED IN BROWSER** + UI test | Production build: typed `Tenant: Rosa Delgado / SSN: 987-65-4321 / Phone: …` → `[PERSON_1] / [SSN_1] / [PHONE_1]`; un-hiding SSNs → "Egress guard: blocked. an unredacted SSN pattern was detected" |
| Exemption checklist → letter, never cloud | **VERIFIED IN BROWSER** + unit | Tick → letter paragraph "I believe I am exempt … because I am a parent or caregiver of a dependent child age 13 or younger"; figure check still passes; Firestore payload test asserts no exemption text |
| Cloud failure message is plain language | **VERIFIED IN BROWSER** (dev, real 401) + unit | "The simpler explanation was turned away by the cloud service's security check (Firebase App Check)." Raw error + setup fix behind "Technical details"; API keys redacted from the detail |
| App Check root cause | **VERIFIED LIVE** (read-only) | `firebase appcheck:debugtokens:list --app <web app>` → "No App Check debug tokens found"; `.env.local` has `VITE_APPCHECK_DEBUG_TOKEN=true`, so each browser mints its own unregistered token → exchange 403 → AI Logic 401. Firebase's guided setup enforces App Check for AI Logic |
| Opening the app makes no App Check call | **VERIFIED (unit)** + browser | Background token refresh is off; production build with no site key: 0 external requests on load and through the answer |
| Responsive layout | **VERIFIED IN BROWSER** | No horizontal overflow at 1440 and 375 px; ledger collapses below 1100 px |
| "Erase everything" removes local data | **VERIFIED IN BROWSER** | After erase: vault 3 cases → 1 empty case, 0 PII strings; no `localStorage`/`sessionStorage` keys; no Firebase Auth entries |
| De-identified sync + share link with deployed rules | **VERIFIED LIVE** (`shielddocket-2026`, earlier today) | Anonymous auth, `users/{uid}/cases` + `intakePackets` writes; payloads 0/14 identifier markers; regenerate deletes old link; erase deletes cloud copy |
| Routing enforced at the SDK boundary | **VERIFIED (unit)** | `routingEnforcement.test.ts` |
| On-device Gemini Nano inference | **MOCKED** | Real Firebase hybrid adapter with mocked `window.LanguageModel`. The Claude desktop in-app browser (Chrome 156) exposes `LanguageModel` but reports `availability() = "unavailable"` — the app's real fallback path (rules engine, top bar "Nano off · rules", "Explain it more simply · asks first (cloud)") was exercised there; live Nano inference was not |
| Cloud plain-language / rules research | **BLOCKED** | Browser calls returned `401` — no debug token registered (see `docs/STATUS.md` #2). An archived note from an earlier session (`docs/archive/research/FINAL_AUDIT_AND_DEMO_READINESS.md`) reports a successful ephemeral-token probe; it could not be reproduced this round and is **not** counted as evidence |
| Google Search grounding citations | **NOT VERIFIED** (likely needs billing) | Fallback to "not web-verified" is unit-tested |
| Hosted deployment | **NOT DEPLOYED** | Awaiting your approval |
| Service worker in the Claude in-app browser | **NOT APPLICABLE** | That embedded browser refuses SW registration ("unknown error when fetching the script") although `/sw.js` returns 200; Playwright Chromium registers it normally |
| Dependency advisories | **Reviewed** | `npm audit`: 4 high, all `@grpc/grpc-js` < 1.13.6 via `@firebase/firestore` (server-side advisories; grpc-js is Node-only and absent from the browser bundle — verified by grep of `dist/`). The suggested fix downgrades Firebase to v9; not applied |

## Reproduce

```bash
npm test
npm run build
firebase emulators:start --only hosting   # serves dist/ with production headers on :5055
```

Network check in DevTools: open the workspace, clear the Network panel, press **Check my documents** — the panel stays empty.

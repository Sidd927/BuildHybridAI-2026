# Testing & Verification Evidence

Last full run: **November 27, 2026**. Labels: **VERIFIED LIVE** (real Firebase project), **VERIFIED IN BROWSER** (real Chromium against the production build), **VERIFIED (unit)**, **MOCKED**, **NOT VERIFIED**, **BLOCKED**.

## Automated tests — `npm test`

**126 tests in 14 files, all passing** (Vitest 4.1, jsdom). Unit tests are isolated from `.env.local`, and a network guard fails any test that tries to reach Firebase or Google.

| File | Covers |
|---|---|
| `domain/__tests__/documentCorpus.test.ts` | **35-case realistic/adversarial corpus:** ADP-style YTD columns, "Hours Rate" headers, `46.50 @ $14.25`, one-line PDF text, full-width digits, weekly ×4, semimonthly pairs; duplicates, wrong month, straddling periods, overlapping conflicts, net > gross, OCR errors, YTD-only gross, injected "pay" letters; parse failures never reported as shortfalls; federal-default thresholds; "income tax" never read as the requirement; date formats; OCR repair |
| `domain/__tests__/privacyBoundary.test.ts` | Unicode bypasses (full-width, zero-width, NBSP, Arabic-Indic); **red-team identifiers** (DOB, `Name:`, Medicaid ID, driver's license, passport, bare 9-digit SSN, bare account numbers, unmasked account last-4); no false positives on internal IDs; truncated-fragment regression; routing-policy invariants |
| `domain/__tests__/piiAirlock.test.ts` | Detection, redaction, re-hydration, egress guard, adversarial formats |
| `domain/__tests__/assessmentAndLetter.test.ts` | The answer for all three examples (with source lines); supportive-only letters; every figure in every rule-based letter traces to the documents; figure check flags invented figures and placeholders |
| `domain/__tests__/mathVerifier.test.ts` | Pay arithmetic, overtime multiplier, hours/income thresholds, late-fee ratio, deadlines |
| `services/__tests__/routingEnforcement.test.ts` | The `InferenceMode` passed to `getGenerativeModel` per task; raw-document models carry no `inCloudParams`; egress ledger; Search-grounded research scrubbing and link flagging; **Gemini Nano photo transcription is tagged as AI output and always requires confirmation** |
| `services/__tests__/hybridAi.test.ts`, `hybridAiCloud.mock.test.ts` | Guard blocks leaking prompts; on-device failure falls back to rules; hybrid routing through the real Firebase `ChromeAdapter` with mocked `window.LanguageModel`; mocked cloud failure matrix (malformed JSON, safety block, timeout, 429 → "not web-verified", App Check 403, offline) |
| `services/__tests__/firestoreCases.test.ts` | Anonymous auth, payload scrubbing, **explicit field allow-list (no raw source lines in Firestore)**, share codes, offline deletion queue + retry, ledger payload = `setDoc` payload |
| `lib/__tests__/pdfLines.test.ts` | PDF.js text items → visual lines → pay stub parsed with high confidence |
| `lib/__tests__/speech.test.ts` | Read-aloud uses only on-device voices; refuses when only network voices exist |
| `lib/__tests__/firebase.test.ts` | Config validation; App Check modes incl. reCAPTCHA v3; debug tokens never honored in production builds |
| `components/__tests__/*` | UI flows for all three examples with zero-leak checks, shared-computer mode, offline queueing, erase-everything, uploads, share viewer, clipboard failure |

`npx tsc -b`: **clean**. `npm run build`: **passing**.

## Verification matrix

| Claim | Status | Evidence |
|---|---|---|
| Checking documents makes no network requests | **VERIFIED IN BROWSER** | Production build: Resource Timing and network log empty between click and answer |
| Works fully offline, including PDF reading | **VERIFIED IN BROWSER** | Playwright Chromium, hosting emulator: SW precached 22 files incl. PDF.js chunk + worker; offline reload → add real PDF → answer "$1,275.39" from both stubs; 0 external requests |
| CSP and security headers don't break the app | **VERIFIED IN BROWSER** | Hosting emulator with `firebase.json` headers: 0 CSP violations through the full flow, PDF parsing included |
| Real column-layout PDF is read correctly | **VERIFIED IN BROWSER** | Synthetic ADP-style PDFs through the real file input and PDF.js: current-period gross chosen over the YTD column ($1,561.50 vs $29,610), high confidence. With `samples/paystub-oct-1-15.pdf` added to the Medicaid example: answer combines both stubs and **0 of 10 identifier markers** remain in the de-identified text (an unmasked "account ending 4417" leak was found and fixed during this test) |
| Uncertain figures require confirmation | **VERIFIED IN BROWSER** | Typed OCR-damaged stub → "Please confirm" with the exact source line → confirm → "likely meets"; undo available |
| Accessibility (WCAG 2.1 A/AA, automated) | **VERIFIED IN BROWSER** | axe-core 4 on landing, answer, confirm panel, letter, purge dialog, share viewer at 1440 px and 375 px: **0 violations** (after fixing a focusable-scroll-region and a 2.5:1 contrast issue). Manual screen-reader testing **NOT VERIFIED** |
| Responsive layout | **VERIFIED IN BROWSER** | No horizontal overflow at 1440 and 375 px; ledger collapses below 1100 px |
| "Erase everything" removes local data | **VERIFIED IN BROWSER** | After erase: vault 3 cases → 1 empty case, 0 PII strings; no `localStorage`/`sessionStorage` keys; no Firebase Auth entries |
| De-identified sync + share link with deployed rules | **VERIFIED LIVE** (`shielddocket-2026`, earlier today) | Anonymous auth, `users/{uid}/cases` + `intakePackets` writes; payloads 0/14 identifier markers; regenerate deletes old link; erase deletes cloud copy |
| Routing enforced at the SDK boundary | **VERIFIED (unit)** | `routingEnforcement.test.ts` |
| On-device Gemini Nano inference | **MOCKED** | Real Firebase hybrid adapter with mocked `window.LanguageModel`; no browser here has the model |
| Cloud plain-language / rules research | **BLOCKED** | Browser calls returned `401 App Check token is invalid` — no debug token registered (see `docs/STATUS.md`) |
| Google Search grounding citations | **NOT VERIFIED** (likely needs billing) | Fallback to "not web-verified" is unit-tested |
| Hosted deployment | **NOT DEPLOYED** | Awaiting your approval |

## Reproduce

```bash
npm test
npm run build
firebase emulators:start --only hosting   # serves dist/ with production headers on :5055
```

Network check in DevTools: open the workspace, clear the Network panel, press **Check my documents** — the panel stays empty.

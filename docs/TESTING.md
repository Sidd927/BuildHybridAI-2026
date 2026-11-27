# Testing & Verification Evidence

Last full run: **November 27, 2026**.

## Automated tests — `npm test`

**73 tests in 11 files, all passing** (Vitest 4.1, jsdom). Unit tests are isolated from `.env.local` and a network guard fails any test that tries to reach Firebase/Google.

| File | Covers |
|---|---|
| `domain/__tests__/piiAirlock.test.ts` | Detection, redaction, re-hydration, egress guard, adversarial formats (Unicode dashes, masked SSNs, P.O. boxes, hyphenated names) |
| `domain/__tests__/privacyBoundary.test.ts` | Full-width / zero-width / NBSP / Arabic-Indic digit bypasses; ID over-capture; truncated-identifier regression; routing-policy invariants (raw tasks only `ONLY_ON_DEVICE`, frozen table) |
| `domain/__tests__/mathVerifier.test.ts` | Pay arithmetic, overtime multiplier, hours + income thresholds, late-fee ratio, deadline parsing |
| `domain/__tests__/assessmentAndLetter.test.ts` | The answer for all three examples; letters contain only supportive facts and human dates; placeholders until local re-hydration; **every figure in every rule-based letter traces to the documents**; figure check flags invented amounts/hours/dates/placeholders |
| `services/__tests__/routingEnforcement.test.ts` | The `InferenceMode` actually passed to `getGenerativeModel` per task; raw-document models carry no `inCloudParams`; on-device names are hidden; egress ledger (bytes, SHA-256, payload) for cloud fallback; Search-grounded research scrubs verified facts and flags non-source links |
| `services/__tests__/hybridAi.test.ts` | Guard blocks leaking prompts; missing config; on-device runtime failure falls back to the rule engine; hybrid routing through the real Firebase `ChromeAdapter` with a mocked `window.LanguageModel` |
| `services/__tests__/hybridAiCloud.mock.test.ts` | Mocked cloud responses: fenced JSON, malformed text (no fabricated checklist/letter), safety block, timeout, 429 → honest "not web-verified" retry, App Check 403, offline, key redaction in errors |
| `services/__tests__/firestoreCases.test.ts` | Anonymous auth, payload scrubbing, rules-shaped payloads, share-code validation, deletion, **offline deletion queue + retry**, identity kept while deletions pend, ledger payload equals what `setDoc` received |
| `lib/__tests__/firebase.test.ts` | Config validation, App Check modes, emulator wiring |
| `components/__tests__/App.test.tsx`, `walkthrough.test.tsx` | UI flows for all three examples with zero-leak checks on the de-identified pane, custom hiding, shared-computer mode, offline queueing, erase-everything, upload validation, share viewer errors, clipboard failure |

`npm run build` — strict `tsc -b` + production bundle: **passing**.

## Verification matrix

| Claim | Status | Evidence |
|---|---|---|
| Checking documents makes no network requests | **VERIFIED LOCALLY** (production build) | Resource Timing + browser network log empty between click and answer; no Google requests on page load |
| No third-party requests on page load (fonts self-hosted) | **VERIFIED LOCALLY** | Production build network log: same-origin only |
| CSP and security headers do not break the app | **VERIFIED LOCALLY** | Firebase Hosting emulator serving `dist/` with `firebase.json` headers; full flow ran with zero CSP violations |
| Works fully offline after first visit (PWA) | **VERIFIED LOCALLY** | Playwright Chromium: SW precached 19 files incl. 8 fonts; offline reload → answer → letter with figure check passed; fonts available |
| De-identified case sync + share link with deployed rules | **VERIFIED LIVE** (`shielddocket-2026`) | Real app on localhost: anonymous auth, `users/{uid}/cases` write, `intakePackets` write; ledger payloads scanned for 14 identifier markers → 0 found |
| Share link shows only de-identified content | **VERIFIED LIVE** | Opened link in a second tab; 0 identifier markers |
| Regenerating a link deletes the old packet | **VERIFIED LIVE** | Old code → "No shared case found"; new code loads |
| "Erase everything" deletes cloud copies | **VERIFIED LIVE** | Share link → not found after erase; no pending-delete queue |
| Sensitivity-gated routing at the SDK boundary | **VERIFIED (unit)** | `routingEnforcement.test.ts` |
| On-device Gemini Nano inference | **MOCKED** | Real Firebase hybrid adapter with mocked `window.LanguageModel`. Live Nano not available in the test browsers on this machine |
| Cloud plain-language / rules research calls | **NOT VERIFIED this iteration** | Browser calls returned `401 App Check token is invalid` — the local debug token is not registered. Earlier iteration reported `gemini-4-hydrogen` ungrounded success and Search grounding `429` on the free tier |
| Google Search grounding returns citations | **NOT VERIFIED / likely BLOCKED** on no-billing project | Handled: retries without Search and labels "not web-verified" (unit-tested) |
| Responsive layout | **VERIFIED LOCALLY** | 1440×900 and 375×812: no horizontal overflow; ledger collapses below 1100 px |
| Hosted deployment | **NOT DEPLOYED** | `https://shielddocket-2026.web.app` returned "Site Not Found" on Nov 27 |

## Reproduce

```bash
npm test
npm run build
firebase emulators:start --only hosting   # serves dist/ with production headers on :5055
```

Network check in DevTools: open the workspace, clear the Network panel, press **Check my documents** — the panel stays empty.

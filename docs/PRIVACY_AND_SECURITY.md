# Privacy & Security

## What ShieldDocket protects, and from whom

**Assets:** the person's documents and the identifiers in them — name, SSN (full or partial), bank routing/account numbers, home address, phone, email, case/member/employee IDs, employer and landlord names.

**Adversaries / failure modes considered**

| Threat | Control | Status |
|---|---|---|
| Raw documents sent to a cloud model | Routing policy pins raw-document tasks to `ONLY_ON_DEVICE`; no cloud fallback; enforced by unit tests | Verified (unit + browser network log) |
| Identifier survives redaction into a cloud prompt | Detection + person review + `assertNoRawPii()` on every outbound prompt | Verified (unit, adversarial) |
| Identifier hidden with Unicode tricks (full-width digits, zero-width characters, NBSP, non-Latin digits) | NFKC normalization + invisible-char stripping + digit folding before every check | **Fixed** — previously bypassed both detection and the guard |
| Identifier cut in half by truncation (e.g. a summary ending "412 Elm Street, C") | Summaries are built from verified numbers, not raw text; the outbound re-scan redacts fragments even when a longer known entity "contains" them | **Fixed** — found in a live share-link test |
| Identifiers the first version missed: labeled dates of birth, `Name:` labels, Medicaid/member/policy IDs, driver's license and passport numbers, unlabeled 9–17 digit numbers (SSNs without dashes, account numbers), unmasked "account ending 4417" | New detection patterns + egress-guard rules for DOBs and bare long numbers; boundaries keep internal IDs/hashes from false positives | **Fixed** — found by red-team probes and a real-PDF browser test |
| Hidden egress via read-aloud: Chrome's network speech voices send text to a server | Read-aloud only uses voices with `localService === true`; otherwise it refuses and explains | **Fixed** (unit-tested) |
| Local-only fields (raw source lines) copied into cloud payloads | Firestore payloads built from an explicit field allow-list, not object spreads | **Fixed** (unit-tested) |
| An AI's reading of a photo treated as fact | Text transcribed by Gemini Nano is tagged `ai_transcription`; every figure from it requires the person's confirmation | **Added** (mocked Nano test) |
| A misleading document changes the answer (e.g. a letter saying "Gross pay $5,000", a duplicate stub, a stub from another month) | Pay stubs require several independent features; duplicates counted once; out-of-month pay excluded; conflicts flagged; uncertain figures need confirmation | **Fixed** — previously produced a false "you likely meet the requirement" |
| Exemption answers (pregnancy, medical frailty, treatment programs) leaving the device | Stored only in the local case record; added only to the rule-based letter on the device; not part of the facts sent to cloud AI; not in the Firestore allow-list | **Added** (unit-tested: Firestore payload and cloud facts contain no exemption text) |
| A name detector swallowing the next label ("Devon K. Brooks   SSN") so letters misname the person | Label words (SSN, DOB, ID, Address, …) can't be part of a name | **Fixed** — found with the landing privacy check |
| Raw errors shown to the person (URLs, environment variable names) | Plain-language message; the raw error (keys redacted) and setup fix only behind "Technical details" | **Fixed** |
| **An App Check debug token published in the production bundle** | Env values read with static `import.meta.env.VITE_*` properties (a dynamic `import.meta.env[key]` had made Vite inline the whole env object, debug token included); the debug token is read only behind `import.meta.env.DEV`; a build-time guard (`src/build/forbidDevSecrets.ts`) fails any build containing the token value or the env object | **Fixed (round 4)** — `dist/` contained `VITE_APPCHECK_DEBUG_TOKEN:"…"` verbatim; harmless while the value was `true`, but the documented next step (register a token in `.env.local`) would have shipped a live credential on deploy |
| **The privacy ledger under-reporting a refused cloud request** (App Check 401, timeout, quota) | Every attempted cloud call is recorded with its exact bytes and payload even when no answer comes back; a Search-grounded attempt plus its ungrounded retry are both recorded; the handoff strip and ledger totals include them | **Fixed (round 4)** — verified with a real 401: "2.6 KB left this device" instead of "Nothing has left this device" |
| **The plain-language step's cloud fallback ran without an approval step** | When Gemini Nano is unavailable, "Explain it more simply" shows the byte count and what would be sent, and waits for "Send de-identified text"; with Nano it runs on the device | **Fixed (round 4)** |
| **An AI-drafted letter inventing a phone number, web link, or legal citation** | The figure check extracts links, phone numbers, and citations (CFR, U.S.C., state codes, `§`); each must appear in the documents, or (links) be a site Google Search actually returned | **Added (round 4)** |
| Status labels claiming more than happened ("Cloud Gemini: reachable") | Cloud status comes from the last request's outcome; the strip names "Gemini, no web search" when grounding was unavailable; the letter check is shown as still to come until the letter exists | **Fixed (round 4)** |
| Identifier written to Firestore | Same guard on the JSON payload + Firestore rules reject SSN/routing/email/phone patterns and unknown fields | Verified live (payload scan, rules deployed) |
| Prompt injection inside a document ("ignore previous instructions…", phishing links) | Document text fenced as untrusted; system instruction; numbers constrained to verified facts; non-source links flagged; figure check; no tool/function calling exposed | Partially verified (unit tests on output handling); model compliance not guaranteed |
| Malicious PDF | PDF.js upgraded to 6.5.438 (fixes GHSA-hq66-cqwq-w95j, arbitrary JS on malicious PDF), XFA off, no font-face injection, 15 MB / 40-page caps | Dependency verified; no exploit test |
| XSS via model output or documents | React text rendering only; no `dangerouslySetInnerHTML`; Search entry point in sandboxed `srcdoc` iframe without scripts; CSP | Verified by code review + CSP check |
| Data left on a shared computer | Shared-computer mode never writes cases to disk; "Erase everything" clears IndexedDB, deletes cloud copies, signs out the anonymous identity; Firestore cache is memory-only | Verified (unit + live erase) |
| Orphaned cloud copies | Deleting a case, editing its documents, changing its type, regenerating a link, or erasing all delete the remote copies; offline deletions are queued (IDs only) and retried | Verified (unit + live) |
| Share code guessing / listing | 96-bit random codes; rules allow `get` only, `list` denied | Rules deployed; not load-tested |
| Abuse of the cloud model through the app | App Check required by Firebase AI Logic (enforced on this project); debug tokens can't reach a production bundle; tokens fetched only when a cloud step runs | Depends on deployment config — see below |
| Third-party tracking on page load | Fonts self-hosted (no Google Fonts CDN); no analytics; `Referrer-Policy: no-referrer` | Verified (production-build network log: same-origin only) |
| Clickjacking / framing | `frame-ancestors 'none'`, `X-Frame-Options: DENY` | Verified (hosting emulator headers) |

## What is sent, exactly

- **Opening the app:** with no reCAPTCHA key configured, nothing (verified: 0 external requests on the production build). With a reCAPTCHA key (the hosted setup), Google's reCAPTCHA script loads — it carries no case data. App Check tokens are fetched only when a cloud step runs.
- **Checking documents:** nothing. Verified on the production build: zero network requests between pressing "Check my documents" and the answer rendering.
- **Explain in plain language:** with Gemini Nano, nothing. Without it, and only after the person approves the prompt that shows the byte count, the de-identified document text (placeholders instead of identifiers) is sent to `gemini-3.5-flash-lite`.
- **Rules research (on approval):** the de-identified documents, city/state, deadline dates, verified math, and verified facts (all scrubbed) to `gemini-4-hydrogen`.
- **Share link (on request):** a de-identified summary, deadlines, verified math, checklist, and citations to Firestore.

Every one of these is recorded in the privacy ledger with byte count, SHA-256, and the exact payload — **including requests the cloud refused or never answered**, because the bytes still left the device.

## Honest limits

- **Medical information** (diagnoses, conditions) in documents is not detected automatically; hide it with "Hide something else" before approving. (Exemption answers the person ticks are never sent anywhere.)
- **The landing page privacy check** runs only the deterministic rules (no Gemini Nano), so it shows the floor of what is detected, not the ceiling.
- **Browser history** keeps share-link URLs (`?intake=sd_…`) visited on this device; the code reveals only de-identified data and stops working once deleted.
- **Copying the letter** puts your re-hydrated details on the clipboard — that's your action, but worth knowing on a shared computer.
- **Detection is pattern-based when Gemini Nano is off.** Unlabeled names in free text ("tell Sam at the corner store"), uncommon ID formats, and some organization names without a legal suffix (e.g. "Eastside Community Food Pantry") can be missed. That is why the person reviews the de-identified text and can hide anything before approving. The tool reduces risk; it cannot guarantee zero identifying information.
- **Quasi-identifiers remain**: city/state, ZIP codes in agency addresses, dollar amounts, and dates are kept because they are needed for the answer.
- **Firestore rules check top-level string fields**, not every nested list item; nested content relies on the client-side guard.
- **App Check in production**: the hosted build needs a reCAPTCHA Enterprise (or v3) site key for real attestation; do not add `localhost` to the key's domains (Firebase's guidance) — use a debug token locally. Debug tokens are accepted by the hackathon rules, but one embedded in a public bundle can be extracted and used against the project's quota, so the build refuses to include it.
- **Anonymous Auth accounts** created by share-link use remain in Firebase Auth after sign-out (they hold no data once their documents are deleted).
- **Google Search grounding** may be unavailable on a no-billing project; answers are then labeled "not web-verified".
- **Not legal advice.** Overtime, eviction, and benefits rules vary by state and by facts the documents don't show.

## Secrets audit (Nov 28, 2026)

- Tracked files and full git history scanned for Google API keys, private keys, service-account JSON, GitHub/Slack/OpenAI tokens, reCAPTCHA keys, and UUID-shaped tokens: **none** (one UUID is a test fixture in `firebase.test.ts`, never registered). No `.env*` file other than `.env.example` was ever committed.
- `.env.local`, `.env.backup.local`, `.playwright-mcp/`, `.claude/`, `dist/`, and `*.tsbuildinfo` are git-ignored.
- Public identifiers that do appear (Firebase project ID `shielddocket-2026`, project number, web app ID) are not secrets — they ship in every Firebase web bundle.
- Commit metadata includes the author's name and email address, as on any public GitHub repository.

## Dependency audit (`npm audit --omit=dev`, Nov 28 2026)

- `pdfjs-dist` high-severity advisory — **fixed** by upgrading to 6.5.438.
- `@grpc/grpc-js` < 1.13.6 (via `@firebase/firestore`, pinned `~1.9.0`): 4 high-severity entries for two server-side advisories (GHSA-m9gg-hp2v-232j, GHSA-f596-whhp-79r4). grpc-js is the Node transport; the browser bundle uses WebChannel and contains no grpc-js (verified by grep of `dist/`). The only offered fix downgrades Firebase to 9.x, which would remove hybrid inference; an override outside Firestore's pinned range was rejected as riskier than the advisory.

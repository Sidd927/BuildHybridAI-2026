<div align="center">

<img src="docs/screenshots/00-cover-3x2.png" alt="ShieldDocket — Answer the notice. Keep your identity. The app asking the person to confirm a pay figure it read from a damaged scan." width="100%">

<h3>Understand an urgent notice without handing over your identity.</h3>

<p>ShieldDocket reads Medicaid, eviction, and pay documents <b>on your device</b>, checks every number with exact arithmetic,<br>asks you to confirm anything it isn't sure about, and sends only approved, de-identified text to cloud AI.</p>

<p>
<a href="https://shielddocket-2026.web.app"><b>Open the live app</b></a>
&nbsp;·&nbsp;
<a href="https://youtu.be/rm4rBm5pB9E"><b>Watch the 2:44 demo</b></a>
&nbsp;·&nbsp;
<a href="#run-it-locally"><b>Run it locally</b></a>
&nbsp;·&nbsp;
<a href="#what-is-verified"><b>What is verified</b></a>
</p>

<p>
<a href="https://shielddocket-2026.web.app"><img alt="Live on Firebase Hosting" src="https://img.shields.io/badge/live-shielddocket--2026.web.app-0D6E5A?style=flat-square"></a>
<a href="https://firebase.google.com/docs/ai-logic/hybrid"><img alt="Firebase AI Logic hybrid inference" src="https://img.shields.io/badge/Firebase_AI_Logic-hybrid_inference-1D4ED8?style=flat-square"></a>
<a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/github/license/Sidd927/BuildHybridAI-2026?style=flat-square&color=6C6A64"></a>
</p>

<sub>Built for #BuildHybridAI 2026 · Web (Chrome) · Information to help you respond — not legal advice.</sub>

</div>

<br>

**Contents** — [Why](#why-shielddocket-exists) · [What it does](#what-it-does) · [See it work](#see-it-work) · [Privacy architecture](#privacy-architecture) · [Hybrid AI](#hybrid-ai-routing) · [What is verified](#what-is-verified) · [Tech stack](#tech-stack) · [Run it locally](#run-it-locally) · [Project structure](#project-structure) · [Testing](#testing) · [Security](#security-and-responsible-use) · [Limitations](#limitations-and-roadmap)

---

## Why ShieldDocket exists

States must begin enforcing Medicaid's new community engagement requirement by **January 1, 2027**. In 43 states and D.C., adults 19–64 in the expansion group must show **80 hours a month** of work or other activities, or **$580 a month** of income, and people who don't show compliance within 30 days can lose coverage ([CMS fact sheet](https://www.cms.gov/newsroom/fact-sheets/medicaid-community-engagement-requirement-certain-individuals-interim-final-rule-comment-period-cms)). Many will qualify and still have to *prove* it, on a deadline, using pay stubs and letters full of their Social Security number, bank details, address, and case number.

Eviction notices and short paychecks work the same way: **the math decides the outcome, and the documents are the most sensitive ones a person owns.** Pasting them into a cloud chatbot hands over all of it, to something that may still read the numbers wrong and say so confidently.

ShieldDocket is built on two rules:

> **Your documents stay on your device.** Anything that sees raw documents runs locally; the cloud only ever receives de-identified text the person has seen and approved.
>
> **When it isn't sure, it asks.** Deterministic code, not a model, decides whether a threshold is met, and any figure it can't verify becomes a question, not a verdict.

## What it does

<table>
<tr>
<td width="50%" valign="top">

**Answers first, with evidence**<br>
Exact arithmetic checks pay lines, overtime multipliers, hours and income thresholds, late-fee ratios, and deadlines (counted from today). Every figure links to the exact line it was read from.

</td>
<td width="50%" valign="top">

**Asks instead of guessing**<br>
Year-to-date columns, duplicate stubs, pay from the wrong month, and scanning damage (`O` for `0`) are handled. Anything uncertain becomes *"please confirm this number"*, quoting the line it read.

</td>
</tr>
<tr>
<td valign="top">

**Hides personal details before anything leaves**<br>
Names, SSNs, account and routing numbers, addresses, phones, emails, dates of birth, and case/member IDs become placeholders like `[PERSON_1]`. The person can un-hide or add items, then approve.

</td>
<td valign="top">

**Shows the on-device / cloud handoff**<br>
Under every answer, *Where your case was handled* shows each step, where it ran, the approval gate, and how many bytes left the device. It's computed from a privacy ledger, not written by hand.

</td>
</tr>
<tr>
<td valign="top">

**Writes a letter that argues for the person**<br>
Only verified facts, and never words the person didn't say. Real details are filled in locally. A figure check flags any amount, date, link, phone number, or legal citation that isn't in their documents, including in their own edits.

</td>
<td valign="top">

**Works offline, erases completely**<br>
Installable PWA. Shared-computer mode never writes cases to disk. One click erases the local vault and any cloud copies. A private Medicaid exemption checklist never leaves the device.

</td>
</tr>
</table>

## See it work

<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/03-answer-first-evidence-linked.png" alt="Answer card: likely meets the requirement through income, with each figure linked to its source line"><br><sub><b>Answer first.</b> Computed on the device; every number links to the line it came from.</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/07-ask-dont-guess-confirm.png" alt="Please confirm this number: the app quotes the damaged scanned line it read"><br><sub><b>Ask, don't guess.</b> A damaged scan becomes a question, not a verdict.</sub></td>
</tr>
<tr>
<td valign="top"><img src="docs/screenshots/02-live-privacy-check-guard-blocked.png" alt="Landing page privacy check: SSN un-hidden, egress guard blocked"><br><sub><b>The real privacy engine.</b> Un-hide an SSN and the egress guard refuses to send.</sub></td>
<td valign="top"><img src="docs/screenshots/04-handoff-and-cloud-approval.png" alt="Approval prompt showing 2.9 KB of de-identified text, above the handoff strip"><br><sub><b>Cloud only with approval.</b> Without Gemini Nano, the app shows the bytes and asks first.</sub></td>
</tr>
<tr>
<td valign="top"><img src="docs/screenshots/05-privacy-check-what-cloud-sees.png" alt="Side-by-side original document and de-identified version"><br><sub><b>Exactly what the cloud would see,</b> side by side with the original.</sub></td>
<td valign="top"><img src="docs/screenshots/06-letter-figure-check.png" alt="Response letter with figure check passed"><br><sub><b>A checked letter.</b> Every figure and reference must trace to the documents.</sub></td>
</tr>
</table>

<p align="center"><sub>All screenshots are of the real app with made-up people and numbers. <a href="docs/screenshots/08-mobile-answer.png">Mobile view</a>.</sub></p>

## Privacy architecture

Privacy in ShieldDocket is enforced by code paths and checks, not promised by a policy. The pipeline below is what actually runs.

```mermaid
flowchart TD
    A["Documents: photo, PDF, or text"] --> B["Read on device<br/>PDF.js · Gemini Nano if available"]
    B --> C["Detect personal details<br/>rules + Nano · Unicode-normalized"]
    C --> D["Exact math and deadlines<br/>source-linked, with confidence"]
    D --> E["Answer + letter<br/>re-hydrated locally"]
    C --> F["De-identified text<br/>placeholders like PERSON_1"]
    F --> G{"Person reviews<br/>and approves?"}
    G -- "no" --> E
    G -- "yes" --> H["Egress guard<br/>assertNoRawPii"]
    H -- "identifier found" --> X["Blocked: nothing sent"]
    H -- "clean" --> I["Firebase AI Logic<br/>cloud Gemini"]
    I --> J["Figure check on device<br/>amounts, dates, links, citations"]
    J --> E
    H -. "every request sent" .-> L[("Privacy ledger<br/>bytes · SHA-256 · payload")]
```

| | Stays on the device | Can leave the device, only after approval |
|---|---|---|
| **Data** | Raw documents, the placeholder map, exemption answers, the letter with real details | De-identified document text, city/state, deadline dates, verified figures |
| **Where it lives** | IndexedDB vault in this browser (memory only in shared-computer mode) | Firebase AI Logic request, or a de-identified Firestore share packet |
| **Guarded by** | Routing policy (`ONLY_ON_DEVICE`) and unit tests | `assertNoRawPii()` on every outbound prompt and Firestore payload, plus Firestore rules that reject identifier patterns |

<details>
<summary><b>The safeguards, in detail</b></summary>
<br>

- **Normalize first.** Every check runs on NFKC-normalized text with zero-width characters removed and digits folded, so `１２３-４５-６７８９` can't slip past ([`textNormalize.ts`](src/domain/textNormalize.ts)).
- **Detect.** Deterministic patterns for SSNs (masked, dotted, unseparated), routing and account numbers (including last-4), dates of birth, phones, emails, street and P.O. box addresses, Medicaid/member/policy/license/passport IDs, labeled names, and organizations, plus names Gemini Nano finds on the device ([`piiAirlock.ts`](src/domain/piiAirlock.ts)).
- **Review.** The person sees the original and the de-identified version side by side, and can un-hide or add items before approving.
- **Guard.** `assertNoRawPii()` re-scans every outbound AI prompt and Firestore payload and throws if an enabled identifier or an SSN/bank/email pattern survives.
- **Ledger.** Every model call and cloud write records the requested inference mode, the SDK's actual `inferenceSource`, bytes sent, a SHA-256 of the payload, and the payload itself. **Requests the cloud refused are counted too**, because the bytes still left the device.
- **Re-hydrate locally.** Placeholders are filled in only in the browser, right before printing. SSNs and bank numbers are never written back into letters. Read-aloud only uses on-device voices.
- **Firestore.** Used only for an optional de-identified share link: anonymous auth, an explicit field allow-list, memory-only client cache, 96-bit share codes, and [`firestore.rules`](firestore.rules) that reject SSN, routing, email, and phone patterns and unknown fields. Erasing a case deletes its cloud copy; offline deletions are queued (IDs only) and retried.
- **Service worker.** Caches only the app's own static files, never case data or cross-origin responses ([`public/sw.js`](public/sw.js)).
- **No secrets in the bundle.** Env values are read statically, and a build guard fails any production build that would contain an App Check debug token ([`forbidDevSecrets.ts`](src/build/forbidDevSecrets.ts)).

Full threat model and known limits: [`docs/PRIVACY_AND_SECURITY.md`](docs/PRIVACY_AND_SECURITY.md).

</details>

## Hybrid AI routing

ShieldDocket doesn't decide "on-device or cloud" at each call site. Every AI task is declared once in [`inferencePolicy.ts`](src/domain/inferencePolicy.ts) with the most sensitive data it touches, and that fixes its [Firebase AI Logic](https://firebase.google.com/docs/ai-logic/hybrid) `InferenceMode`. The service layer ([`hybridAi.ts`](src/services/hybridAi.ts)) can only create models through that table, and tests fail if a raw-document task is ever given a cloud-capable mode.

| Task | Data it sees | `InferenceMode` | If the preferred engine is unavailable |
|---|---|---|---|
| Read document photos | Raw documents | `ONLY_ON_DEVICE` (Gemini Nano, multimodal) | The person types the key lines — never the cloud |
| Find personal details and key facts | Raw documents | `ONLY_ON_DEVICE` (Gemini Nano, JSON schema) | On-device rule engine — never the cloud |
| Explain it in plain language | De-identified text | `PREFER_ON_DEVICE` | Cloud `gemini-3.5-flash-lite`, **only after the person approves** the byte count |
| Research rules, draft next steps | De-identified brief + city/state | `ONLY_IN_CLOUD` (`gemini-4-hydrogen` + Google Search) | Rule-based letter on the device; without Search, results are labeled "not web-verified" |

**AI never decides eligibility.** The answer comes from [`caseAssessment.ts`](src/domain/caseAssessment.ts) and [`payExtraction.ts`](src/domain/payExtraction.ts), which read pay-stub layouts by checking that rate × hours = amount and record the source line and a confidence for every figure. Statements a letter makes in the person's voice ("I paid…", "I asked in writing…") come only from their own words ([`personStatements.ts`](src/domain/personStatements.ts)). AI explains, researches, and drafts; [`claimCheck.ts`](src/domain/claimCheck.ts) checks the output on the device.

## What is verified

Evidence and methods: [`docs/TESTING.md`](docs/TESTING.md). Last checked November 29, 2026.

| Capability | Status | Evidence |
|---|---|---|
| On-device answer, source-linked figures, confirm-before-concluding | **Verified live** | Production site: correct answer, 0 network requests while checking documents |
| Real PDF reading (current period, not year-to-date) | **Verified in browser** | Production build, real PDF through PDF.js |
| Privacy check, egress guard, approval gate, privacy ledger | **Verified live** | Production site: un-hidden SSN blocked; approval prompt before any cloud call |
| Letter generation and figure check | **Verified live** | Figure check passes on the production site; flagging of invented phone numbers and citations in edits verified in the production build and tests |
| Offline reload, erase everything | **Verified live** / **in browser** | Live: service worker active, offline reload restores the answer. Erase verified on the production build |
| Security headers, CSP, HTTPS | **Verified live** | HSTS, CSP, `X-Frame-Options: DENY`, COOP; 0 CSP violations |
| Anonymous Auth + Firestore rules (allow and deny) | **Verified live** | Opt-in script against the real project, with cleanup |
| Accessibility (WCAG 2.1 AA, automated) | **Verified in browser** | axe-core: 0 violations on 10 states at 1440 and 375 px. Manual screen-reader pass not done |
| On-device Gemini Nano inference | **Implemented, not verified live** | Real SDK adapter tested with a mocked Prompt API; no Nano-capable hardware was available. The rule-engine fallback is verified |
| Cloud Gemini responses (plain language, rules research) | **Blocked by configuration** | Requests reach Firebase AI Logic and are refused by App Check (401): no debug token or reCAPTCHA key is registered yet. The app reports the refusal honestly |
| Google Search grounding | **Not verified** | The "not web-verified" fallback is unit-tested |

## Tech stack

| Area | Technology |
|---|---|
| AI | Firebase AI Logic (`firebase/ai`) hybrid inference · Gemini Nano via Chrome's Prompt API · `gemini-3.5-flash-lite` · `gemini-4-hydrogen` with Google Search grounding |
| Firebase | App Check (debug provider locally, reCAPTCHA v3 / Enterprise for hosting) · Anonymous Authentication · Cloud Firestore + security rules · Hosting |
| Frontend | React 19 · TypeScript 5.9 (strict) · Vite 7 · self-hosted fonts · lucide-react |
| Documents | PDF.js 6.5 in the browser (XFA off, 15 MB / 40-page caps) |
| Storage | IndexedDB local vault · service worker (app shell only) |
| Quality | Vitest + Testing Library (jsdom) · axe-core · Playwright for browser checks |

## Run it locally

**Prerequisites:** Node.js 20+ and npm. Desktop Chrome for the on-device AI features.

```bash
git clone https://github.com/Sidd927/BuildHybridAI-2026.git
cd BuildHybridAI-2026
npm install
npm run dev
```

Open http://localhost:5173 and press **Try the Medicaid example**, then **Check my documents**. **No configuration is needed**: without Firebase settings the app runs in local vault mode, and everything on the device works, including the answer, the privacy check, the letter, and offline use.

<details>
<summary><b>Optional: connect your own Firebase project (cloud research and share links)</b></summary>
<br>

1. Create a Firebase project with **Firebase AI Logic** (Gemini Developer API), **Anonymous Authentication**, and **Cloud Firestore**.
2. Copy the config template and fill in your web app's values:

   ```bash
   cp .env.example .env.local
   ```

   | Variable | Required | Notes |
   |---|---|---|
   | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Yes, for cloud features | Public Firebase web config (not secrets) |
   | `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` | Optional | Defaults derived from the project ID |
   | `VITE_RECAPTCHA_V3_SITE_KEY` or `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY` | For a hosted build | Register the same provider in Firebase Console → App Check |
   | `VITE_APPCHECK_DEBUG_TOKEN` | Local development only | Never read in, and never shipped with, a production build |
   | `VITE_USE_FIREBASE_EMULATORS` | Optional | `true` connects Auth/Firestore to the local emulators (dev only) |

   Everything prefixed `VITE_` ends up in the browser. **Never put a real secret in these variables.**
3. Firebase AI Logic enforces App Check. For local development, register a debug token without printing it:

   ```bash
   npm run appcheck:dev-token -- --yes
   ```

4. Deploy the security rules, then check your setup:

   ```bash
   firebase deploy --only firestore:rules
   npm run check:env
   ```

5. Optional, Gemini Nano: in Chrome 139+, enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, relaunch, then use **Turn on** in the app's top bar.

</details>

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | Strict type check, then the production bundle (fails if a debug token would ship) |
| `npm run preview` | Serve the production build locally |
| `npm test` | The full Vitest suite, isolated from `.env.local` and blocked from the network |
| `npm run test:live` | Opt-in: live Firestore rules allow/deny checks with synthetic data and cleanup |
| `npm run check:env` | Firebase and App Check readiness report (prints no secrets) |
| `npm run appcheck:dev-token` | Register a local App Check debug token; dry run unless `-- --yes` |

Deploy the hosted app with `npm run build && firebase deploy --only hosting`. [`firebase.json`](firebase.json) sets the CSP, HSTS, and other security headers.

## Project structure

```text
BuildHybridAI-2026/
├── src/
│   ├── domain/       Pure logic, no SDK imports: privacy airlock, normalization, pay
│   │                 extraction, deadlines, assessment, letters, figure check, routing policy
│   ├── services/     hybridAi.ts (every Firebase AI Logic call) · firestoreCases.ts (share links)
│   ├── lib/          Firebase and App Check init, PDF reading, IndexedDB vault, speech
│   ├── components/   React UI: answer card, handoff strip, privacy check, letter, ledger
│   ├── build/        Production-bundle guard against shipping debug tokens
│   └── styles/       Design tokens and layout
├── public/           Service worker, manifest, sample fixtures
├── scripts/          Live Firebase verification, readiness check, App Check token setup
├── docs/             Architecture, privacy and security, testing evidence, decisions
├── firebase.json     Hosting headers, rewrites, emulators
├── firestore.rules   Server-side identifier rejection and field allow-lists
└── vite.config.ts
```

## Testing

```bash
npm test                 # 175 tests in 18 files, all passing (Nov 29, 2026)
npx tsc -b               # strict type check
npm run build            # production bundle + bundle guard
```

| Suite | What it proves |
|---|---|
| `domain/__tests__/documentCorpus` | A 35-case realistic and adversarial pay-stub corpus: YTD columns, OCR damage, duplicates, wrong months, conflicts. Parse failures are never reported as shortfalls |
| `domain/__tests__/consequentialClaims` | Letters never state what the person didn't say; deadlines are classified and counted from today; overtime and premium lines |
| `domain/__tests__/privacyBoundary`, `piiAirlock` | Unicode bypasses, red-team identifiers, the egress guard, and routing-policy invariants |
| `domain/__tests__/letterReferences` | Invented links, phone numbers, and legal citations are flagged |
| `services/__tests__/*` | The exact `InferenceMode` per task, the cloud failure matrix, ledger accuracy for refused requests, the Firestore field allow-list |
| `components/__tests__/*` | End-to-end UI flows for all three examples with zero-leak checks, the handoff strip, the approval gate, and letter editing |

## Security and responsible use

- **Use made-up data when trying the public site.** The built-in examples are synthetic. Personal documents are processed on your device, but please don't test a public demo with real records.
- **Detection is pattern-based when Gemini Nano is off.** Unlabeled names in free text or uncommon ID formats can be missed, which is why the person reviews the de-identified text and approves it before anything is sent. ShieldDocket reduces exposure; it can't guarantee zero identifying information.
- **Medical details inside documents are not detected automatically.** Use "Hide something else" to cover them before approving.
- **App Check** protects the Firebase AI Logic quota; debug tokens never reach a production bundle.
- To report a security issue, please open a [GitHub issue](https://github.com/Sidd927/BuildHybridAI-2026/issues) **without** including sensitive details or real data.

## Limitations and roadmap

**Today**
- Cloud steps on the hosted site are refused by App Check until a reCAPTCHA key is registered. Every on-device feature works there.
- Live Gemini Nano inference and Google Search grounding have not been verified.
- Without Gemini Nano, photos need their key lines typed or pasted.
- English only, US documents; rules vary by state, and this is not legal advice.

**Next**
- Register App Check for the hosted app and verify cloud research and Gemini Nano end to end.
- Spanish, and state-specific notice templates.
- A pilot with a legal-aid intake team.

## Documentation

| Document | Contents |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Data flow, routing, components, storage |
| [`docs/PRIVACY_AND_SECURITY.md`](docs/PRIVACY_AND_SECURITY.md) | Threat model, controls, honest limits, audits |
| [`docs/TESTING.md`](docs/TESTING.md) | Test strategy and the full verification matrix |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Why things are built the way they are |
| [`docs/SUBMISSION.md`](docs/SUBMISSION.md) | The #BuildHybridAI 2026 submission text |

## License

[Apache License 2.0](LICENSE).

<p align="center"><sub>ShieldDocket — answer the notice, keep your identity.</sub></p>

# ShieldDocket

**Answer the notice. Keep your identity.**

ShieldDocket helps people respond to high-stakes paperwork — a Medicaid work-requirement verification letter, an eviction notice, a short paycheck — without handing their SSN, address, or case number to a chatbot. It reads the documents **on the device**, checks every number with exact arithmetic, tells the person where they stand in plain language, and drafts a response letter that argues *for* them. Cloud AI is used only for what is safe to share: a de-identified brief, sent only after the person sees it and approves it.

Built with **Firebase AI Logic hybrid inference** (Gemini Nano on-device in Chrome + Gemini in the cloud) for #BuildHybridAI 2026.

> Educational and document-preparation tool. Not legal advice.

---

## Why this, why now

States must start enforcing the new federal Medicaid community engagement requirement **no later than January 1, 2027**. In 43 states and D.C., adults 19–64 in the expansion group must show **80 hours a month** of work or other activities — or income of **at least 80 × the federal minimum wage ($580/month in 2026)** — and people who don't show compliance within 30 days may be denied or disenrolled ([CMS fact sheet](https://www.cms.gov/newsroom/fact-sheets/medicaid-community-engagement-requirement-certain-individuals-interim-final-rule-comment-period-cms)).

Many people will qualify and still have to *prove* it, on a deadline, using documents full of identifiers. The built-in example shows the core problem: Maria has 68.5 documented hours (short of 80) — but her pay stub shows $705.39, so she likely already meets the requirement through the income option. ShieldDocket says so in the first second, and writes the letter that proves it. Others don't need to prove hours at all: ShieldDocket lists the federal exemptions (a child 13 or younger, pregnancy, medical frailty, treatment programs, and more) as a private checklist, and a tick goes only into the person's own letter.

The same engine handles two more situations where the math matters: a 3-day eviction notice with a 23.9% late fee and an uncredited $600 payment, and a pay stub that pays overtime at 1.0× instead of 1.5×.

---

## How the hybrid AI is used — sensitivity-gated routing

ShieldDocket does not choose "on-device or cloud" per call site. Every AI task is declared once in [`src/domain/inferencePolicy.ts`](src/domain/inferencePolicy.ts) with the most sensitive data it touches, and that tier fixes its Firebase AI Logic `InferenceMode`. The service layer can only build models through this table, and unit tests fail if a raw-document task is ever given a cloud-capable mode.

| Task | Input | `InferenceMode` | If unavailable |
|---|---|---|---|
| Read document photos | Raw documents | `ONLY_ON_DEVICE` (Gemini Nano, multimodal) | Person types key lines — **never cloud** |
| Find personal details & key facts | Raw documents | `ONLY_ON_DEVICE` (Gemini Nano, JSON schema) | On-device rule engine — **never cloud** |
| Explain it in plain language | De-identified brief | `PREFER_ON_DEVICE` | Cloud `gemini-3.5-flash-lite` — **only after the person approves** (the button shows the byte count first), then the egress guard |
| Research rules & draft next steps | De-identified brief + city/state | `ONLY_IN_CLOUD` (`gemini-4-hydrogen` + Google Search) | Rule-based letter on the device |

**The handoff is visible in the app.** Under every answer, *Where your case was handled* shows each step, where it ran (on this device or in the cloud), the person's approval gate between them, and how many bytes left the device — built from the privacy ledger, not from a diagram. A cloud request that was refused or timed out still counts as sent: the strip says "Tried · no answer · 2.6 KB sent", never "Nothing has left this device".

Deterministic code — not AI — decides whether a threshold is met. AI explains, researches, and drafts; the device checks its work:

- **The answer** ([`caseAssessment.ts`](src/domain/caseAssessment.ts)) is computed from exact arithmetic and dates found in the documents. It works offline and cannot hallucinate.
- **It is never confident without evidence.** [`payExtraction.ts`](src/domain/payExtraction.ts) reads real pay-stub layouts (year-to-date columns, "hours @ rate", one-line PDF text, weekly/semimonthly stubs) by checking that rate × hours = amount, and records the exact line and a confidence for every figure. Duplicates are counted once, pay from the wrong month is set aside, a letter that merely mentions "gross pay" is not a pay stub, and anything uncertain — OCR repairs, year-to-date ambiguity, text that Gemini Nano read from a photo — becomes **"please confirm this number"**, quoting the line it came from. A parsing failure is reported as "we couldn't read this", never as "you're short".
- **It never says what the person didn't say.** Statements a letter makes in the person's voice — "I paid $600 on November 12", "I asked in writing for a repair", "I worked 4 hours off the clock" — come only from the person's own words (first person, or their note), never from the landlord's or employer's text ([`personStatements.ts`](src/domain/personStatements.ts)). Deadlines are classified (response deadline, counted period, due date, hearing, consequence, or a date merely mentioned), so a later date on a pay stub can't hide a notice deadline that has passed, and days left are always counted from today.
- **Figure check** ([`claimCheck.ts`](src/domain/claimCheck.ts)) extracts every amount, hour count, percentage, date, web link, phone number, and legal citation from any letter — Gemini's draft or the person's own edits — and flags anything not found in their documents, the verified math, or (for links) the sources Google Search actually returned.
- **Privacy ledger** (the right-hand panel) records each call's actual `inferenceSource`, the bytes that left the device, a SHA-256 of the exact payload, and the payload itself, so a reviewer can match it against DevTools.

## The privacy boundary

1. **Normalize** — every check runs on Unicode-normalized text, so full-width digits (`１２３-４５-６７８９`) and zero-width characters can't hide an SSN ([`textNormalize.ts`](src/domain/textNormalize.ts)).
2. **Detect** — deterministic patterns (SSNs incl. masked and unseparated forms, routing/account numbers incl. last-4, dates of birth, phones, emails, street and P.O. box addresses, Medicaid/member/policy/license/passport IDs, labeled names, company names) plus names that Gemini Nano finds on-device.
3. **Review** — the person sees their document and the exact de-identified version side by side, can un-hide or add items, and approves before anything is sent.
4. **Guard** — `assertNoRawPii()` re-scans every outbound AI prompt and Firestore payload and blocks the call if any identifier or hidden detail survives ([`piiAirlock.ts`](src/domain/piiAirlock.ts)).
5. **Re-hydrate locally** — placeholders like `[PERSON_1]` are filled in only in the browser, right before printing. SSNs and bank numbers are never written back into letters, and read-aloud only uses on-device voices (Chrome's network voices would send the text to a server).

Firestore security rules independently reject identifier patterns and unknown fields server-side ([`firestore.rules`](firestore.rules)). Share links use unguessable 96-bit codes and are deleted when the case is deleted or the person erases everything; deletions that can't run offline are queued (IDs only) and retried.

Full threat model and limits: [`docs/PRIVACY_AND_SECURITY.md`](docs/PRIVACY_AND_SECURITY.md).

---

## Try it

**Live:** https://shielddocket-2026.web.app — no sign-up. (Cloud steps on the hosted site are refused by App Check until a reCAPTCHA key is registered; everything on the device works.) The three examples use made-up people and numbers.

1. Open the workspace — the Medicaid example loads automatically.
2. Press **Check my documents** — the answer appears in about 20 ms, computed on the device.
3. Look at **Where your case was handled** (what ran on the device, what could go to the cloud), then **Privacy check** to see exactly what the cloud would receive.
4. Optional: **Approve & research my rules with Gemini** (cloud), then open the **Privacy ledger** to inspect the payload.
5. **Make my response packet** → print, copy, listen, or **Edit letter**. The figure check confirms every number, link, and citation — and re-checks your edits.
6. Try the uncertainty handling: in Documents, press **Example: add Maria's Oct 1–15 pay stub (real PDF)** — PDF.js reads it on the device and the answer now covers the whole month. Or paste a stub with scanning errors (`Gross pay 48.5O $7O5.39`) and watch ShieldDocket ask you to confirm the number instead of guessing.

On the landing page, **Try the privacy check** runs the real detection, redaction, and egress guard on anything you type — un-hide an SSN and watch the guard refuse to send.

**On-device Gemini Nano** (optional): Chrome desktop 139+, enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, relaunch, then use **Turn on → Download Gemini Nano** in the top bar. Without Nano, the private steps use the on-device rule engine and photos need their key lines typed — nothing that sees raw documents falls back to the cloud, and the plain-language explanation asks before using cloud Gemini.

## Run locally

Requirements: Node 20+.

```bash
npm install
cp .env.example .env.local   # add your Firebase web app config
npm run dev
```

Without Firebase config, everything on the device still works (documents, answer, privacy check, letter, offline). Cloud research and share links need:

- A Firebase project with **Firebase AI Logic** (Gemini Developer API), **Anonymous Authentication**, and **Cloud Firestore**.
- **App Check** (Firebase AI Logic enforces it): for localhost, run `npm run appcheck:dev-token -- --yes` — it registers a debug token with the Firebase CLI and writes it to `.env.local` without printing it (or set `VITE_APPCHECK_DEBUG_TOKEN=true` and register the token the SDK prints). For a hosted build, set `VITE_RECAPTCHA_V3_SITE_KEY` (free, no billing) or `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY` and register the same provider in the console; don't add `localhost` to the reCAPTCHA key. Debug tokens are never used by, or included in, production builds — the build fails if one would be.
- `firebase deploy --only firestore:rules` to apply the rules.

## Test & build

```bash
npm test          # 175 Vitest tests incl. realistic/adversarial document corpora
npm run build     # strict TypeScript + production bundle
npm run test:live # opt-in: live Firestore rules allow/deny checks with synthetic data + cleanup
node scripts/verify-live-firebase.mjs --with-ai  # opt-in: also live Gemini calls (registers, then deletes, a temporary App Check token)
```

What was verified, and how: [`docs/TESTING.md`](docs/TESTING.md).

## Tech

Firebase JS SDK 13.4 (`firebase/ai` hybrid inference, App Check, Anonymous Auth, Firestore) · React 19 · TypeScript 5.9 · Vite 7 · PDF.js 6.5 (in-browser, hardened) · self-hosted fonts · PWA service worker · Vitest + Testing Library.

## Docs

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — data flow, routing, components
- [`docs/PRIVACY_AND_SECURITY.md`](docs/PRIVACY_AND_SECURITY.md) — threat model, controls, known limits
- [`docs/TESTING.md`](docs/TESTING.md) — test strategy and verification evidence
- [`docs/FINAL_DEMO_PLAN.md`](docs/FINAL_DEMO_PLAN.md) — the 3-minute demo, the honest backup demo, and the recording checklist ([`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) has the clipboard snippets and screenshot list)
- [`docs/FINAL_COMPETITION_REQUIREMENTS.md`](docs/FINAL_COMPETITION_REQUIREMENTS.md) — every official requirement, with source and status
- [`docs/STATUS.md`](docs/STATUS.md) — what's done, what's blocked, remaining human steps
- [`docs/DECISIONS.md`](docs/DECISIONS.md), [`docs/EXECUTION_LOG.md`](docs/EXECUTION_LOG.md) — decision and work history

## License

Apache License 2.0 — see [`LICENSE`](LICENSE).

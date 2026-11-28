# Devpost Submission Text

**Name:** ShieldDocket
**Tagline:** Answer the notice. Keep your identity.
**Platform:** Web (Chrome) — Gemini Nano via Firebase AI Logic hybrid inference
**Repository:** https://github.com/Sidd927/BuildHybridAI-2026 _(public; push pending)_ · **License:** Apache-2.0
**Live demo:** _(https://shielddocket-2026.web.app once deployed)_ · **Video:** _(YouTube URL — upload `submission-assets/ShieldDocket_demo_v2.mp4`, 2:44, with `ShieldDocket_demo_v2.en.srt` as English captions; script in `docs/VIDEO_NARRATION_SCRIPT.md`)_

**Short description (≤ 200 chars):** A privacy-first paperwork assistant: reads Medicaid, eviction, and pay documents on your device, asks instead of guessing, and sends only approved, de-identified text to cloud AI.

**Built with (Devpost tags):** firebase, firebase-ai-logic, gemini, gemini-nano, chrome-built-in-ai, app-check, firebase-authentication, cloud-firestore, firebase-hosting, react, typescript, vite, pdf.js, indexeddb, service-worker, vitest

**Try it out links:** https://github.com/Sidd927/BuildHybridAI-2026 (add the Firebase Hosting URL if you deploy)

**Cover / thumbnail:** `docs/screenshots/00-cover-3x2.png` (Devpost, 3:2) · `submission-assets/youtube-thumbnail-1280x720.png` (YouTube).

**Screenshots** (`docs/screenshots/`, real app, made-up data; recommended gallery order: 07, 03, 02, 04, 05, 06): `01-landing`, `02-live-privacy-check-guard-blocked`, `03-answer-first-evidence-linked`, `04-handoff-and-cloud-approval`, `05-privacy-check-what-cloud-sees`, `06-letter-figure-check`, `07-ask-dont-guess-confirm`, `08-mobile-answer`.

**What the video shows, honestly:** everything is the real app (production build) with made-up data. It was recorded in Chrome without Gemini Nano, so on-device steps use the built-in rule engine, and cloud steps are shown up to the approval gate — the video does not claim a live Nano or cloud Gemini response.

---

## Inspiration

By January 1, 2027, states must begin enforcing the federal Medicaid community engagement requirement. In 43 states and D.C., adults 19–64 in the expansion group must show 80 hours a month of work or other activities — or income of at least $580 a month — and people who don't show compliance within 30 days may lose coverage (CMS). Many will qualify and still need to *prove* it, quickly, using pay stubs and letters full of their SSN, bank numbers, address, and case number. The same pattern repeats with eviction notices and short paychecks: the math decides the outcome, and the documents are too sensitive to paste into a chatbot.

## What it does

1. **Reads documents on the device.** Photos, PDFs, or pasted text are opened in the browser. Gemini Nano (when available) reads photos and finds names on-device; an on-device rule engine covers browsers without Nano.
2. **Gives the answer first — and shows where every number came from.** Exact arithmetic — not a model — checks pay lines, overtime multipliers, hours and income thresholds, late-fee ratios, and deadlines. The example: Maria is 11.5 hours short of 80, but her $705.39 pay stub already meets the $580 income option. ShieldDocket says so immediately, with the deadline (counted from today), next steps, and the exact line each figure and date was read from.
   **And it checks whether the person needs to prove anything at all:** the federal exemptions (a child 13 or younger, pregnancy, medical frailty, a treatment program, SNAP/TANF work rules, and more — from the CMS fact sheet) are a private checklist. A tick stays on the device and goes only into the person's own letter.
3. **Asks instead of guessing.** Real pay stubs are messy: year-to-date columns, "hours @ rate", scanned text with O's for zeros, two stubs for the same dates. ShieldDocket reads them by checking that rate × hours = amount, counts duplicates once, sets aside pay from the wrong month, refuses to treat a letter that merely mentions "gross pay" as a pay stub — and when anything is uncertain (including text Gemini Nano read from a photo), it asks the person to confirm that number before it draws a conclusion.
4. **Shows the on-device/cloud handoff, and exactly what the cloud would see.** Under the answer, *Where your case was handled* shows each step, where it ran, the person's approval gate, and how many bytes left the device — built from the privacy ledger. 19 personal details are replaced with placeholders; the person can un-hide or add items, then approve. The landing page runs the same privacy engine on anything a visitor types: un-hide an SSN and the egress guard refuses to send.
5. **Researches with cloud Gemini — only if approved.** The de-identified brief goes to `gemini-4-hydrogen` with Google Search for rules, a checklist, and free legal help. If Search isn't available, the answer is labeled "not web-verified". If the cloud refuses or doesn't answer, the ledger still counts the bytes that were sent — it never claims "nothing left this device" when something did.
6. **Writes a letter that argues for the person — and never says what they didn't say.** Only verified, supportive facts; statements in the person's voice ("I paid $600 on November 12", "I asked in writing for a repair") come only from their own words, never from the landlord's or employer's text. Real name and case number are filled in locally. A **figure check** confirms that every amount, hour, date, web link, phone number, and legal citation — in Gemini's draft or in the person's own edits — appears in their documents (or, for links, among the sources Google Search returned). An invented "42 C.F.R. § 435.916" or hotline number is flagged before the letter is sent.
7. **Shares safely, erases completely.** A de-identified link for a caseworker; shared-computer mode; one-click erase that also deletes cloud copies. Works offline as a PWA.

## How we built it — Firebase AI Logic

ShieldDocket uses all three ways hybrid inference can route, chosen by **data sensitivity** in a single policy table (`src/domain/inferencePolicy.ts`):

- **`ONLY_ON_DEVICE`** for anything that sees raw documents: Gemini Nano multimodal reads document photos, and a JSON-schema (`responseConstraint`) prompt extracts names, organizations, addresses, and IDs so they can be hidden. If Nano is unavailable, the fallback is a deterministic on-device engine — never the cloud.
- **`PREFER_ON_DEVICE`** for plain-language explanations of the de-identified text: Gemini Nano answers on the device when it is available. When it isn't, the app shows exactly how much de-identified text would go to `gemini-3.5-flash-lite` and asks first; the egress guard re-checks the prompt before it leaves.
- **`ONLY_IN_CLOUD`** with `gemini-4-hydrogen` + `googleSearch` grounding for rules research; on Search quota errors it retries with `responseJsonSchema` structured output and labels the result honestly.

The service layer can only create models through that table, and tests assert the exact mode passed to `getGenerativeModel` for each task. A **privacy ledger** shows each call's actual `inferenceSource`, bytes sent, a SHA-256 of the payload, and the payload itself.

Other Firebase products: **App Check** (required for AI Logic; a build-time guard guarantees a debug token can never ship in the public bundle, and tokens are fetched only when a cloud step runs), **Anonymous Authentication**, **Cloud Firestore** with security rules that reject identifier patterns and unknown fields, and **Firebase Hosting** with a strict CSP.

Stack: React 19, TypeScript, Vite, PDF.js (in-browser, hardened), self-hosted fonts, service worker, Vitest (175 tests), axe-core accessibility checks.

## Challenges

- **Privacy is only as strong as its weakest boundary.** We found and fixed an SSN bypass using full-width digits and zero-width characters, and — during a live share-link test — an address fragment that survived because a summary was truncated before redaction.
- **AI is good at language, not at deciding eligibility.** We moved the decision into deterministic code and gave AI the jobs it's good at, then made the device check AI's numbers.
- **Our own parser was overconfident.** Red-teaming it with realistic stubs showed it could say "you qualify" for a duplicated or wrong-month stub — and "80 hours short" for any layout it couldn't read. We rebuilt extraction around arithmetic self-consistency, source lines, confidence, and person confirmation, with a 35-case adversarial corpus.
- **Then we red-teamed the letters.** A landlord's "You have not paid $1,450 due on November 1" became "On November 1, I paid $1,450" in the tenant's letter; an employer's unpaid meal-break policy became "off-the-clock work"; a "W-2 available by December 5" line on a pay stub hid a notice deadline that had already passed; and days left were frozen at the day the documents were checked. Each is fixed at the root and has a regression test.
- **Then we red-teamed our own honesty.** A refused cloud request (App Check 401) left the ledger saying "Nothing has left this device" — but the request had been sent. The plain-language fallback could reach the cloud without asking. And our build would have published an App Check debug token in the JavaScript bundle on the first deploy. All three are fixed and tested.
- **Free-tier reality.** Google Search grounding may be unavailable without billing, so the app never fakes citations and says when an answer isn't web-verified.

## Accomplishments

- The answer is computed on-device in ~20 ms with zero network requests (verified in the browser), and it works fully offline — including reading a real PDF.
- Uncertain figures are never silently trusted: every number links to its source line, and the person confirms anything the device couldn't verify.
- A letter a person could actually mail, with every figure traced to their documents.
- Routing that is enforced and tested, not just described.

## Verification status (honest)

- **Verified in the real app:** on-device answers with zero network requests, real PDF reading, confirm-before-concluding, the privacy check and egress guard, the approval gate, the privacy ledger (including refused requests), letter checks, offline use, erase — plus 175 automated tests, a CSP-checked production build, and accessibility checks.
- **Verified live against Firebase:** Anonymous Auth and Firestore writes, reads, and security-rule denials, with cleanup.
- **Not yet verified live:** on-device Gemini Nano inference (no supported hardware during testing; the rule-engine fallback was exercised) and cloud Gemini / Google Search grounding responses (calls reached Firebase AI Logic and were refused by App Check because no debug token was registered). The Firebase AI Logic hybrid code paths are implemented and unit-tested with mocks.

## What we learned

Hybrid inference is most valuable when the routing decision is about *what data a model may see*, not only about speed or availability.

## What's next

Pilot with a legal-aid intake team; state-specific Medicaid notice templates; Spanish; on-device OCR for photos when Nano is unavailable; Gemini Nano proposing structured fields that the deterministic layer verifies; Android with Gemini Nano via the same Firebase AI Logic SDK.

## Built during the submission period

The project was started on November 24, 2026 and built entirely during the submission period. Third-party code: Firebase JS SDK, React, PDF.js, lucide-react icons, Fontsource (IBM Plex Sans, JetBrains Mono, Newsreader — SIL OFL). Sample documents are synthetic (made-up people, numbers, and 555 phone numbers). AI coding assistants were used during development.

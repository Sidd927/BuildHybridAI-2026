# Devpost Submission Text

**Name:** ShieldDocket
**Tagline:** Answer the notice. Keep your identity.
**Platform:** Web (Chrome) — Gemini Nano via Firebase AI Logic hybrid inference
**Repository:** _(public GitHub URL)_ · **License:** Apache-2.0
**Live demo:** _(Firebase Hosting URL)_ · **Video:** _(YouTube URL, ≤ 3 min)_

---

## Inspiration

By January 1, 2027, states must begin enforcing the federal Medicaid community engagement requirement. In 43 states and D.C., adults 19–64 in the expansion group must show 80 hours a month of work or other activities — or income of at least $580 a month — and people who don't show compliance within 30 days may lose coverage (CMS). Many will qualify and still need to *prove* it, quickly, using pay stubs and letters full of their SSN, bank numbers, address, and case number. The same pattern repeats with eviction notices and short paychecks: the math decides the outcome, and the documents are too sensitive to paste into a chatbot.

## What it does

1. **Reads documents on the device.** Photos, PDFs, or pasted text are opened in the browser. Gemini Nano (when available) reads photos and finds names on-device; an on-device rule engine covers browsers without Nano.
2. **Gives the answer first — and shows where every number came from.** Exact arithmetic — not a model — checks pay lines, overtime multipliers, hours and income thresholds, late-fee ratios, and deadlines. The example: Maria is 11.5 hours short of 80, but her $705.39 pay stub already meets the $580 income option. ShieldDocket says so immediately, with the deadline, next steps, and the exact line each figure was read from.
3. **Asks instead of guessing.** Real pay stubs are messy: year-to-date columns, "hours @ rate", scanned text with O's for zeros, two stubs for the same dates. ShieldDocket reads them by checking that rate × hours = amount, counts duplicates once, sets aside pay from the wrong month, refuses to treat a letter that merely mentions "gross pay" as a pay stub — and when anything is uncertain (including text Gemini Nano read from a photo), it asks the person to confirm that number before it draws a conclusion.
4. **Shows exactly what the cloud would see.** 19 personal details are replaced with placeholders; the person can un-hide or add items, then approve.
5. **Researches with cloud Gemini — only if approved.** The de-identified brief goes to `gemini-4-hydrogen` with Google Search for rules, a checklist, and free legal help. If Search isn't available, the answer is labeled "not web-verified".
6. **Writes a letter that argues for the person.** Only verified, supportive facts. Real name and case number are filled in locally. A **figure check** confirms every amount, hour, and date — including in Gemini's draft — appears in the person's own documents.
7. **Shares safely, erases completely.** A de-identified link for a caseworker; shared-computer mode; one-click erase that also deletes cloud copies. Works offline as a PWA.

## How we built it — Firebase AI Logic

ShieldDocket uses all three ways hybrid inference can route, chosen by **data sensitivity** in a single policy table (`src/domain/inferencePolicy.ts`):

- **`ONLY_ON_DEVICE`** for anything that sees raw documents: Gemini Nano multimodal reads document photos, and a JSON-schema (`responseConstraint`) prompt extracts names, organizations, addresses, and IDs so they can be hidden. If Nano is unavailable, the fallback is a deterministic on-device engine — never the cloud.
- **`PREFER_ON_DEVICE`** for plain-language explanations of the de-identified text; falls back to `gemini-3.5-flash-lite` only after the egress guard re-checks the prompt.
- **`ONLY_IN_CLOUD`** with `gemini-4-hydrogen` + `googleSearch` grounding for rules research; on Search quota errors it retries with `responseJsonSchema` structured output and labels the result honestly.

The service layer can only create models through that table, and tests assert the exact mode passed to `getGenerativeModel` for each task. A **privacy ledger** shows each call's actual `inferenceSource`, bytes sent, a SHA-256 of the payload, and the payload itself.

Other Firebase products: **App Check** (required for AI Logic), **Anonymous Authentication**, **Cloud Firestore** with security rules that reject identifier patterns and unknown fields, and **Firebase Hosting** with a strict CSP.

Stack: React 19, TypeScript, Vite, PDF.js (in-browser, hardened), self-hosted fonts, service worker, Vitest (126 tests), axe-core accessibility checks.

## Challenges

- **Privacy is only as strong as its weakest boundary.** We found and fixed an SSN bypass using full-width digits and zero-width characters, and — during a live share-link test — an address fragment that survived because a summary was truncated before redaction.
- **AI is good at language, not at deciding eligibility.** We moved the decision into deterministic code and gave AI the jobs it's good at, then made the device check AI's numbers.
- **Our own parser was overconfident.** Red-teaming it with realistic stubs showed it could say "you qualify" for a duplicated or wrong-month stub — and "80 hours short" for any layout it couldn't read. We rebuilt extraction around arithmetic self-consistency, source lines, confidence, and person confirmation, with a 35-case adversarial corpus.
- **Free-tier reality.** Google Search grounding may be unavailable without billing, so the app never fakes citations and says when an answer isn't web-verified.

## Accomplishments

- The answer is computed on-device in ~20 ms with zero network requests (verified in the browser), and it works fully offline — including reading a real PDF.
- Uncertain figures are never silently trusted: every number links to its source line, and the person confirms anything the device couldn't verify.
- A letter a person could actually mail, with every figure traced to their documents.
- Routing that is enforced and tested, not just described.

## What we learned

Hybrid inference is most valuable when the routing decision is about *what data a model may see*, not only about speed or availability.

## What's next

Pilot with a legal-aid intake team; state-specific Medicaid notice templates; Spanish; on-device OCR for photos when Nano is unavailable; Gemini Nano proposing structured fields that the deterministic layer verifies; Android with Gemini Nano via the same Firebase AI Logic SDK.

## Built during the submission period

The project was started on November 24, 2026 and built entirely during the submission period. Third-party code: Firebase JS SDK, React, PDF.js, lucide-react icons, Fontsource (IBM Plex Sans, JetBrains Mono, Newsreader — SIL OFL). Sample documents are synthetic (made-up people, numbers, and 555 phone numbers). AI coding assistants were used during development.

# Devpost Submission Copy — **ShieldDocket**

## Project Title
ShieldDocket

## Tagline
Your documents stay yours. Your rights stay grounded. A local-first Privacy Airlock & hybrid AI civic defense desk.

## Short Description
ShieldDocket uses Firebase AI Logic hybrid inference to scan eviction notices, paystubs, and benefit letters on-device—stripping SSNs, addresses, and bank details locally—before grounding anonymized facts in state/local law via cloud Gemini 4 Hydrogen.

## Inspiration
According to the Legal Services Corporation, low-income households receive no or insufficient legal help for 92% of substantial civil legal problems, and 66–86% of civil court litigants appear unrepresented. Meanwhile, the Economic Policy Institute estimates over $50B/year in wage theft. People facing urgent 3-day eviction notices, shorted paystubs, or benefits cutoffs increasingly turn to consumer AI chatbots—forced into an unfair trade-off: leak unredacted SSNs, addresses, and bank routing numbers to cloud servers, or navigate dense legal notices alone without internet access on transit or in courthouse hallways.

## What it does
ShieldDocket is an offline-resilient, 4-step civic, housing, and worker document-defense workspace:
1. **Local Vault Intake (Zero Upload):** Interactive public editorial showcase + Privacy Airlock Sandbox leading into an indexed local workspace that accepts PNG/JPEG photos, pasted text, and client-side PDFs (`pdfjs-dist` with 40-page cap), plus 3 built-in synthetic scenarios.
2. **Two-Layer Privacy Airlock & Deterministic Math (`ONLY_ON_DEVICE`):** Runs on-device Gemini Nano 4 + deterministic regex/arithmetic checks completely offline inside the browser—extracting urgent deadline countdowns, flagging excessive housing late fees (`23.91%`), catching paystub overtime shortfalls (`$76.50`), and reconciling multi-document thresholds (`68.50 hrs` work+volunteer vs `80 hrs`, while `$705.39` gross pay satisfies the `$580` income path) while locking PII behind local tokens (`[PERSON_1]`, `[SSN_1]`, `[ADDR_1]`, `[ORG_1]`, `[ID_1]`).
3. **Interactive Airlock Diff & Grounded Cloud Synthesis (`ONLY_IN_CLOUD`):** Users visually verify every redacted chip and mask custom phrases before `assertNoRawPii()` clears the entire anonymized prompt (plus fail-closed filename and jurisdiction checks) for `gemini-4-hydrogen` + Google Search grounding—returning clickable `.gov` citations, checklists, and local legal-aid guidance.
4. **Local Re-Hydration & Zero-PII Intake Handoff:** Re-inserts safe identity tokens (`[PERSON_1]`, `[ORG_1]`, `[ID_1]`, `[ADDR_1]`) strictly inside the browser (while keeping `[SSN_*]` / `[BANK_*]` withheld from cloud correspondence templates) into a print-ready response letter, while optionally syncing zero-PII timelines and 96-bit legal-aid intake share codes (`?intake=sd_...`) to Cloud Firestore.

## How we built it & How Firebase AI Logic is used
- **Web Hybrid SDK (`firebase` v13.4.0 / `firebase/ai`):**
  - `InferenceMode.ONLY_ON_DEVICE`: Multimodal (PNG/JPEG) + text structured JSON extraction (`onDeviceParams.promptOptions.responseConstraint` via plain JSON Schema objects) and `initializeDeviceModel()` download progress tracking.
  - `InferenceMode.PREFER_ON_DEVICE`: Plain-language 6th-grade clause simplifier on already-sanitized text (`25s` bounded timeout), falling back cleanly to `gemini-3.5-flash-lite` on unsupported browsers.
  - `InferenceMode.ONLY_IN_CLOUD`: `gemini-4-hydrogen` (`30s` bounded timeout) with `tools: [{ googleSearch: {} }]` on strictly de-identified payloads, surfacing `groundingMetadata.groundingChunks` and `searchEntryPoint` widgets.
  - **Live Hybrid Inspector:** Reports `result.response.inferenceSource` (`on_device` vs `in_cloud` vs `local_deterministic`), active backend/App Check readiness, model names, latency, token estimates, and PII items withheld.
- **Firebase Security & Persistence:** Firebase App Check (`ReCaptchaEnterpriseProvider` + localhost `CustomProvider` debug-token activation), Firebase Authentication, Cloud Firestore with `persistentLocalCache` and `(?s)` multiline RE2 security rules blocking raw SSNs and emails, and Firebase Hosting + PWA Service Worker (`public/sw.js`).

## Challenges we ran into
- On-device Chrome Prompt API enforces a 9,216-token limit and does not accept raw PDFs directly. We solved this by parsing PDFs locally via `pdfjs-dist`, running chunked local PII detection, and escalating sanitized multi-document context to `gemini-4-hydrogen` (1M tokens).
- Ensuring `PREFER_ON_DEVICE` never accidentally leaks sensitive PII to the cloud if a user's browser lacks Gemini Nano. We isolated PII extraction strictly to `ONLY_ON_DEVICE` + our deterministic local regex scrubber + an `assertNoRawPii()` pre-egress barrier.

## Accomplishments that we're proud of
- Turning hybrid AI from a generic "offline chat" demo into an auditable **Privacy Airlock + Local Re-Hydration** trust boundary.
- Combining deterministic arithmetic verification (eliminating LLM math errors on wages/hours) with Search-grounded `.gov` legal citations.
- Building a responsive, accessible PWA (semantic landmarks, native `<dialog>`, container-query tables, clean print stylesheet, offline queuing, and 1-click Purge Vault for shared computers).

## What's next for ShieldDocket
- Native Android & iOS companion apps using the same Firebase AI Logic hybrid schema (ML Kit Prompt API + Apple Foundation Models).
- Community legal-aid intake portal view so clinics can open Zero-PII Share Codes directly into their case management workflow.

## Built With
Firebase AI Logic, Gemini Nano 4, Gemini 4 Hydrogen, Gemini 3.5 Flash-Lite, Firebase App Check, Cloud Firestore, Firebase Authentication, Firebase Hosting, React, TypeScript, Vite, PDF.js, IndexedDB, Vitest.

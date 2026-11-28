# Architecture

ShieldDocket is a single-page React app with no custom backend. Everything that touches raw documents runs in the browser; Firebase provides cloud inference (Firebase AI Logic), anonymous identity (Auth), and optional de-identified sharing (Firestore), all behind App Check.

## Data flow

```mermaid
flowchart TD
  A["Photos · PDFs · pasted text"] -->|in-browser only| B["Normalize Unicode<br/>(textNormalize.ts)"]
  B --> C{"Gemini Nano available?"}
  C -->|yes| D["ONLY_ON_DEVICE<br/>Nano: read photos, find names/IDs<br/>(JSON schema output)"]
  C -->|no| E["On-device rule engine"]
  D --> F["Deterministic layer<br/>dates · arithmetic · thresholds<br/>(mathVerifier.ts)"]
  E --> F
  F --> G["The answer<br/>(caseAssessment.ts — no AI)"]
  D --> H["Privacy check<br/>entities → placeholders<br/>(piiAirlock.ts)"]
  E --> H
  H -->|person approves| I["assertNoRawPii() egress guard"]
  I --> J["PREFER_ON_DEVICE<br/>plain-language explanation"]
  I --> K["ONLY_IN_CLOUD gemini-4-hydrogen<br/>+ Google Search: rules research & letter draft"]
  G --> L["Response letter<br/>(responseLetter.ts)"]
  K --> M["Figure check<br/>(claimCheck.ts)"]
  L --> M
  M --> N["Re-hydrate placeholders locally → print / copy / read aloud"]
  H -->|person approves| O["Firestore: de-identified case + share packet<br/>(rules re-check identifiers)"]
```

## Layers

| Layer | Files | Responsibility |
|---|---|---|
| Domain (pure, no SDK imports) | `src/domain/*` | Normalization, PII detection/redaction/guard, dates and deadline kinds, source-linked pay/activity extraction, the person's own statements (`personStatements.ts`), Medicaid exemptions (`exemptions.ts`), arithmetic checks, case assessment, letter builder, figure check, routing policy, types |
| Services | `src/services/hybridAi.ts` | Builds every Firebase AI Logic model through the routing policy; records the privacy ledger (egress bytes, SHA-256, payload) |
| | `src/services/firestoreCases.ts` | Anonymous auth, de-identified sync, share packets, deletion with an offline retry queue |
| Lib | `src/lib/firebase.ts` | Firebase init, App Check provider selection, memory-only Firestore cache |
| | `src/lib/vaultDb.ts` | IndexedDB vault for cases (the only persistent local store) |
| | `src/lib/pdfLocal.ts` | Hardened in-browser PDF text extraction |
| UI | `src/App.tsx`, `src/components/*` | Four-step flow, answer card, exemption checklist, handoff strip (`HandoffStrip.tsx`, built from the ledger), privacy check, letter, privacy ledger, landing privacy check running the real engine (`LivePrivacyCheck.tsx`) |
| Offline | `public/sw.js` | Precaches the app shell, built JS/CSS, fonts, and lazily loaded chunks (PDF.js + worker, via `asset-manifest.json`); never caches case data or cross-origin responses |
| Speech | `src/lib/speech.ts` | Read-aloud restricted to on-device voices |

## Source-linked extraction and the "never confident without evidence" rule

`src/domain/payExtraction.ts` turns pay stubs and activity letters into figures with a **source line** and a **confidence**:

1. **Classification** — a document counts as a pay stub only with several independent features (header, gross line, net line, pay period, pay date, earnings lines, tax lines). A letter that merely says "Gross pay $5,000" is set aside, and the person is told why.
2. **Arithmetic self-consistency** — on each earnings line, rate × hours = amount identifies which number is which, so column order and year-to-date columns don't matter. Header order ("Rate Hours" vs "Hours Rate"), `@`, and `$` resolve rate vs. hours; otherwise the line is marked ambiguous.
3. **Corroboration** — a gross figure is high-confidence only if it equals the sum of the earnings lines. A gross line with two amounts uses the smaller (year-to-date is never less than the current period) and says so.
4. **Month attribution** — pay periods are matched to the month the notice asks about; out-of-month stubs are excluded, straddling periods and pay-date-only stubs are downgraded, duplicates are counted once, overlapping conflicts are flagged.
5. **Provenance** — OCR-repaired text (O→0) and text transcribed from a photo by Gemini Nano are always downgraded to "please confirm".
6. **PDF structure** — `pdfLocal.ts` rebuilds visual lines from PDF.js item positions so table rows survive.

**Pay-stub columns.** When a line can't say which number is the rate, the order is decided for all lines at once: a total-hours figure that matches only one reading wins; otherwise, a reading where overtime is paid below straight time is treated as a misread (this picks the column order only — a 1.0× overtime rate still reads as underpaid). "OT premium" lines are checked as half-time premiums, and premium, shift-differential, and leave hours are not counted as work hours.

**Deadlines.** Each date is classified by the phrase that introduces it: a response deadline ("Deadline:", "must … by", "send … by", "no later than", "request a hearing by"), a period counted from the notice date, a payment due date, a hearing, the consequence of not responding, or a date merely mentioned (any date on a pay stub). The person's deadline is the strongest kind found; a weaker, later date never hides a stronger one that has passed, extra dates are disclosed, and every deadline quotes its sentence. Days left are recomputed from today whenever they are shown (`withLiveCountdown`).

**Statements in the person's voice.** A letter may say "I paid…", "I asked in writing for a repair…", or "I worked … off the clock" only when the person said so — in a first-person sentence or a section they marked as their note — never from a landlord's or employer's text. Negations, bounced checks, and landlords scheduling repairs are excluded, and "written" and "not fixed" are claimed only when the person's words say so (`personStatements.ts`).

`caseAssessment.ts` then applies one rule: a favourable verdict requires every figure it rests on to be high-confidence or confirmed by the person (`CaseRecord.confirmations`, stored only on the device). Uncertain figures become "please confirm" items that quote the exact line; parse failures are reported as "we couldn't read this", never as a shortfall. Letters include only high-confidence or confirmed figures.

## Sensitivity-gated routing

`src/domain/inferencePolicy.ts` is the single source of truth for which inference mode each AI task may use:

- `raw_private` tasks (`document_vision`, `private_triage`) → `ONLY_ON_DEVICE`; fallback is the deterministic engine. `assertRouteIsPrivacySafe()` throws for any cloud-capable mode or a cloud fallback, and the table is frozen.
- `deidentified` task (`plain_language`) → `PREFER_ON_DEVICE`; the prompt is re-checked by `assertNoRawPii()` before the SDK may fall back to `gemini-3.5-flash-lite`. The UI knows in advance where it would run (`checkOnDeviceCapability()`): with Gemini Nano it runs immediately; without it, the person sees the exact byte count of the de-identified text and must approve before the cloud fallback is used.
- `public_rules` task (`rules_research`) → `ONLY_IN_CLOUD` with `tools: [{ googleSearch: {} }]`. If Search grounding is unavailable (quota/billing), it retries without Search using `responseMimeType: application/json` + `responseJsonSchema`, and the result is labeled "not web-verified".

`hybridAi.ts` constructs models only via `policyModel(ai, task, params)`, which takes the mode from the table. `routingEnforcement.test.ts` asserts the mode passed to `getGenerativeModel` for each task, and that raw-document models never carry `inCloudParams`.

## The privacy ledger is the source of truth for the handoff

Every model call and cloud write produces a `TelemetryEvent` with the requested mode, the actual source (`inferenceSource` from the SDK), and an egress record (bytes, SHA-256, exact payload). A call that was **attempted but got no answer** (App Check 401, timeout, quota) is recorded too, with `outcome: 'failed'` and its bytes — the request left the device even though it was refused. The handoff strip, the ledger totals, and the "Cloud Gemini" status are all computed from these events, never from configuration.

## App Check

- Local development: the debug provider. `npm run appcheck:dev-token -- --yes` registers a token and writes it to `.env.local` without printing it.
- Hosted: reCAPTCHA v3 or Enterprise via `VITE_RECAPTCHA_V3_SITE_KEY` / `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY`.
- Token refresh is off, so a token is fetched only when a cloud step runs.
- Env values are read with static `import.meta.env.VITE_*` properties; the debug token is read only in dev. `src/build/forbidDevSecrets.ts` fails a production build that contains the token or the env object.

## AI output handling

Model output is untrusted:

- JSON is parsed defensively; missing fields produce empty values, not fabricated content. If the cloud letter is missing, the rule-based letter is used.
- Control characters are stripped and lengths capped.
- URLs in model prose that are not Google Search grounding sources are marked "(unverified link — not from a cited source)".
- Citations come only from `groundingMetadata.groundingChunks`, restricted to http(s).
- The Search entry point HTML is rendered in a sandboxed `srcdoc` iframe without `allow-scripts`.
- The figure check flags any number or date in a letter that is not in the documents or verified math, any web link, phone number, or legal citation (CFR, U.S.C., state codes, `§`) that is not in the documents (links may also come from Google Search grounding sources), and any unknown `[TOKEN_n]` placeholder. It re-runs on the person's own edits.
- The cloud prompt includes the device's verified facts and instructs the model to use only those numbers; the document text is fenced as `<UNTRUSTED_CASE_DOCUMENT>` and the system instruction forbids following instructions inside it.

## Storage

| Data | Where | Lifetime |
|---|---|---|
| Raw documents, placeholder map, telemetry/ledger | IndexedDB `shielddocket_local_vault_v1` | Until the case is deleted or "Erase everything"; never written in shared-computer mode |
| Shared-computer preference | `sessionStorage` | The tab session |
| Pending cloud deletions (case ID + share code only) | `localStorage` | Until the deletion succeeds |
| De-identified case + share packet | Firestore `users/{uid}/cases/{id}`, `intakePackets/{code}` | Until deleted by the owner (case delete / erase / link regenerate) |
| Firestore cache | Memory only | The page session |
| App shell, JS/CSS, fonts | Cache Storage (service worker) | Until the next version's SW activates |

## Deployment

Static hosting on Firebase Hosting (`firebase.json`) with a strict Content-Security-Policy (same-origin scripts; connections only to `*.googleapis.com` and reCAPTCHA), HSTS, `frame-ancestors 'none'`, `no-referrer`, and a restrictive Permissions-Policy. Hashed assets are immutable-cached; `index.html` and `sw.js` are `no-cache`.

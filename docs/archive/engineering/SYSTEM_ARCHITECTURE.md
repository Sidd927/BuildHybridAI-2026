# System Architecture: **ShieldDocket**

**Stage:** 7 — Architecture Design  
**Stack:** React 19 + TypeScript + Vite 6 + Vanilla Modular CSS (Zero heavy runtime CSS-in-JS bloat) + Firebase JS SDK `13.4.0` (`firebase/app`, `firebase/app-check`, `firebase/ai`, `firebase/auth`, `firebase/firestore`) + `pdfjs-dist` (local PDF parsing) + IndexedDB (`idb-keyval` or lightweight native Promise wrapper) + Service Worker PWA.

---

## 1. Architectural Principles

1. **Simple, Modular Client-First Architecture (No Unnecessary Backend):**
   - Firebase AI Logic provides the secure client-to-Gemini gateway protected by App Check, eliminating custom API proxy servers.
   - All document parsing (PNG/JPEG + `pdfjs-dist`), PII detection, Token Vault mapping, deterministic math/date verification, and local letter re-hydration run **100% inside the browser**.
2. **Strict Separation Between Local-Only Vault & Cloud-Cleared Surfaces:**
   - Two isolated storage tiers:
     - **Local Vault (`IndexedDB: shielddocket_local_vault`):** Raw document images/text, `TokenMap` (`[PERSON_1] -> "Maria L. Alvarez"`), unredacted local triage notes, queued offline jobs. **Never synced to Firestore.**
     - **Cloud Sync (`Cloud Firestore: /cases/{caseId}` & `/intakePackets/{shareCode}`):** Strictly anonymized case timelines, sanitized facts, deadline dates, grounded checklists, and `inferenceSource` audit summaries. Verified by a pre-write `assertNoRawPii()` guard AND Firestore Security Rules!
3. **Explicit Inference Routing Engine (`src/services/hybridAi.ts`):**
   - Maintains purpose-built `GenerativeModel` instances:
     - `localAirlockModel`: `InferenceMode.ONLY_ON_DEVICE` with `onDeviceParams.promptOptions.responseConstraint` (structured JSON schema for PII + deadline + numeric extraction).
     - `hybridPlainLanguageModel`: `InferenceMode.PREFER_ON_DEVICE` for instant plain-language translation / clause explanation, reporting true `result.response.inferenceSource`.
     - `cloudGroundedModel`: `InferenceMode.ONLY_IN_CLOUD` targeting `gemini-4-hydrogen` with `tools: [{ googleSearch: {} }]` for statutory grounding and legal-aid lookup.
     - `cloudTtsModel` (optional audio readout): `gemini-3.8-flash-tts` with browser `window.speechSynthesis` fallback offline.

---

## 2. Module Map (`src/`)

```text
src/
├── main.tsx                     # App mount + SW registration
├── App.tsx                      # 3-zone Civic Desk shell + step orchestration
├── styles/
│   ├── tokens.css               # Paper-stone palette, civic cobalt, airlock teal, tabular mono
│   ├── layout.css               # CSS Grid + container queries + responsive drawers
│   └── print.css                # Clean print stylesheet for Re-Hydrated Action Packet
├── lib/
│   ├── firebase.ts              # Firebase App, App Check (reCAPTCHA Enterprise / Dev Debug), Auth, Firestore (offline cache), AI instance
│   ├── vaultDb.ts               # Native IndexedDB wrapper + Panic Purge
│   └── pdfLocal.ts              # Client-side pdfjs-dist text/page extractor (zero upload)
├── domain/
│   ├── types.ts                 # Case, DocumentItem, PiiEntity, AirlockPayload, GroundedPlan, TelemetryEvent
│   ├── piiAirlock.ts            # Deterministic Regex Layer + On-Device LLM Entity Merger + Token Vault + Re-Hydrator + assertNoRawPii()
│   ├── mathVerifier.ts          # Paystub regular/OT arithmetic, multi-doc hour/income threshold checks, statutory deadline countdown
│   └── sampleCases.ts           # Built-in real-world test cases + sample document generators/fixtures
├── services/
│   ├── hybridAi.ts              # Chrome Prompt API availability, initializeDeviceModel(), ONLY_ON_DEVICE / PREFER_ON_DEVICE / ONLY_IN_CLOUD orchestrator + telemetry
│   └── firestoreCases.ts        # Sanitized case persistence & Zero-PII Legal-Aid Intake Packet sharing
└── components/
    ├── TopBar.tsx               # Capability status pill, Initialize Local AI button, Online/Offline badge, Purge dialog trigger
    ├── CaseRail.tsx             # Local Vault cases, urgent countdowns, Sample Case launchers
    ├── StepIntake.tsx           # Multi-file PNG/JPEG/PDF/text intake + Case Track selector
    ├── StepAirlock.tsx          # Local Triage cards + Deterministic Math table + Interactive Side-by-Side Redaction Diff
    ├── StepGroundedPlan.tsx     # Cloud Gemini 4 Hydrogen statutory checklist, clickable .gov GroundingChunks, legal-aid links
    ├── StepActionPacket.tsx     # Locally Re-Hydrated Response Letter / Wage Worksheet + Print / Copy / TTS Audio / Firestore Share
    ├── HybridInspector.tsx      # Real-time inferenceSource, model, latency, token budget, and PII bytes blocked log
    └── PurgeDialog.tsx          # Native <dialog> modal with overscroll-behavior: contain & Esc/Cancel safety
```

# Data Flow & Privacy Boundaries: **ShieldDocket**

```text
[ User Document: PNG / JPEG / Local PDF / Text ]
                     │
                     ▼  (Zero Network Egress)
┌────────────────────────────────────────────────────────┐
│ LAYER 1: LOCAL INGESTION & DETERMINISTIC PRE-SCRUB     │
│ • pdfjs-dist extracts PDF text locally in browser      │
│ • Regex detects SSNs, Routing/Acct #, Phones, Emails,  │
│   Case/Employee IDs, Street Addresses                  │
│ • mathVerifier.ts checks Paystub math & Hour/Income    │
└────────────────────────────────────────────────────────┘
                     │
                     ▼  (ONLY_ON_DEVICE — Chrome Prompt API)
┌────────────────────────────────────────────────────────┐
│ LAYER 2: ON-DEVICE GEMINI NANO 4 TRIAGE & NER          │
│ • Mode: InferenceMode.ONLY_ON_DEVICE                   │
│ • Structured JSON (responseConstraint)                 │
│ • Extracts: Doc Type, Deadlines, Financial Line Items, │
│   Contextual Entities (Names, Employers, Agencies)     │
│ • Telemetry logged: inferenceSource = "on_device"      │
│   (Fallback if unsupported: explicit Regex Airlock)    │
└────────────────────────────────────────────────────────┘
                     │
                     ▼  (Human-in-the-Loop Airlock Gate)
┌────────────────────────────────────────────────────────┐
│ LAYER 3: TOKEN VAULT & INTERACTIVE AIRLOCK DIFF        │
│ • Local TokenMap: [PERSON_1] ↔ "Maria L. Alvarez"      │
│ • User inspects & toggles redactions side-by-side      │
│ • IndexedDB stores Raw Docs + TokenMap locally ONLY    │
└────────────────────────────────────────────────────────┘
                     │
         [ User Clicks "Send Sanitized Brief" ]
         (Blocked if offline → queued in IndexedDB)
                     │
                     ▼  (ONLY_IN_CLOUD — App Check Verified)
┌────────────────────────────────────────────────────────┐
│ LAYER 4: CLOUD GEMINI 4 HYDROGEN + SEARCH GROUNDING    │
│ • Payload: Strictly Sanitized JSON + City/State only   │
│ • assertNoRawPii() hard-blocks accidental leaks        │
│ • Model: gemini-4-hydrogen + Google Search Tool        │
│ • Returns: Grounded Statutes, Action Checklist,        │
│   Clickable .gov Citations, Local Legal-Aid Clinics    │
│ • Telemetry logged: inferenceSource = "in_cloud"       │
└────────────────────────────────────────────────────────┘
                     │
                     ▼  (Back in Browser Memory)
┌────────────────────────────────────────────────────────┐
│ LAYER 5: LOCAL RE-HYDRATION & OPTIONAL ZERO-PII SYNC   │
│ • Browser swaps [PERSON_1], [CASE_1] back into final   │
│   printable Response Letter / Wage Claim Worksheet     │
│ • Optional Firestore sync writes ONLY sanitized brief  │
│   & intake share code (never raw docs or TokenMap)     │
└────────────────────────────────────────────────────────┘
```

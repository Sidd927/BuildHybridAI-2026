# Product Vision: **ShieldDocket**

**Tagline:** *Your documents stay yours. Your rights stay grounded.*

---

## 1. Identity & Tone
**ShieldDocket** is designed like a calm, high-trust civic legal-tech workspace—inspired by trustworthy public-service design systems (GOV.UK Design System, Stripe Press clarity, Linear precision) rather than dark "cyber-hacker" tropes or generic purple AI SaaS templates.

- **Emotional Register:** Grounded, protective, lucid, dignified. When someone is holding an eviction notice or shorted paycheck, they are stressed; the UI must feel like a quiet desk with a knowledgeable advocate beside them.
- **Visual Direction:** Warm paper-stone canvas (`#F7F5F0`), deep ink slate (`#131A22`), civic cobalt (`#1D4ED8`) for verified cloud grounding, and emerald airlock teal (`#0F766E`) for local on-device zero-egress operations, paired with crisp tabular monospace (`JetBrains Mono` / `IBM Plex Mono`) for redaction tokens, arithmetic checks, and inference telemetry.

---

## 2. Core Value Proposition
1. **Zero-Egress Local Triage (Even Offline):** Drop a notice photo, paystub, or letter and immediately see what it is, when the legal clock expires, and whether the pay/fee math adds up—processed completely inside your browser by Gemini Nano 4.
2. **Visible Privacy Airlock:** Never guess what an AI sent to the cloud. Inspect the exact side-by-side **Locked Locally** vs **Cleared for Cloud** payload, edit redactions with one click, and keep SSNs/names/addresses out of cloud logs forever.
3. **Grounded Cloud Synthesis (`gemini-4-hydrogen`):** Escalate *only* sanitized facts + jurisdiction to Gemini 4 Hydrogen with Google Search grounding to retrieve current local tenant/labor laws, affirmative defenses, and real legal-aid clinic links.
4. **Local Re-Hydration & Intake Handoff:** Generate a ready-to-print response letter or wage-claim worksheet re-hydrated locally with your real details—plus an anonymized Firestore intake link you can safely share with a legal-aid clinic.

---

## 3. Strict Data & Privacy Boundaries

| Data Class | Local Browser (Memory + IndexedDB) | Cloud AI (`gemini-4-hydrogen`) | Cloud Firestore | Never Collected |
|---|---|---|---|---|
| Raw uploaded photos / PDFs | **Yes (local only, 1-click purge)** | **NEVER** | **NEVER** | Telemetry/analytics on doc text |
| Unredacted PII (`[PERSON_1]`, `[SSN_1]`, `[ADDR_1]`, `[ACCT_1]`) | **Yes (local Token Vault)** | **NEVER** | **NEVER** | Advertising IDs / tracking cookies |
| Sanitized case summary, deadlines, arithmetic anomalies | Yes | **Yes (user-approved via Airlock)** | **Optional (user saves sanitized case/intake link)** | Unsanitized raw prompts |
| Grounded statutes, checklists, legal-aid links | Yes (cached offline) | Returned by cloud | Optional sanitized snapshot | — |

---

## 4. Resilience Matrix (Offline / Unavailable States)

| State | User Experience | Honest Status Indicator |
|---|---|---|
| **Chrome 139+ w/ Gemini Nano + Online** | Full Local Airlock (`ON_DEVICE`) + Grounded Cloud Synthesis (`IN_CLOUD`) | `On-Device Gemini Nano 4 • Zero Egress` → `Cloud Gemini 4 Hydrogen • Search Grounded` |
| **Chrome 139+ w/ Gemini Nano + Offline** | Full Local Triage, Deadline Countdown, Wage Math, Local PII Redaction, Offline Cached Checklist + Queued Cloud Sync | `Offline Vault Mode • On-Device AI Active • Cloud Sync Queued` |
| **Unsupported Browser (Safari/Firefox/Older Chrome) + Online** | Client-side Deterministic PII Scrubber runs locally (zero PII sent!) + `PREFER_ON_DEVICE` routes transparently to cloud `gemini-3.5-flash-lite` / `gemini-4-hydrogen` | `Browser On-Device AI Unavailable • Local Regex Airlock + Cloud Inference` |
| **Unsupported Browser + Offline** | Deterministic local regex redaction, deadline date parser, wage arithmetic verifier, and cached offline rights guides remain 100% functional | `Offline Fallback Mode • Local Deterministic Tools Active` |
| **Cloud Error / App Check / Quota Issue** | Local triage & saved cases remain fully accessible; clear non-blocking retry banner with exact diagnostics | `Cloud Grounding Temporarily Unavailable • Local Triage Saved` |

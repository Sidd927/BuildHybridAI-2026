# Decision Log

| Date | Decision | Rationale & Evidence |
|---|---|---|
| 2026-11-25 | Target **Web (Chrome Desktop v139+ / responsive PWA)** as primary platform | Verified local environment has Chrome `158.0.8127.37`, Node, npm (`firebase@13.4.0`), and Firebase CLI `15.37.0`, without Android SDK or full Xcode.app. Rules explicitly confirm Web/Chrome apps compete for both Best Web/Chrome (\$3k) and Grand Prize (\$10k). |
| 2026-11-25 | Restrict cloud models to **billing-not-required** Gemini Developer API models (`gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-3.8-flash-tts`) | Gemini 2.5 models are deprecated/shut down Dec 1, 2026. Free-tier models ensure uninterrupted access for judges through Dec 16, 2026 without billing quota expiration. |
| 2026-11-25 | Select **ShieldDocket** as the final product over 15 competing concepts | Scored highest (9.28/10 composite) across official criteria and risk-adjusted feasibility: addresses verified massive gaps (LSC 92%, EPI \$50B wage theft), turns `ONLY_ON_DEVICE` into a genuine Privacy Airlock + Offline Triage engine, requires `gemini-4-hydrogen` + Search grounding for 1M-token & statutory lookup, and avoids clinical dosing liability. |
| 2026-11-25 | Merge Lease Clause Protection (`LeaseLens`) into ShieldDocket's Housing Defense track | Broadens utility across housing, wages, and benefit/agency notices inside one cohesive workspace without fragmenting engineering effort. |
| 2026-11-25 | Use **Two-Layer Local PII Scrubber** (Deterministic Regex + On-Device Gemini Nano) + Mandatory Visual Airlock Diff | Prevents silent PII leakage if 3B local model misses structured SSNs/accounts OR if a judge's browser lacks Gemini Nano, while guaranteeing zero raw PII ever reaches cloud models or Firestore. |
| 2026-11-27 | Lead with the **deterministic answer**; AI explains, researches, drafts | The core question ("do I qualify?") is arithmetic. Making it exact and offline is more trustworthy and more demonstrable than a model verdict. |
| 2026-11-27 | **Sensitivity-gated routing** as the hybrid architecture | The data tier, not convenience, decides the `InferenceMode`. Raw documents can never reach a cloud-capable mode; this is enforced by a frozen policy table and tests. Uses all three hybrid modes for a reason. |
| 2026-11-27 | Letters contain **only supportive verified facts**; every figure is checked | The previous letter undermined the user. A figure check makes AI drafts safe to use and is visible to judges. |
| 2026-11-27 | Keep three tracks, lead with Medicaid | Medicaid community engagement (Jan 1, 2027) is the most timely, specific problem; housing and wages show the engine generalizes at low cost. |
| 2026-11-27 | Do not add OCR for photos without Nano | ~10 MB model download and a new dependency late in the schedule; instead an honest "needs text" state. Revisit after the deadline. |
| 2026-11-27 | Do not ship an App Check debug token in the public build; add reCAPTCHA v3 support | A debug token in a public bundle is extractable. v3 keys are free and need no billing. |
| 2026-11-27 | Memory-only Firestore cache; shared-computer mode never writes to disk | One local store makes "erase everything" complete and verifiable. |
| 2026-11-27 | Self-host fonts | Removes the only third-party request on page load and makes offline typography work. |

# Stage 4 — Adversarial Idea Evaluation Matrix

**Date:** November 25, 2026  
**Official Judging Weights:** Technological Implementation (25%), Design (25%), Potential Impact (25%), Quality of the Idea (25%).  
**Scoring Scale:** 1–10 per dimension (higher = stronger). Internal risk/feasibility penalties are tracked explicitly so novelty never masks fatal implementation or platform flaws.

---

## 1. Gate 1 — The 17-Point Rejection Filter (All 16 Candidates)

| # | Candidate | Core Problem Real? | Hybrid AI Essential? | Chrome Desktop v139+ Fit? | Free-Tier Feasible in 5 Days? | Differentiated vs Clichés? | Gate 1 Result |
|---|---|---|---|---|---|---|---|
| 1 | **ShieldDocket** | Yes (LSC 92%, EPI \$50B) | Yes (Airlock + Offline + Grounded Law) | **Strong** (laptops/desktops for notices, paystubs, leases) | Yes | **High** (Visual Privacy Airlock + Local Re-Hydration) | **PASS → Finalist** |
| 2 | **KinKeep** | Yes (78% burnout, 30–89% med errors) | Yes (PHI Airlock + Offline + Multi-PDF) | **Strong** (kitchen-table laptop/tablet care planning) | Yes | **High** (Discharge Med-Rec + Shift Sync) | **PASS → Finalist** |
| 3 | **BillGuard** | Yes (50%+ bills have errors) | Moderate-High (PHI Airlock + Cloud CPT) | Strong | Yes | Moderate (US-billing narrow; weak offline story) | **PASS → Finalist** |
| 4 | **IEP Bridge** | Yes (FERPA + 40p IEPs) | High (Child PII + 1M-token PDF) | Strong | Yes | Moderate-High (niche audience for general judges) | **PASS → Finalist** |
| 5 | **SourceAirlock** | Yes (reporter privilege) | Moderate (Chrome lacks local audio STT) | Moderate | Medium-High | High, but opsec/audio gaps hurt credibility | **REJECT (G1)** |
| 6 | **CalmShield** | Yes (\$3B FTC elder fraud) | Moderate (URLs/scams) | Weak (senior smishing is primarily mobile SMS) | Yes | Low-Mod (crowded + looks like single-prompt wrapper) | **REJECT (G1)** |
| 7 | **FieldPulse** | Yes (disaster dead zones) | High in field | **FAIL** (disaster responders don't carry Chrome Desktop laptops) | Yes | High | **REJECT (G1)** |
| 8 | **LeaseLens** | Yes (predatory leases) | High | Strong | Yes | Subsumed cleanly by ShieldDocket (too narrow solo) | **REJECT → Merge w/ #1** |
| 9 | **ClearClaim** | Yes (underpaid claims) | Moderate | Strong | Yes | Low frequency; weak offline need | **REJECT (G1)** |
| 10 | **DyslexiRead** | Yes (reading accessibility) | Moderate | Strong | Yes | **FAIL** ("AI study/PDF reader" hackathon cliché) | **REJECT (G1)** |
| 11 | **VisaCompass** | Yes (immigration RFE risk) | High | Strong | **FAIL** (domain breadth & high legal-harm liability) | High | **REJECT (G1)** |
| 12 | **SubSafe** | Moderate (freelance NDAs) | Moderate | Strong | Yes | Low societal impact vs top finalists | **REJECT (G1)** |
| 13 | **HerbCheck** | Moderate (OTC interactions) | Moderate | **FAIL** (shoppers use phones in pharmacy aisles, not laptops) | Yes | Weak (subsumed by #2) | **REJECT (G1)** |
| 14 | **SafeExit** | Yes (DV crisis safety) | Weak cloud role (just shelter lookup) | High safety/opsec risk if browser sync leaks | Medium | High empathy, thin technical hybrid symmetry | **REJECT (G1)** |
| 15 | **PermitPilot** | Moderate (kitchen codes) | Moderate | **FAIL** (kitchen walk-around needs mobile camera, not desktop) | Yes | Weak 3B vision accuracy on subtle code violations | **REJECT (G1)** |
| 16 | **CodeAirlock** | Moderate (secrets in logs) | **FAIL** (regex/entropy tools outperform 3B LLM on API keys) | Strong | Yes | Weak | **REJECT (G1)** |

---

## 2. Gate 2 — Simulated 5-Reviewer Adversarial Debate (4 Finalists)

### Finalist A: **ShieldDocket** (Self-Represented Citizen, Tenant & Worker Rights Airlock)
- **Reviewer A (Innovation & Research):** *"The Privacy Airlock + Local Re-Hydration architecture is genuinely original. Instead of treating local inference as 'offline mode for notes,' it turns `ONLY_ON_DEVICE` into a cryptographic-adjacent trust boundary: sensitive SSNs, wages, and addresses never touch Google servers, yet `gemini-4-hydrogen` still delivers Search-grounded statutory defense and legal-aid referrals. Backed by LSC (92% justice gap) and EPI (\$50B wage theft) data."*
- **Reviewer B (Technical Architecture):** *"Wait—what if a user uploads a multi-page PDF lease or a blurry paystub photo? On-device Chrome Prompt API does NOT accept PDFs, only JPEG/PNG/text, and caps at 9,216 tokens. How do you guarantee PII isn't leaked if the user uploads a PDF or runs in a browser without Gemini Nano?"*
  - **Resolution:** Extract PDF text/pages locally in-browser via `pdfjs-dist` (zero upload!), chunk pages under 6k tokens for `ONLY_ON_DEVICE` PII + deadline triage, and add a deterministic regex/pattern secondary scrubber + mandatory visual **Airlock Diff Gate** before *any* cloud call. If Chrome Gemini Nano is unavailable, clearly notify the user (`Local Regex Airlock Active` vs `Gemini Nano 4 Airlock Active`) and record honest `inferenceSource` telemetry—never silently leaking raw text!
- **Reviewer C (Product & UX):** *"My fear is that legal-tech UIs feel intimidating, gray, and bureaucratic, or look like a generic 'upload doc → chat' box. To score 9+/10 on Design, ShieldDocket must feel calm, authoritative, and visually clear: a 3-stage tactile flow (1. Local Vault Triage & Countdown → 2. Interactive Redaction Airlock Diff → 3. Grounded Defense Packet & Legal Aid Intake Handoff) with plain-English reading level."*
- **Reviewer D (Social Impact):** *"Unbeatable breadth + urgency. Renters facing 3-day notices, hourly workers checking unpaid overtime across paystubs, and people hit by benefit/collection notices are underserved globally—and every \$1 of eviction defense saves \$3–\$12 in public costs."*
- **Reviewer E (Ruthless Hackathon Judge):** *"Wait: why wouldn't a judge worry about unauthorized practice of law (UPL) or hallucinated statutes? And why does ShieldDocket need Firestore/Auth beyond single-session?"*
  - **Resolution:**
    1. Use **Search-grounded** `gemini-4-hydrogen` (`tools: [{ googleSearch: {} }]`) to anchor statutory explanations in real, clickable official `.gov` / legal-aid citations + prominent human-verification banners ("Information & preparation tool, not legal advice").
    2. **Firestore** stores *only* anonymized case workspaces (sanitized timelines, multi-paystub wage-loss ledgers, deadline checklists, and a 1-click **Anonymized Legal-Aid Intake Packet Link** so an intake volunteer can review the timeline without exposing raw SSNs/addresses until the client consents!). That gives Firestore + Auth + App Check an organic, high-value purpose!

### Finalist B: **KinKeep** (Post-Discharge Family Caregiver & Medication Safety Hub)
- **Reviewer A (Innovation & Research):** *"Deeply empathetic problem (78% caregiver burnout, 30–89% home med error rate). The PHI Airlock + multi-doc discharge reconciliation + co-caregiver shift handoff is compelling."*
- **Reviewer B (Technical Architecture):** *"High technical risk on two fronts: (1) Pill-bottle curved-label OCR with a small 3B local model frequently misreads `5mg` vs `50mg` or truncated extended-release suffixes (`ER`/`XL`), and (2) Medical PDFs are dense and multi-column."*
- **Reviewer C (Product & UX):** *"Co-caregiver morning/evening shift handoff checklist in Firestore is genuinely sticky daily UX—arguably more recurring than a one-off eviction notice."*
- **Reviewer D (Social Impact):** *"Huge aging-population relevance, though slightly narrower immediate crisis scope than housing + wage + benefits combined."*
- **Reviewer E (Ruthless Hackathon Judge):** *"Medical dosing advice from a hackathon app triggers immediate clinical safety skepticism! If a judge uploads a tricky pill photo and sees an overconfident dosage instruction or missed drug interaction, they will dock Implementation and Impact for safety risk. Furthermore, `ShieldDocket` has deterministic arithmetic checks (hours × rate vs gross pay, statutory day countdowns) where verification is objective and safe!"*
  - **Disagreement Note:** Reviewer C still loves KinKeep's daily caregiver shift-handoff UX; Reviewer E counters that ShieldDocket's **multi-paystub wage ledger + lease/notice deadline tracker + legal-aid handoff** also supports recurring multi-document tracking *without* life-safety dosing liability.

### Finalist C: **BillGuard** (Medical Bill & EOB Error Auditor)
- **Reviewers A–E Consensus:** *"Strong privacy motivation (PHI on bills), but weak offline justification—people rarely audit hospital bills without internet—and heavily US-centric (CPT/EOB/No Surprises Act). Feels like a narrower subset of high-stakes document defense compared to ShieldDocket."*

### Finalist D: **IEP Bridge** (Special Education Parent Co-Pilot)
- **Reviewers A–E Consensus:** *"Meaningful FERPA/child-privacy hook, but harder for a general hackathon judge to feel immediate personal urgency in a 3-minute demo unless they know IDEA/psychometric percentiles. Less visceral offline utility than ShieldDocket or KinKeep."*

---

## 3. Quantitative Scoring Matrix (Official Criteria 25% Each + Internal Viability)

| Candidate | Tech Impl. (25%) | Design (25%) | Potential Impact (25%) | Quality of Idea (25%) | **Official Weighted Avg (/10)** | Hybrid Necessity (/10) | Feasibility & Safety in 5d (/10) | Demo "Aha!" Strength (/10) | **Overall Composite** |
|---|---|---|---|---|---|---|---|---|---|
| **1. ShieldDocket** | **9.2** | **9.0** | **9.4** | **9.2** | **9.20** | **9.5** | **9.0** | **9.5** | **9.28** |
| **2. KinKeep** | 8.6 | 9.0 | 9.2 | 8.8 | 8.90 | 9.2 | 7.6 *(med safety risk)* | 9.2 | 8.78 |
| **3. IEP Bridge** | 8.2 | 8.2 | 8.4 | 8.4 | 8.30 | 8.4 | 8.4 | 7.8 | 8.26 |
| **4. BillGuard** | 8.0 | 8.0 | 8.2 | 7.8 | 8.00 | 7.6 *(weak offline)* | 8.2 | 7.8 | 7.95 |

### Why **ShieldDocket** Wins Cleanly Over **KinKeep**
1. **Safer, Verifiable Accuracy:** Calculating unpaid wages (`regular_hours * rate + OT - gross`), extracting notice response deadlines, and flagging high-risk lease/notice clauses with Search-grounded `.gov` statutory links is **objectively verifiable** and avoids clinical dosing liability.
2. **Maximum Hybrid Symmetry:** Uses **every** strength of both tiers without forcing anything:
   - `ONLY_ON_DEVICE`: Zero-egress PII/PHI Airlock (names, SSNs, addresses, employer IDs, account numbers), offline deadline & triage card, offline wage-math extraction, and **local re-hydration** of letters/worksheets.
   - `PREFER_ON_DEVICE`: Instant plain-language clause translation and tone-check even offline.
   - `ONLY_IN_CLOUD` (`gemini-4-hydrogen` + Google Search Grounding): Multi-document timeline synthesis (e.g., 3 paystubs + employer policy + notice) within 1M tokens + live municipal/state statutory verification + real local legal-aid / labor-board resource links.
3. **Genuine Firestore + App Check Role:** Persists **strictly sanitized** case timelines, wage-theft ledgers, and shareable **Zero-PII Legal-Aid Intake Packets** in Firestore (raw PII stays exclusively in local IndexedDB!).
4. **Unforgettable Demo:** Judges literally *watch* raw SSNs, home addresses, and pay figures get locked on-device (even with Wi-Fi turned off!), see the exact JSON payload scrubbed clean in the Airlock Diff, reconnect to get Search-grounded statutory rights from `gemini-4-hydrogen`, and watch the client locally re-hydrate a ready-to-print response packet!

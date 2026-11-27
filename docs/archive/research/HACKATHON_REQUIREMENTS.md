# #BuildHybridAI 2026 — Official Hackathon Requirements & Compliance

**Competition:** Google Firebase Hybrid AI Hackathon 2026 (`#BuildHybridAI 2026`)  
**Official URL:** https://firebasehybridaihackathon.devpost.com/  
**Official Rules URL:** https://firebasehybridaihackathon.devpost.com/rules  
**Verified Date:** November 25, 2026 (08:55 IST)

---

## 1. Timeline & Remaining Budget

| Milestone | Official Date/Time (PT) | Equivalent IST | Status / Notes |
|---|---|---|---|
| Submissions Open | Nov 11, 2026 @ 1:30 PM PST | Nov 12, 2026 @ 3:00 AM IST | Open |
| Sprint 3 Google Account Quota Cutoff | Nov 25, 2026 @ 10:00 AM PT | Nov 25, 2026 @ 11:30 PM IST | Optional; avoid billing-required models if not needed |
| **Submission Deadline** | **Nov 30, 2026 @ 2:00 PM PST** | **Dec 1, 2026 @ 3:30 AM IST** | **~5.7 days remaining from Nov 25 08:55 IST** |
| Judging Period | Dec 10 @ 9:00 AM PST – Dec 16 @ 2:00 PM PST | Dec 10 – Dec 17 IST | App must stay live & free until Dec 16+ |
| Winners Announced | Dec 21, 2026 @ 12:00 PM PST | Dec 22, 2026 @ 1:30 AM IST | — |

---

## 2. Prize Structure ($30,000 Cash Pool)

| Prize | Award | Additional Perks |
|---|---|---|
| **Grand Prize** (1 winner) | **$10,000 USD** | Interview, Featured Blog Post, Social Media Mention |
| 1st Runner Up (1 winner) | $7,000 USD | Featured Blog Post, Social Media Mention |
| 2nd Runner Up (1 winner) | $4,000 USD | Social Media Mention |
| Best iOS App (1 winner) | $3,000 USD | Social Media Mention |
| Best Android App (1 winner) | $3,000 USD | Social Media Mention |
| **Best Web/Chrome App** (1 winner) | **$3,000 USD** | Social Media Mention |

> **Important Rule:** A submission can win **one** Grand Prize (Grand / 1st / 2nd) and **up to one** "Best of" category prize. Multi-platform solutions receive strong consideration for the Grand Prize, *but* "An outstanding single-platform app can still win" (explicitly stated on the Devpost overview).

---

## 3. Mandatory Technical & Platform Requirements

1. **Core SDK Requirement (Runtime Mandatory):**
   - Must integrate **Firebase AI Logic Hybrid Inference SDK** at runtime (imported and actually invoked in application code—not just mentioned in README).
   - Must run prompts on-device when a local model is available and fall back to cloud-hosted Gemini models when unavailable (or route intentionally across inference modes).
2. **Supported Target Platforms (at least one):**
   - **Web (Chrome):** Integrating with Gemini Nano 4 via Firebase AI Logic (`firebase` JS SDK v12.5.0+, Chrome Desktop v139+). Must support Web applications or Chrome extensions.
   - **Android:** Integrating with Gemini Nano 4 via Firebase AI Logic (`firebase-ai` + `firebase-ai-ondevice` via ML Kit Prompt API).
   - **iOS:** Integrating with Apple Foundation Models API via Firebase AI Logic (`firebase-ios-sdk` v12.13.0+).
3. **Supporting Firebase Services:**
   - **Firebase App Check:** Required for Firebase AI Logic (auto-enforced across all projects starting Nov 2, 2026). Debug tokens are explicitly accepted in hackathon submissions per Official Rules Section 6, though production attestation (e.g., reCAPTCHA Enterprise for Web) is preferable if deployed publicly.
   - Recommended companion Firebase products: **Firestore**, **Authentication**, **Remote Config**, **Hosting / App Hosting**.
4. **Cost / Access Requirement:**
   - Must be available **free of charge** and without restriction to Sponsor, Administrator, and Judges through the end of the Judging Period (Dec 16, 2026).
   - Using **billing-not-required** Gemini Developer API models (`gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-3.8-flash-tts`) + on-device Gemini Nano ensures zero billing barriers and uninterrupted availability during judging.

---

## 4. Judging Criteria (Equal Weights: 25% Each, Scored 1–5)

1. **Technological Implementation (25%):** How well is the project built, and how effectively does it use Firebase AI Logic hybrid inference as part of the solution?
2. **Design (25%):** Does the project deliver a complete, coherent product experience, not just a technical proof of concept?
3. **Potential Impact (25%):** Does the project make a credible, specific case for solving a real problem for a real audience, and does the solution address it based on what's demonstrated?
4. **Quality of the Idea (25%):** Is this a creative, non-obvious use of Firebase AI Logic, and does the team show genuine understanding of the problem space?

Tie-breaking order: Technological Implementation → Design → Potential Impact → Quality of the Idea → Judges' vote.

---

## 5. Submission Checklist & Compliance Rules

- [ ] **Public Code Repository (GitHub or GitLab):**
  - Complete source code, assets, and setup/testing instructions.
  - Detectable open-source license file at repo root (Apache 2.0 preferred by rules, or MIT).
  - Real runtime usage of Firebase AI Logic SDK.
  - **NO secrets, production API keys (private backend secrets), App Check debug tokens, or PII in Git.** (Note: standard public Firebase Web `apiKey` is an identifier, not an authorization secret, especially when protected by App Check & HTTP referrer restrictions, whereas App Check debug tokens and service account keys must NEVER be committed).
- [ ] **Working Demo / Hosted URL:**
  - Strongly encouraged: live hosted web app URL (e.g., Firebase Hosting) + clear judge testing instructions (and test credentials if gated, or guest/anonymous/demo access).
- [ ] **Demonstration Video (YouTube, Public, ≤ 3 minutes):**
  - Real footage showing the product working on the target platform(s).
  - English audio or English subtitles.
  - Only the first 3 minutes may be evaluated if longer.
- [ ] **Written Devpost Submission (English):**
  - Summary of features, value proposition, how Firebase AI Logic is used, architecture, and disclosure of any pre-existing code or third-party SDKs/datasets.
- [ ] **Eligibility Check:**
  - Individual/team must be legal age of majority and NOT resident in excluded jurisdictions (Brazil, Italy, Quebec, Crimea, Russia, Belarus, Cuba, Iran, North Korea, Sudan, Syria).

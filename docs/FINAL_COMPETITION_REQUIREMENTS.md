# Competition requirements — checked against the official sources

Researched **November 28, 2026** from the official Devpost pages (read in a browser, not from memory or earlier notes):

- **Overview:** https://firebasehybridaihackathon.devpost.com/
- **Official rules:** https://firebasehybridaihackathon.devpost.com/rules (sections 4, 6, 7, 8)
- **Updates:** https://firebasehybridaihackathon.devpost.com/updates — "Before the holiday" (Nov 26) and "Your weekend game plan (3 days until the deadline)" (Nov 27)

## Key dates (Pacific Time)

| Event | Date | Source |
|---|---|---|
| **Submissions close** | **Mon, Nov 30, 2026, 2:00 PM PT** | Rules §4; every update |
| Judging | Dec 10, 9:00 AM – Dec 16, 2:00 PM PT | Rules §4 |
| Winners announced | On or around Dec 21, 2026 | Rules §4 |
| Repo commits after the deadline | **Not evaluated** | Rules §7 |
| App must stay free and available for testing | Until judging ends (Dec 16) | Rules §6 "Testing" |

Organizer guidance: "A started draft isn't submitted. Hit Submit now, then keep editing until the deadline" (Nov 26). "Make Firebase AI Logic and the on-device/cloud handoff easy to see" in the video (Nov 27). "Don't plan to build on deadline day."

## Requirements

| # | Requirement (paraphrased; quoted where exact wording matters) | Source | ShieldDocket today | Evidence | What remains | Priority |
|---|---|---|---|---|---|---|
| 1 | Gen AI app using **Firebase AI Logic**, with supported Firebase products (App Check, Remote Config, Firestore, Auth encouraged) | Overview "What to Build"; Rules §6 | Firebase AI Logic hybrid SDK (`firebase/ai` 13.4) for all AI; App Check, Anonymous Auth, Firestore, Hosting config | `src/services/hybridAi.ts`, `src/lib/firebase.ts`, `firestore.rules` | — | Met |
| 2 | Platform **Web (Chrome): Gemini Nano 4 via Firebase AI Logic** | Overview; Rules §6 | `getGenerativeModel` with `ONLY_ON_DEVICE` / `PREFER_ON_DEVICE` / `ONLY_IN_CLOUD`, `initializeDeviceModel()` download, `inferenceSource` read back | Policy table + tests; real Chrome 156 fallback exercised | **Live Nano inference not yet seen on real hardware** — see STATUS #5 | P1 |
| 3 | "Firebase AI Logic requires App Check; **debug tokens are accepted in submissions**" | Overview; Rules §6 | Debug provider (dev), reCAPTCHA v3 / Enterprise (hosted); debug token can never ship in a build (bundle guard) | `src/lib/firebase.ts`, `src/build/forbidDevSecrets.ts` | No debug token is registered yet (`appcheck:debugtokens:list` → none), so live cloud calls return 401 | **P0 (for the video)** |
| 4 | **Public GitHub/GitLab repo** with all source, assets, and instructions; demonstrates Firebase AI Logic **imported and actually called** at runtime | Rules §6 | Code is ready; `generateContent` / `initializeDeviceModel` called in `hybridAi.ts`; README setup steps | `src/services/hybridAi.ts`, README | **Not pushed; repo not public** | **P0** |
| 5 | **Open-source license**, detectable in the repo's About section (Apache preferred) | Rules §6 | Apache-2.0 `LICENSE` at the root | `LICENSE` | Confirm GitHub shows it after pushing | P0 (verify) |
| 6 | **Demo video** ≤ 3 min, showing the app working on its platform, **public on YouTube**, English or English subtitles | Rules §6 | Script ready (`docs/FINAL_DEMO_PLAN.md`, `docs/DEMO_SCRIPT.md`) | — | **Not recorded** | **P0** |
| 7 | **Text description**: features, value proposition, how Firebase AI Logic is used | Rules §6; Nov 27 update | Draft in `docs/SUBMISSION.md` | — | Paste into Devpost | **P0** |
| 8 | Select at least one platform | Rules §6 | Web / Chrome | — | Pick it on the form | P0 |
| 9 | Existing apps: summary of what was built during the submission period | Rules §6 | Not an existing app: built during the period (files from Nov 24; all commits Nov 27–28, 2026) | `git log` | State "new project" on the form | P1 |
| 10 | Disclose pre-existing code; AI coding assistants allowed | Rules §6 "New & Existing Projects" | Built with AI coding assistants; only open-source dependencies | `package.json`, SUBMISSION "Built with" | Say so in the description | P1 |
| 11 | Testing access: link to a working site/demo; "a hosted project is highly encouraged" | Overview; Rules §6 | Hosting config + CSP verified with the emulator | TESTING.md | **Not deployed** | P1 |
| 12 | **No production API keys, live Google Cloud project secrets, confidential data, or PII** in the repo, submission form, or testing instructions | Rules §6 "Testing" | `.env*.local` git-ignored; history scan clean; production bundle cannot contain a debug token; samples use made-up people and 555 numbers | Secret scan (this round), `forbidDevSecrets` test | Keep the debug token out of the Devpost form | Met — keep it that way |
| 13 | App supports English; materials in English | Rules §6 "Language" | English UI and docs | — | — | Met |
| 14 | Free of charge; works as shown in the video | Rules §6 "Functionality" | Free; no sign-in; cloud features on the free tier | — | Record only what works live | P1 |

## Judging (Stage Two, equally weighted, 1–5 each)

| Criterion (official wording) | What a judge needs to see in ShieldDocket |
|---|---|
| **Technological Implementation** — "how effectively does it use Firebase AI Logic hybrid inference" | The routing table (sensitivity → inference mode), Nano when present / approval-gated cloud fallback when not, the handoff strip built from the ledger, and the device checking the cloud's letter |
| **Design** — "a complete, coherent product experience, not just a technical proof of concept" | Answer first, sources one tap away, confirm-don't-guess, letter, share link, erase, offline |
| **Potential Impact** — "a credible, specific case … for a real audience" | Medicaid community-engagement rule (Jan 1, 2027), eviction notices, wage theft; exemptions checklist; the deadline counted from today |
| **Quality of the Idea** — "creative, non-obvious use of Firebase AI Logic" | Data sensitivity decides where inference runs; AI never decides eligibility; letters never put words in the person's mouth |

Stage One is pass/fail on "includes all Submission requirements" — rows 4–8 above are the ones that can fail it.

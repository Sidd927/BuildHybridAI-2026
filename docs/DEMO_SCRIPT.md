# Judge Demo & Video Script (≤ 3:00)

**One sentence:** ShieldDocket tells a person facing a Medicaid, eviction, or pay problem where they stand in seconds — computed on their device — and writes the letter that proves it, while only a de-identified brief they approved ever reaches cloud AI.

**What the judge should remember:** (1) the answer is exact and on-device, (2) routing is decided by data sensitivity, not convenience, (3) the device checks the cloud's work.

## Before recording

- Chrome desktop, 1440×900 window, light mode, zoom 100%.
- `npm run dev` with a **registered** App Check debug token in `.env.local` (see `docs/STATUS.md`). Confirm "Approve & research my rules with Gemini" works once before recording.
- Optional but strongest: Chrome with Gemini Nano enabled (top bar shows "On-device AI: ready").
- In DevTools: Network panel docked, "Preserve log" on, filter cleared.
- Start from a clean state: Erase everything → reload. The Medicaid example loads automatically.

## Script

| Time | Screen | Say |
|---|---|---|
| 0:00–0:15 | Landing hero, then scroll to "Why now" | "By January 1, 2027, adults on Medicaid expansion in 43 states must prove 80 hours of work a month — or $580 of income — and people who don't respond within 30 days can lose coverage. Many will qualify and still lose it to paperwork." |
| 0:15–0:30 | Workspace, three document photos | "This is Maria's packet: the notice, a pay stub, a volunteer letter. Her SSN, bank numbers, address, and case number are all in here. Pasting this into a chatbot is the wrong trade-off." |
| 0:30–0:50 | Clear Network panel → **Check my documents** | "ShieldDocket reads it on the device. Watch the network panel: nothing is sent." Pause on the answer card. "She's 11.5 hours short — but her pay stub shows $705.39, above the $580 income option. She already qualifies. That's exact arithmetic, not a model's guess." |
| 0:50–1:15 | Open Privacy ledger → routing table; scroll to Privacy check | "Every AI task is routed by the data it touches. Anything that sees raw documents is pinned to ONLY_ON_DEVICE — Gemini Nano, or a rule engine if Nano isn't there — never the cloud. Here's exactly what the cloud *would* see: 19 details replaced. I can hide anything else." Type `Eastside Community Food Pantry` → Hide it. |
| 1:15–1:45 | **Approve & research my rules with Gemini** → Step 3 → ledger entry → "View exact payload sent" | "Only now, with my approval, the de-identified brief goes to Gemini 4 Hydrogen with Google Search. The ledger shows the bytes, a SHA-256, and the exact payload — placeholders, no names." Point at the grounding badge: web-verified sources, or the honest "Not web-verified" label. |
| 1:45–2:20 | **Make my response letter** → figure check → toggle Gemini draft / rule-based | "The letter argues for her — only verified facts. Her name and case number are filled in here, in the browser. And the device checks Gemini's work: every amount, hour, and date in the letter must appear in her documents." |
| 2:20–2:40 | Create share link → open in a second tab → back → **Erase everything** → reload link | "A caseworker gets a link with the de-identified summary — nothing else. On a library computer, erase everything: the local vault and the cloud copy are gone." |
| 2:40–2:55 | Toggle DevTools offline → reload → Check my documents | "And it all works offline — the answer and the letter never needed the network." |
| 2:55–3:00 | Answer card | "ShieldDocket. Answer the notice. Keep your identity." |

## If something fails live

| Failure | Fallback |
|---|---|
| Cloud call returns App Check / 401 | Say "the cloud step is optional" → **Continue without the cloud**; the letter and figure check still work. Use a pre-recorded clip of Step 3 for the video. |
| Search grounding unavailable (429 / billing) | The app retries without Search and shows "Not web-verified" — point it out as a feature: it never fakes citations. |
| Gemini Nano not available | Top bar shows "On-device AI: off · rules engine" — say "on this machine the on-device step falls back to rules, never to the cloud." |
| Hosted URL down | Run locally (`npm run dev`) or the hosting emulator. |

## Screenshots for Devpost (1440×900)

1. Answer card for the Medicaid example ("through income").
2. Privacy check: original vs. de-identified, side by side.
3. Privacy ledger: routing table + a cloud event with the payload expanded.
4. Response letter with "Figure check passed".
5. Phone view (375 px) of the answer card.
6. Caseworker share view (de-identified).

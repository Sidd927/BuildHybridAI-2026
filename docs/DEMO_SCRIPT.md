# Judge Demo & Video Script (≤ 3:00)

**One sentence:** ShieldDocket tells a person facing a Medicaid, eviction, or pay problem where they stand in seconds — computed on their device — and writes the letter that proves it, while only a de-identified brief they approved ever reaches cloud AI.

**What the judge should remember:** (1) the answer is exact, on-device, and linked to the lines it came from, (2) it asks instead of guessing when a document is messy, (3) routing is decided by data sensitivity, and the device checks the cloud's work.

## Before recording

- Chrome desktop, 1440×900 window, light mode, zoom 100%.
- `npm run dev` with a **registered** App Check debug token in `.env.local` (`npm run appcheck:dev-token -- --yes`; see `docs/STATUS.md` #2). Confirm "Approve & research my rules with Gemini" works once before recording. The fuller plan, backup demo, and checklist are in `docs/FINAL_DEMO_PLAN.md`.
- Optional but strongest: Chrome with Gemini Nano enabled (top bar shows "On-device AI: ready").
- In DevTools: Network panel docked, "Preserve log" on, filter cleared.
- Start from a clean state: Erase everything → reload. The Medicaid example loads automatically.

## Script

Keep these two snippets on the clipboard manager before recording:

- **Notice:** `Notice date: November 9, 2026. We were not able to verify your activities for the month of October 2026. You must show at least 80 hours per month of work, or monthly income of at least $580. Deadline: December 9, 2026.`
- **Scanned stub:** `EARNINGS STATEMENT` / `Pay period: 1O/16/2026 - 1O/31/2026` / `Gross pay 48.5O $7O5.39` (three lines; the O's are deliberate scanning errors)

| Time | Screen | Say |
|---|---|---|
| 0:00–0:15 | Landing hero → "Why now" (optional 5 s: type a name + SSN into **Try the privacy check**, un-hide SSNs → "Egress guard: blocked") | "By January 1, 2027, adults on Medicaid expansion in 43 states must prove 80 hours of work a month — or $580 of income — and people who don't respond within 30 days can lose coverage. Many will qualify and still lose it to paperwork." |
| 0:15–0:40 | Workspace, three photos; clear Network panel → **Check my documents** | "Maria's notice, pay stub, and volunteer letter — full of her SSN, bank numbers, and case number. ShieldDocket reads them on the device. The network panel stays empty." Pause on the answer: "She's short on hours — but her pay already clears the $580 income option. Every number links to the exact line it came from." Scroll to **Where your case was handled**: "Everything so far ran on this device. Nothing has left it." |
| 0:40–0:55 | Documents → **Example: add Maria's Oct 1–15 pay stub (real PDF)** → Check again | "Her pay stub only covered half the month. Here's a real PDF with year-to-date columns — read on the device. ShieldDocket picks this period's $570, not the $10,830 year-to-date, and the answer now covers all of October." |
| 0:55–1:20 | **Start my own case** → paste notice + scanned stub → Check | "Real documents are messy. This scan has O's where zeros should be. ShieldDocket doesn't guess: it asks me to confirm $705.39 and shows the line it read." Click **Yes, that matches** → verdict appears. "AI and parsers don't get to decide on their own." |
| 1:20–1:40 | Back to Maria's case → Privacy ledger routing table → Privacy check | "Every AI task is routed by the data it touches. Raw documents are pinned to ONLY_ON_DEVICE — Gemini Nano, or the rule engine, never the cloud. This is exactly what the cloud would see: 19 details replaced." |
| 1:40–2:05 | **Approve & research my rules with Gemini** → back to the answer: the handoff strip now shows "Research the rules · Gemini + Google Search · 2.3 KB sent" (or "Gemini, no web search" if grounding is unavailable — say so) → ledger "View exact payload sent" | "This is the handoff: on-device for everything that sees her documents, cloud only for a 2.3 KB de-identified brief she approved. The ledger shows the bytes, a SHA-256, and the exact payload." Point at the grounding badge — sources, or the honest "Not web-verified". |
| 2:05–2:30 | **Make my response letter** → figure check → Gemini draft toggle | "The letter argues for her, using only verified numbers. Her name is filled in here, in the browser. And the device checks Gemini's draft: every amount and date must appear in her documents." |
| 2:30–2:50 | Share link → second tab → **Erase everything** → link dead | "A caseworker gets the de-identified summary. On a library computer: erase everything — local vault and cloud copy." |
| 2:50–3:00 | DevTools offline → reload → answer | "And all of it works offline. ShieldDocket: answer the notice, keep your identity." |

**Optional 10-second moment (Potential Impact):** open **You may not need to show hours at all** — "If she cares for a child 13 or younger, she may be exempt. One tick, and her letter says so. That answer never leaves her device."

## If something fails live

| Failure | Fallback |
|---|---|
| Cloud call returns App Check / 401 | Point at the strip: "Tried · no answer · 2.6 KB sent" — the ledger counts what was sent even when refused. Then **Continue without the cloud**; the letter and figure check still work. |
| Search grounding unavailable (429 / billing) | The app retries without Search and shows "Not web-verified" — point it out as a feature: it never fakes citations. |
| Gemini Nano not available | Top bar shows "On-device AI: off · rules engine" — say "on this machine the on-device step falls back to rules, never to the cloud." |
| Hosted URL down | Run locally (`npm run dev`) or the hosting emulator. |

## Screenshots for Devpost (1440×900)

1. Answer card for the Medicaid example ("through income").
2. Privacy check: original vs. de-identified, side by side.
3. Privacy ledger: routing table + a cloud event with the payload expanded.
4. Response letter with "Figure check passed".
4b. "Please confirm this number" with the quoted source line (scanned stub).
5. Phone view (375 px) of the answer card.
6. Caseworker share view (de-identified).

# Inference Validation Protocol & Status

**Date:** November 25, 2026

| Test Case ID | Mode / Path | Expected `inferenceSource` | Validation Status |
|---|---|---|---|
| `INF-01` | `ONLY_ON_DEVICE` text + structured JSON (`Schema.object`) on Chrome 158 | `"on_device"` | Implemented in PoC; awaiting Chrome remote debugging / manual browser run |
| `INF-02` | `ONLY_ON_DEVICE` JPEG/PNG multimodal extraction (`samples/paystub.png`) | `"on_device"` | Planned in Stage 8–9 test harness |
| `INF-03` | `PREFER_ON_DEVICE` plain-language clause simplifier (online & offline) | `"on_device"` when available; `"in_cloud"` fallback | Planned in Stage 8–9 test harness |
| `INF-04` | `ONLY_IN_CLOUD` (`gemini-4-hydrogen` + `googleSearch` grounding) on sanitized brief | `"in_cloud"` | Requires live Firebase project + App Check debug/reCAPTCHA config |
| `INF-05` | Offline network loss during Cloud step | Queued locally without crash | Verified via Vitest unit tests + Playwright/browser offline check |
| `INF-06` | `assertNoRawPii()` leak prevention guard | Throws before network egress | Verified via Vitest unit test suite |

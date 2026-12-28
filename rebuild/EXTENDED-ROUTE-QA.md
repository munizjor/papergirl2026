# Extended Houston route QA — isolated proposal
Baseline: original V46 (84bda459), 90 route seconds, 12 deliveries, 22 oaks, 21 lamps and 77 buildings. This branch does not deploy or modify that version.

| Metric | Extended route |
|---|---:|
| Normal pace distance | 13,500 world units / 150 route seconds |
| Marked delivery opportunities | 25 |
| Confirmed goal | 20 |
| Starting papers / bundles | 16 / 4 (three papers each) |
| SUV warnings / terminal | 5, 8, 13 / 20 |
| Railroad locations | 50 and 102 seconds (33.3% / 68%) |
| Landmarks | 8 |
| Buildings | 122 |
| Oaks incl. hazard trees | 44 |
| Streetlights | 35 |
| Hazards | 40 |

## Reproducible fixed-step runs
Deterministic seed 0.42; steering, throw, jump, pedal and bundle collection only, no collision overrides:
- Clean ordinary-paced run: 20/20, 3 lives, 125.42 route seconds / 132.97 elapsed seconds, 8 papers remaining. Train waits 4.68 and 2.83 seconds.
- Alternating pedal/coast: 20/20, 3 lives, 125.41 route seconds / 122.13 elapsed seconds. Both train waits measured independently.
- Deliberate missed-delivery run: 15/20, 3 lives, 150 route seconds / 157.55 elapsed seconds. Direct results, no terminal sequence.
- Late-goal run skips five early targets and completes with the 25th opportunity. The story still completes.
- Retry resets route state and local score; success and failure have no edition interstitial. Existing art and controls are retained.

96 automated tests passed; production TypeScript check and Vite build passed. Desktop 1024×640 and simulated mobile 390×844 Chromium: title/briefing, HUD, both rail stops, late route, timeout/result and retry checked with no page errors. Browser QA inspected controlled route positions; full gameplay runs were simulation-based. Physical phone playtesting is still recommended.

Changed files: index.html, README.md, EXTENDED-ROUTE-QA.md, src/extended-route.ts, src/sim.ts, src/main.ts, src/buildings.ts, src/railroad.ts, src/train.ts, src/opening.ts, src/run-config.ts and corresponding source regression tests.

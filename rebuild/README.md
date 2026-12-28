# Papergirl 2026 — Houston Morning Route

A browser-first vertical slice of the original community newspaper delivery game. The original root PHP/Canvas prototype is unchanged. This new game is isolated under `rebuild/` and is intentionally single-route, client-only, and offline-friendly after loading its static assets.

## Try locally

Use Node 22.12+ (tested with Node 24) and npm:

```sh
cd rebuild
npm ci
npm run dev -- --host 127.0.0.1
```

Open the local URL printed by Vite. `npm test` runs deterministic gameplay regression tests; `npm run build` runs TypeScript checking and produces static output in `dist/`. `npm run preview -- --host 127.0.0.1` previews the production build. No PHP, database, external font, or API is required. The game saves only a best score in localStorage. The build can be served by a static host; the isolated public preview is deployed separately from the legacy prototype.

## Play

- Arrow Left/Right or A/D: steer. Up/W: hold to pedal up to 135% pace; release to coast. Space: throw. J/Down: jump. P/Escape: pause. Enter: continue from the opening artwork, then press again to start. Touch: translucent retro D-pad (steer left/right, hold up to pedal) and round A (jump)/B (throw) over the full-height playfield, with independent simultaneous touches and a pause button. Expand fills the browser viewport and uses native fullscreen when supported; iPhone Safari may retain browser chrome. Portrait reveals more of the route ahead instead of stretching the art; the adaptive camera keeps the rider visible above the overlay. Wide landscape keeps a safe approach horizon without cropping the horizontal route. The timer freezes when the tab is hidden or loses focus.
- The extended Houston Morning Route contains: 150 seconds of normal-pace route distance (pedaling covers the route faster), 25 delivery opportunities, and a goal of 20 confirmed deliveries. Begin with 16 papers; four visible sidewalk bundles replenish three papers each. The first three targets have traffic on the opposite side. Ten setback homes require sidewalk access. Traffic includes crossing and curved merging maneuvers; both trains automatically stop the rider and freeze the countdown until the tracks clear. Crossings occur at 50 and 102 route seconds with distinct consists. The map retains eight Houston landmarks and includes 44 oaks, 35 streetlights and 122 buildings.
- Confirmed delivery counts 5, 8 and 13 trigger escalating fictional SUV warnings. At 20, the roadside stop and existing illustrated narrative play once; new entrances wait for clear rail/intersection approaches. The rider may still steer during the approach. Timeout or bike-down before 20 takes the rider directly to the cyan results screen, without the terminal story. Both success and failure offer Ride Again and Return to Title; there is no automatic next edition. Retry resets score, lives, papers, deliveries, crossings and story state; the 15 existing special encounters rotate between retries. The extended route has a separate local best score from the original endless-edition build.
- The extended route replaced endless editions with owner approval. Start with five hearts. After a surviving hit, one repair case appears in a clear visible sidewalk pocket after approximately seven active seconds (5–10 seconds when placement requires adjustment). Ride over it to restore one heart, up to five. The case appears at most once per attempt. Pause and railroad waits freeze the repair delay, and retry resets it. Floating hazard exclamation marks are removed; mailbox markers and physical railroad signs remain. A confirmed collision now spends one heart and one available paper, stops the bicycle at its world anchor, and shows the supplied fall, two-second down and get-up frames. The countdown continues while road position is held; approaching traffic keeps its independent motion, changes lanes around the bike when clear or waits when blocked. The dropped newspaper stays at its landing location without delivery credit. Pause freezes the sequence; a fatal hit shows the fall and down pose before results.

## Architecture

- **Phaser 3.90, TypeScript 5.9, Vite 7.2** (pinned lockfile).
- `src/extended-route.ts`: deterministic expanded route, landmarks, protected approaches, refill positions and milestones. `src/route.ts` retains the original authored data/asset helpers.
- `src/sim.ts`: framework-independent fixed-step game rules, explicitly testable without a browser.
- `src/main.ts`: Phaser scene, keyboard/touch input, camera, responsive UI, local scoring, presentation feedback.
- `public/art/`: original limited-palette sprite art created for this rebuild, reproducible through `tools/make_art.py` `tools/cat_art.py`, `tools/make_commercial_art.py`, and `tools/make_edition_art.py` (Python with Pillow). The Houston update adds optimized supplied artwork (nine rider poses, two rear-facing Houston lowriders, Astrodome, San Jacinto Monument, Space Center Houston-inspired landmark, title and two story stills), with a new non-colliding warning SUV. The source conversion utility is `tools/tito_art.py`. Supplied concept documents and uncompressed source images remain outside this repository. The original opt-in title jingle is synthesized locally in `src/title-audio.ts`; no third-party music or samples are used.

## Scope and limitations

A first playable route, not a full production game. No shared leaderboard (the legacy PHP file endpoint accepted arbitrary client scores and mutable local JSON, so it is not carried over), no additional cities, no remote account system, standard gamepad controls are supported. No service worker or installed-app cache is used. Mobile browser tests use real simulated touch input; physical iPhone Safari remains a playtest target. The next iteration should be guided by player testing and accessibility/compatibility review, not simply add content. Preserve original community-delivery theme while keeping the mechanics approachable.

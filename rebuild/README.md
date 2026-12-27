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
- The opening artwork has an opt-in original arcade jingle and a separate Morning Route briefing; the timer begins only when the player starts the route. Ride one authored route covering 90 seconds at normal cycling pace (pedaling covers the route faster) with twelve delivery opportunities and first three delivery stops with traffic on the opposite side. Enter the marked road lane for near subscribers; five deeper homes need a sidewalk delivery. Timing is deliberately generous. Cars move independently from the start and stay frequent throughout the route. Three cross-street intersections have cars crossing from both directions and making curved turns onto the main road; the vehicle sprite, collision bounds, and warnings use the actual world trajectory. Ride across the whole street, sidewalks, and lawns; sidewalks and grass slow the bike. Dense residential/commercial parcels include warehouses, strip malls, shops, apartments and supply buildings with sidewalk-adjacent inset obstacles. Buildings and solid yard props have ground-footprint collisions and rebound recovery. Dogs and cats briefly chase the rider then retreat. A correctly timed jump clears cars and bins; grounded or mistimed contact still costs a life. Steer around buildings, trees and mailboxes; outride pets. Collect bundles near the center.
- Edition 1 has a fictional story sequence: non-colliding SUV appearances after confirmed deliveries 3, 5 and 8 that approach, pace and drive offscreen while yielding for traffic. At delivery 10 or when the first route timer expires with lives remaining, two SUVs approach to form a scripted stop. The rider remains playable during the approach; controls and route time freeze only when the formation stops and during the two illustrated scenes. Opt-in sound features a gentle original arcade route loop, a tense approach theme, and a melancholy cutscene theme. Afterward, the edition break resumes the arcade loop with remaining lives and cumulative score. Players who survive the first route see the story even with zero deliveries; losing all lives still ends the run. Later editions retain the twelve-stop arcade format. Eight deliveries earns bronze, ten earns gold in the story edition; later editions use bronze at eight, silver at ten and gold at twelve. A miss costs a paper if thrown early, but does not cost a life or time. Survive to the end of an edition and a 2.5-second break automatically starts the next edition, carrying lives, cumulative score and delivered count, with papers refilled. A run ends only when all three lives are spent. Each edition has one unique, telegraphed surprise: silver gullwing, train (on a visible railroad track with a four-second advance sign), semi, UFO, birds, plane, helicopter, bus, tractor, ambulance, motorcycle, parade float, street sweeper, balloon and delivery van. The first 15 editions follow this order; every subsequent 15-edition cycle is shuffled without an immediate repeat at the boundary. The route is reused; the special encounter changes.

## Architecture

- **Phaser 3.90, TypeScript 5.9, Vite 7.2** (pinned lockfile).
- `src/route.ts`: deterministic authored data for Houston. Add future locations as separate route data after acceptance.
- `src/sim.ts`: framework-independent fixed-step game rules, explicitly testable without a browser.
- `src/main.ts`: Phaser scene, keyboard/touch input, camera, responsive UI, local scoring, presentation feedback.
- `public/art/`: original limited-palette sprite art created for this rebuild, reproducible through `tools/make_art.py` `tools/cat_art.py`, `tools/make_commercial_art.py`, and `tools/make_edition_art.py` (Python with Pillow). The Houston update adds optimized supplied artwork (nine rider poses, two rear-facing Houston lowriders, Astrodome, San Jacinto Monument, Space Center Houston-inspired landmark, title and two story stills), with a new non-colliding warning SUV. The source conversion utility is `tools/tito_art.py`. Supplied concept documents and uncompressed source images remain outside this repository. The original opt-in title jingle is synthesized locally in `src/title-audio.ts`; no third-party music or samples are used.

## Scope and limitations

A first playable route, not a full production game. No shared leaderboard (the legacy PHP file endpoint accepted arbitrary client scores and mutable local JSON, so it is not carried over), no additional cities, no remote account system, no gamepad mapping yet. No service worker or installed-app cache is used. Mobile browser tests use real simulated touch input; physical iPhone Safari remains a playtest target. The next iteration should be guided by player testing and accessibility/compatibility review, not simply add content. Preserve original community-delivery theme while keeping the mechanics approachable.

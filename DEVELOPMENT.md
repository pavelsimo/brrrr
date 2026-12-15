# BRRRR desktop preview

Use Node 26. The Vite base URL is `/brrrr/`.

```sh
npm ci
npm test
npm run build
npx playwright install chromium firefox
npm run smoke
GPU=1 REPLAY=1 npm run smoke
BROWSER=firefox npm run smoke
npm run preview
```

Set `GPU=1` on an accelerated Linux desktop with OpenGL. Without that flag Chromium uses software rendering. `REPLAY=1` adds thirteen route demonstrations, SM switching, reload checks, two- and three-block records, course bests and a rematch to the production smoke test. `CAPTURE=1` saves canvas samples under `test-results/`. Run `node tests/perf.mjs` for frame timing on an accelerated desktop.

## Runtime

- [levels.ts](src/levels.ts) and [expansion.ts](src/expansion.ts) define all nine layouts and encounters. [course.ts](src/course.ts) provides surface helpers and Hopper's routes. Positive Z means forward, so Three.js negates Z. [board.ts](src/board.ts) and [stages.ts](src/stages.ts) build platform and scenery meshes. [view.ts](src/view.ts) loads the original study assets, caches stages and renders the formation. [actors.ts](src/actors.ts) draws 08, bots and pickups.
- [encounters.ts](src/encounters.ts) handles patrols, stomps, capture and rescue, and five timed powers. [hazards.ts](src/hazards.ts) handles paired locks, cyclic heat, pulsing beams and sliding blocks. [hardware.ts](src/hardware.ts) builds the docks, route markers, streams, hazards, matrix display and animated turbines. Each pickup is single use per run. A new pickup replaces the current effect.
- [sim.ts](src/sim.ts) runs at 120 Hz. The group spreads at 12 units per second and gathers at 6.2. A formation change takes 27 ticks. Each follower is tested for lateral clearance at the leader's landing line and at gates. Row depth is visual. The rail gathers the team automatically. Jump buffering and coyote time last 14 and 12 ticks respectively.
- Rubin connects rectangular decks with `railLinks`. Each entry names the departure deck, the arrival deck and a signed bend. A negative bend turns left first. [course.ts](src/course.ts) samples the curve by distance for the rider, followers, rings and [twin pipes](src/rail-view.ts). Climbs run at 16 units per second and drops at 20. The `drop` section in [kernel.ts](src/kernel.ts) adds the final descent. [Rail tests](tests/rails.test.ts) cover both directions, jumping off and recovery.
- [slides.ts](src/slides.ts) supplies the same curved cross sections to collision detection and the meshes in [skyways.ts](src/skyways.ts). Slides accelerate toward 16 units per second, or 10 while braking. The last six units are flat. Leaving a side gives three ticks of jump grace. Moving platforms carry riders by their change in position each tick. Shrinking platforms check support against the new edges.
- [tunnel.ts](src/tunnel.ts) inserts an NVLink section at a wide checkpoint, shifting the rest of the layout forward. The direction list names each safe opening. Travel advances at 24 units per second along Z. The ship follows the centerline automatically, with steering relative to that path. [tunnel-view.ts](src/tunnel-view.ts) uses the same centerline for the housing, electrical barriers and camera. Reduced motion freezes the arcs. The student uses a separate observation bucket while flying. Run `node --test tests/tunnel.test.ts` to check flight, collisions and checkpoint handoffs.
- [power.ts](src/power.ts) animates the circuit traces, capacitor arcs and meter banks. The display clock advances at the starting line, pauses in menus and freezes with Reduced motion. Lane count controls the animation speed. Launch, ring and dock events send waves along the course without changing simulation ticks.
- [frame.ts](src/frame.ts) paints the pixel-art skyline behind the finish.

## Targets and gliders

[Breakers](src/breakers.ts) attaches one-shot targets to the terrain, slides and moving lifts. [Glide](src/glide.ts) defines the launch pads, bank and fold patterns, roll timing and landing checkpoints. Both systems use the normal 120 Hz inputs and the same simulation for players and students. [Glide tests](tests/glide.test.ts) exercise every pad and replay a full Hopper flight with both 07 and 08.

## Second half and bosses

[kernel.ts](src/kernel.ts) extends each layout after an NVLink section has been inserted. The original port becomes the dispatch checkpoint. Each section adds 48 units and a checkpoint. Masked lanes are dimmed in the formation and on the HUD. The two halves of the purple track model serial execution of the even and odd branches.

[boss.ts](src/boss.ts) runs one fight per block. The nine fights use different collision and timing rules. [boss-view.ts](src/boss-view.ts) reads the same trajectories and attack phases as the simulation to animate the Blender parts, moving targets and danger zones. [dome.ts](src/dome.ts) renders the arena and the final reduction from 32 partial sums to one. The reduction preserves the number of lanes delivered. [Kernel tests](tests/kernel.test.ts) exercise the forks, dome lock, each boss and the reduction.

Boss practice starts a fresh solo block at the dome entrance. It bypasses route recording, teammate playback and score submission. The [browser test](tests/browser.mjs) compares local storage before and after a practice clear.

[Counterplay](src/counterplay.ts) schedules dome volleys. The simulation, cues and renderer share the same tested footprint and contact tick. A fresh Gather press opens a 27-tick window. [Counterstrike](src/counterstrike.ts) traces a distant hit back to the guardian. The objective registers at `lastHit` and the visor reacts when `contactAge` reaches zero. Keep the health display, strike sound and reduction synchronized with contact.

Rubin’s Helix is built in [boss-view.ts](src/boss-view.ts). For the other eight bosses, the Blender scene contains one root per course with Head, Left and Right groups for the live animations. Export the scene as GLB with modifiers applied, cameras and lights excluded and animations disabled. Compress with glTF Transform Meshopt. Keep the root and group names intact.

## Editing a course flythrough

Edit `flythrough` beside the course layout in [levels.ts](src/levels.ts) or [expansion.ts](src/expansion.ts). Set `seconds` for the base shot. An NVLink section adds two seconds. [Flythrough](src/flythrough.ts) opens on the dispatch checkpoint near the middle of the course and ends at the gameplay camera. List `via` waypoints in order from dispatch toward the start.

```ts
flythrough: {
  seconds: 6,
  via: [
    { at: 'merge', side: -4, height: 11 },
    { at: 'bank', back: 18 },
  ],
},
```

`at` accepts a terrain or lift ID, resolved at tick zero, or a point in course coordinates. The camera looks toward that landmark from `side` units to the right, `height` above and `back` behind it. Defaults are 0, 9 and 15. Kepler and Turing generate both the bend and exit shots from each slide. Select the course with 1–9 to check framing and clearance after edits.

The camera follows a spline with eased starts and stops. A separate preview animates the lifts and patrols while the race, recording and training clocks stay idle. Run `node --test tests/flythrough.test.ts` to check every path and handoff.

## Medals and ghost splits

[Chain](src/chain.ts) reads the complete event list after each simulation tick. A loss on the landing tick takes priority over a new link. [Medal tests](tests/medals.test.ts) replay all nine courses against the targets in [medals.ts](src/medals.ts). Each course saves its fastest time, full delivery and best chain independently from the throughput record. Boss practice skips those writes.

[Splits](src/splits.ts) compares both runs at the same 15 Hz sample points. It records the first crossing of each tenth of the course so retries and different routes stay comparable. [Race audio](src/race-audio.ts) reads the interpolated frame’s game state. Keep its stereo pass timing in sync with [freight.ts](src/freight.ts) when changing train speeds.

## Local training and saves

Run `node tests/student-perf.mjs` to benchmark one recorded route per course. It reports the median of five runs after a warmup. The columns measure total decision time over a race, full lesson validation including both simulations, and teammate setup on a retry with an unchanged lesson. Validation includes decision time.

[student.ts](src/student.ts) builds a nearest-neighbor imitation policy per course. A demonstration stores runs of identical controls, including stick values, camera yaw and buttons. A private simulation reconstructs observations and actions up to the last checkpoint or finish. At each tick the student chooses the closest example for its current support or airborne state. Features include position, velocity, formation, jump state, nearby lifts and enemies, attack phase and held charges. The student's own physics determine the outcome. Its fallback on unseen surfaces is to run forward.

Training runs when the player finishes, restarts or changes course. Validation uses a fresh student, allows five extra seconds and ends after twelve seconds without forward progress on the track or ninety seconds inside a dome. Recording and validation are bounded at four minutes per run. Pauses and mistakes can change the student's timing or leave it stuck. Keep the best overall demonstration per course, ranked by progress until a clear, then by lanes per second. Retain the best clear for each SM separately. Improved models increment that course's version. Until a route passes validation, 08 can switch into observation mode. A validated finisher races independently.

[save.ts](src/save.ts) writes the best demonstration and validation result to `brrrr.student.<course>`. No server or model download is involved. The optional personal ghost separately stores elapsed ticks, lane count and quantized positions at 15 Hz. Ghosts use `brrrr.warp.best.<course>`. All record, plan and lesson keys use `<level>.dome2` for the course ID. Previous layouts retain their own storage keys. Settings live in `brrrr.warp.settings`. Old practice, campaign and settings keys remain untouched. Unavailable storage falls back to in-memory records.

## Grid scoring

[grid.ts](src/grid.ts) tracks the first dock of each runner. The competitors use independent simulations. Docking a second block within 180 ticks on the same SM adds the remaining ticks to that block’s delivery. A simultaneous arrival favors 07. The penalty affects grid scoring only. After 07 crosses the gate, any trailing trained runners finish in accelerated simulation. Only a complete team records a grid time. Team time is the maximum of individual finish ticks plus individual delays. Ties favor more delivered lanes.

Each successful path has a `brrrr.student.<course>.<sm>` key. Legacy demonstrations without a route are re-evaluated. The selected path uses `brrrr.plan.<course>`. Blackwell assigns a different validated route to 09 when two or more paths exist. Records use `brrrr.fastest.<course>`, `brrrr.grid.<course>` and `brrrr.grid.blackwell.dome2.trio`. [Grid tests](tests/grid.test.ts) exercise scoring, independent models, special jumps and hazards.

## Reference runs

The [input logs](tests/routes.ts) play from spawn without injecting game state. Each delivers 32 lanes. These are examples for regression testing, not records.

| Course or opening | Time | Lanes/s |
| --- | ---: | ---: |
| PCIe Rail | 45.992 s | 0.70 |
| HBM Stack | 45.725 s | 0.70 |
| L2 Bypass | 42.183 s | 0.76 |
| Volta | 55.500 s | 0.58 |
| Ampere | 35.225 s | 0.91 |
| Blackwell left | 43.883 s | 0.73 |
| Blackwell right | 43.917 s | 0.73 |
| Blackwell center | 43.975 s | 0.73 |
| Kepler | 48.650 s | 0.66 |
| Maxwell | 73.350 s | 0.44 |
| Pascal | 64.608 s | 0.50 |
| Turing | 97.733 s | 0.33 |
| Rubin | 43.650 s | 0.73 |

## Asset inventory

| Runtime files | Source and terms |
| --- | --- |
| `public/guardians.glb` | Eight original bosses modeled with Baku and Blender 5.3 in [Guardians.blend](art/Guardians.blend). |
| `public/lane.glb` | Original Lane 07 model. The editable scene is [Lane-07.blend](art/Lane-07.blend). The client normalizes orientation and foot height. |
| `public/hopper.glb` | Selected objects from [Experts.blend](art/Experts.blend), exported using Baku and Blender 5.3 and compressed with glTF Transform Meshopt. Includes the original towers, rail, speakers, spring, record, skyline and board components. |
| `public/previews/*.webp` | Course camera views and transparent portraits rendered from the game’s Three.js scenes and character assets. |
| Additional stages, bots and pickups | Procedural Three.js geometry built in this project. |
| `public/music/*.ogg` | Nine course themes and one shared boss theme, each a 24-bar stereo loop. [score.py](art/score.py) contains the compositions and synthesizer. |
| Audio and sunrise | Synthesized effects and procedural pixel art. |
| Fonts | Space Grotesk and Barlow Condensed from Fontsource, SIL Open Font License 1.1. |
| Renderer and decoder | Three.js and meshoptimizer under MIT. Dependency and font notices ship in `public/licenses/`. |

With music enabled, the game loads the selected course’s loop and the shared [boss theme](public/music/boss.ogg). Entering the dome switches to the boss theme until the dome clears. Boss practice starts on that theme. Both loops use the same Web Audio master gain as the effects.

To render a track again, run `python art/score.py boss` or substitute a course name for `boss`. Install NumPy, SciPy and FFmpeg with libvorbis first. Omit the track name to render all ten.

The game loads the GLBs directly. The Blender scenes and music generator in `art/` are editable sources. CI needs only the exported assets in `public/` to build the game.

## Trailer

[The First Warp](docs/trailer.mp4) opens with a 15-second short made with Baku and Blender 5.3. [Arrival.blend](art/Arrival.blend) contains the animated 07 model, three companions and the Hopper landing scene. The five shots start at frames 1, 106, 196, 301 and 406. Render frames 1–450 at 30 fps in Cycles. The captions, music and sound effects were added in the edit.

The gameplay uses [recorded inputs](tests/routes.ts) from all nine courses at 60 fps with the HUD hidden. The lane counter follows the simulation across cuts from Hopper to Rubin and back. The edit switches from [Hopper’s theme](public/music/hopper.ogg) to the [boss theme](public/music/boss.ogg) for the fights. The 96-lane finish uses Blackwell’s `core` route for 07 and teammates trained on `blackwell` and `right`.

Keep the [README loop](docs/trailer.gif), 46-second video and [poster](docs/trailer.webp) in `docs/` so Vite leaves them out of the game build.

## Distribution

The supplied models have no separate redistribution grant in this workspace. Confirm permission before publishing the game or footage. The [Pages workflow](.github/workflows/pages.yml) deploys successful builds from `main`.

The earlier music prototype and concept artwork remain in Git history at `f057657`.

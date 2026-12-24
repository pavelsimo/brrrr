# BRRRR desktop preview

Use Node 26. The Vite base URL is `/brrrr/`.

```sh
npm ci
npm test
npm run build
npx playwright install chromium firefox
npm run smoke
node tests/touch.mjs
GPU=1 REPLAY=1 npm run smoke
BROWSER=firefox npm run smoke
npm run preview
```

Set `GPU=1` on an accelerated Linux desktop with OpenGL. Without that flag Chromium uses software rendering. `REPLAY=1` adds sixteen route demonstrations, SM switching, reload checks, two- and three-block records, course bests and a rematch to the production smoke test. `CAPTURE=1` saves canvas samples under `test-results/`. Run `node tests/perf.mjs` for frame timing on an accelerated desktop.

The [touch test](tests/touch.mjs) sends simultaneous Chromium touch contacts and checks course selection.

## Runtime

[Landing physics](src/landing.ts) and the held-input preview share a fixed step. A descending shell can catch a rim within 0.4 units. The preview follows moving surfaces, steering, Gather, Warp Shuffle and power pickups for up to two seconds. It recalculates after enemy, lock and heat interactions. [Ballot tests](tests/ballot.test.ts) check the 32-bit mask of exposed lanes before shared memory rescues. [Shuffle tests](tests/shuffle.test.ts) cover lateral travel and eligibility.

[Peer copy tests](tests/peer-copy.test.ts) cover optional boosts in NVLink tunnels.

- [levels.ts](src/levels.ts), [expansion.ts](src/expansion.ts) and [generations.ts](src/generations.ts) define all twelve layouts and encounters. [course.ts](src/course.ts) provides surface helpers and Hopper's routes. Positive Z means forward, so Three.js negates Z. [board.ts](src/board.ts) and [stages.ts](src/stages.ts) build platform and scenery meshes. [view.ts](src/view.ts) loads the original study assets, caches stages and renders the formation. [actors.ts](src/actors.ts) draws 08, bots and pickups.
- [encounters.ts](src/encounters.ts) handles patrols, stomps, capture and rescue, and automatic targeting. Sweep 07 against each moving shell between ticks. Guided moves pass the previous position to `Game.after` for the same patrol checks without ordinary deck hazards. [pickups.ts](src/pickups.ts) defines the four powers, their durations and HUD text. [hazards.ts](src/hazards.ts) handles paired locks, cyclic heat, pulsing beams and sliding blocks. [hardware.ts](src/hardware.ts) builds the docks, route markers, streams, hazards, matrix display and animated turbines. Each pickup is single use per run. A new pickup replaces the current effect.
- [sim.ts](src/sim.ts) runs at 120 Hz. Base speed is 12.2 units per second in either formation. Rings and clean landings build momentum. Braking is a separate input for ground movement, jumps and slides. Warp Shield cools the pack even while gathered. [Coherence](src/coherence.ts) drains over five seconds. Releasing Gather after 0.75 seconds triggers Warp Pop. Overheating forces the pack to spread for 0.65 seconds. The input layer toggles Gather and recordings store its active state each tick. A full formation change takes 18 ticks. Each follower is tested for lateral clearance at the leader's landing line and at gates. Row depth is visual. The rail gathers the team automatically. Hopper climbs at 14 units per second and banks at 19. The motor pitch follows `Game.railSpeed`. Jump buffering and coyote time last 14 and 12 ticks respectively.
- [Formation jumps](src/pulse.ts) use a deck ID and an optional destination per formation. On a two-way launch, keep the destinations at the same Z. Switching before halfway eases the original arc toward the other landing. [Pulse art](src/pulse-view.ts) samples the same curve as the simulation. [Course tests](tests/generations.test.ts) exercise both formations, alternate paths, chord rewards and boss counters.
- Rubin connects rectangular decks with `railLinks`. Each entry names the departure deck, the arrival deck and a signed bend. A negative bend turns left first. [course.ts](src/course.ts) samples the curve by distance for the rider, followers, rings and [twin pipes](src/rail-view.ts). Climbs run at 16 units per second and drops at 20. The `drop` section in [kernel.ts](src/kernel.ts) adds the final descent. [Rail tests](tests/rails.test.ts) cover both directions, jumping off and recovery.
- [slides.ts](src/slides.ts) supplies the same curved cross sections to collision detection and the meshes in [skyways.ts](src/skyways.ts). Slides accelerate toward 16 units per second, or 10 while braking. The last six units are flat. Leaving a side gives three ticks of jump grace. Moving platforms carry riders by their change in position each tick. Shrinking platforms check support against the new edges.
- [tunnel.ts](src/tunnel.ts) inserts a tunnel at a wide checkpoint. [levels.ts](src/levels.ts) defines each bend, gold packet and safe opening. NVLink starts at 24 units per second along Z. Blackwell’s InfiniBand starts at 30 and moves the gold target into the wall for a steering-only boost. The HUD, gate trim and collision tests share `passage` for side gates, round ports and express ports. Steering stays relative to the centerline. [tunnel-view.ts](src/tunnel-view.ts) and the [chase camera](src/motion-camera.ts) sample the same path. Turing rotates the housing one octagon face between gates, keeping steering screen-relative. Reduced motion freezes the lights and arcs and disables camera roll and zoom. [save.ts](src/save.ts) adjusts older ghost positions on load. Run `node --test tests/tunnel.test.ts` to check flight, camera clearance, collisions and checkpoint handoffs.
- [power.ts](src/power.ts) animates the circuit traces, capacitor arcs and meter banks. The display clock advances at the starting line, pauses in menus and freezes with Reduced motion. Thread count controls the animation speed. Launch, ring and dock events send waves along the course without changing simulation ticks.
- [frame.ts](src/frame.ts) paints the pixel-art skyline behind the finish.

## Losing and rescuing threads

Every hit goes through `lose` in [sim.ts](src/sim.ts). It never takes 07 and hands the rest to [rescue.ts](src/rescue.ts), which drops them on a deck ahead, at least 2.2 units off the running line. `landingCap`, `fallCost` and the six-second timer live there. Collectors hold their catch until a smash frees it or a collision spills it. Threads lost to coherence or inside a tunnel are gone. A ring revives one lost thread, while `wake` from gates and bugs revives its full amount. Run `node --test tests/rescue.test.ts` after changing a course to check that bundles land on solid ground.

## Matrix floors

[Matrix floors](src/matrix.ts) multiply a 7 × 4 matrix by a 4 × 7 matrix. The border shows the rows of the first and the columns of the second. [Matrix art](src/matrix-view.ts) caches a texture for each pattern and reads the current run’s hits, so a retry can reuse the stage. Contact resolves after the formation check. A +4 fills shared memory for subsequent landings. [Matrix tests](tests/matrix.test.ts) verify the products, border, contact and reward limits.

## Targets and gliders

[Breakers](src/breakers.ts) attaches one-shot targets to the terrain, slides and moving lifts. [Glide](src/glide.ts) defines the launch pads, bank and fold patterns, roll timing and landing checkpoints. Both systems use the normal 120 Hz inputs and the same simulation for players and students. [Glide tests](tests/glide.test.ts) exercise every pad and replay a full Hopper flight with both 07 and 08.

[Warp Split](src/warp-split.ts) runs above Hopper’s fork from dispatch to join0. Both formations use the same steering input and separate according to Gather. The gates in [split-view.ts](src/split-view.ts) use the simulation’s spacing. [Thread tests](tests/threads.test.ts) exercise the route with 07 and 08, missed pairs, Thread Block and the Perfect Gather checks.

Perfect Gather compares the wide formation with the landing surface after resolving hazards. The event triggers sound, lighting and the run tally without changing movement or throughput. The existing `lanes` fields and asset names remain compatible with saved runs and models. Lesson layout 21 replays saved inputs with the current movement rules before a teammate can race. Blackwell stores runs under `.fabric1` so records for the shorter `.dome2` layout remain intact.

On Hopper, jumping right from the turntable or forward from an HBM pad guides the pilot toward the next landing. The simulation and landing marker both use `steerAir` in [sim.ts](src/sim.ts). Reversing direction or shuffling cancels the assist. [Route tests](tests/game.test.ts) cover jump timing, braking and Gather.

## Second half and bosses

Live games enable `bossIntro` for a one-second GPU power-up at the top of the lift. The dome music and entrance animation start on docking. Only `boss.introAge` advances during the reveal. The race clock, recording and teammates wait until the first combat tick, so existing input logs and medal times stay valid. Reduced motion keeps the same countdown with a fixed camera.

[kernel.ts](src/kernel.ts) extends each layout after any tunnel has been inserted. The original port becomes the dispatch checkpoint. Each section adds 48 units and a checkpoint.

[acts.ts](src/acts.ts) adds two set pieces before the last section and two after it. Edit the `acts` table to change a course's order, difficulty tier, mirroring or enemies. [machinery.ts](src/machinery.ts) defines the four working decks as pure functions of the tick, so the landing forecast can ask whether a deck will be solid on arrival. [foes.ts](src/foes.ts) runs the six enemies, their packets and the Sync Barriers. [chase.ts](src/chase.ts) runs the Memory Wall. [threats.ts](src/threats.ts), [deck-machines.ts](src/deck-machines.ts) and [arena-floor.ts](src/arena-floor.ts) draw them. [briefing.ts](src/briefing.ts) names each new threat in the HUD.

A boss fight has three acts. `boss.act` is 1 for the signature fight, 2 for the games in [panic.ts](src/panic.ts) and 3 for Overdrive. `boss.damage` counts progress across all three. Set `boss.staged = false` in a test to run the signature fight alone. [Act tests](tests/acts.test.ts) cover every enemy and deck, and check that each floor pattern leaves safe ground nearby.

[Overclock](src/overclock.ts) handles the purple branch from the entry collider at `mask0` to the landing at `join1`. The [halfpipe mesh](src/overclock-view.ts) samples the same centerline, floor and four boost strips that drive movement. Steering and jumps work at 120 Hz. Each strip pays once per run, even after recovery. [Overclock tests](tests/overclock.test.ts) cover all twelve courses, wall jumps, recovery and the Hopper transfer.

[boss.ts](src/boss.ts) runs one fight per block. The twelve fights use different collision and timing rules. [boss-view.ts](src/boss-view.ts) reads the same trajectories and attack phases as the simulation to animate the Blender parts, moving targets and danger zones. [dome.ts](src/dome.ts) renders the arena and the final reduction from 32 partial sums to one. The reduction preserves the number of threads delivered. [Kernel tests](tests/kernel.test.ts) exercise the forks, dome lock, each boss and the reduction.

[Counterplay](src/counterplay.ts) schedules dome volleys. The simulation, cues and renderer share the same tested footprint and contact tick. A fresh Gather press opens a 27-tick window. An amber rally cue extends it to 40 ticks and an imminent flywheel extends it to 48. If nothing lands in it, `whiffTicks` locks the next press for 48 ticks. [Counterstrike](src/counterstrike.ts) traces a distant hit back to the guardian. The objective registers at `lastHit` and the visor reacts when `contactAge` reaches zero. Keep the health display, strike sound and reduction synchronized with contact.

Rubin’s Helix is built in [boss-view.ts](src/boss-view.ts). [pulse-view.ts](src/pulse-view.ts) builds Short Circuit, Discord and Mirage. For the other eight bosses, the Blender scene contains one root per course with Head, Left and Right groups for the live animations. Export the scene as GLB with modifiers applied, cameras and lights excluded and animations disabled. Compress with glTF Transform Meshopt. Keep the root and group names intact.

## Editing a course flythrough

Edit `flythrough` beside the course layout in [levels.ts](src/levels.ts), [expansion.ts](src/expansion.ts) or [generations.ts](src/generations.ts). Set `seconds` for the base shot. A tunnel adds two seconds. [Flythrough](src/flythrough.ts) opens on the dispatch checkpoint near the middle of the course and ends at the gameplay camera. List `via` waypoints in order from dispatch toward the start.

```ts
flythrough: {
  seconds: 6,
  via: [
    { at: 'merge', side: -4, height: 11 },
    { at: 'bank', back: 18 },
  ],
},
```

`at` accepts a terrain or lift ID, resolved at tick zero, or a point in course coordinates. The camera looks toward that landmark from `side` units to the right, `height` above and `back` behind it. Defaults are 0, 9 and 15. Kepler and Turing generate both the bend and exit shots from each slide. Select the course with 1–9, 0, − or = to check framing and clearance after edits.

The camera follows a spline with eased starts and stops. A separate preview animates the lifts and patrols while the race, recording and training clocks stay idle. Run `node --test tests/flythrough.test.ts` to check every path and handoff.

## Medals and ghost splits

[Chain](src/chain.ts) reads the complete event list after each simulation tick. A loss on the landing tick takes priority over a new link. [Act tests](tests/acts.test.ts) replay a clear of all twelve courses and check it beats the gold time in [medals.ts](src/medals.ts). Each course saves its fastest time, full delivery and best chain independently from the throughput record.

[Splits](src/splits.ts) compares both runs at the same 15 Hz sample points. It records the first crossing of each tenth of the course so retries and different routes stay comparable. [Race audio](src/race-audio.ts) reads the interpolated frame’s game state. Keep its stereo pass timing in sync with [freight.ts](src/freight.ts) when changing train speeds.

## Local training and saves

Run `node tests/student-perf.mjs` to benchmark one recorded route per course. It reports the median of five runs after a warmup. The columns measure total decision time over a race, full lesson validation including both simulations, and teammate setup on a retry with an unchanged lesson. Validation includes decision time.

[student.ts](src/student.ts) builds a nearest-neighbor imitation policy per course. A demonstration stores runs of identical controls, including stick values, camera yaw and buttons. A private simulation reconstructs observations and actions up to the last checkpoint or finish. At each tick the student chooses the closest example for its current support or airborne state. Features include position, velocity, formation, jump state, nearby lifts and enemies, attack phase and held charges. The student's own physics determine the outcome. Its fallback on unseen surfaces is to run forward.

Training runs when the player finishes, restarts or changes course. Validation uses a fresh student, allows five extra seconds and ends after 20 seconds without forward progress on the track or 150 seconds inside a dome. Recording and validation are bounded at seven minutes per run. Pauses and mistakes can change the student's timing or leave it stuck. Keep the best overall demonstration per course, ranked by progress until a clear, then by threads per second. Retain the best clear for each SM separately. Improved models increment that course's version. Until a route passes validation, 08 can switch into observation mode. A validated finisher races independently.

[save.ts](src/save.ts) writes the best demonstration and validation result to `brrrr.student.<course>`. No server or model download is involved. The optional personal ghost separately stores elapsed ticks, thread count and quantized positions at 15 Hz. Ghosts use `brrrr.warp.best.<course>`. All record, plan and lesson keys use `<level>.dome2` for the course ID. Previous layouts retain their own storage keys. Settings live in `brrrr.warp.settings`. Old practice, campaign and settings keys remain untouched. Unavailable storage falls back to in-memory records.

## Grid scoring

[grid.ts](src/grid.ts) tracks the first dock of each runner. The competitors use independent simulations. Docking a second block within 180 ticks on the same SM adds the remaining ticks to that block’s delivery. A simultaneous arrival favors 07. The penalty affects grid scoring only. After 07 crosses the gate, any trailing trained runners finish in accelerated simulation. Only a complete team records a grid time. Team time is the maximum of individual finish ticks plus individual delays. Ties favor more delivered threads.

Each successful path has a `brrrr.student.<course>.<sm>` key. Legacy demonstrations without a route are re-evaluated. The selected path uses `brrrr.plan.<course>`. Blackwell assigns a different validated route to 09 when two or more paths exist. Records use `brrrr.fastest.<course>`, `brrrr.grid.<course>` and `brrrr.grid.blackwell.dome2.trio`. [Grid tests](tests/grid.test.ts) exercise scoring, independent models, special jumps and hazards.

## Reference runs

Run `node --test tests/{arena,acts,counterplay,flywheel,kernel,training,*fairness}.test.ts` in Bash to check boss timing, camera framing, recovery after missed inputs, and complete runs with 07 and 08.

[clears.json](tests/pilot/clears.json) holds one full clear per course, using ordinary controls from spawn. These combine [autopilot](tests/pilot/pilot.ts) runs and scripted responses to boss cues. They prove each course can be finished. They aren't records. After changing a course, an enemy or a boss, record them again:

```sh
node tests/pilot/record.ts tesla pascal
```

Leave out the names to record all twelve. Set `SEEDS=1,2,3` for other attempts.

| Course | Time | Threads |
| --- | ---: | ---: |
| Tesla | 76.300 s | 32 |
| Hopper | 66.625 s | 32 |
| Volta | 76.625 s | 26 |
| Ampere | 91.050 s | 32 |
| Kepler | 62.158 s | 32 |
| Rubin | 86.775 s | 32 |
| Fermi | 77.733 s | 4 |
| Maxwell | 88.658 s | 23 |
| Pascal | 111.742 s | 25 |
| Turing | 110.850 s | 32 |
| Blackwell | 98.175 s | 19 |
| Ada Lovelace | 80.058 s | 31 |

The older [input logs](tests/routes.ts) predate the current layouts. Several tests that replay them still fail.

## Asset inventory

| Runtime files | Source and terms |
| --- | --- |
| `public/shop.glb`, `public/shop/*.png` | Four crystal cuts and four robot accessories modeled and rendered with Baku and Blender 5.3 in [Shop.blend](art/Shop.blend). The game uses mesh names, local origins and face colors baked into vertex colors. |
| `public/guardians.glb` | Eight original bosses modeled with Baku and Blender 5.3 in [Guardians.blend](art/Guardians.blend). |
| `public/enemies.glb` | Six enemies modeled with Baku and Blender 5.3 in [Malware.blend](art/Malware.blend). |
| `public/lane.glb` | Thread 07 model. The editable scene is [Lane-07.blend](art/Lane-07.blend). The client normalizes orientation and foot height. |
| `public/hopper.glb` | Selected objects from [Experts.blend](art/Experts.blend), exported using Baku and Blender 5.3 and compressed with glTF Transform Meshopt. Includes the original towers, rail, speakers, spring, record, skyline and board components. |
| `public/previews/*.webp` | Course camera views and transparent portraits rendered from the game’s Three.js scenes and character assets. |
| Additional stages, bots and pickups | Procedural Three.js geometry built in this project. |
| `public/music/*.ogg` | Twelve course themes and one shared boss theme, each a 24-bar stereo loop. [score.py](art/score.py) contains the compositions and synthesizer. |
| Audio and sunrise | Synthesized effects and procedural pixel art. |
| Fonts | Space Grotesk and Barlow Condensed from Fontsource, SIL Open Font License 1.1. |
| Renderer and decoder | Three.js and meshoptimizer under MIT. Dependency and font notices ship in `public/licenses/`. |

With music enabled, the game loads the selected course’s loop and the shared [boss theme](public/music/boss.ogg). Entering the dome switches to the boss theme until the dome clears. Both loops use the same Web Audio master gain as the effects.

To render a track again, run `python art/score.py boss` or substitute a course name for `boss`. Install NumPy, SciPy and FFmpeg with libvorbis first. Omit the track name to render all thirteen.

The game loads the GLBs directly. The Blender scenes and music generator in `art/` are editable sources. CI needs only the exported assets in `public/` to build the game.

## Trailer

[Full Warp](docs/trailer.mp4) opens with a 15-second short made with Baku and Blender 5.3. [Arrival.blend](art/Arrival.blend) contains the animated 07 model, three companions and the Hopper landing scene. The five shots start at frames 1, 106, 196, 301 and 406. Render frames 1–450 at 30 fps in Cycles. The captions, music and sound effects were added in the edit.

The gameplay uses [recorded inputs](tests/routes.ts) from the original nine courses at 60 fps with the HUD hidden. The cut includes two Perfect Gathers, [Warp Split](tests/split-route.ts), a glider roll, Tensor Core, Warp Shield and Megacore. The thread counter follows the simulation across cuts from Hopper to Rubin and back. The edit switches from [Hopper’s theme](public/music/hopper.ogg) to the [boss theme](public/music/boss.ogg) for the fights. The 96-thread finish uses Blackwell’s `core` route for 07 and teammates trained on `blackwell` and `right`.

Keep the [README loop](docs/trailer.gif), 54-second video and [poster](docs/trailer.webp) in `docs/` so Vite leaves them out of the game build.

## Distribution

The supplied models have no separate redistribution grant in this workspace. Confirm permission before publishing the game or footage. The [Pages workflow](.github/workflows/pages.yml) deploys successful builds from `main`.

The earlier music prototype and concept artwork remain in Git history at `f057657`.

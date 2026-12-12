# Train Lane 08 · Desktop preview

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

Set `GPU=1` on an accelerated Linux desktop with OpenGL. Without that flag Chromium uses software rendering. `REPLAY=1` adds six reference runs, reload checks, graduation and a rematch to the production smoke test. `CAPTURE=1` saves canvas samples under `test-results/`. Run `node tests/perf.mjs` for frame timing on an accelerated desktop.

## Runtime

- [levels.ts](src/levels.ts) defines all four layouts and encounters. [course.ts](src/course.ts) provides surface helpers and Hopper's routes. Positive Z means forward, so Three.js negates Z. [board.ts](src/board.ts) and [stages.ts](src/stages.ts) build platform and scenery meshes. [view.ts](src/view.ts) loads the original study assets, caches stages and renders the formation. [actors.ts](src/actors.ts) draws 08, bots and pickups.
- [encounters.ts](src/encounters.ts) handles patrols, stomps, capture and rescue, and the two timed powers. Each pickup is single use per run. A new pickup replaces the current effect.
- [sim.ts](src/sim.ts) runs at 120 Hz. The group spreads at 12 units per second and gathers at 6.2. A formation change takes 27 ticks. Each follower is tested for lateral clearance at the leader's landing line and at gates. Row depth is visual. The rail gathers the team automatically. Jump buffering and coyote time last 14 and 12 ticks respectively.
- [frame.ts](src/frame.ts) paints the pixel-art skyline behind the finish.

## Local training and saves

[student.ts](src/student.ts) builds a nearest-neighbor imitation policy per course. A demonstration stores runs of identical controls, including stick values, camera yaw and buttons. A private simulation reconstructs observations and actions up to the last checkpoint or finish. At each tick the student chooses the closest example for its current support or airborne state. Features include position, velocity, formation, jump state, nearby lifts and enemies. The student's own physics determine the outcome. Its fallback on unseen surfaces is to run forward.

Training runs when the player finishes, restarts or changes course. Validation uses a fresh student, allows five extra seconds and ends after twelve seconds without forward progress. Recording and validation are bounded at four minutes per run. Pauses and mistakes can change the student's timing or leave it stuck. Keep a single demonstration per course, ranked by progress until a clear, then by lanes per second. Improved models increment that course's version. In practice the bot can switch into observation mode. A validated finisher races independently.

[save.ts](src/save.ts) writes the best demonstration and validation result to `brrrr.student.<course>`. No server or model download is involved. The optional personal ghost separately stores elapsed ticks, lane count and quantized positions at 15 Hz. Hopper retains `brrrr.warp.best`, with a course suffix for the other three. Settings live in `brrrr.warp.settings`. Old practice, campaign and settings keys remain untouched. Unavailable storage falls back to in-memory records.

## Reference runs

The [input logs](tests/routes.ts) play from spawn without injecting game state. Each delivers 32 lanes. These are examples for regression testing, not records.

| Course or opening | Time | Lanes/s |
| --- | ---: | ---: |
| Mint rail | 23.30 s | 1.37 |
| Pink pads | 23.03 s | 1.39 |
| Tile tunnel | 19.525 s | 1.64 |
| Volta | 13.425 s | 2.38 |
| Ampere | 16.317 s | 1.96 |
| Blackwell | 17.90 s | 1.79 |

## Asset inventory

| Runtime files | Source and terms |
| --- | --- |
| `public/lane.glb` | Unchanged project study `studies/Lane-07.glb`. The client normalizes orientation and foot height. |
| `public/hopper.glb` | Selected objects from the supplied `studies/Experts.blend`, exported using Baku and Blender 5.3 and compressed with glTF Transform Meshopt. Includes the original towers, rail, speakers, spring, record, skyline and board components. |
| Additional stages, bots and pickups | Procedural Three.js geometry built in this project. |
| Audio and sunrise | Synthesized effects and procedural pixel art. |
| Fonts | Space Grotesk and Barlow Condensed from Fontsource, SIL Open Font License 1.1. |
| Renderer and decoder | Three.js and meshoptimizer under MIT. Dependency and font notices ship in `public/licenses/`. |

The GLBs are local runtime inputs. No exporter, source scene, PDF or reference artwork is required for CI. The supplied studies have no separate redistribution grant in this workspace. Confirm permission for public distribution before publishing.

## Local scope

Publication remains paused. The [previous prototype](archive/eighth-voice-source.tar.gz) contains its source, tests, documentation and workflow. It uses the same package files, runtime assets and studies as this checkout. Extract separately to avoid overwriting the current prototype.

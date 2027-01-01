# BRRRR development

Use Node 26. The Vite base URL is `/brrrr/`.

The [Pages workflow](.github/workflows/pages.yml) runs unit tests, type checking and the production build. To run Chromium smoke and touch tests separately, open [Browser and touch tests](https://github.com/pavelsimo/brrrr/actions/workflows/smoke.yml), choose **Run workflow** and select a branch. From the command line, use `gh workflow run smoke.yml --ref main`. This workflow does not deploy.

```sh
npm ci
npm test
npm run build
npx playwright install chromium firefox
npm run smoke
node tests/touch.mjs
node tests/offline.mjs
node tests/course-cache.mjs
GPU=1 REPLAY=1 npm run smoke
GPU=1 MIRAGE=1 npm run smoke
BROWSER=firefox npm run smoke
npm run preview
```

Set `GPU=1` on an accelerated Linux desktop with OpenGL. Without that flag Chromium uses software rendering. `REPLAY=1` adds eighteen route demonstrations across all twelve courses, SM switching, reload checks, two- and three-block records, course bests and a rematch to the production smoke test. `MIRAGE=1` adds a keyboard replay from the start of Ada through the dance and results. `CAPTURE=1` saves canvas samples under `test-results/`. Run `node tests/perf.mjs` for frame timing on an accelerated desktop.

Run `node tests/course-perf.mjs` to replay all twelve clears at 1920 × 1080 on an accelerated desktop. It measures course preparation including shader warm-up, the first draw, then two simulation ticks and one draw per sample. The replay runs without a refresh cap and excludes the HUD and audio. Compare the same course order on the same machine. The timings include CPU work and WebGL submission and can vary with shader caches.

For GPU time alone, run `node tests/render-budget.mjs` with hardware acceleration and WebGL timer queries. It measures the median of 11 frames after warm-up at 1920 × 1080 and 1440 × 810. The fixed views exclude input, simulation and page layout.

The [touch test](tests/touch.mjs) sends simultaneous Chromium touch contacts and checks course selection.
The [offline test](tests/offline.mjs) reloads the production build without a network connection and starts Tesla. The [course cache test](tests/course-cache.mjs) revisits courses after eviction and checks that 08 saves a lesson through the training worker on restart.

## Adventure map

[Cluster.blend](art/Cluster.blend) contains the data center backplane, twelve miniature courses and their elevated NVLink highway. [The Blender script](art/cluster.py) and [the flight camera](src/skyline.ts) use [station coordinates](src/cluster-layout.json) in east, north, elevation order. The route doubles back across three rows of four stations. Columns are 27 units apart and rows are 34 units apart. [Flight](src/flight.ts) uses this layout for steering, docking and directional selection.

Edit miniature routes in `city_route` and place course machinery with [the shared mounts](src/cluster-parts.ts). Each mount gives the offset east, north and up from its landing pad, then scale and yaw in radians. The script exports the board and routes first, then adds the machines from `Copper.blend`, `Carriers.blend` and `Silicon.blend` to the editable scene. [The map renderer](src/cluster-models.ts) reuses the loaded course meshes and effects on an independent clock. Keep the vertex paint, fan axles and named key, lift and slide meshes intact. Low graphics disables the shadow pass. Reduced motion holds a still view at each stop.

To regenerate the world with Blender 5.3, save any manual edits separately first. Blender runs Node (tested with Node 26) to read the course order, mounts and accent colors. The first command overwrites `art/Cluster.blend`. The game loads the compressed board the first time Adventure opens.

```sh
blender -b --factory-startup --python-exit-code 1 -P art/cluster.py
npx --yes @gltf-transform/cli@4.5.1 meshopt tmp/cluster.glb public/cluster/fabric.glb --quantize-position 16
```

## Tesla’s Copper Crossing

[The component kit](art/Copper.blend) contains one painted mesh per module. [The generator](art/copper.py) exports `HeatSink`, `Capacitor` and `Relay` with their feet centred at the origin, then spaces them out for editing in Blender. Keep the node names and the `Enamel` vertex colours. [The renderer](src/copper.ts) uses mint paint for the status lights and applies each mesh’s full transform to preserve the scale of the compressed geometry.

The heat pipes attach below the bus and both wide landings. The [deck shader](src/deck.ts) narrows the traces on `buffer`, keeps the pitch through `byte` and widens them on `runout`. Keep those three surfaces solid so the gate and the patrol stay legible. The flythrough shows the retracted updraft roof. During play the roof follows the fan as usual.

To regenerate the kit with Blender 5.3, save manual edits separately first. The first command overwrites the editable scene and compressed model. The second renders just Tesla’s course card.

```sh
npx --yes --package=gltfpack@1.3.0 -- blender -b --factory-startup --python-exit-code 1 -P art/copper.py
GPU=1 node art/previews.mjs tesla
```

## Ampere’s casting line and Maxwell’s cooling loop

[Carriers.blend](art/Carriers.blend) contains six painted modules. The [generator](art/carriers.py) shares the [mesh and export tools](art/hardware_kit.py) with Tesla. The casting die sits at the origin of `Caster`, with the ladle lip 6.2 m above it. Keep the yellow paint on the liquid and inside `Kiln` so the [shader](src/industrial.ts) can light both.

[Maxwell’s layout](src/cooling.ts) reserves space for the `Loop` pump assemblies, the `Radiator` banks and a single `FlightDeck` after NVLink. The `Impeller` spins around its local origin. Keep the red channel of the blue glass paint intact during export. It stores distance along a pipe or height inside a reservoir. The [water shader](src/industrial.ts) places ripples at the pipe feet and around the water block bearings. Update those contact points if a pipe moves in Blender.

The [deck renderer](src/carriers.ts) sizes the tracks and water blocks from the course surfaces. The [crossing lights](src/moving-decks.ts) read the current positions of both decks. Two facing strips mark the width available for a jump in Ampere. One continuous strip marks a shared edge in Maxwell. It goes dark when the overlap falls below 1.6 m. The lights show the current alignment and do not predict a landing. The reduced motion setting freezes the molten metal, impellers and coolant while the lifts keep moving.

Save manual edits separately before regenerating the Blender scene, compressed model and course cards.

```sh
npx --yes --package=gltfpack@1.3.0 -- blender -b --factory-startup --python-exit-code 1 -P art/carriers.py
GPU=1 node art/previews.mjs ampere maxwell
node --test tests/carriers.test.ts
```

### Liquid falls

[Plunge.blend](art/Plunge.blend) previews 07 and the splash at 60 fps. Frame 12 is contact, 22 is the crest, and 66 is the cut back to the checkpoint. The [game](src/plunge.ts) applies the `Pilot` transform to the equipped robot and plays the `Crown` shape keys over the course’s channel shader. Preserve the crest UVs for the bright edge. The [channel bounds](src/cooling.ts) determine both the size of the surface and which falls start the shot. Race ticks and replay inputs pause together during the close-up.

To regenerate the scene and game asset with Blender 5.3, save any manual edits separately and run

```sh
npx --yes --package=gltfpack@1.3.0 -- blender -b --factory-startup --python-exit-code 1 -P art/plunge.py
node --test tests/plunge.test.ts
```

## Course machinery

[Silicon.blend](art/Silicon.blend) supplies nine more sets of hardware. The [layout](src/workstations.ts) measures each side of the route independently, including rail curves, banked turns, lift strokes, fan intakes and [Mirage’s screens](src/screen-layout.ts). Each pair of machines faces inward. The height follows the decks and slides. At the lift, place the final pair relative to the elevated arena. Ada already has vault walls around Mirage.

Keep the `signal`, `pilot` and `glass` swatches in the [generator](art/silicon.py). The [renderer](src/silicon.ts) reads vertex colors to animate the lights and lenses. The oscillator hands and press ram have their own pivots. Export them at the origin. [Lift gauges](src/lift-gauges.ts) read the simulation directly, so the bank lights and piston scales stay accurate in replays.

Save manual edits separately before regenerating the Blender file and model. The last command renders all twelve cards.

```sh
npx --yes --package=gltfpack@1.3.0 -- blender -b --factory-startup --python-exit-code 1 -P art/silicon.py
node --test tests/districts.test.ts
GPU=1 node art/previews.mjs
```

[Runway guideways](src/runway.ts) follow the two outer seams so they leave the warning lanes clear. [Breakaway panels](src/breakaway-deck.ts) follow the same collapse front as the simulation. Keep reduced motion and the original warning times intact when changing the collapse.

[Guardian rigs](src/guardian-kit.ts) are built at course preparation time. [Joint baking](src/guardian-bake.ts) merges the trim on each articulated part and stores the individual piece centres for the defeat animation. Surge’s hammer parry awards the existing Thread Block. Riptide’s two fronts share one opening at the center valve. A charged release there can score once, including in Overdrive. Run `node --test tests/counterplay.test.ts` when changing the timing.

## Shaping a crossing

[City routes](src/city-routes.ts) place optional landings after the tunnels are inserted. [Act definitions](src/acts.ts) describe later crossings relative to the previous dock. Each station in a [contour](src/contours.ts) sets a lateral offset and a full usable width. Stations are equally spaced along the length of the deck. Use straight spans for a cut facet and smooth curves for a bend. [Deck geometry](src/swept-deck.ts), collision, rescue, the jump marker and the formation check all sample the same spans. Keep a clear central run through every finish connector.

[Moving hardware](src/moving-hardware.ts) fits the keys, pistons and folding wings to the platform dimensions. [Kepler’s flumes](src/glacier.ts) use the signed bank height in [slides.ts](src/slides.ts). Pass the rider’s lateral position to `section` for contact height. Omitting it samples the centre. The last six metres are level across the full width.

Run `node --test tests/city-routes.test.ts` to check the deck edges and drive the eight detours and Kepler’s high bank from spawn. For camera checks, follow the second spillway jump under the collar and Rubin’s jump between the first two rooftops. The camera reaches each overhead support after the pilot.

## Runtime

The [production build](vite.config.ts) generates a service worker with a content-based cache version. [The worker](src/offline.js) installs the application and course assets, then caches the decorative Hopper model, map models and music on demand. An update waits until open pages close before removing the old cache. Use a fresh browser context to check a first visit.

[Landing physics](src/landing.ts) and the held-input preview share a fixed step. A descending shell can catch a rim within 0.4 units. The preview follows moving surfaces, steering, Gather, Warp Shuffle and ring momentum for up to two seconds. It recalculates after enemy and heat interactions. [Ballot tests](tests/ballot.test.ts) check the 32-bit mask of exposed lanes before shared memory rescues. [Shuffle tests](tests/shuffle.test.ts) cover lateral travel and eligibility.

[Peer copy tests](tests/peer-copy.test.ts) cover optional boosts in NVLink tunnels.

- [levels.ts](src/levels.ts), [expansion.ts](src/expansion.ts) and [generations.ts](src/generations.ts) define all twelve layouts and encounters. [course.ts](src/course.ts) provides surface helpers and Hopper's routes. Positive Z means forward, so Three.js negates Z. [board.ts](src/board.ts) and [stages.ts](src/stages.ts) build platform and scenery meshes. [view.ts](src/view.ts) loads the original study assets, caches stages and renders the formation. [actors.ts](src/actors.ts) draws 08 and bots.
- [encounters.ts](src/encounters.ts) handles patrols, stomps, capture and rescue. Sweep 07 against each moving shell between ticks. Guided moves pass the previous position to `Game.after` for the same patrol checks without ordinary deck hazards. [hazards.ts](src/hazards.ts) handles cyclic heat, pulsing beams and sliding blocks. [hardware.ts](src/hardware.ts) builds the docks, route markers, hazards and animated turbines.
- [sim.ts](src/sim.ts) runs at 120 Hz. Base speed is 12.2 units per second in either formation. Rings and clean landings build momentum. Braking is a separate input for ground movement, jumps and slides. [Coherence](src/coherence.ts) drains over five seconds. Releasing Gather after 0.75 seconds triggers Warp Pop. Heat warnings start at 3.4 seconds. At five seconds and every second thereafter the crew loses one thread, down to 07. Spreading still triggers Warp Pop. Heat losses share one rescue ring on the next safe stretch. The input layer toggles Gather and recordings store its active state each tick. A full formation change takes 18 ticks. Each follower is tested for lateral clearance at the leader's landing line and at gates. Row depth is visual. The rail gathers the team automatically. Hopper climbs at 14 units per second and banks at 19. The motor pitch follows `Game.railSpeed`. Jump buffering and coyote time last 14 and 12 ticks respectively.
- [Formation jumps](src/pulse.ts) use a deck ID and an optional destination per formation. On a two-way launch, keep the destinations at the same Z. Switching before halfway eases the original arc toward the other landing. [Pulse art](src/pulse-view.ts) samples the same curve as the simulation. [Course tests](tests/generations.test.ts) exercise both formations, alternate paths, chord rewards and boss counters.
- Rubin connects rectangular decks with `railLinks`. Each entry names the departure deck, the arrival deck and a signed bend. A negative bend turns left first. [course.ts](src/course.ts) samples the curve by distance for the rider, followers, rings and [twin pipes](src/rail-view.ts). Climbs run at 16 units per second and drops at 20. The `drop` section in [kernel.ts](src/kernel.ts) adds the final descent. [Rail tests](tests/rails.test.ts) cover both directions, jumping off and recovery.
- [slides.ts](src/slides.ts) supplies the same curved cross sections to collision detection and the meshes in [skyways.ts](src/skyways.ts). Turing targets 16 metres per second. Kepler accelerates from 16.5 to 20 down each slope. Braking reduces either target by six. The last six units are flat. Leaving a side gives three ticks of jump grace. Moving platforms carry riders by their change in position each tick. Shrinking platforms check support against the new edges.
- [tunnel.ts](src/tunnel.ts) inserts each NVLink at a wide checkpoint. [levels.ts](src/levels.ts) selects the mechanics independently of the display name. Volta, Maxwell and Turing start at 24 units per second and support packet boosts. Blackwell starts at 30 and uses steering alone. Each pilot retains their own switch state. The HUD, audio, [moving gates](src/link-gates.ts) and collision tests use the same predicted intercept. [Link structures](src/link-architecture.ts), [guide lines](src/tunnel-view.ts) and [camera](src/motion-camera.ts) share a centerline. Reduced motion freezes decorative animation and removes camera roll. [save.ts](src/save.ts) moves earlier ghost samples with the changed bends. Run `node --test tests/tunnel.test.ts tests/peer-copy.test.ts` to check flight, camera clearance, all 32 switch combinations and checkpoint handoffs.
- [power.ts](src/power.ts) animates the circuit traces, capacitor arcs and meter banks. The display clock advances at the starting line, pauses in menus and freezes with Reduced motion. Thread count controls the animation speed. Launch, ring and dock events send waves along the course without changing simulation ticks.
- [frame.ts](src/frame.ts) paints the GPU nameplate behind the finish. The lift, arena and exit share its course accent.

## Losing and rescuing threads

Every hit goes through `lose` in [sim.ts](src/sim.ts). It never takes 07 and hands the rest to [rescue.ts](src/rescue.ts), which looks for a reachable deck clear of hazards and prefers a detour of at least 2.2 units. Narrow walkways allow a shorter detour and a smaller ring. `landingCap`, `fallCost` and the six-second timer live there. Collectors hold their catch until a smash frees it or a collision spills it. Threads lost to coherence or inside a tunnel are gone. A ring revives one lost thread, while `wake` from gates and bugs revives its full amount. Run `node --test tests/rescue.test.ts` after changing a course to check that bundles land on solid ground.

## Rings and track features

[Gold rings](src/collectible.ts) draw four instanced segments per site. The simulation tracks banked credits separately from contact so the magnet upgrade cannot change a recorded route. The wallet retains the original `brrrr.crystals` save key. [Reward tests](tests/crystals.test.ts) cover one payout per site and upgrade compatibility.

[Track features](src/track.ts) use offsets from named surfaces. [Rendering](src/track-view.ts) and contact follow the same moving deck. Crossing a strip consumes it once per run. Ampere rearms the forge when the player respawns at dispatch. [Track tests](tests/track.test.ts) cover placement and activation.

[Districts](src/districts.ts) supply eight short sections across the campaign. Author the city machinery in [acts.ts](src/acts.ts), [interchanges.ts](src/interchanges.ts) and the three world modules. [Architecture](src/architecture.ts) measures from the previous checkpoint centre. Start eight metres beyond it and finish eight metres before the next centre. Keep surface IDs unique within a course, including lifts.

Mark a roof with `overpass`. The collision and camera systems need the actual deck height and live position. Include the catch floor and its approach in [landing tests](tests/landings.test.ts). For Sync fights, associate enemies with the gate ID via `wave`. Merge stacked routes before every Sync room. Its width and depth describe the combat floor. The front plane blocks every lane and height until release. A destructible shutter accepts Beam or a close Pop. [Adversarial tests](tests/adversarial.test.ts) exercise missed pads, rear walls, solo attempts, drops and checkpoint safety.

Mark one Sync room per course with `captain: true`. [The course builder](src/kernel.ts) adds the Captain and two escorts from [the city roster](src/captains.ts). Use a flat landing shared by both routes and keep the checkpoint outside the fight. Omit `duration` and `destructible`. Only the third plate releases the gate. The room-wide Warp Pop after 14 seconds belongs to Ada’s separate final wave.

Register pads on the layout. Collision, guidance and rendering read the merged `course.stations`. Keep a route off the pad playable. [Crew powers](src/crew-powers.ts) track each simulation’s bridge, runner targets and beam separately. Check eight plate seams, the far landing and the abort path after changing span, rise or bend. The [effects](src/crew-view.ts) use the same positions and timing.

Lesson layout 66 rechecks demonstrations against the Sync Captains. Course revision 10 retires the earlier ghosts and preserves earned medals. Lesson layout 65 rechecks saved runs after an Interrupt replaced Tesla’s practice socket. Lesson layout 64 rechecks saved controls after Thread Locks changed patrol encounters and boss rescues. Lesson layout 63 rechecks saved runs after live patrols replaced practice beetles on five courses. Lesson layout 62 rechecks earlier demonstrations because Kepler’s approach no longer has crystals that refill shared memory. Course revision 6 retires incompatible ghosts and keeps earned medals under their original thresholds. Preserve the revision 4 table in [save.ts](src/save.ts) when tuning current medals.

## Targets and gliders

[Breakers](src/breakers.ts) attach one-shot targets to the terrain and moving lifts. [Patrols](src/patrols.ts) place live enemies relative to their decks. [Thread Locks](src/thread-locks.ts) place one Snap Socket and one Memory Slot on each course. Check both landings with [the patrol tests](tests/thread-locks.test.ts). [Lock models](src/lock-models.ts) share a captive with the Turbo Fans in boss arenas. [Counterstrike](src/counterstrike.ts) animates the flight and rebound on the boss clock. [Glide](src/glide.ts) defines the launch pads, bank and fold patterns, roll timing and landing checkpoints. The glider, gates and drones share a curved flight path. Rolling through a spread gate awards ten credits per gate per run, except at the last gate before the drone pair. Both systems use the normal 120 Hz inputs and the same simulation for players and students. [Glide tests](tests/glide.test.ts) exercise every pad and replay a full Hopper flight with both 07 and 08.

[Warp Split](src/warp-split.ts) runs above Hopper’s fork from dispatch to join0. The [Blender pad](art/Warp-Split.blend) on the right of dispatch exports to [warp-split.glb](public/warp-split.glb) via [warp-split.py](art/warp-split.py). Both formations use the same steering input and separate according to Gather. The [gates](src/split-view.ts) follow the same arc as the pilots. Launch speed is 22 units per second. Each pair adds 4, with 8 for a perfect final pair. A miss resets speed to 19. Lesson layout 53 replays earlier demonstrations to check that their timing still works on the open paths. It resamples layout 50’s Warp Split controls between each pair of gates. [Thread tests](tests/threads.test.ts) cover both pilots, delayed steering, missed pairs, Thread Block and Perfect Gather.

Perfect Gather compares the wide formation with the landing surface after resolving hazards. The event triggers sound, lighting and the run tally without changing movement or throughput. The existing `lanes` fields and asset names remain compatible with saved runs and models. Lesson layout 49 rechecks saved controls against the new deck contours, banks, moving platforms and rail paths. Lesson layout 48 rechecks companion runs on Ada’s orbiting discs. Lesson layout 47 rechecks companion runs on Pascal’s cargo crane. Lesson layout 46 rechecks companion runs against Discord’s guards and Maxwell’s freight rail. Lesson layout 45 rechecks companion runs after replacing Fermi’s slides with collapsing drums. Lesson layout 44 rechecks companion runs after replacing Rubin’s slides with moving trains. Lesson layout 43 rechecks companion runs against Frostbite’s Icefall and guards. Lesson layout 42 rechecks companion runs after replacing Ampere’s slides with two launch coils. Lesson layout 41 rechecks companion runs against Surge’s guards and Overdrive cannon. Lesson layout 40 rechecks companion runs after removing destroyed chase decks. Lesson layout 39 rechecks companion runs against Arc Flash’s relay guards and Overdrive lightning. Lesson layout 38 rechecks companion runs after widening the gap between Volta’s memory banks. Lesson layout 37 rechecks companion runs after the chase checkpoint, rescue ring and Eclipse changes. Lesson layout 35 rechecks saved runs because a capture now restarts the chase. Lesson layout 34 rechecks saved routes after moving Warp Split, wing pads and overlapping rings. Lesson layout 30 revalidates saved runs against the new Overclock geometry and boost timing. Lesson layout 28 adds 189 ticks of neutral input at each chase entrance when replaying an older lesson. For layouts before 26, migration also adds a Brake tap where Gather used to cancel a Warp Pop boost. [The training worker](src/training-worker.ts) validates a new run on restart or finish. [The trainer](src/training.ts) queues concurrent requests and falls back to local validation if workers are unavailable.

On Hopper, jumping right from the turntable or forward from an HBM pad guides the pilot toward the next landing. The simulation and landing marker both use `steerAir` in [sim.ts](src/sim.ts). Reversing direction or shuffling cancels the assist. [Route tests](tests/game.test.ts) cover jump timing, braking and Gather.

## Second half and bosses

Live games enable `bossIntro` for a one-second GPU power-up at the top of the lift. The dome music and entrance animation start on docking. Only `boss.introAge` advances during the reveal. The race clock, recording and teammates wait until the first combat tick, so existing input logs and medal times stay valid. Reduced motion keeps the same countdown with a fixed camera.

[kernel.ts](src/kernel.ts) extends each layout after any tunnel has been inserted. The original port becomes the dispatch checkpoint. Section lengths vary. Keep each checkpoint aligned with the previous section’s exit.

[acts.ts](src/acts.ts) defines the set pieces that surround the course-specific sections. Edit the `acts` table to change a course's order, difficulty tier, mirroring or enemies. [machinery.ts](src/machinery.ts) defines the four working decks as pure functions of the tick, so the landing forecast can ask whether a deck will be solid on arrival. [foes.ts](src/foes.ts) runs the six enemies, their packets and the Sync Barriers. [chase.ts](src/chase.ts) controls all seven pursuers. Its flat runway takes only horizontal input. A capture restarts the chase at its entrance with an 11-metre lead and rearms the hazards. The race clock, course checkpoint and collected crystals persist. [wall-camera.ts](src/wall-camera.ts) looks back at the pursuer for about 1.6 seconds at normal speed. The approach is clear until `turnZ`, where the camera starts its 13.3 metre sweep. That leaves 12.7 metres to steer before the first row. Late landings shorten the look back or skip it if less than half a second remains. All seven exit shots play 0.65 seconds of simulation at half speed, using the same escape tick for the camera and pursuer. Jumping releases the camera and restores full speed. Reduced motion skips both shots. [threats.ts](src/threats.ts), [deck-machines.ts](src/deck-machines.ts) and [arena-floor.ts](src/arena-floor.ts) draw them. [briefing.ts](src/briefing.ts) names each new threat in the HUD.

Tesla’s [Memory Wall](src/memory-wall.ts) fires [electric bolts](src/wall-bolts.ts) from its side rails. The lightning markers show the shock radius and stay visible with reduced motion. Shots target the lane the pilot just left, with paired shots around aligned gates and some centre approaches. The spacing scales down for the shorter gaps between shutters on later courses. All seven pursuers break up the runway behind the pilot.

Ampere uses [Firehawk](src/firehawk.ts). The jet follows the lower bill and fans out at the pursuit line. [The breakaway deck](src/breakaway-deck.ts) draws the checkpoint and runway as three columns of instanced panels. A capture restores the deck for the retry. After escape, the panels finish falling independently of the camera. The approach, start and runway stay out of the landing forecast and collision checks through checkpoint recovery. Steering, collision and replay timing use the same simulation as the Memory Wall.

On Ampere, [acts.ts](src/acts.ts) places fireballs between rows of blocks and leaves the lane to the next ring clear. [fire-rain.ts](src/fire-rain.ts) and [chase.ts](src/chase.ts) use the distance to each impact to time the warning, descent and landing. Slowing down gives players extra time to react. The outer warning circle marks the collision radius.

Rubin’s [Stingwing](src/stingwing.ts) loads alongside Firehawk. The wasp banks out to the side as the camera turns, keeping the runway clear. Late entries and reduced motion start with the wasp already flanking the pilot. [Venom](src/venom.ts) draws the jet, curved spits, skull markers and splashes. The same breakaway deck tints and folds panels inward under the etchant. A split shot covers both other lanes where two consecutive rings line up. [Chase tests](tests/firehawk.test.ts) replay all seven chases with a quarter-second delay after each gate.

[Railjaw, Pulseclaw, Nullkraken and Prismfang](src/pursuers.ts) use skinned models. The renderer loads each model when preparing its course and draws floor warnings independently of the model. The service worker caches all four for offline play. The game positions the projectiles from the animated bones and uses the same distances as the simulation for each warning and hit. The [pursuer tests](tests/pursuers.test.ts) check the exported joints, reduced motion, split shots, gravity and shockwave timing.

The [Blender scenes](art/pursuers) keep each creature separate from the test track and effects. To export the four actors from the saved scenes, use Blender 5.3 and Node.js. The [export script](art/pursuers/export.py) bakes one looping action per creature, then runs `gltfpack` 1.3 through `npx`.

```sh
for name in Railjaw Pulseclaw Nullkraken Prismfang; do
  blender -b "art/pursuers/$name.blend" --python-exit-code 1 -P art/pursuers/export.py
done
```

To regenerate [Firehawk.blend](art/Firehawk.blend), [Stingwing.blend](art/Stingwing.blend) and their compressed game assets, install Blender 5.3 and put `gltfpack` 1.3 on your path. Save manual edits separately. Each script exports the neutral pose before setting up the studio lights and camera.

```sh
blender -b --factory-startup --python-exit-code 1 -P art/firehawk.py
blender -b --factory-startup --python-exit-code 1 -P art/stingwing.py
```

A boss fight has three acts. `boss.act` is 1 for the signature fight, 2 for the games in [panic.ts](src/panic.ts) and 3 for Overdrive. `boss.damage` counts progress across all three. Set `boss.staged = false` in a test to run the signature fight alone. [Act tests](tests/acts.test.ts) cover every enemy and deck, and check that each floor pattern leaves safe ground nearby.

[Overclock](src/overclock.ts) handles the purple branch from the entry collider at `mask0` to the landing at `join1`. Tesla uses a shallow S, Volta a high outside wall, Fermi three timed jumps and Pascal two raised shelves. Hopper uses a carve and Rubin uses a sweep. The other six cities replace the branch with [ground crossings](src/crossings.ts). [Kernel](src/kernel.ts) places Dropouts on the sweep and Volta’s wall ride. Ada’s [Binary Stars](src/orbit.ts) offset the second orbit by half a turn plus one jump to line up the transfer. Pascal’s [sky crane](src/crane.ts) starts swinging on contact. Starting the swing or recovering from a fall clears cached lift predictions. The [halfpipe mesh](src/overclock-view.ts) samples the same centerline, floor and four boost strips that drive movement. Steering and jumps work at 120 Hz. Fermi measures jumps from the lit keys by distance so a missed boost leaves the next crest playable. Only a landing triggers its three downslope strips. Each strip pays once per run, even after recovery. [Overclock tests](tests/overclock.test.ts) cover the active courses, wall jumps, recovery and the Hopper transfer. [Crossing tests](tests/crossings.test.ts) check the remaining dispatch decks.

[boss.ts](src/boss.ts) runs one fight per block. The twelve fights use different collision and timing rules. [boss-view.ts](src/boss-view.ts) reads the same trajectories and attack phases as the simulation to animate the guardian joints, moving targets and danger zones. [dome.ts](src/dome.ts) renders the arena and the final reduction from 32 partial sums to one. The reduction preserves the number of threads delivered. [Kernel tests](tests/kernel.test.ts) exercise the forks, dome lock, each boss and the reduction.

[Counterplay](src/counterplay.ts) schedules at most one marked shot per opening during Signature. Floor bursts run only while the boss rests. The simulation, cues and renderer share the same tested footprint and contact tick. A fresh Gather press opens a 48-tick guard, including against a flywheel. Marked shots turn amber 60 ticks before impact. A press during that window extends the guard through contact if needed. A miss locks the next press for 32 ticks after the window closes. [Counterstrike](src/counterstrike.ts) traces a distant hit back to the guardian. The objective registers at `lastHit` and the visor reacts when `contactAge` reaches zero. Keep the health display, strike sound and reduction synchronized with contact.

[Helix’s hoop](src/helix-hoop.ts) projects a pad onto 07’s row. A low hoop accepts Gather immediately and remembers a tap for 48 ticks. The return reaches 2.35 units to either side. An open formation only takes damage within the original 1.8 units once the centre reaches 07. Arc Flash also accepts Gather on contact and holds the orb until Spread.

[Guardians.blend](art/Guardians.blend) contains one root per course with Head, Left and Right groups for the live animations. Export the scene as GLB with modifiers applied, cameras and lights excluded and animations disabled. Compress with glTF Transform Meshopt. Keep the root and group names intact.

## Course entrance

Adventure and Free Play use the same [launch camera](src/launch/entrance.ts). The [trajectory](src/launch/trajectory.ts) sets the 3.08-second timing for the pad, flight and landings. The [view](src/launch/view.ts) poses the crew on a private preview clock. The race waits at the starting line. Run `node --test tests/launch.test.ts` to check the handoff on all twelve courses.

## Course flythroughs for preview artwork

Edit `flythrough` beside the course layout in [levels.ts](src/levels.ts), [expansion.ts](src/expansion.ts) or [generations.ts](src/generations.ts). Set `seconds` for the base shot. A tunnel adds two seconds to that base. Playback uses 65% of the resulting duration, capped at 5.5 seconds. [Flythrough](src/flythrough.ts) opens on the dispatch checkpoint near the middle of the course and ends at the gameplay camera. List `via` waypoints in order from dispatch toward the start.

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

[The preview renderer](art/previews.mjs) uses this timeline for course artwork. The flythrough camera follows a spline with eased starts and stops. A separate preview animates the lifts and patrols while the race, recording and training clocks stay idle. Run `node --test tests/flythrough.test.ts` to check every path and handoff.

## Medals and ghost splits

[Chain](src/chain.ts) reads the complete event list after each simulation tick. A loss on the landing tick takes priority over a new link. [Act tests](tests/acts.test.ts) replay a clear of all twelve courses and check it beats the gold time in [medals.ts](src/medals.ts). Each course saves its fastest time, full delivery and best chain independently from the throughput record.

[Splits](src/splits.ts) compares both runs at the same 15 Hz sample points. It records the first crossing of each tenth of the course so retries and different routes stay comparable. [Race audio](src/race-audio.ts) reads the interpolated frame’s game state. Rubin’s stereo passes and [Sky Metro renderer](src/freight.ts) use the same [timetable](src/metro.ts). A rail catch dispatches a train on the race clock. Each pass continues across the station after a jump. Reduced motion keeps the viaducts and suppresses passing trains and their sounds.

[Sky-Metro.blend](art/Sky-Metro.blend) assembles the cab, coach, glazing, coupling, roller and viaduct from linked parts. The game loads their compressed meshes only for Rubin. Rebuild the scene and GLB with `npx --yes --package=gltfpack@1.3.0 -- blender -b --factory-startup --python-exit-code 1 -P art/sky_metro.py`.

[City-Passes.blend](art/City-Passes.blend) has separate scenes for Tesla’s capsule, Ampere’s foundry trolley, Kepler’s whale, Maxwell’s tug and Turing’s jet. [The renderer](src/city-pass-view.ts) loads one compressed model per city and animates the parts by name. Keep the passenger origin at the centre of its seat and the whale’s long axis along X. The exporter bakes ambient occlusion into vertex alpha. [The materials](src/pass-material.ts) read it separately from paint and use full red or green for emissive inlays. Keep the glazing as separate meshes to preserve the views into the cabins. The [departure clock](src/city-passes.ts) drives the motion, camera framing and stereo effects once per run. Reduced motion keeps the scenery and skips each pass.

Save manual edits separately before rebuilding the five models with `npx --yes --package=gltfpack@1.3.0 -- blender -b --factory-startup --python-exit-code 1 -P art/city_passes.py`. Run `node --test tests/city-passes.test.ts` to check the timing on all five recorded routes.

## Local training and saves

Run `node tests/student-perf.mjs` to benchmark one recorded route per course. It reports the median of five runs after a warmup. The columns measure total decision time over a race, full lesson validation including both simulations, and teammate setup on a retry with an unchanged lesson. Validation includes decision time.

[student.ts](src/student.ts) builds a nearest-neighbor imitation policy per course. A demonstration stores runs of identical controls, including stick values, camera yaw and buttons. A private simulation reconstructs observations and actions up to the last checkpoint or finish. At each tick the student chooses the closest example for its current support or airborne state. Features include position, velocity, formation, jump state, nearby lifts and enemies, attack phase, recovery count, resting time and held charges. The student's own physics determine the outcome. Its fallback on unseen surfaces is to run forward.

Training runs when the player finishes, restarts or changes course. Validation uses a fresh student and allows five extra seconds. A stall can end the attempt after 20 seconds without forward progress on the track or 150 seconds in a dome, but only once the student has had the full demonstration time. Recording and validation are bounded at seven minutes per run. Pauses and mistakes can change the student's timing or leave it stuck. Keep the best overall demonstration per course, ranked by progress until a clear, then by threads per second. Retain the best clear for each SM separately. Improved models increment that course's version. Until a route passes validation, 08 can switch into observation mode. A validated finisher races independently.

[save.ts](src/save.ts) writes the best demonstration and validation result to `brrrr.student.<course>`. No server or model download is involved. The optional personal ghost separately stores elapsed ticks, thread count and quantized positions at 15 Hz. Ghosts use `brrrr.warp.best.<course>`. When an old ghost ends before the new slide route finishes or follows Ampere’s removed slides, a `.spillway` suffix keeps a separate ghost until the new run beats the original record. Rubin, Fermi, Maxwell, Pascal and Ada mark new records with `maglev`, `drums`, `express`, `crane` and `orbit` respectively. Each uses the corresponding ghost suffix until the old slide record falls. All record, plan and lesson keys use `<level>.acts1` for the course ID. Previous layouts retain their own storage keys. Settings live in `brrrr.warp.settings`. Old practice, campaign and settings keys remain untouched. Unavailable storage falls back to in-memory records.

## Grid scoring

[grid.ts](src/grid.ts) tracks the first dock of each runner. The competitors use independent simulations. Docking a second block within 180 ticks on the same SM adds the remaining ticks to that block’s delivery. A simultaneous arrival favors 07. The penalty affects grid scoring only. After 07 crosses the gate, any trailing trained runners finish in accelerated simulation. Only a complete team records a grid time. Team time is the maximum of individual finish ticks plus individual delays. Ties favor more delivered threads.

[The finish rack](src/grid-view.ts) seats the crew in eight columns of four, with 07 marked in the first socket. The summary in [results.ts](src/results.ts) uses the same arrangement and colors. Run details separates each runner’s finish time from the dock delay.

The primary lesson also serves as its dock recording. Additional successful paths use `brrrr.student.<course>.<sm>` keys. Legacy demonstrations without a route are re-evaluated. The selected path uses `brrrr.plan.<course>`. Blackwell assigns a different validated route to 09 when two or more paths exist. Records use `brrrr.fastest.<course>`, `brrrr.grid.<course>` and `brrrr.grid.blackwell.acts1.trio`. [Grid tests](tests/grid.test.ts) exercise scoring, independent models, special jumps and hazards.

## Reference runs

Run `node --test tests/{arena,acts,counterplay,flywheel,kernel,training,*fairness}.test.ts` in Bash to check boss timing, camera framing, recovery after missed inputs, and complete runs with 07 and 08.

[clears.json](tests/pilot/clears.json) holds one full clear per course, using ordinary controls from spawn. These combine [autopilot](tests/pilot/pilot.ts) runs and scripted responses to boss cues. They prove each course can be finished. They aren't records. After changing a course, an enemy or a boss, record them again:

```sh
node tests/pilot/record.ts tesla pascal
```

Leave out the names to record all twelve. Each existing demonstration is replayed and taught again. A clean, complete lesson keeps its choreography. Set `SEEDS=1,2,3` to force a new search, or supply an input set with `REHEARSALS=path/to/clears.json`. Check both routes from spawn after changing an opening.

Run `node tests/pilot/hesitation.ts` for the slower companion check. It tries three seeds per course with an early wrong turn and a pause, then checks whether 08 matches each finish. Pass course names to limit the run.

| Course | Time | Threads |
| --- | ---: | ---: |
| Tesla | 67.892 s | 32 |
| Hopper | 59.233 s | 32 |
| Volta | 66.683 s | 32 |
| Ampere | 74.792 s | 32 |
| Kepler | 59.475 s | 32 |
| Rubin | 77.075 s | 32 |
| Fermi | 63.125 s | 32 |
| Maxwell | 88.933 s | 32 |
| Pascal | 74.950 s | 32 |
| Turing | 104.817 s | 32 |
| Blackwell | 87.992 s | 32 |
| Ada Lovelace | 92.475 s | 32 |

For alternate routes and dock choices, use the [full input logs](tests/pilot/routes.json) with [recording tests](tests/recordings.test.ts).

## City enemies

[City-Enemies.blend](art/City-Enemies.blend) contains one collection per city. The 78 designs include 69 course models, six additional arena summons and three more interceptor airframes. Each design has a parent empty for moving the whole model. Select the child meshes to inspect the pivots. Linked copies show the deployed turret legs, lamps and flight wings. The game places these copies at runtime.

[city_enemies.py](art/city_enemies.py), [enemy_forms.py](art/enemy_forms.py) and [enemy_kit.py](art/enemy_kit.py) generate the meshes using game coordinates (+Y up, +Z toward the player). Regenerating overwrites the Blender file and runtime asset. Save hand edits separately. With Blender 5.3 on the path, run

```sh
npx --yes --package=gltfpack@1.3.0 -- blender -b --factory-startup --python-exit-code 1 -P art/city_enemies.py
node --test tests/city-enemies.test.ts
```

The exporter writes the local joints before laying out the Blender gallery. [Enemy models](src/enemy-models.ts) bakes each joint's material slots into one mesh. Keep the city, role and joint names intact and preserve the finish prefix on each material. The patrols and ground enemies swap geometry on course changes. Turrets and swarms select a range in their shared batches. Each arena summon uses a rig from its own city. [Flight](src/airborne.ts) reuses the squad airframes on solo routes and builds a separate pair of gate sentries per city.

Mirage shares the 96 original parts of [Guardians.blend](art/Guardians.blend) with trailer scene 19. [The exporter](art/warden.py) centers the rig and preserves the named mounts. [The game](src/mirage-guardian.ts) batches the pieces, applies the trailer’s red eye treatment and animates the pupils separately. Rebuild and compare the mounts with the archive using

```sh
npx --yes --package=gltfpack@1.3.0 -- blender -b --factory-startup --python-exit-code 1 -P art/warden.py
node --test tests/guardian-gesture.test.ts
```

Run `OUT=test-results/cast node tests/cast.mjs` to replay the twelve input logs and capture the lineup, silhouettes, flight and three combat acts. Append course IDs for a subset. Set `REEL=1` for 30 fps replay sequences or `MOTION=1` for individual enemy clips. In those clips, a stationary runner triggers the regular state machines. Arena-only variants are staged on a course spawn. Use `LOW=1 REDUCED=1 PORTRAIT=1 WIDTH=432` to check the reduced presentation. Set `SIGNALS=1` for 30 fps close views of the first fence cycle and replay clips of charge warnings, pulse routes, Prismfang and the opening arena pattern wherever present. Set `ROOT` to a separate checkout to compare the same inputs and framing.

## Asset inventory

Vite copies every file in `public/` into the release. Keep game assets and their licenses there. The build downloads both films on demand. The full [trailer](docs/trailer.mp4), poster and GIF stay in `docs/`.

Keep editable film sources in [output/opening](output/opening/) and [output/trailer/edit](output/trailer/edit/). Save playtest captures and experiments under `test-results/`. Generated masters, chapter renders and local music sessions stay outside Git. Only `dist/` goes to GitHub Pages.

| Runtime files | Source and terms |
| --- | --- |
| `public/shop.glb`, `public/shop/*.png` | Four robot accessories modeled and rendered with Baku and Blender 5.3 in [Shop.blend](art/Shop.blend). The game uses mesh names, local origins and face colors baked into vertex colors. |
| `public/headgear.glb`, `public/shop/*.png` | Ten additional accessories and their thumbnails. Run `blender -b art/Shop.blend --python-exit-code 1 -P art/headgear.py` from the repository root. The script reuses the showroom lights and compresses the meshes with gltfpack. |
| `public/mirage.glb` | [Mirage.blend](art/Mirage.blend) stages the vault and all three forms. [mirage.py](art/mirage.py) builds the scene and exports its reusable parts. |
| `public/warden.glb` | Mirage’s head and both wings, exported separately from the other guardians. |
| Guardian models | [Founders](src/founders.ts) and [headliners](src/headliners.ts) build the live cast. The [mount test](tests/guardian-gesture.test.ts) compares Mirage with [the historical rig](tests/fixtures/guardians.glb). |
| `public/plunge.glb`, `public/sky-metro.glb` | [Splash and recovery](art/Plunge.blend) and [city trains](art/Sky-Metro.blend). |
| `public/cluster/` | Adventure map and Mirage artwork. |
| `public/warp-split.glb` | [Warp Split deck](art/Warp-Split.blend). |
| `public/stingwing.glb`, `railjaw.glb`, `pulseclaw.glb`, `nullkraken.glb`, `prismfang.glb` | [Stingwing](art/Stingwing.blend) and [the four other modeled pursuers](art/pursuers/). |
| `public/frostbite.glb` | [Frostbite.blend](art/Frostbite.blend) supplies the ice banks. The orbit uses Turbo Fans and hot vents. Icefall drops a heat sink. Rebuild with `npx --yes --package=gltfpack@1.3.0 -- blender -b --factory-startup --python-exit-code 1 -P art/frostbite.py`. [The shader](src/frostbite.ts) uses flat normals and the baked face colors. |
| `public/firehawk.glb` | Articulated raptor for the Ampere chase. Generated with [firehawk.py](art/firehawk.py) and compressed with Meshopt. |
| `public/city-enemies.glb.gz` | [City enemies](#city-enemies) for the twelve courses, packed with Meshopt and gzip. |
| `public/enemies.glb` | [Malware.blend](art/Malware.blend) supplies the packets and arena cores. |
| `public/lane.glb` | Thread 07 model. The editable scene is [Lane-07.blend](art/Lane-07.blend). The client normalizes orientation and foot height. |
| `public/copper.glb` | Tesla’s reusable heat sink, capacitor and memory tower. See [Tesla’s Copper Crossing](#teslas-copper-crossing). |
| `public/silicon.glb` | Instanced course hardware, oscillator hands and press ram. See [Course machinery](#course-machinery). |
| `public/carriers.glb` | Ampere’s casting arm and furnace, plus Maxwell’s liquid cooling system and flight deck. See [the Blender kit](#amperes-casting-line-and-maxwells-cooling-loop). |
| `public/hopper.glb` | Selected objects from [Experts.blend](art/Experts.blend), exported using Baku and Blender 5.3 and compressed with glTF Transform Meshopt. Includes the original towers, rail, speakers, spring, record, skyline and board components. |
| `public/previews/*.webp` | Course camera views and transparent portraits rendered from the game’s Three.js scenes and character assets. |
| Additional stages, bots and pickups | Procedural Three.js geometry built in this project. |
| `public/music/*.{ogg,m4a}` | Eight arranged course themes, twelve guardian mixes and the shared chase theme from the [ElevenLabs music workflow](art/music.ts). Hopper, Volta, Fermi, Maxwell and the reunion dance retain their [synthesized scores](art/score.py). |
| `public/music/mirage/*.{ogg,m4a}` | Four instrumental stems separated from the BRRRR Mirage recording, a glass loop, five synthesized accents and a recorded victory fanfare. [MirageScore](src/mirage-score.ts) mixes them during the fight. |
| `public/sfx/*.mp3` | ElevenLabs sound effects. The player hit layers a steel strike over an armor impact. Turing’s NVLink iris layers a window breaking with the sound of scattering shards. |
| Other effects and sunrise | Synthesized sounds and procedural pixel art. |
| Fonts | Space Grotesk and Barlow Condensed from Fontsource, SIL Open Font License 1.1. |
| Renderer and decoder | Three.js and meshoptimizer under MIT. Dependency and font notices ship in `public/licenses/`. |

Run `blender -b --python-exit-code 1 -P art/mirage.py` from the repository root with Blender 5.3 and npx available. The script exports the vault parts before appending the Ada rig from Guardians.blend for the staged preview. Scrub to the markers at frames 1, 105 and 205 for Warden, Reflections and Eclipse. [mirage-view.ts](src/mirage-view.ts) animates the parts from live combat state.

[Mirage’s screens](src/mirage-screens.ts) share a single mask and shader. Keep the crystal and motherboard scenery clear of each site with `screenAt`. Portrait layouts hang one panel above each paired site. Reduced motion freezes the projection with both eyes open.

### Game soundtrack

Tesla, Ampere, Kepler, Rubin, Pascal, Turing, Blackwell and Ada use the selected arrangements. With music enabled, [audio.ts](src/audio.ts) loads the selected course and its own `boss-<level>` mix. All seven pursuits use Crush Zone. Each attempt starts the cue from the top and escaping brings back the course theme. Music and effects have separate gain controls. Each file ships in Ogg Vorbis and AAC. If a download or decode fails, the player tries the other format.

Only Ada preloads the eleven Mirage clips. Each act loops eight bars of the four instruments against a four-bar glass pattern. The layers change together on the next beat at 144 BPM. Directional attack cues follow simulation ticks so the warning stays aligned with the shot. If the clips are incomplete at the dome, the stereo `boss-ada` mix covers the fight. The victory cue plays as the gate opens. Crossing the finish starts `reunion` and [the dance](src/reunion.ts) follows its playback clock at 120 BPM. Run `MIRAGE=1 npm run smoke` after building to check all three sets of loop points in the browser.

[score.py](art/score.py) renders the original synthesized versions into `public/music/`. **Running it without track names overwrites the selected course and boss arrangements.** To rebuild only the retained themes, use `python art/score.py hopper volta fermi maxwell reunion` with NumPy, SciPy and FFmpeg with libvorbis and AAC installed.

The game loads the GLBs directly. The Blender scenes and music generator in `art/` are editable sources. CI needs only the exported assets in `public/` to build the game.

### Audition an ElevenLabs arrangement

[The music tool](art/music.ts) has a prompt for each playable cue. Run `npm run music` to list them. Preview a request for free with `npm run music -- chase-tesla --dry-run`.

Generation requires a paid ElevenLabs plan with Music API access and FFmpeg with libvorbis and AAC. On a new machine, run `npx -y @elevenlabs/cli@latest onboard init` from the project root. Node loads the ignored `.env` for the music command. Keep `ELEVENLABS_API_KEY` out of browser code.

Run `npm run music -- tesla` for one paid take of the Grand Prix arrangement. This course theme runs 32 bars at 120 BPM (64 seconds). The request includes two extra bars for the returning hook.

Run `npm run music -- ampere` for a paid take of Phase Shift. Its 24 bars at 128 BPM match the original course loop (45 seconds). The request includes two extra bars for the loop seam.

Run `npm run music -- kepler` for Crystal Drift or `npm run music -- rubin` for Skyline Bounce. The same A–B–A plan covers all four World 3 courses. Each paid take requests eight bars per section at 128 BPM, plus two spare bars for editing. Check that the melody changes at 0:15 and returns at 0:30. A take may need rearranging before export.

| World 3 cue | Course theme | Musical direction |
| --- | --- | --- |
| `pascal` | Updraft | Climbing piano phrases over a disco groove |
| `turing` | Pulse Rider | Gated synth melody and a gliding bridge |
| `blackwell` | Event Horizon | Heavy breakbeats and a bending bass riff |
| `ada` | Dead Reflection | A low brass warning and rising tension before Mirage |

Use `npm run music -- ada --dry-run` to inspect the final course plan. The Mirage fight, Memory Wall and reunion use separate cues.

Each guardian has a `boss-<level>` preset. For example, `npm run music -- boss-ada --dry-run` shows Mirage's battle arrangement. Each fight gets its own hook, contrasting eight-bar bridge and reprise, plus two extra bars for editing. The 24-bar loops range from 36 to 48 seconds. The game changes the volume as the fight progresses, so check the balance against attack sounds in all three acts.

Run `npm run music -- chase-tesla` for the Memory Wall arrangement. At 137 BPM, each bar lasts about 1.75 seconds, matching the interval between bolts on a clean run. The eight-bar loop lasts 14 seconds, leaving room for a slowdown. The request includes one extra bar for the loop seam. Other cues use one extra beat.

Add `--style "Dry breakbeats and muted guitar"` to steer the arrangement. Each take gets its own folder under `output/music/` with the prompt, original MP3 and two game files. The tool crossfades the seam and matches the original score's target level where headroom allows.

Listen across several repeats. Check the beat and key against the pickup chimes, especially the 120 BPM dance timing for `reunion`. To move the downbeat without another request, use `npm run music -- chase-tesla --from path/to/take.mp3 --start 0.05`. The offset is in seconds. Leave at least 15 ms of audio after the loop for the crossfade.

Once you like a take, use the printed copy command to replace both files in `public/music/`. The `chase-tesla` preset exports `chase.ogg` and `chase.m4a` for all pursuits. Other chase presets are for auditioning individual arrangements. Rendering a course, boss or reunion cue with `art/score.py` will overwrite its replacement.

## Films and trailer

[Blackout](public/blackout.mp4) plays on the first Adventure. [The player](src/films.ts) loads it on demand, remembers a completed viewing or skip, and continues to the map if playback fails. The title’s **Intro** button replays it without starting a run. Free Play skips Blackout. Both films stay out of the service worker’s initial download and skip automatic playback offline or with reduced motion enabled.

The game plays the first 68 seconds of the official trailer at 1080p60. [Blackout’s Blender edit](output/opening/Blackout.blend) supplies the captions and middle scenes at 24 fps. The [production notes](art/opening/README.md) cover the four Cycles scenes, trailer shots, stereo mix and web export. The film distinguishes the millions of captives across the twelve cities from the 32 seats in a single warp. 08 is the first rescue.

[The Last Signal](public/mirage.mp4) loads on Ada’s lift and plays when it docks. The game holds the first tick of Mirage’s power-up and suspends the game audio. The film uses the effects volume. Playback, skip and media errors all return to the same power-up. Run `GPU=1 MIRAGE=1 npm run smoke` after building to exercise the handoff.

[Arrival.blend](art/vault/Arrival.blend) contains five camera shots at 24 fps and a packed stereo effects track. The export adds [radio captions and the title](art/vault/titles.ass). Use Blender 5.3, NumPy, SciPy and FFmpeg with libass, libx264 and AAC. On an RTX workstation, add `-P art/opening/render.py` before `-a` with `SAMPLES=20` in the environment.

```sh
python art/vault/mix.py
blender -b art/vault/Arrival.blend -a
bash art/vault/encode.sh
```

To rebuild the scene from the original pilots, Mirage and the vault, run `blender -b --python-exit-code 1 -P art/vault/arrival.py` after mixing and before rendering. [The generator](art/vault/arrival.py) replaces the Blender file and packs the new mix.

[The official trailer](docs/trailer.mp4) runs 1:59 at 1080p60. The full Blackout opening crossfades into the action score as the crew reaches the map. Gameplay starts at 1:08. Hopper’s Tile Bridge leads into Rubin’s sky metro and Kepler’s breaching whale. After the Volta helix, Ampere’s Reduction Beam breaks the wall. Warp Pop hits five drones and the guardian in Turing’s dome at 1:23.433. After Overclock, one continuous flight ends on the cut to Firehawk at 1:37.900. The crew takes Mega and breaks both of Surge’s fists at 1:45–1:48. The Mirage standoff starts at 1:49.

Use the [trailer edit and export instructions](output/trailer/README.md) to change a scene or rebuild the master. The gameplay uses [recorded clears](tests/pilot/clears.json), [trailer recordings](output/trailer/edit/runs.json) and the [wings and splitRun routes](tests/pilot/routes.json) with the HUD hidden. The simulation runs at 120 Hz, advancing two ticks per video frame at normal speed and one at half speed.

The sharing export updates the README video, [loop](docs/trailer.gif) and [poster](docs/trailer.webp) in `docs/`. It also refreshes `public/blackout.mp4` from trailer chapters 01–04. The game ships Blackout and The Last Signal. Earlier trailer cuts remain available in Git history.

## Distribution

The supplied models have no separate redistribution grant in this workspace. Confirm permission before publishing the game or footage. The [Pages workflow](.github/workflows/pages.yml) deploys successful builds from `main`.

The earlier music prototype and concept artwork remain in Git history at `f057657`.

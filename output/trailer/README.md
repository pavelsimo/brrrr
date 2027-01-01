# BRRRR trailer

**[Watch the official trailer (1:59)](../../docs/trailer.mp4)** · [Scene sheet](Scenes.jpg) · [Timings](edit/index.tsv) · [Earlier cuts](../../archive/trailers/README.md)

The trailer opens with the full Blackout story. At 1:08 the crew starts picking up threads to the action score. The 20 chapters run 118.68 seconds at 1920 × 1080 and 60 fps.

## Where files belong

| File | Purpose |
| --- | --- |
| [docs/trailer.mp4](../../docs/trailer.mp4) | Official video for the README and sharing |
| [BRRRR.mp4](BRRRR.mp4) | Local high-quality master with the continuous stereo mix |
| [BRRRR-share.mp4](BRRRR-share.mp4) | Local two-pass H.264 export, identical to the official video |
| [edit/](edit/) | Editable shots, sound, Blender projects and scripts |
| [parts/](parts/) and [review/](review/) | Local chapter renders and previews for checking cuts |

Run commands from the repository root. After rebuilding the master, run `bash output/trailer/edit/share.sh`. This preserves the master’s audio and chapter markers, then runs [trailer.sh](../../art/opening/trailer.sh) to copy the export to `docs/trailer.mp4` and derive the GIF, poster and [in-game intro](../../public/blackout.mp4) from that same video. To refresh the README files and intro from an existing sharing export, run `bash art/opening/trailer.sh`.

## Replace one scene

Use the number on the scene sheet. For example, 09 shows the charge and 10 shows Warp Pop inside the sync barrier. The same run spans both parts.

The clean source videos are in `edit/sources/`. The shot list and captions live in `edit/timeline.py`. Each shot gives the source name, first frame starting at zero, output frame count and an optional frame stride. A stride of 2 uses every other source frame. To keep the music and downstream cuts in sync, match the part length in `edit/index.tsv`. Place a new 1080p60 Rec.709 clip in the sources folder and change the shot entry, or edit just its caption.

The current workspace has the required Python packages under `test-results/movie/env`. A fresh environment needs Python 3.13, NumPy, OpenCV, SciPy and Pillow. FFmpeg and ffprobe must be on the path. Set `CPU=1` for software encoding in `cut.py`.

```sh
PY=test-results/movie/env/bin/python
EDIT=output/trailer/edit
"$PY" "$EDIT/cut.py" 10
"$PY" "$EDIT/sheet.py"
bash "$EDIT/share.sh"
```

The first command using Python rerenders part 10 and rebuilds the master by copying the video streams of all 20 parts. Omit the number for a full render. Use `cut.py join` to reassemble already rendered parts.

To change sound, edit `edit/mix.py`, run it, then run `cut.py audio` to replace audio across the parts and master. Rebuild the sharing copy afterward. The last 1.05 seconds of Blackout crossfade into the action cue. The score drops just before Warp Pop and returns on the blast at 83.43 seconds. The effects and game pickups came from the project's earlier sound sessions. Timing changes also require adjusting local effect cues and checking the musical transitions.

## Scene 19 · Stop Mirage

[Watch scene 19](parts/19-mirage.mp4) · [Ending preview](review/18-20.mp4) · [First three shots](edit/Mirage.blend) · [Extended standoff](edit/Encounter.blend)

Shots A–C use the original Mirage.blend timing. Shot D uses the last camera from Encounter.blend and runs for 3.10 seconds. Scene 19 lasts 6.50 seconds. The score returns as 07 faces Mirage and retains the original lead-in to the title.

| Shot | Blender frames at 60 fps | Action |
| --- | --- | --- |
| [A · Lockdown](edit/sources/lockdown.mp4) | 1–68 | The bars close around a thread. |
| [B · The warden](edit/sources/warden.mp4) | 69–150 | Mirage powers the cages and turns to face the intruder. |
| [C · Incoming](edit/sources/incoming.mp4) | 151–204 | 07 races down the blue corridor. |
| [D · Challenge](edit/sources/duel.mp4) | 287–472 | 07 faces Mirage and the captive threads. |

To change the last shot, edit the camera or animation in `edit/Encounter.blend`, save the project, then run these commands from the repository root. For shots A–C, use `Mirage.blend`, the frame range and source name from the table, and the render folder `test-results/cut/prison/frames`.

```sh
PY=test-results/movie/env/bin/python
EDIT=output/trailer/edit
mkdir -p test-results/cut/ninety/encounter
blender -b "$EDIT/Encounter.blend" -P "$EDIT/optix.py" -o "$PWD/test-results/cut/ninety/encounter/####" -F JPEG -f 287..472 -- --cycles-device OPTIX
"$PY" "$EDIT/plates.py" duel
"$PY" "$EDIT/cut.py" 19
"$PY" "$EDIT/sheet.py"
bash "$EDIT/share.sh"
```

To rebuild the entire Blender scene from the original Overdrive and Guardians assets, run `blender -b -P output/trailer/edit/mirage.py`. To regenerate the extended project, run `blender -b output/trailer/edit/Mirage.blend -P output/trailer/edit/encounter.py`. These commands replace their respective Blender files, including any manual edits. The former fight shots are still in `edit/sources/emerge.mp4` and `edit/sources/strike.mp4`.

## Opening and GPU cluster

[Rush hour](parts/01-rush-hour.mp4) · [Capture](parts/02-capture.mp4) · [First reply](parts/03-first-reply.mp4) · [GPU cities](parts/04-gpu-cities.mp4)

Chapters 01–04 supply the [opening film](../../public/blackout.mp4). The sharing export copies their picture and audio through the last map frame without re-encoding. The first 25 seconds use native 60 fps animation. [Thread City](edit/city.py) uses the heat sinks, capacitors and relay towers from [Tesla’s Copper Works](../../art/Copper.blend), the same hardware seen in Wake the Crew. The original lighting and radio timing carry through the blackout. Parts 02 and 03 keep the original 24 fps cadence. Part 04 uses the three 60 fps cluster shots and a 4K map capture downsampled to 1080p60. The pilot flies into the map at 1:06 and the first gameplay shot starts at 1:08. The sharing encode reserves extra detail for this transition.

The source clips are included. To regenerate the trailer-specific clips and rebuild those chapters, run the following from the repository root. The sharing step refreshes the in-game film and leaves the 24 fps source plates intact.

```sh
PY=test-results/movie/env/bin/python
EDIT=output/trailer/edit
blender -b art/opening/rush.blend --python-exit-code 1 -P art/opening/render.py \
  -P "$EDIT/city.py" -P "$EDIT/rush60.py" -o "$PWD/test-results/cut/rush60/####" -a
node art/opening/map.mjs --trailer
bash "$EDIT/film.sh"
"$PY" "$EDIT/cut.py" 1 4
"$PY" "$EDIT/sheet.py"
bash "$EDIT/share.sh"
```

[GPU-Cluster.blend](edit/GPU-Cluster.blend) supplies three clean shots to the last chapter of the opening.

| Shot | Blender frames at 60 fps | Action |
| --- | --- | --- |
| [Array](edit/sources/array.mp4) | 392–601 | The four Threads coast over the GPU cluster. |
| [Iris](edit/sources/iris.mp4) | 607–698 | Each Thread fires its underside jet to brake, cutting thrust at touchdown. |
| [Bore](edit/sources/bore.mp4) | 709–864 | The camera follows 07 through the chip. |

For a camera change, save the Blender project and render just the corresponding range. The following commands rebuild all three clips.

```sh
PY=test-results/movie/env/bin/python
EDIT=output/trailer/edit
mkdir -p test-results/cut/cluster/frames
blender -b "$EDIT/GPU-Cluster.blend" -o "$PWD/test-results/cut/cluster/frames/####" -F JPEG -f 392..601,607..698,709..864 -- --cycles-device OPTIX
"$PY" "$EDIT/plates.py" array iris bore
"$PY" "$EDIT/cut.py" 4
"$PY" "$EDIT/sheet.py"
bash "$EDIT/share.sh"
```

To reconstruct the cluster from the earlier portal rig, run `blender -b output/trailer/edit/Rescue.blend --python-exit-code 1 -P output/trailer/edit/cluster.py`. This replaces the saved GPU-Cluster.blend and any manual changes. The older descent, ignition and portal clips are still in `edit/sources/`. The First Contact clean clip `ping` uses frames 1–391 from Overdrive in `test-results/cut/contact/frames`. The title uses frames 1–220 from `edit/Signoff.blend` in `test-results/cut/title`. The source packing script uses NVIDIA NVENC.

## Gameplay

[Gameplay cut](review/05-18.mp4) · [Landing through Ada rail](review/04-07.mp4) · [NVLink](parts/08-thread-the-needle.mp4) · [Sync barrier and Warp Pop](review/09-10.mp4) · [Flight through Firehawk](review/14-16.mp4) · [Firehawk through Mirage](review/16-19.mp4)

The gameplay spans frames 4080–6510 inclusive. It uses the current levels, the game's own renderer and replay inputs with the HUD hidden. The Firehawk chase, Mirage standoff and title retain their existing renders. Keep `edit/sound/mix.wav` and the part lengths fixed for picture changes.

[game.json](edit/game.json) maps each camera shot to a [recorded clear](../../tests/pilot/clears.json), a named [Hopper route](../../tests/pilot/routes.json) or a [trailer input recording](edit/runs.json) marked with `"run": true`. Each take lists points in the form `[output frame, simulation tick, optional event]`. Frames start at zero in each source. [capture.mjs](edit/capture.mjs) advances the game at 120 Hz, interpolates between points and checks the marked events against the replay. If a level changes, move the tick to the matching action and keep the output frame fixed.

In `runs.json`, a string holds the key presses. A recording with a `tape` field can also include `x` and `z` curves. Each curve gives pairs of simulation tick and stick position. The capture interpolates between them, leaving the key presses in effect outside the curve. Tesla uses a single sweeping turn through the rings.

| Part | Action | Cue in the part at 60 fps |
| --- | --- | --- |
| 05 | One continuous Tesla run builds the crew from 4 to 32 | Pickups at 16, 44, 60, 99, 127, 143 and 159 |
| 06 | Perfect Gather over Fermi’s bank pads | Land at 72 and run across the next pad |
| 07–08 | Ada banks into three rings and rides the rail to the deck, then Maxwell’s water crossing leads into Volta’s NVLink helix | Rings at 51, 79 and 103 in part 07. The two gates align at frame 118 in part 08 |
| 09–10 | Blackwell’s sync barrier | Charge ready at 34 in part 09. The barrier rises at 45 in part 10. All 32 threads clear six enemies at 91 (1:23.433) |
| 11 | Hopper's splitRun | Split at 23, gates at 89, 127 and 164, reunion at 217 |
| 12–13 | One Volta run through the halfpipe and off the ramp | Strips at 3, 42, 66 and 132. Slow motion starts at the lip at 144 in part 12. Collect the ring at 134 and land at 137 in part 13 |
| 14–15 | Hopper glider from takeoff through the barrel roll | First gate at 89 in part 14. Second and third gates at 47 and 103 in part 15. Roll at 104 and drone hit at 114 |
| 16 | Firehawk on Ampere | Firehawk and flame at 0 (1:37.900), camera cut at 104, strikes at 118, 196 and 275 |
| 17 | Turing drone swarm | Ring at 54 and drone hits at 95, 113 and 126 |
| 18 | Surge in Ampere’s dome | Pick up Mega on the pink forge at 40 and smash the fists at 102 and 157 |

Tesla starts just past the join2 hub ring with four threads. Blackwell starts with 32 at join1 so 07 can charge before crossing the final gap. The current level layout omits the original sync barrier, so the trailer capture server adds Blackwell’s six-enemy cage from the earlier layout. The game still simulates the approach, charge and simultaneous knockouts. The capture fails if any of the six enemies survives the blast or if the barrier stays closed. The playable courses are unchanged.

The Maxwell and Volta shots centre 07 as the gates burst. Part 08 uses six extra frames at the end of `coolant` to blend the sparks into `volt`. Parts 14 and 15 use 250 consecutive frames from `arc`. The plane finishes its roll on the last beat before the cut to Firehawk.

To rebuild all gameplay with Node 26, Playwright Chromium and NVIDIA hardware encoding, run the following from the repository root. The final commands assume the six film parts are already rendered. For a fresh checkout, omit the part numbers from the `cut.py` command to rebuild all 20.

```sh
PY=test-results/movie/env/bin/python
EDIT=output/trailer/edit
node "$EDIT/capture.mjs"
"$PY" "$EDIT/plates.py" gameplay
"$PY" "$EDIT/cut.py" {5..18}
"$PY" "$EDIT/sheet.py"
bash "$EDIT/share.sh"
```

For a single shot, pass its source name to both capture and packing. For example, use `node "$EDIT/capture.mjs" guards clash`, then `"$PY" "$EDIT/plates.py" guards clash` and `"$PY" "$EDIT/cut.py" 9 10`. The guards shot crosses the chapter boundary. Set `PREVIEW=6` on the capture command for a smaller contact sample every sixth frame plus event frames under `test-results/revision/gameplay/`. Preview frames stay separate from the full-size captures.

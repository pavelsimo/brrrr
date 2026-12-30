# BRRRR trailer

**[Watch the official trailer (1:59)](../../docs/trailer.mp4)** · [Scene sheet](Scenes.jpg) · [Timings](edit/index.tsv) · [Earlier cuts](../../archive/trailers/README.md)

Blackout plays in full. At 1:08 the crew starts picking up threads to the action score. The 20 chapters run 118.68 seconds at 1920 × 1080 and 60 fps.

## Where files belong

| File | Purpose |
| --- | --- |
| [docs/trailer.mp4](../../docs/trailer.mp4) | Official video for the README and sharing |
| [BRRRR.mp4](BRRRR.mp4) | Local high-quality master with the continuous stereo mix |
| [BRRRR-share.mp4](BRRRR-share.mp4) | Local two-pass H.264 export, identical to the official video |
| [edit/](edit/) | Editable shots, sound, Blender projects and scripts |
| [parts/](parts/) and [review/](review/) | Local chapter renders and previews for checking cuts |

Run commands from the repository root. After rebuilding the master, run `bash output/trailer/edit/share.sh`. This preserves the master’s audio and chapter markers, then runs [trailer.sh](../../art/opening/trailer.sh) to copy the export to `docs/trailer.mp4` and derive the GIF and poster from that same video. To refresh just the README files from an existing sharing export, run `bash art/opening/trailer.sh`.

## Replace one scene

For a review, use the number on the scene sheet. For example, 09 shows the barrier and 10 shows the Warp Pop. You can change either independently.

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

Parts 01–04 contain the complete [opening film](../../public/blackout.mp4), with its dialogue and stereo mix. The map flyover at the end leads into the first crew pickup shot at 1:08. The original 24 fps frames alternate between three and two display frames at 60 fps. Part 05 and all subsequent gameplay run at 60 fps.

After [exporting the Blender edit](../../art/opening/README.md#export-the-edit), refresh the opening, chapter timings, scene sheet and sharing copy from the repository root.

```sh
PY=test-results/movie/env/bin/python
EDIT=output/trailer/edit
"$PY" "$EDIT/mix.py"
"$PY" "$EDIT/cut.py" 1 2 3 4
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
"$PY" art/opening/plates.py 08-Cluster 09-Iris 10-Portal
bash art/opening/encode.sh
```

To reconstruct the cluster from the earlier portal rig, run `blender -b output/trailer/edit/Rescue.blend --python-exit-code 1 -P output/trailer/edit/cluster.py`. This replaces the saved GPU-Cluster.blend and any manual changes. The older descent, ignition and portal clips are still in `edit/sources/`. The First Contact clean clip `ping` uses frames 1–391 from Overdrive in `test-results/cut/contact/frames`. The title uses frames 1–220 from `edit/Signoff.blend` in `test-results/cut/title`. The source packing script uses NVIDIA NVENC.

## Gameplay

[Watch the landing through Gather](review/04-07.mp4) · [06 · Gather](parts/06-gather.mp4) · [07 · Ada rail](parts/07-ada-rail.mp4)

The Volta jump ends at 73.05 seconds. The crew then banks along the Ada rail for 189 frames, picking up three crystals before the tunnel cut at 76.20 seconds. Recapture with `node output/trailer/edit/capture.mjs bank`, then run `plates.py bank` and `cut.py 7` with the Python environment above.

Part 05 is one 60 fps Rubin camera move from simulation tick 204 through 562. The crew starts at four and gains four threads with each of seven pickups. The counter and its sounds use the same event frames from `timeline.py`. To recapture, run `node output/trailer/edit/capture.mjs recruits`, then use `plates.py recruits` and `cut.py 5` as above. The recurring ping comes from the game's sound effects in `game.f32`.

The game runs at 120 ticks per second. Most shots use two ticks per 60 fps frame. Part 09 ends on tick 6479. Part 10 begins on tick 6481 with the final 45 frames of the approach. At tick 6571 it switches to the orbit camera, captured at one tick per frame. The edit advances two ticks per frame on the approach and exit, and one tick per frame for the 58 frames around Warp Pop. The blast starts at local frame 91 and the last bot breaks at frame 138. Parts 14 and 15 also use a stride of 2 to play their original captures at game speed.

The current game captures for parts 05–10, 17 and 18 use `capture.mjs`, `game.json` and the game's recorded clears. To recapture the ambush, run the following with Node 26 and Playwright Chromium on the accelerated desktop.

```sh
node "$EDIT/capture.mjs" guards clash
"$PY" "$EDIT/plates.py" guards clash
"$PY" "$EDIT/cut.py" 9 10
```

### Surge and Deadlock

[Watch Firehawk through Mirage](review/16-19.mp4) · [17 · Surge](parts/17-surge.mp4) · [18 · Deadlock](parts/18-deadlock.mp4)

Firehawk is the last chase. On Ampere, 07 collects the Thread Block and smashes Surge’s first gauntlet. On Hopper, 07 jumps over Deadlock’s dive and lands on the exposed eye. The rebound cuts to Mirage’s prison in scene 19.

Scene 17 uses Ampere ticks 6342–6563. Advance two ticks per frame until the hit at tick 6532, then one per frame through the recoil. Scene 18 uses one tick per frame for Hopper ticks 7390–7597. The side view starts at tick 7492. The stomp at tick 7547 lands on local frame 157.

```sh
PY=test-results/movie/env/bin/python
EDIT=output/trailer/edit
node "$EDIT/capture.mjs" surge deadlock
"$PY" "$EDIT/plates.py" surge deadlock
"$PY" "$EDIT/mix.py"
"$PY" "$EDIT/cut.py" 17 18
"$PY" "$EDIT/cut.py" audio
"$PY" "$EDIT/sheet.py"
bash "$EDIT/share.sh"
```

The remaining gameplay comes from selected existing HUD-free recordings. Their clean clips are included in the sources folder. All frame ranges in the edit use 60 fps, including the slow-motion shots.

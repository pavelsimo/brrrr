# Blackout

[Watch the opening](../../public/blackout.mp4) · [Open the Blender edit](../../output/opening/Blackout.blend)

The game plays the first four chapters of the [official trailer](../../docs/trailer.mp4) at 1920 × 1080 and 60 fps. All 4,080 frames and the stereo mix come directly from the trailer. The film ends at 1:08, just before Wake the Crew.

The 24 fps Blender edit supplies the radio captions and the middle two chapters. Keep the edit next to its `plates/` directory and `mix.wav`. The two typefaces are packed into the Blender file. The speaker and dialogue strips on channels 6 and 5 are editable text. The soundtrack uses instrumental music, radio chirps and effects.

| Time | Picture | Source |
| --- | --- | --- |
| 0–25 s | The commute, 08’s gift to 07 and Mirage taking over three screens | [Thread City](../../output/trailer/edit/city.py) and [60 fps animation](../../output/trailer/edit/rush60.py) over [rush.blend](rush.blend) |
| 25–38 s | Mirage strikes the tower’s core and the circuits turn red | [rise.blend](rise.blend), frames 1–312 |
| 38–43.58 s | The pulse cuts the fleeing Threads’ thrusters and lifts them into cells | [capture.blend](capture.blend), frames 1–134 |
| 43.58–45.5 s | The warden | [Trailer prison](../../output/trailer/edit/Mirage.blend) |
| 45.5–49.5 s | 08 loses contact | [reply.blend](reply.blend), frames 1–96 |
| 49.5–52.5 s | 07 traces the signal from 08’s gift | [Overdrive](../Overdrive.blend) |
| 52.5–58.5 s | The packet opens 08’s cell and three threads answer | [reply.blend](reply.blend), frames 97–240 |
| 58.5–66 s | Flight to the processor | [Trailer cluster](../../output/trailer/edit/GPU-Cluster.blend) |
| 66–68 s | Arrival on the map | [4K flight capture](map.mjs) with `--trailer` |

## Sync the game with the trailer

The [trailer export](trailer.sh) updates the game film automatically. To refresh just the game from an existing `docs/trailer.mp4`, run this from the repository root with FFmpeg and ffprobe.

```sh
bash art/opening/encode.sh
```

This copies the picture and sound without re-encoding. Chapter 05 sets the cutoff. The final 1.05 seconds include the trailer’s crossfade into the action cue.

## Edit the source

For Thread City or the map flight, follow the [60 fps opening steps](../../output/trailer/README.md#opening-and-gpu-cluster). For changes to the middle scenes or captions, save the Blender edit and render the base film before rebuilding chapters 01–04. If the sound changes, update `output/opening/mix.wav`, run `python output/trailer/edit/mix.py` and follow the [trailer audio instructions](../../output/trailer/README.md#replace-one-scene).

## Replace one shot

Edit the camera or animation in the corresponding scene. For example, to replace the street chase, render its 134 frames and regenerate just that plate. Keep the duration the same so the dialogue and music stay in sync.

```sh
blender -b art/opening/capture.blend -P art/opening/render.py \
  -o "$PWD/test-results/opening/capture/####" -f 1..134
python art/opening/plates.py 03-Lockdown
bash art/opening/encode.sh --render-base
python output/trailer/edit/cut.py 1 2 3 4
python output/trailer/edit/sheet.py
bash output/trailer/edit/share.sh
```

The optional render settings use seven Cycles samples and OptiX on an RTX workstation. Omit the Python render settings to use the scene’s own device and sample count. Set `CPU=1` when running [plates.py](plates.py) to encode with libx264 on machines without NVENC.

For the 24 fps base map, run `node art/opening/map.mjs` with Playwright Chromium and then `python art/opening/plates.py 11-Tesla`. The offline camera saves 48 lossless 3840 × 2160 frames. The plate scales them to 1080p with Lanczos filtering. The trailer and game use the separate 120-frame `map60` capture for these two seconds.

## Rebuild from source

Each scene generator replaces its Blender file. Save manual edits separately before rebuilding. Build the commute before the chase because the chase imports the street from `rush.blend`. The generators use [stage.py](stage.py) with the original [Overdrive](../Overdrive.blend) and [Guardians](../Guardians.blend) assets. The conform and sound scripts use the [trailer edit](../../output/trailer/edit/) for its clean footage, fonts and effects. The new instrumental score is in [score.wav](../../output/opening/score.wav). The mix requires NumPy and SciPy.

```sh
for scene in rush rise capture reply; do
  blender -b --python-exit-code 1 -P "art/opening/$scene.py"
  blender -b "art/opening/$scene.blend" -P art/opening/render.py \
    -o "$PWD/test-results/opening/$scene/####" -a
done
node art/opening/map.mjs
python art/opening/plates.py
python art/opening/mix.py
blender -b --factory-startup --python-exit-code 1 -P art/opening/cut.py
bash art/opening/encode.sh --render-base
```

This creates the base render under `test-results/opening/`. Rebuild chapters 01–04 and run the sharing export as above to publish the opening locally.

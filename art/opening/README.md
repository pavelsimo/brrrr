# Blackout

[Watch the opening](../../public/blackout.mp4) · [Open the Blender edit](../../output/opening/Blackout.blend)

The film runs for 68 seconds at 1920 × 1080 and 24 fps. Keep the edit next to its `plates/` directory and `mix.wav`. The two typefaces are packed into the Blender file. The speaker and dialogue strips on channels 6 and 5 are editable text. The soundtrack uses instrumental music, radio chirps and effects.

| Time | Picture | Source |
| --- | --- | --- |
| 0–25 s | The commute, the catch and Mirage taking over three screens | [rush.blend](rush.blend), frames 1–600 |
| 25–38 s | Mirage fires a beam into the central tower | [rise.blend](rise.blend), frames 1–312 |
| 38–43.58 s | The pulse cuts the fleeing Threads’ thrusters and lifts them into cells | [capture.blend](capture.blend), frames 1–134 |
| 43.58–45.5 s | The warden | [Trailer prison](../../output/trailer/edit/Mirage.blend) |
| 45.5–49.5 s | 08 loses contact | [reply.blend](reply.blend), frames 1–96 |
| 49.5–52.5 s | 07 sends a ping | [Overdrive](../Overdrive.blend) |
| 52.5–58.5 s | The packet opens 08’s cell and three threads answer | [reply.blend](reply.blend), frames 97–240 |
| 58.5–66 s | Flight to the processor | [Trailer cluster](../../output/trailer/edit/GPU-Cluster.blend) |
| 66–68 s | Arrival on the map | [4K flight capture](map.mjs) |

## Export the edit

From the repository root, use Blender 5.3 and FFmpeg with libx264 and AAC. Save your changes to the edit first. This renders the sequencer, muxes the stereo master and replaces the game's MP4. Change the sound in `mix.wav` for both the edit and web export.

```sh
bash art/opening/encode.sh
```

## Refresh the trailer

After exporting Blackout, follow the [opening rebuild steps](../../output/trailer/README.md#opening-and-gpu-cluster) to refresh chapters 01–04 and the stereo mix. The [official trailer](../../docs/trailer.mp4) plays the complete film. The action score fades in over the final 1.05 seconds of flight and gameplay starts at 1:08. The sharing export also refreshes the README video, loop and poster.

## Replace one shot

Edit the camera or animation in the corresponding scene. For example, to replace the street chase, render its 134 frames and regenerate just that plate. Keep the duration the same so the dialogue and music stay in sync.

```sh
blender -b art/opening/capture.blend -P art/opening/render.py \
  -o "$PWD/test-results/opening/capture/####" -f 1..134
python art/opening/plates.py 03-Lockdown
bash art/opening/encode.sh
```

The optional render settings use seven Cycles samples and OptiX on an RTX workstation. Omit the Python render settings to use the scene’s own device and sample count. Set `CPU=1` when running [plates.py](plates.py) to encode with libx264 on machines without NVENC.

For the map, run `node art/opening/map.mjs` with Playwright Chromium and then `python art/opening/plates.py 11-Tesla`. The offline camera saves 48 lossless 3840 × 2160 frames. The plate scales them to 1080p with Lanczos filtering. The web encoders allocate extra bitrate to the moving city from 66 to 68 seconds.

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
bash art/opening/encode.sh
```

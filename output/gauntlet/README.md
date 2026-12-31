# BRRRR review kit

[Campaign board](index.html) · [Edits and judges](review.md) · [Reference log](references.md) · [Jump trials](jumps.md) · [Links](nvlink/README.md)

Open the board in a browser. Each city has overhead and height drawings, aligned input timelines, before and after highlights and an encounter list. Hover or touch the timeline to follow a run. Use Thirds to compare cities of different lengths.

## Play or judge

Extract [the build](BRRRR.zip) to its own directory. Run `python3 play.py` for the production game or `python3 play.py --replay` for the replay viewer. On Windows use `py` in place of `python3`. Both use the same local server on port 4398. While it runs, open [the game](http://127.0.0.1:4398/brrrr/) or [the viewer](http://127.0.0.1:4398/replay/).

Select an era, a city and a route. The viewer starts paused at a crossing. Use Spawn for the full run, Guardian to see the first hit, or scrub the timeline. P pauses and H hides the controls. Click Take control, steer with WASD, hold Shift for Gather, use Space for Jump and B for Brake. Click Back to tape to restore the recording at that time. The viewer uses raw simulation controls, low graphics, no sound, no normal HUD, no scoring persistence and shared current assets. In the full game, use Settings for Gather behavior and accessibility options.

To compare a pair, choose Shuffle A/B. It hides the selector names and randomizes the order within this browser tab. Scenery and in-world clues remain. Record the time you first understood the choice, take control for another attempt, then select the other run. Choose Reveal A/B to see the assignments.

## Reproduce

Run these commands from the repository root with Node 26, Playwright Chromium, Python 3 and FFmpeg. The production game requires only the normal project toolchain.

```sh
npm test
npm run build
npm run smoke
GPU=1 REPLAY=1 npm run smoke
node output/gauntlet/telemetry.mjs output/gauntlet/after.json /tmp/checked.json
cmp output/gauntlet/after.json /tmp/checked.json
node output/gauntlet/atlas.mjs after
node output/gauntlet/compare.mjs after
node output/gauntlet/jumps.mjs
node output/gauntlet/board.mjs
node output/gauntlet/capture.mjs after
node output/gauntlet/reel.mjs
bash output/gauntlet/skills.sh
bash output/gauntlet/nvlink/reels.sh
node output/gauntlet/desk.mjs
python3 output/gauntlet/package.py
```

The board embeds the telemetry and city notes. Keep the adjacent film directories with it. [Before](before.json) and [after](after.json) hold run-length-encoded 120 Hz inputs, 10 Hz samples and timestamped events. Ordinary means a comparison route. Fast means the quicker first strike among the tested routes. The two labels do not measure skill. The preserved intermediate layout in `variants/` predates the final joins.

The desk builder preserves the bundled baseline by default. To rebuild both snapshots, give it a path to the original e4fc4f9 source with dependencies installed. Set ROOT to that checkout for `node output/gauntlet/capture.mjs before`. Baseline telemetry requires the original simulation. The historical replay code retains the original course names and geometry.

With the extracted server running, run `node output/gauntlet/check-replays.mjs http://127.0.0.1:4398/replay/` for all 48 browser simulations. [Browser production replays](browser-replays.txt) and [workstation timings](performance.txt) are separate measurements. Run `node tests/course-perf.mjs` and `node tests/render-budget.mjs` on an accelerated desktop to repeat the timings.

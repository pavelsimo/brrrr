#!/bin/bash
set -eu
d=output/gauntlet
t=$(mktemp -d)
trap 'rm -r "$t"' EXIT
node "$d/highlights.mjs"
node "$d/highlights.mjs" ampere-center ampere-rescue fermi-rescue
echo '{"maxwell":{"fast":{"tape":"498w","checkpoint":{"id":"dispatch","tick":540,"dz":-5},"frames":[[0,0,10,362]]}}}' >"$t/maxwell.json"
TAPES="$t/maxwell.json" DURATION=4.1 FPS=24 node "$d/capture.mjs" shortcuts maxwell
export TAPES="$d/after.json" FPS=24
LINE=ordinary kepler=95 node "$d/capture.mjs" shortcuts kepler
rubin=345 turing=575 blackwell=380 node "$d/capture.mjs" shortcuts rubin turing blackwell
bash "$d/stitch.sh"

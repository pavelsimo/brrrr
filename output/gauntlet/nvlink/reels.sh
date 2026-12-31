#!/usr/bin/env bash
# Run from the repository root. Optional first argument is the baseline source tree.
set -euo pipefail
out=output/gauntlet/nvlink
frames=test-results/nvlink
capture() {
  local mode="$1" source="$2" bonus="$3"
  ROOT="$source" OUT="$frames/$mode" REEL=1 BONUS="$bonus" node "$out/capture.mjs"
  local -a views=()
  for city in volta maxwell turing blackwell; do
    views+=(-framerate 24 -i "$frames/$mode/$city/clip-%04d.jpg")
  done
  ffmpeg -y -hide_banner -loglevel error "${views[@]}" -filter_complex '[0][1][2][3]xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0,format=yuv420p' \
    -an -c:v libx264 -threads 8 -preset fast -crf 20 -movflags +faststart "$out/$mode.mp4"
}
capture mint . ''
capture gold . yes
if [[ -n "${1:-}" ]]; then capture before "$1" ''; fi
cp "$frames/mint/volta/still-0240.jpg" "$out/volta.jpg"
cp "$frames/mint/maxwell/still-0435.jpg" "$out/maxwell.jpg"
cp "$frames/mint/turing/still-0435.jpg" "$out/turing.jpg"
cp "$frames/mint/blackwell/still-0240.jpg" "$out/blackwell.jpg"
ffmpeg -y -hide_banner -loglevel error -i "$out/volta.jpg" -i "$out/maxwell.jpg" \
  -i "$out/turing.jpg" -i "$out/blackwell.jpg" -filter_complex '[0][1][2][3]xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0' \
  -q:v 2 -frames:v 1 "$out/stills.jpg"

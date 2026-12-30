#!/usr/bin/env bash
# From the repository root, render the timeline and encode a streaming copy.
set -eu
work=test-results/opening
mkdir -p "$work"
if [[ ${1:-} != --encode-only ]]; then
  blender -b output/opening/Blackout.blend -o "$PWD/$work/Blackout" -a
fi
master="$work/Blackout0001-1632.mp4"
for pass in 1 2; do
  output=(-an -f null /dev/null)
  if [[ $pass == 2 ]]; then
    output=(-map 1:a -c:a aac -b:a 192k -movflags +faststart -metadata title="BRRRR • Blackout" "$work/web.mp4")
  fi
  ffmpeg -y -v error -i "$master" -i output/opening/mix.wav -map 0:v \
    -c:v libx264 -preset medium -b:v 6500k -maxrate 24000k -bufsize 30000k -x264-params zones=1584,1631,b=2.5 \
    -pix_fmt yuv420p -g 48 -pass "$pass" -passlogfile "$work/encode" "${output[@]}"
done
ffmpeg -v error -xerror -i "$work/web.mp4" -f null -
cp "$work/web.mp4" public/blackout.mp4

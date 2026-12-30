#!/usr/bin/env bash
# Smaller copy for sharing with the same sound and chapter markers.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p ../../../test-results/cut
work=$(mktemp -d ../../../test-results/cut/web.XXXXXXXX)
trap 'rm -rf -- "$work"' EXIT
# Both passes read the same master even if another scene gets rebuilt.
cp --reflink=auto ../BRRRR.mp4 "$work/master.mp4"
opts=(-hide_banner -loglevel warning -stats -y -i "$work/master.mp4" -map 0:v -c:v libx264 -preset fast -b:v 6300k -x264-params zones=3960,4079,b=2.5 -pix_fmt yuv420p -g 120 -passlogfile "$work/log")
ffmpeg "${opts[@]}" -pass 1 -an -f null -
ffmpeg "${opts[@]}" -pass 2 -map 0:a -c:a copy -map_chapters 0 -movflags +faststart "$work/share.mp4"
frames() {
  ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "$1"
}
test "$(frames "$work/master.mp4")" = "$(frames "$work/share.mp4")"
cmp -s "$work/master.mp4" ../BRRRR.mp4 || { echo 'Master changed during export. Run again.' >&2; exit 1; }
mv "$work/share.mp4" ../BRRRR-share.mp4
bash ../../../art/opening/trailer.sh

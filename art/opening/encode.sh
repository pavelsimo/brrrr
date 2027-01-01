#!/usr/bin/env bash
# The in-game intro is the published trailer up to the first gameplay frame.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ ${1:-} == --render-base ]]; then
  # The editable 24 fps sequencer supplies the dialogue matte and middle shots.
  mkdir -p test-results/opening
  blender -b output/opening/Blackout.blend -o "$PWD/test-results/opening/Blackout" -a
  exit
fi

trailer=docs/trailer.mp4
end=$(ffprobe -v error -show_entries chapter=start_time -of csv=p=0 "$trailer" | sed -n '5p')
[[ $end == 68.000000 ]] || { echo "Expected gameplay to start at 68s, found ${end:-no chapter 05}" >&2; exit 1; }

work=$(mktemp -d public/.blackout.XXXXXXXX)
trap 'rm -rf -- "$work"' EXIT
movie="$work/blackout.mp4"
# -t alone keeps two reordered gameplay frames. Drop by presentation time
# and shorten the final AAC packet duration to end both tracks on the cut.
ffmpeg -v error -xerror -i "$trailer" -t "$end" -map 0:v:0 -map 0:a:0 -c copy \
  -bsf:v "noise=amount=0:drop=gte(pts*tb\\,$end)" \
  -bsf:a "setts=duration=min(DURATION\\,$end/TB-PTS)" \
  -map_chapters -1 -map_metadata -1 -metadata title="BRRRR • Blackout" -movflags +faststart "$movie"
test "$(ffprobe -v error -select_streams v -show_entries stream=nb_frames -of csv=p=0 "$movie")" = 4080
test "$(ffprobe -v error -show_entries stream=duration -of csv=p=0 "$movie")" = "$end"$'\n'"$end"
ffmpeg -v error -xerror -i "$movie" -f null -
mv "$movie" public/blackout.mp4

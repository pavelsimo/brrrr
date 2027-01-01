#!/usr/bin/env bash
# Publish the chaptered export locally without re-editing its picture or sound.
set -euo pipefail
cd "$(dirname "$0")/../.."
source_mp4=output/trailer/BRRRR-share.mp4
work=$(mktemp -d docs/.trailer.XXXXXXXX)
trap 'rm -rf -- "$work"' EXIT
movie="$work/trailer.mp4"
cp --reflink=auto "$source_mp4" "$movie"

# Reject an incomplete export before replacing any README assets.
ffmpeg -v error -xerror -i "$movie" -map 0:v:0 -map 0:a:0 -f null -
ffmpeg -v error -ss 38.625 -i "$movie" -frames:v 1 -quality 91 "$work/trailer.webp"

# A 9.5 s silent preview cut from the same file. Avoid mid-dialogue cuts.
clip() {
  ffmpeg -v error -ss "$1" -i "$movie" -frames:v "$2" -an \
    -vf 'fps=10,scale=544:306:flags=lanczos' -pix_fmt rgb24 -f rawvideo -
}
{
  clip 17.75 10  # Rush hour
  clip 32.40 6   # Mirage
  clip 38.10 7   # Capture
  clip 69.20 8   # Crew
  clip 71.57 8   # Tile Bridge
  clip 75.33 8   # Rubin sky metro
  clip 76.95 11  # Kepler whale
  clip 80.98 8   # Reduction Beam
  clip 83.10 10  # Warp Pop
  clip 113.45 10 # Standoff
  clip 116.50 9  # Title
} | ffmpeg -v error -f rawvideo -s 544x306 -pix_fmt rgb24 -r 10 -i - \
  -filter_complex 'split[a][b];[a]palettegen=stats_mode=single[p];[b][p]paletteuse=new=1:dither=bayer:bayer_scale=3' \
  -loop 0 "$work/trailer.gif"

cmp "$movie" "$source_mp4"
mv "$work"/trailer.{mp4,webp,gif} docs/
bash art/opening/encode.sh

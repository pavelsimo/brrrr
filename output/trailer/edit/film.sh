#!/usr/bin/env bash
# Pack the 60 fps shots shared by the trailer and in-game opening.
set -euo pipefail
cd "$(dirname "$0")/../../.."
dir=test-results/cut
pack() {
  local name=$1 frames=$2 format=$3 filter=$4 first=${5:-1} folder=${6:-$1}
  local output="output/trailer/edit/sources/$name.mp4"
  ffmpeg -y -v error -framerate 60 -start_number "$first" -i "$dir/$folder/%04d.$format" \
    -frames:v "$frames" -vf "$filter" -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
    -c:v h264_nvenc -preset p6 -cq 11 -b:v 0 -g 60 "$output"
  test "$(ffprobe -v error -select_streams v -show_entries stream=nb_frames -of csv=p=0 "$output")" = "$frames"
}
color='scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p'
if [[ ${1:-} != "map" ]]; then
  pack rush60 540 jpg "$color,fade=in:0:25"
  pack catch60 588 jpg "$color" 541 rush60
  pack hijack60 372 jpg "$color" 1129 rush60
fi
if [[ ${1:-} != "city" ]]; then
  pack map60 120 png 'scale=1920:1080:flags=lanczos+accurate_rnd:out_color_matrix=bt709:out_range=tv,format=yuv420p,fade=in:0:15:color=white,fade=out:80:40'
fi

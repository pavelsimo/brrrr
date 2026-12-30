#!/usr/bin/env bash
# From the repository root, render each saved animation with Blender 5.3.
# for name in Railjaw Pulseclaw Nullkraken Prismfang; do
#   blender -b "art/pursuers/$name.blend" -P art/pursuers/render.py -o "/tmp/frames/$name/film" -a
# done
# bash art/pursuers/reel.sh /tmp/frames
# Omit the -P argument and its script path to render without OptiX.
# Pass the parent of the four directories containing film0001.png … film0144.png.
set -eu
frames=$(realpath "${1:?Supply the render directory}")
out=$(realpath "$(dirname "$0")/../../output")/pursuers
mkdir -p "$out"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
title=$(fc-match -f '%{file}' 'Liberation Sans:style=Bold Italic')
mono=$(fc-match -f '%{file}' 'JetBrainsMono NF:style=Bold')
echo ';FFMETADATA1' > "$tmp/meta"
start=0
while read -r name level course accent attack; do
    f="$frames/$name/film%04d.png"
    test -f "$frames/$name/film0144.png"
    ffmpeg -nostdin -loglevel error -y -framerate 24 -i "$f" -frames:v 144 -c:v libx264 -preset fast -crf 15 -pix_fmt yuv420p -movflags +faststart "$out/$name.mp4"
    filter="pad=1600:1000:0:0:color=0x070d1d,drawbox=x=44:y=930:w=6:h=40:color=0x$accent:t=fill"
    filter+=",drawtext=fontfile=$title:text='$name':fontsize=48:x=72:y=950-text_h/2:fontcolor=white"
    filter+=",drawtext=fontfile=$mono:text='$level  /  ${course/_/ }':fontsize=28:x=427:y=950-text_h/2:fontcolor=0x$accent"
    filter+=",drawtext=fontfile=$mono:text='$attack':fontsize=27:x=w-text_w-44:y=950-text_h/2:fontcolor=0xd7e3fa"
    ffmpeg -nostdin -loglevel error -y -framerate 24 -i "$f" -frames:v 144 -vf "$filter" -c:v libx264 -preset fast -crf 16 -pix_fmt yuv420p "$tmp/$name.mp4"
    echo "file '$tmp/$name.mp4'" >> "$tmp/parts"
    printf '[CHAPTER]\nTIMEBASE=1/1000\nSTART=%d\nEND=%d\ntitle=%s\n' "$start" "$((start+6000))" "$name" >> "$tmp/meta"
    start=$((start+6000))
done <<'CAST'
Railjaw 08 MAXWELL ff9553 Magnetic mines
Pulseclaw 10 TURING 49eaff Sonic shockwaves
Nullkraken 11 BLACKWELL ca93ff Gravity well
Prismfang 12 ADA_LOVELACE ffd378 Refracted lasers
CAST
ffmpeg -nostdin -loglevel error -y -f concat -safe 0 -i "$tmp/parts" -i "$tmp/meta" -map 0:v -map_chapters 1 -c copy -movflags +faststart "$out/Pursuers.mp4"

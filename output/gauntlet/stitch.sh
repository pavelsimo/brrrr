#!/bin/bash
set -eu
d=output/gauntlet
t=$(mktemp -d)
trap 'rm -r "$t"' EXIT
for id in tesla hopper hopper-local volta ampere kepler rubin fermi maxwell pascal turing blackwell ada
do
  printf "file '%s/%s/shortcuts/%s.mp4'\n" "$PWD" "$d" "$id" >> "$t/list"
done
ffmpeg -v error -y -f concat -safe 0 -i "$t/list" -c copy -movflags +faststart "$d/skills.mp4"

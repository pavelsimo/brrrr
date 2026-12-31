#!/usr/bin/env bash
# From the repository root, after rendering Arrival.blend and running mix.py.
set -eu
dir=test-results/vault
mkdir -p "$dir/fonts"
cp output/trailer/edit/{bold,sans}.ttf "$dir/fonts/"
ffmpeg -v error -y -framerate 24 -i "$dir/frames/%04d.jpg" -i "$dir/mix.wav" \
  -filter_complex "
    [0:v]scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,
      fade=in:st=0:d=0.16,fade=out:st=12.36:d=0.1[picture];
    gradients=s=1920x1080:r=24:d=12.5:speed=0:x0=510:y0=500:x1=1100:y1=642:
      c0=0x080416@0.95:c1=0x080416@0,format=yuva420p,
      fade=in:st=9.87:d=0.36:alpha=1,fade=out:st=12.14:d=0.19:alpha=1[shade];
    [picture][shade]overlay=shortest=1,crop=1920:920,pad=1920:1080:0:80,
      ass=art/vault/titles.ass:fontsdir=test-results/vault/fonts" \
  -c:v libx264 -preset slow -crf 21 -maxrate 8M -bufsize 12M -g 48 \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a aac -b:a 192k -movflags +faststart -metadata title="BRRRR • The Last Signal" \
  "$dir/arrival.mp4"
ffmpeg -v error -xerror -i "$dir/arrival.mp4" -f null -
cp "$dir/arrival.mp4" public/mirage.mp4

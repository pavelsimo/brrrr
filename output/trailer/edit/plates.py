"""Pack full-resolution Blender and game frames as editable source clips."""

import json
import subprocess as sp
import sys
from pathlib import Path

root = Path(__file__).resolve().parent
cache = root.parents[2] / "test-results/cut"


def encode(name, files):
    path = root / "sources" / f"{name}.mp4"
    print(name, len(files), flush=True)
    for file in files:
        if not file.exists():
            raise FileNotFoundError(file)

    p = sp.Popen(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "image2pipe",
            "-c:v",
            "mjpeg",
            "-framerate",
            "60",
            "-i",
            "-",
            "-vf",
            "scale=1920:1080:flags=lanczos:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p",
            "-colorspace",
            "bt709",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-c:v",
            "h264_nvenc",
            "-preset",
            "p6",
            "-rc",
            "vbr",
            "-cq",
            "11",
            "-b:v",
            "0",
            "-g",
            "60",
            str(path),
        ],
        stdin=sp.PIPE,
    )
    for f in files:
        p.stdin.write(f.read_bytes())
    p.stdin.close()
    assert p.wait() == 0, name


# Game captures are already retimed to the 60 fps edit.
for name, shot in json.loads((root / "game.json").read_text()).items():
    if len(sys.argv) == 1 or name in sys.argv or "gameplay" in sys.argv:
        last = shot["takes"][-1][-1][0]
        encode(
            name,
            [cache / "gameplay" / name / f"{i:05}.jpg" for i in range(last + 1)],
        )

for name, first, last in [
    ("team", 214, 389),
    ("approach", 394, 599),
    ("ignition", 605, 699),
    ("portal", 703, 864),
    ("title", 1, 220),
]:
    if len(sys.argv) == 1 or name in sys.argv:
        encode(
            name,
            [
                cache / ("title" if name == "title" else "portal") / f"{i:04}.jpg"
                for i in range(first, last + 1)
            ],
        )

# Mirage is a single Blender timeline with four independently replaceable shots.
for name, first, last in [
    ("lockdown", 1, 68),
    ("warden", 69, 150),
    ("incoming", 151, 204),
    ("challenge", 205, 337),
]:
    if len(sys.argv) == 1 or name in sys.argv:
        encode(
            name,
            [
                cache / "prison" / "frames" / f"{i:04}.jpg"
                for i in range(first, last + 1)
            ],
        )

# Original Overdrive Blender renders from the First Contact opening.
for name, first, last in [("ping", 1, 391), ("descent", 392, 601)]:
    if len(sys.argv) == 1 or name in sys.argv:
        encode(
            name,
            [
                cache / "contact" / "frames" / f"{i:04}.jpg"
                for i in range(first, last + 1)
            ],
        )


# The three GPU-Cluster shots cut on the camera markers, excluding the handles.
for name, first, last in [("array", 392, 601), ("iris", 607, 698), ("bore", 709, 864)]:
    if len(sys.argv) == 1 or name in sys.argv:
        encode(
            name,
            [
                cache / "cluster" / "frames" / f"{i:04}.jpg"
                for i in range(first, last + 1)
            ],
        )

# Only the final angle uses the longer Blender performance.
if len(sys.argv) == 1 or "duel" in sys.argv:
    encode(
        "duel",
        [cache / "ninety" / "encounter" / f"{i:04}.jpg" for i in range(287, 473)],
    )

"""Conform new renders and clean trailer plates to 24 fps without frame blending."""

import os
import subprocess as sp
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
work = root / "test-results/opening"
trailer = root / "output/trailer/edit/sources"
out = root / "output/opening/plates"
out.mkdir(parents=True, exist_ok=True)
encoder = (
    ["-c:v", "libx264", "-preset", "fast", "-crf", "13"]
    if os.getenv("CPU")
    else ["-c:v", "h264_nvenc", "-preset", "p6", "-cq", "12", "-b:v", "0"]
)


def plate(name, src, frames, start=0, effect=""):
    if len(sys.argv) > 1 and name not in sys.argv[1:]:
        return
    if src == "map":
        args = ["-framerate", "24", "-start_number", "1", "-i", str(work / "map/%04d.png")]
        vf = "scale=1920:1080:flags=lanczos+accurate_rnd:out_color_matrix=bt709:out_range=tv,format=yuv420p"
    elif src in ["rush", "rise", "capture", "reply"]:
        args = [
            "-framerate",
            "24",
            "-start_number",
            str(start + 1),
            "-i",
            str(work / src / "%04d.jpg"),
        ]
        vf = "scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p"
    else:
        args = ["-i", str(trailer / (src + ".mp4"))]
        vf = f"trim=start_frame={start},setpts=PTS-STARTPTS"
        if src == "warden":
            # Hold on Mirage for the last line.
            count = 82
            vf += f",setpts=PTS*{frames * 60 / (count * 24)}"
        vf += ",fps=24"
    output = out / (name + ".mp4")
    sp.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            *args,
            "-an",
            "-vf",
            vf + effect,
            "-frames:v",
            str(frames),
            *encoder,
            "-colorspace",
            "bt709",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-g",
            "24",
            str(output),
        ],
        check=True,
    )
    total = sp.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v",
            "-show_entries",
            "stream=nb_frames",
            "-of",
            "csv=p=0",
            str(output),
        ]
    )
    assert int(total) == frames, (name, frames, total)
    print(name, frames, flush=True)


plate("01-Rush", "rush", 600, effect=",fade=in:0:10")
plate("02-Eclipse", "rise", 312)
plate("03-Lockdown", "capture", 134)
plate("04-Warden", "warden", 46)
plate("05-Isolation", "reply", 96, effect=",fade=out:80:16")
plate("06-Ping", "ping", 72)
plate("07-Reply", "reply", 144, 96)
plate("08-Cluster", "array", 84)
plate("09-Iris", "iris", 36)
plate("10-Portal", "bore", 60, 5)
plate("11-Tesla", "map", 48, effect=",fade=in:0:6:color=white,fade=out:32:16")

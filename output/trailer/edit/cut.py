"""Render selected part numbers, or all parts, then mux the continuous mix."""

import math
import os
import subprocess as sp
import sys
from functools import lru_cache
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from timeline import wake_frames, gold, length, parts, start

os.chdir(Path(__file__).parent)
Path("../parts").mkdir(exist_ok=True)
scratch = Path("../../../test-results/cut")
scratch.mkdir(exist_ok=True, parents=True)
cv.setNumThreads(1)
W, H = 1920, 1080


def run(*a):
    sp.run(["ffmpeg", "-v", "error", "-y", *map(str, a)], check=True)


def ease(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)


def font(size, bold=True):
    return ImageFont.truetype(("bold" if bold else "sans") + ".ttf", size)


def label(draw, at, string, face, ink, outline=0, anchor="ls"):
    draw.text(
        at,
        string,
        font=face,
        fill=ink,
        stroke_width=outline,
        stroke_fill="#040a20",
        anchor=anchor,
    )


def marks(d, x, y, col, h=64):
    for i in range(3):
        q = x + 22 * i
        d.polygon([(q, y), (q + 14, y), (q + 28, y - h), (q + 14, y - h)], fill=col)


@lru_cache(None)
def graphic(place, a, b, col):
    if place == "story":
        im = Image.new("RGBA", (1920, 252))
        y = np.arange(252)[:, None]
        im.paste(
            (1, 5, 21, 255),
            (0, 0, 1920, 252),
            Image.fromarray(
                np.repeat((210 * ease_array(y / 208)).astype("uint8"), 1920, axis=1)
            ),
        )
        d = ImageDraw.Draw(im)
        f = font(78)
        x = (1920 - d.textlength(a + b, font=f)) / 2
        label(d, (x, 164), a, f, "white", 4)
        label(d, (x + d.textlength(a, font=f), 164), b, f, col, 4)
        return np.array(im)[:, :, [2, 1, 0, 3]].copy()
    f = font(97 if len(a) < 15 else 80)
    g = font(44, False)
    w = math.ceil(max(f.getlength(a) + 205, g.getlength(b) + 139))
    im = Image.new("RGBA", (w + 165, 310), (3, 7, 28, 0))
    y, x = np.ogrid[:310, : w + 165]
    alpha = ease_array((w + 145 - x) / 255) * ease_array((160 - abs(y - 156)) / 93)
    im.putalpha(Image.fromarray((alpha * 214).astype("uint8")))
    d = ImageDraw.Draw(im)
    marks(d, 91, 157, col, 56)
    label(d, (171, 157), a, f, "white", 4)
    label(d, (89, 216), b, g, col, 2)
    return np.array(im)[:, :, [2, 1, 0, 3]].copy()


def ease_array(x):
    t = np.clip(x, 0, 1)
    return t * t * (3 - 2 * t)


def composite(im, layer, x, y, opacity):
    if opacity <= 0:
        return
    h, w = layer.shape[:2]
    box = im[max(y, 0) : min(y + h, H), max(x, 0) : min(x + w, W)]
    h, w = box.shape[:2]
    sub = layer[max(-y, 0) : max(-y, 0) + h, max(-x, 0) : max(-x, 0) + w]
    alpha = sub[:, :, 3].astype("float32") * (opacity / 255)
    a = cv.merge([alpha] * 3)
    box[:] = cv.convertScaleAbs(
        cv.add(
            cv.multiply(sub[:, :, :3], a, dtype=cv.CV_32F),
            cv.multiply(box, 1 - a, dtype=cv.CV_32F),
        )
    )


logo = cv.imread("logo.png", -1)


def endcard(im, n):
    t = ease((n - 4) / 16)
    w = round(890 * (1 + 0.26 * (1 - t) + 0.025 * n / 220))
    layer = cv.resize(
        logo, (w, round(w * logo.shape[0] / logo.shape[1])), interpolation=cv.INTER_AREA
    )
    composite(
        im,
        layer,
        round(546 - w / 2 - 174 * (1 - t)),
        round(415 - layer.shape[0] / 2),
        t,
    )
    t = ease((n - 17) / 12)
    sub = Image.new("RGBA", (960, 210))
    d = ImageDraw.Draw(sub)
    label(d, (466, 68), "32 THREADS", font(75), "white", 3, "rs")
    marks(d, 486, 68, gold, 48)
    label(d, (571, 68), "ONE WARP", font(75), gold, 3)
    # The call to action and URL share a baseline under the original lockup.
    d.polygon([(90, 110), (326, 110), (311, 181), (75, 181)], fill=gold)
    label(d, (200, 144), "PLAY NOW", font(57), "#070D20", anchor="mm")
    label(d, (348, 143), "pavelsimo.github.io/brrrr", font(43, False), "white", 2, "lm")
    composite(im, np.array(sub)[:, :, [2, 1, 0, 3]], round(25 - 68 * (1 - t)), 550, t)
    if n >= 200:
        im[:] = cv.convertScaleAbs(im, alpha=ease((219 - n) / 19))


def polish(im, i, n):
    if i == 19:
        endcard(im, n)
    for begin, end, place, a, b, col in parts[i][2]:
        if begin <= n < end:
            t = ease((n - begin) / 10)
            o = ease((end - n) / 9)
            if place == "crew":
                # The parry saves one extra thread just before the third pickup.
                count = min(32, 4 + 4 * sum(n >= f for f in wake_frames) + (n >= 59))
                b = f"{count:02d} / 32 {b}"
                if count == 32:
                    col = "#56fff0"
            layer = graphic(place, a, b, col)
            if place == "story":
                x, y = 0, 828 + round(17 * (1 - t))
            else:
                x, y = (
                    round(-122 * (1 - t) + 20 * (1 - o)),
                    (-9 if place in ("top", "crew") else 753),
                )
            composite(im, layer, x, y, t * o)
    return im


def decoded(src, first, count, stride=1):
    # Keep whole rendered frames and retime them before FFmpeg's output sync.
    select = f"select='not(mod(n,{stride}))',setpts=N/(60*TB)," if stride > 1 else ""
    # Explicit matrix avoids legacy Rec.601 assumptions in some video readers.
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-threads",
        "3",
        "-ss",
        str(first / 60),
        "-i",
        "sources/" + src + ".mp4",
        "-frames:v",
        str(count),
        "-vf",
        select + "scale=in_color_matrix=bt709:out_range=pc,format=bgr24",
        "-f",
        "rawvideo",
        "-",
    ]
    with sp.Popen(cmd, stdout=sp.PIPE) as dec:
        for i in range(count):
            buf = dec.stdout.read(W * H * 3)
            if len(buf) != W * H * 3:
                raise ValueError((src, first + i * stride))
            yield np.frombuffer(buf, np.uint8).reshape((H, W, 3)).copy()
        assert dec.wait() == 0


def pictures(shots):
    # Match the ice landing to the NVLink gate. Carry the spray
    # across the first six incoming frames, with 07 centred in both cameras.
    if [shot[0] for shot in shots] == ["coolant", "volt"]:
        (src, first, count), incoming = shots
        tail = []
        for n, im in enumerate(decoded(src, first, count + 6)):
            if n < count:
                yield im
            else:
                tail.append(im)
        for n, im in enumerate(decoded(*incoming)):
            if n < len(tail):
                t = ease((n + 1) / (len(tail) + 1))
                im = cv.addWeighted(tail[n], math.sqrt(1 - t), im, math.sqrt(t), 0)
            yield im
        return
    for shot in shots:
        yield from decoded(*shot)


def render(i):
    name, shots, cues = parts[i]
    print("Rendering", name, flush=True)
    file = scratch / (name + ".mp4")
    enc = [
        "-c:v",
        "h264_nvenc",
        "-preset",
        "p6",
        "-rc",
        "vbr",
        "-cq",
        "15",
        "-b:v",
        "0",
        "-maxrate",
        "65M",
        "-bufsize",
        "90M",
        "-g",
        "120",
        "-bf",
        "3",
        "-profile:v",
        "high",
    ]
    if os.getenv("CPU"):
        enc = [
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "15",
            "-g",
            "120",
            "-bf",
            "3",
            "-profile:v",
            "high",
        ]
    if shots[0][0] == "blackout":
        # Use the Blender export before web compression when available.
        source = scratch.parent / "opening/Blackout0001-1632.mp4"
        if not source.exists():
            source = Path("../../../public/blackout.mp4")
        _, first, count = shots[0]
        # Keep Blackout's radio captions in its lower matte. Replace only
        # the active picture where we have native 60 fps animation.
        inputs = ["-ss", first / 60, "-i", source]
        filters = ["-vf", "fps=60"]
        if first in (0, 3510):
            clips = [
                ("rush60", 0, 540), ("catch60", 0, 588), ("hijack60", 0, 372)
            ] if first == 0 else [
                ("array", 0, 210), ("iris", 0, 90), ("bore", 5, 150), ("map60", 0, 120)
            ]
            graph = "[0:v]fps=60[film];"
            for j, (clip, offset, frames) in enumerate(clips, 1):
                inputs += ["-i", f"sources/{clip}.mp4"]
                graph += (
                    f"[{j}:v]trim=start_frame={offset}:end_frame={offset + frames},"
                    f"setpts=PTS-STARTPTS,setsar=1,crop=1920:920:0:80[v{j}];"
                )
            graph += "".join(f"[v{j + 1}]" for j in range(len(clips)))
            graph += f"concat=n={len(clips)}:v=1:a=0,fps=60[pic];"
            graph += "[film][pic]overlay=0:80:eof_action=pass:repeatlast=0"
            filters = ["-filter_complex", graph]
        run(
            *inputs, "-an", *filters,
            "-frames:v", count, "-pix_fmt", "yuv420p",
            "-colorspace", "bt709", "-color_primaries", "bt709",
            "-color_trc", "bt709", *enc, file,
        )
        mux(i, file)
        return
    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-f",
        "rawvideo",
        "-video_size",
        "1920x1080",
        "-pixel_format",
        "bgr24",
        "-framerate",
        "60",
        "-i",
        "-",
        "-vf",
        "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-colorspace",
        "bt709",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        *enc,
        str(file),
    ]
    with sp.Popen(cmd, stdin=sp.PIPE) as encoder:
        for n, im in enumerate(pictures(shots)):
            encoder.stdin.write(polish(im, i, n))
        encoder.stdin.close()
        assert encoder.wait() == 0
    mux(i, file)


def mux(i, file):
    name = parts[i][0]
    run(
        "-i",
        file,
        "-ss",
        start(i) / 60,
        "-t",
        length(i) / 60,
        "-i",
        "sound/mix.wav",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "288k",
        "-movflags",
        "+faststart",
        "../parts/" + name + ".mp4",
    )


def assemble():
    # A video-only concat and one AAC encode avoid padding between scenes.
    lines = []
    for i, (name, shots, cues) in enumerate(parts):
        path = Path("../parts", name + ".mp4")
        num = int(
            sp.check_output(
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
                    path,
                ]
            )
        )
        assert num == length(i), (name, num, length(i))
        lines.extend([f"file '{path.as_posix()}'", f"duration {num / 60:.9f}"])
    Path("playlist.ffconcat").write_text(
        "ffconcat version 1.0\n" + "\n".join(lines) + "\n"
    )
    meta = [";FFMETADATA1", "title=BRRRR"]
    for i, (name, _, _) in enumerate(parts):
        meta += [
            "[CHAPTER]",
            "TIMEBASE=1/60",
            f"START={start(i)}",
            f"END={start(i + 1)}",
            "title=" + name.replace("-", " ").upper(),
        ]
    Path("chapters.txt").write_text("\n".join(meta) + "\n")
    # The concat demuxer offsets picture by the first part's AAC priming packet.
    run(
        "-itsoffset",
        "-0.021333",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        "playlist.ffconcat",
        "-i",
        "sound/mix.wav",
        "-i",
        "chapters.txt",
        "-map_metadata",
        "2",
        "-map_chapters",
        "2",
        "-map",
        "0:v",
        "-map",
        "1:a",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "320k",
        "-movflags",
        "+faststart",
        "../BRRRR.mp4",
    )


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["audio"]:
        for i, (name, _, _) in enumerate(parts):
            temp = scratch / "remix.mp4"
            path = Path("../parts", name + ".mp4")
            run("-i", path, "-map", "0:v", "-c", "copy", temp)
            mux(i, temp)
    elif args != ["join"]:
        for i in [int(a) - 1 for a in args] if args else range(len(parts)):
            render(i)
    if all(Path("../parts", p[0] + ".mp4").exists() for p in parts):
        assemble()

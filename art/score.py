"""Render BRRRR's original stereo loops. Run with numpy, scipy and ffmpeg (libvorbis and AAC)."""

from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy import signal

RATE = 32000
MAJOR = [0, 2, 4, 5, 7, 9, 11]
OUT = Path(__file__).resolve().parents[1] / "public" / "music"

# Pitch digits are zero-based major scale degrees, continuing into the next
# octave with 7, 8, 9, a, b... Each grid cell is a sixteenth, '-' sustains.
# Each theme has two four-bar phrases, its own kit pattern and bass line.
# Bass digits are chord offsets. The chord root is given per bar.
SCORES = {
    # Hopper / bright syncopated arcade funk
    "hopper": (
        124,
        60,
        "pluck",
        "0354",
        "1304",
        "0..0..7...4.7.4.",
        "x..x..x...x...x.",
        "....x.......x...",
        "..x..xx...x..xx.",
        ["4-57--.9..7-5.4.", "3-..5.79-.a-9.7.", "5-7.9--.b-.9..7.", "8--.4.5-..4.2-.."],
        ["1.2.3--.5.7.8-..", "a--..97-..5-3-..", "2-4.7.9-..7.4-5.", "8---..b.8-..4-.."],
    ),
    # Volta / springy mallets with a swung backbeat
    "volta": (
        108,
        63,
        "mallet",
        "1304",
        "5214",
        "0..4..7..0.2..4.",
        "x.....x..x.x....",
        "....x.......x..x",
        "x.xx..x.x.xx..x.",
        ["..3.5..8..5.3-1.", "..3.7..a-.9..7..", "9-..7..4..2.4.7.", "..8-..4.1-..4.2."],
        ["5.7..9--.c..b.9.", "b..9..6.4--..2..", "3..5..8.5.3..1..", "4-..6..8..b.8..."],
    ),
    # Ampere / pulsing house bass, sustained glass lead
    "ampere": (
        128,
        62,
        "glass",
        "5330",
        "1204",
        "..0...7...0...4.",
        "x...x...x...x...",
        "....x.......x...",
        "..x...x...x...x.",
        ["9----.7-5---..4.", "5---..7-a-----..", "a-9-7---..5-3---", "4------.2---4-7-"],
        ["8---5---..3-5-8-", "9-----..6---4---", "7-..9-..b---9-7-", "8--------...4-.."],
    ),
    # Blackwell / dark half-time, sub drops and double-time hats
    "blackwell": (
        140,
        59,
        "reed",
        "5523",
        "1354",
        "0-----..0..7..4.",
        "x.....x....x..x.",
        "........x.......",
        "x.x.xx.xx.x.x.xx",
        ["5----...9..7..5.", "....2--.4-..5---", "6--.4---..2...4.", "3-------..7.5-.."],
        ["8---..5...3.1-..", "3---..7...a.9-..", "9----.7-5--.2-..", "4---....6.8.6..."],
    ),
    # Kepler / fast downhill breaks with a sparkling descending hook
    "kepler": (
        168,
        65,
        "ice",
        "0534",
        "3154",
        "0---..0.7--0..4.",
        "x.....x...x.....",
        "....x....x..x...",
        "x.x.x.x.x.x.x.xx",
        ["b-9.7-4...7-9-7.", "9-7.5-2...5-7-5.", "7-5.3-0...3.5.7.", "8---6-4...6-8-.."],
        ["a---7-5-..3.5.7.", "8---5-3-..1.3.5.", "c-b.9-7...5-7-9.", "b---8-6-4---.68."],
    ),
    # Maxwell / industrial electro, gated bass and metallic accents
    "maxwell": (
        116,
        61,
        "brass",
        "1154",
        "3104",
        "0.07..0.0.07..4.",
        "x..x..x.x..x..x.",
        "....x.......x...",
        "x..x..x.x..x..x.",
        ["1..1..5-..3.1...", "1..1..8-..5.3...", "5..5..9-..7.5...", "4..4..6...8.6.4."],
        ["7--.5.3-..5.7-..", "8--.5.3-..1.3-..", "4..7..9-..7.4...", "6..8..b-..8.6..."],
    ),
    # Pascal / climbing bell figures over spacious broken chords
    "pascal": (
        100,
        58,
        "bell",
        "0314",
        "5234",
        "0-----4.7---4...",
        "x.......x.x.....",
        "....x.......x...",
        "..x...x.x.x...x.",
        ["0-2-4-7---..4-..", "3-5-7-a---..7-..", "1-3-5-8---..5-..", "4-6-8-b-----..8."],
        ["9---..7-5---..2-", "4---..6-9---..4-", "5-7-a---..9-7-..", "8---4---6---8-.."],
    ),
    # Turing / driving trance, alternating gated and open phrases
    "turing": (
        148,
        64,
        "pulse",
        "5342",
        "0314",
        ".00..00..00..04.",
        "x...x...x...x...",
        "....x.......x..x",
        "..xx..x...xx..x.",
        ["5.9.5.c.5.9.5.7.", "3.7.3.a.3.7.3.5.", "4.8.4.b.4.8.4.6.", "2.6.2.9.2.6.2.4."],
        ["b---9-7---4-7-9-", "a---7-5---3-5-7-", "8---5-3---1-3-5-", "6-8-b---..8-6-.."],
    ),
    # Rubin / climbing and falling arpeggios over a skipping bass line
    "rubin": (
        136,
        62,
        "pluck",
        "5034",
        "1354",
        "0..7..4.0..7..2.",
        "x...x..x..x.x...",
        "....x.......x...",
        "..x.x.x...xx..x.",
        ["5.7.9.c-b.9.7-..", "4.7.9.b-9.7.4-..", "3.5.7.a-9.7.5-..", "4.6.8.b-8.6.4-.."],
        ["8--.5.3.1-3.5-..", "a--.7.5.3-5.7-..", "c--.9.7.5-7.9-..", "b--.8.6.4-6.8-.."],
    ),
    # Tesla / octave pulses collapse into a single sustained chord tone
    "tesla": (
        148,
        60,
        "pulse",
        "0514",
        "3514",
        "0.7.0.7.0--.4.2.",
        "x...x...x..x..x.",
        "....x.......x...",
        "x.xx..x.x.xx..x.",
        ["0.7.2.9.4-b-9-7-", "5.c.5.c.9---7-..", "1.8.3.a.5-c-a-8-", "4.b.4.b.8---6-.."],
        ["b-9.7-4.9-7.4-2.", "c-9.7-5.3---5-..", "8-a.c-a.8-5.3-1.", "4-6.8-b.7-------"],
    ),
    # Fermi / offbeat bass and staggered bell chords
    "fermi": (
        119,
        65,
        "bell",
        "2315",
        "3014",
        "0...4.7..0..4.7.",
        "x.....x...x...x.",
        "....x.......x..x",
        "..x.x..x..x.xx..",
        ["2--.4.6..9.6..4.", "3--.5.7..a.7..5.", "1--.3.5..8.5..3.", "5--.7.9..c.9..7."],
        ["a.7.5..3..7-5-..", "9.7.4..2..4-7-..", "8.5.3..1..5-8-..", "6.8.b..8..6-4-.."],
    ),
    # Ada / mirrored glass phrases
    "ada": (
        132,
        63,
        "glass",
        "1530",
        "5314",
        "0..4..7...2.4...",
        "x...x...x...x.x.",
        "....x.......x...",
        "..x...xx..x...xx",
        ["1-3-5-8---5-3-1-", "5-7-9-c---9-7-5-", "a-7-5-3---5-7-a-", "9-7-4-2---4-7-9-"],
        ["c---9...7-5---9-", "a---7...5-3---7-", "8---5...3-1---5-", "6---8...b-8---4-"],
    ),
    # Boss / E minor, octave gallop and a descending brass call
    "boss": (
        160,
        55,
        "brass",
        "5534",
        "3152",
        "0-070.070-070.4.",
        "x..x..x.x.x...x.",
        "....x.......x..x",
        "x.x.x.xx.xx.x.xx",
        ["c-.5.59-b-9.5...", "c-.5.59-e-d.c-..", "a-.3.37-c-b.a-..", "b-.4.48-d-c.b-9."],
        ["a---9-7.5.7.9.a.", "8---7-5.3.5.7.8.", "9-5.9-c.e-c.9-..", "d-c.b-9.6-9.b-.."],
    ),
}


# Dome cues. Each pair of lines is a four-bar call and a four-bar response.
# Spaces separate beats, slashes separate bars. Keep the pickup chimes in key.
def battle(bpm, root, voice, chords, bass, kick, snare, hats, call, reply):
    def grid(row):
        pattern = row.replace(" ", "")
        assert len(pattern) == 16, row
        return pattern

    def phrase(line):
        bars = [grid(bar) for bar in line.split("/")]
        assert len(bars) == 4
        return bars

    return (bpm, root, voice, *chords.split(), *map(grid, (bass, kick, snare, hats)),
            phrase(call), phrase(reply))


SCORES.update({
    # All Together. 120 BPM keeps each hop on a half-second beat.
    "reunion": battle(120, 63, "pluck", "0354 3140",
        "0--. 4.7. .0-4 .70.", "x... x... x..x x...", ".... x... .... x..x", "x.xx ..x. x.x. ..xx",
        "7--. 4.57 9--7 ..4. / 5-7. a--. 9.75 ..3. / 2.4. 57.9 c--- 9.7. / 8--. 68.6 4--- ..45",
        "a--9 7..5 3.57 a-.. / 8-.5 3.15 8--a .9.8 / 6-8. b--8 6.4. 2.46 / 7--- 9.4. 7--- ...."),
    # Alternating capacitor discharges
    "boss-tesla": battle(152, 54, "pulse", "5153 2045",
        "00.7 ..40 -..7 .4.7", "x... ..x. x..x ..x.", ".... x... .... x...", "x.x. x.xx ..x. x.xx",
        "5.5. c--. .9.8 7.5. / 1.1. 8--. .5.4 3.1. / 5.5. c--. .9.8 7.9. / a--- .7.5 3--. 45.7",
        "9--- 7.6. 4.2. .469 / b--- 9.7. 4.2. .247 / 8.6. b.8. d.b. 8.6. / 5--- .c.9 5--- ..45"),
    # Deadlock's heavy steps, answered by a diving brass figure
    "boss-hopper": battle(134, 54, "brass", "5521 3354",
        "0--. 0.4. 7--. 04..", "x... x... x..x x...", ".... .... x... ..x.", "x... ..x. x.x. ..x.",
        "5--- .5.7 9--- ..c. / b-9- 7-5- 2--- .... / 4--- .4.6 9--- ..b. / a-8- 6-3- 1--- ....",
        "3.7. a--. 7.5. 3--. / 3.7. c--. a.7. 5--. / 5.9. c--. e.c. 9.7. / 8--- ---- 6-4- .6.8"),
    # Arc Flash, bouncing against the beat
    "boss-volta": battle(146, 57, "pluck", "1415 3034",
        ".0.4 ..7. .04. .7.4", "x..x .... .x.. .x..", ".... x... ...x x...", "..x. ..xx ..x. .xx.",
        ".3.5 .8.a .8.5 .3.. / .4.6 .8.b .d.b 8--- / .3.5 .8.a .c.a .8.. / 9.7. .5.2 5--- ...2",
        "37.a ..7. 53.. 57.a / b7.9 ..7. 42.. 47.b / ca.7 ..5. 37.. 5a.c / db.8 ..6. 4--- 6.8."),
    # Surge, driving quarters under long high phrases
    "boss-ampere": battle(142, 56, "glass", "5304 1552",
        "..0- ..4- ..7- .04.", "x... x... x... x...", ".... x... .... x..x", "..xx ..x. ..xx ..x.",
        "9--- ---- ..75 7--- / a--- ---- 7--- .5.3 / 4--- 797- ---- 4-2- / 6--- ---- 8--- .46.",
        "8--- a--- c--- 8-5- / 9--- c--- e--- c-9- / .5.7 .9.c .e.c .9.7 / 6--- 4--- 2--- ...."),
    # Frostbite, crystalline broken thirds over a fast break
    "boss-kepler": battle(174, 59, "ice", "2155 3142",
        "0--- ..70 .4.. 0-7.", "x... ..x. .x.. ..x.", ".... x... ..x. x...", "x.xx x.x. xxxx x.x.",
        "9b97 6496 4--- ..24 / 8a86 5385 3--- ..13 / 9c97 5295 7--- ..57 / ec97 579c e--- ....",
        "a--- ..75 757a c-a- / 8--- ..53 5358 a-8- / 6--- ..84 68bd b-8- / 9-6- 4-2- 6--- .4.6"),
    # Helix, a rising three-note spiral
    "boss-rubin": battle(156, 56, "bell", "0245 4135",
        "0..4 ..7. .4.. 0.7.", "x..x ..x. .x.. x...", ".... x... .... x...", "x..x ..x. .x.. x.x.",
        "0.24 .24. 47.7 9--- / 2.46 .46. 69.9 b--- / 4.68 .68. 8b.b d--- / c.97 .97. 75.5 2---",
        "d--b --8- -6-- 4.6. / a--8 --5- -3-- 1.3. / c--a --7- -5-- 3.5. / 579c ..97 5--- ..42"),
    # Organ syncopations
    "boss-fermi": battle(126, 59, "mallet", "1054 3514",
        "0.4. 7..4 0..2 .47.", "x... .x.. x..x ....", ".... x..x .... x...", "x.xx ..x. x.xx ..xx",
        "1..5 8.5. .3.5 a..8 / 0..4 7.4. .2.4 9..7 / 5..9 c.9. .7.9 e..c / b.86 .4.6 8--. .6.4",
        "7a.. 7a.. 7a.c a.75 / 9c.. 9c.. 9c.e c.97 / 58.. 58.. 58.a 8.53 / 68.b ..86 4... 4.68"),
    # Overheat, a clipped alarm over double kicks
    "boss-maxwell": battle(164, 55, "reed", "5252 1354",
        "000. 70.0 0.40 70.0", "xx.. x... xx.. x.x.", ".... x... .... x...", "x.x. x.x. x.x. xxxx",
        "c..b c..b c--- 9.5. / 9..8 9..8 9--- 6.2. / c..b c..b e--- c.9. / b..9 6..4 2--- ..46",
        "1-1- 5-5- 8-8- a-8- / 3-3- 7-7- a-a- c-a- / 5-5- 9-9- c-c- e-c- / d--- b--- 8-6- 4..."),
    # Piston march
    "boss-pascal": battle(118, 52, "brass", "1315 2504",
        "0.0. 4..7 0..0 4..7", "x... ..x. x... ...x", ".... x.xx .... xx..", "..x. x... ..x. x...",
        "1-.. 1-35 8-.. 8-53 / 3-.. 3-57 a-.. a-75 / 1-.. 3-.. 5-.. 8-.. / c--- 9.75 2--- ....",
        "2469 ---- .6.9 b-9- / 579c ---- .9.c e-c- / b-.. 9-.. 7-.. 4-.. / 6-8b 8-64 6--- ..43"),
    # Race Condition, displaced echoes
    "boss-turing": battle(168, 58, "pulse", "5124 4201",
        "0..7 .0.. 4.70 ..4.", "x... .x.. ..x. x..x", ".... x... .x.. x...", ".xx. .xx. .xx. .xxx",
        "..59 .c.. 59.c ..97 / .358 ..35 8..5 3..1 / 46.9 ..46 .9.. 64.2 / 6..8 .b.. 86.4 ----",
        "b-.. 86.8 ..b- ..86 / 9-.. 64.6 ..9- ..64 / 7-.. 42.4 ..7- ..42 / 8a85 ..31 5--- .3.1"),
    # Blackout, sparse sub and a low sustained warning
    "boss-blackwell": battle(138, 53, "reed", "5511 2253",
        "0--- --.. .0.. 7.4.", "x... ...x ..x. ....", ".... .... x... ....", ".... xxxx ..x. ..xx",
        "5--- ---- ---- .2.5 / 7--- 9--- 5--- .... / 1--- ---- ---- .3.5 / 8--- a--- 5--- 3---",
        "6--- .4.. 2--- 46.9 / b--- .9.. 6--- 42.4 / 5--- .9.. c--- 97.5 / 3--- ---- .7.a c---"),
    # Mirage, high prism fanfare and its inverted answer
    "boss-ada": battle(162, 57, "glass", "5431 0245",
        "0.47 0.47 0.47 4.2.", "x..x x... x..x x.x.", ".... x... .... x.xx", "x.xx xx.x x.xx xx.x",
        "e--- c.97 9--. 57.9 / d--- b.86 8--. 46.8 / c--- a.75 7--. 35.7 / a--- 8.53 5--- 3-1-",
        "0--- 2.47 9--. b9.7 / 2--- 4.69 b--. db.9 / 4--- 6.8b d--. db.8 / 9--c --e- ---- 9.7."),
})


def notes(pattern):
    assert len(pattern) == 16, pattern
    for i, char in enumerate(pattern):
        if char not in ".-":
            yield i, int(char, 16), 1 + len(pattern[i + 1 :]) - len(pattern[i + 1 :].lstrip("-"))


def synth(voice, freq, duration):
    release = 0.43 if voice in ("pad", "bell", "glass", "ice") else 0.09
    t = np.arange(round((duration + release) * RATE)) / RATE
    p = 2 * np.pi * freq * t
    attack, decay = 0.006, 1.8
    if voice == "bass":
        wave = np.tanh(
            1.35 * np.sin(p) + 0.55 * np.sin(2 * p) + 0.24 * np.sin(3 * p) * np.exp(-12 * t)
        )
        decay = 0.95
    elif voice == "pad":
        wave = 0.48 * (np.sin(p * 0.996) + np.sin(p * 1.004)) + 0.24 * np.sin(2 * p)
        attack, decay = 0.09, 0.3
    elif voice == "pluck":
        wave = np.sin(p + 1.6 * np.sin(p * 2) * np.exp(-15 * t)) + 0.25 * np.sin(p * 2)
        decay = 5
    elif voice in ("mallet", "bell", "ice"):
        ratio = {"mallet": 3.01, "bell": 2.01, "ice": 4.01}[voice]
        wave = np.sin(p + 1.3 * np.sin(ratio * p) * np.exp(-10 * t)) + 0.21 * np.sin(p * 2.002)
        decay = 8 if voice == "mallet" else 3.8
    elif voice == "glass":
        wave = (
            0.55 * (np.sin(p * 0.997) + np.sin(p * 1.003))
            + 0.27 * np.sin(2 * p)
            + 0.12 * np.sin(3 * p)
        )
        attack, decay = 0.024, 1
    elif voice == "reed":
        wave = np.tanh(1.5 * np.sin(p + 0.14 * np.sin(34 * t))) + 0.24 * np.sin(p * 3.005)
    elif voice == "brass":
        wave = np.tanh(np.sin(p) + 0.66 * np.sin(p * 2.01) + 0.42 * np.sin(p * 3) * np.exp(-9 * t))
    elif voice == "pulse":
        wave = (
            0.48 * (np.sin(0.994 * p) + np.sin(1.006 * p))
            + 0.38 * np.sin(2 * p)
            + 0.19 * np.sin(3 * p)
        )
    env = np.minimum(t / attack, 1) * np.exp(-decay * t - 7 * np.maximum(t - duration, 0) / release)
    return wave * env


def kit(rng, style):
    t = np.arange(RATE // 2) / RATE
    noise = rng.normal(size=t.size)

    def high(hz):
        return signal.sosfilt(signal.butter(2, hz, "high", fs=RATE, output="sos"), noise)

    sub = 46 if style in ("reed", "brass") else 54
    kick = np.sin(2 * np.pi * (sub * t + 3.4 * (1 - np.exp(-58 * t)))) * np.exp(-12 * t)
    kick += 0.21 * noise * np.exp(-290 * t)
    snare = 0.48 * np.sin(2 * np.pi * (180 * t + 0.52 * (1 - np.exp(-100 * t)))) * np.exp(-26 * t)
    snare += 0.37 * high(1100) * np.exp(-19 * t)
    if style in ("glass", "mallet", "pulse"):
        for delay in (0.009, 0.021):
            snare += 0.34 * high(1550) * np.where(t > delay, np.exp(-60 * (t - delay)), 0)
    metal = high(7200)
    if style == "brass":
        metal += 0.48 * np.sin(2 * np.pi * 1820 * t) * np.sin(2 * np.pi * 2890 * t)
    return kick, snare, metal * np.exp(-75 * t), metal * np.exp(-21 * t)


def render(level):
    bpm, tonic, voice, a, b, bass, kicks, snares, hats, hook, answer = SCORES[level]
    rng = np.random.default_rng(42 + bpm)
    step = 15 / bpm
    size = round(24 * 16 * step * RATE)
    drums, backing, lead = [np.zeros((size, 2)) for _ in range(3)]
    duck = np.zeros(size)
    kick, snare, hat, open_hat = kit(rng, voice)

    def freq(n):
        return 440 * 2 ** ((tonic + MAJOR[n % 7] + 12 * (n // 7) - 69) / 12)

    def add(bus, start, sound, gain, pan=0):
        # Wrap every release, delay and room tail across the loop boundary.
        idx = round(start * step * RATE) % size
        stereo = sound[:, None] * (gain * np.array([1 - pan, 1 + pan]))
        end = min(len(sound), size - idx)
        bus[idx : idx + end] += stereo[:end]
        bus[: len(sound) - end] += stereo[end:]

    for bar, root in enumerate(map(int, a + a + b + b + a + b)):
        pos = bar * 16
        light = bar in (8, 9, 15, 23)
        fill = bar % 4 == 3
        swing = 0.19 if voice == "mallet" else 0.08 if voice in ("pluck", "brass") else 0
        for i in range(16):
            at = pos + i + swing * (i % 2)
            if kicks[i] == "x" and (not light or i == 0):
                add(drums, at, kick, 0.48)
                duck[round(at * step * RATE)] = 1
            if (snares[i] == "x" and (not light or i >= 8)) or (fill and i in (14, 15)):
                add(drums, at + 0.02, snare, 0.29 if i % 4 == 0 else 0.15, 0.12 if i % 4 else 0)
            if not light and (hats[i] == "x" or (bar % 8 >= 4 and i % 2)):
                add(
                    drums,
                    at,
                    open_hat if i % 8 == 6 else hat,
                    0.046 if i % 2 else 0.069,
                    (-1) ** i * 0.32,
                )
        if bar % 8 == 7:
            t = np.arange(round(step * 8 * RATE)) / RATE
            rise = signal.sosfilt(
                signal.butter(2, 4500, "high", fs=RATE, output="sos"), rng.normal(size=t.size)
            )
            add(drums, pos + 8, rise * (t / t[-1]) ** 2, 0.065)
        if bar % 8 == 0:
            add(drums, pos, open_hat, 0.12, -0.22)
        low = root - 14 if root < 5 else root - 21
        for i, n, length in notes("0-------4---7---" if light else bass):
            add(
                backing,
                pos + i + swing * (i % 2),
                synth("bass", freq(low + n), step * (length - 0.12)),
                0.27,
            )
        chord = [root, root + 2, root + 4, root + 6]
        for j, n in enumerate(chord):
            key = n - 7 if n >= 4 else n
            if voice in ("pluck", "mallet", "brass") and not light:
                for i in [2, 6, 11] if voice != "brass" else [3, 10]:
                    add(
                        backing,
                        pos + i,
                        synth("pluck", freq(key), step * 1.6),
                        0.054,
                        (j - 1.5) * 0.4,
                    )
            else:
                add(backing, pos, synth("pad", freq(key), 15 * step), 0.068, (j - 1.5) * 0.46)
        if bar % 8 >= 4 or voice in ("glass", "bell", "pulse"):
            for i, j in enumerate([0, 1, 2, 1, 3, 2, 1, 2]):
                add(
                    backing,
                    pos + 2 * i + 1,
                    synth("mallet", freq(chord[j]), step * 0.85),
                    0.065,
                    0.56 * (-1) ** i,
                )
        phrase = hook if bar < 8 or 16 <= bar < 20 else answer
        for i, degree, length in notes(phrase[bar % 4]):
            if fill and bar % 8 == 7 and i >= 12:
                continue
            at = pos + i + swing * (i % 2)
            sound = synth(voice, freq(degree), step * (length - 0.07))
            add(lead, at, sound, 0.19 if i % 4 == 0 else 0.157, 0.08 * np.sin(bar))
            if 16 <= bar < 23 and i % 4 == 0:
                add(lead, at, synth("glass", freq(degree + 7), step * length), 0.047, 0.23)
            if bar % 8 >= 4 and i % 4 == 2:
                add(lead, at + 1, synth("mallet", freq(degree + 2), step), 0.087, -0.37)

    # Pump the harmony under the kick, then add a stereo dotted-eighth echo.
    release = np.exp(-np.arange(round(RATE * 0.36)) / (RATE * 0.085))
    pump = signal.fftconvolve(np.tile(duck, 2), release)[size : 2 * size]
    mix = drums + backing * (1 - 0.46 * pump[:, None]) + lead
    for delay, gain in [(3, 0.23), (6, 0.105), (9, 0.045)]:
        echo = np.roll(lead, round(delay * step * RATE), axis=0)
        mix[:, delay % 2] += echo[:, 0] * gain * 1.55
    # Short diffuse room with circular convolution to keep the seam gapless.
    for ch in range(2):
        t = np.arange(RATE) / RATE
        ir = rng.normal(size=RATE) * np.exp(-6 * t) * (t > 0.022)
        wet = signal.fftconvolve(np.tile(mix[:, ch], 2), ir / np.linalg.norm(ir))
        mix[:, ch] += 0.135 * wet[size : 2 * size]
    mix = np.tanh(mix * 1.32)
    mix *= 0.16 / np.sqrt(np.mean(mix**2))
    print(level, round(size / RATE, 2), "seconds, peak", round(abs(mix).max(), 2), flush=True)
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(RATE),
            "-ac",
            "2",
            "-i",
            "pipe:0",
            "-c:a",
            "libvorbis",
            "-q:a",
            "3.5",
            str(OUT / f"{level}.ogg"),
        ],
        input=mix.astype("<f4").tobytes(),
        check=True,
    )

    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(RATE),
         "-ac", "2", "-i", "pipe:0", "-c:a", "aac", "-b:a", "112k", str(OUT / f"{level}.m4a")],
        input=mix.astype("<f4").tobytes(),
        check=True,
    )


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name in sys.argv[1:] or SCORES:
        render(name)

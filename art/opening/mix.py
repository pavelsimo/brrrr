"""Stereo dub at 48 kHz. Effects come from the project's trailer sessions."""

from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

root = Path(__file__).resolve().parents[2]
film = root / "output/opening"
library = root / "output/trailer/edit/sound"
rate = 48000
rng = np.random.default_rng(7)


def read(path):
    hz, data = wavfile.read(path)
    assert hz == rate
    return data.astype(float) / 32768 if data.dtype == np.int16 else data.astype(float)


score = read(film / "score.wav")
foley = read(library / "effects.wav")
game = np.fromfile(library / "game.f32", "<f")[:, None]
effects = np.zeros_like(score)


def cue(t, data, at, length, volume, speed=1, pan=0, attack=0.005, release=0.06):
    source = data[round(at * rate) : round((at + length) * rate)]
    idx = np.arange(0, len(source) - 1, speed)
    wave = np.stack([np.interp(idx, np.arange(len(ch)), ch) for ch in source.T], axis=1)
    secs = np.arange(len(wave)) / rate
    env = np.minimum(1, np.minimum(secs / attack, (secs[-1] - secs) / release))
    audio = wave * (env * volume)[:, None] * [1 - pan, 1 + pan]
    start = round(t * rate)
    effects[start : start + len(audio)] += audio


def fly(t, g=0.45, speed=1, pan=0):
    cue(t - 1.11 / speed, foley, 2.025, 1.84, g, speed, pan, 0.17, 0.19)


def hit(t, g=0.6, speed=1):
    cue(t - 0.1 / speed, foley, 5.985, 1.26, g, speed, release=0.18)


def chirp(t, speed=1, pan=0, g=3.1):
    cue(t, game, 38.12, 0.2, g, speed, pan, release=0.027)


def rumble(t, d, g, lo, hi, attack):
    x = signal.sosfilt(
        signal.butter(3, [lo, hi], fs=rate, btype="band", output="sos"),
        rng.normal(size=(round(d * rate), 2)),
        axis=0,
    )
    cue(t, x, 0, d, g / x.std(), attack=attack, release=d - attack)


# The packet and the lock share a pair of locator chirps.
for t, p in [(1.52, -0.47), (3.73, 0.39), (6.16, -0.26), (8.1, 0.43)]:
    fly(t, 0.32, 1.65, p)
for t in [12.26, 52.92]:
    chirp(t, 1.29, 0.34)
    chirp(t + 0.13, 1.61, 0.14)
fly(13.13, 0.22, 1.76, -0.38)
for t in [14.03, 54.0]:
    cue(t, game, 6.64, 0.32, 1.62)
    chirp(t, 1.1, -0.28)
    chirp(t + 0.09, 1.44, 0.15)

hit(18.06, 0.54, 0.88)
for t in [18.12, 18.3, 19.65, 19.91, 20.18, 22.03]:
    rumble(t, 0.12, 0.028, 960, 7600, 0.008)
    chirp(t, 0.55, 0.13, 1.28)
rumble(19.76, 4.23, 0.046, 42, 109, 2.42)
# Leave the break in the score at 24 seconds empty.
fly(25.26, 0.41, 0.81, -0.19)
rumble(25, 4.24, 0.058, 33, 114, 3.8)
for i in range(48):
    cue(
        25.22 + rng.uniform(0, 3.82),
        game,
        7.12,
        0.12,
        0.27,
        rng.uniform(0.55, 2),
        rng.uniform(-0.72, 0.72),
    )
hit(29.33, 0.79, 0.64)
fly(31.82, 0.63, 1.04, 0.21)
hit(31.95, 0.66, 0.85)
# The tower relays the beam into the street.
cue(34.15, foley, 9.3, 4.61, 0.3, 1.56, 0, 0.62, 0.22)
rumble(34.45, 2.52, 0.053, 110, 5500, 2.31)
fly(36.76, 0.68, 1.6)
hit(36.93, 0.77, 0.94)
rumble(36.94, 1.5, 0.072, 48, 310, 0.016)
fly(37.88, 0.47, 1.21, -0.19)

# Engines pan past the camera and cut out with 08's jet.
cue(38, foley, 9.3, 4.55, 0.26, 1.85, 0, 0.12, 0.05)
fly(38.56, 0.37, 2.15, 0.51)
fly(39.19, 0.34, 1.73, -0.53)
fly(40.03, 0.43, 1.85)
rumble(38.26, 2.53, 0.042, 120, 2950, 2.14)
# The movement and closing sounds follow the Threads from back to front.
for row in range(4, -1, -1):
    caught = 38 + (31 - 10.86 - row * 3.65) / (13 - 4.8)
    gain = 1 - 0.16 * row
    chirp(caught, 0.68, -0.12 * row, 1.78 * gain)
    fly(caught + 0.41, 0.51 * gain, 1.84, 0.12 * row)
    hit(caught + 1.77, 0.41 * gain, 1.55)
    hit(caught + 2.09, 0.67 * gain, 1.16)
    chirp(caught + 2.13, 0.53, 0.04 * row, 1.7 * gain)
fly(43.69, 0.23, 0.72, -0.2)
rumble(45.51, 3.52, 0.021, 46, 132, 0.6)
chirp(47.51, 0.64, -0.16, 2.37)
chirp(47.81, 0.49, 0.24, 1.38)
# A single ping, its echo, and three separate answers.
chirp(50.96, 1, 0, 4)
for i in range(1, 6):
    chirp(50.96 + 0.29 * i, 1, 0.25 * (-1) ** i, 2 * 0.52**i)
hit(53.99, 0.32, 1.72)
fly(55.48, 0.46, 1.74, -0.31)
for t, p in [(56.03, -0.57), (56.34, 0.58), (56.58, 0)]:
    chirp(t, 1 + p * 0.27, p, 4.1)
fly(58.5, 0.55, 1.51, 0.31)
cue(58.66, foley, 9.5, 4.1, 0.19, 1.23, 0.05, 0.6, 0.53)
hit(62.37, 0.68, 1.32)
chirp(62.58)
fly(63.66, 0.62, 1.27, -0.28)
rumble(63.47, 2.66, 0.05, 89, 2700, 2.09)
hit(65.93, 0.48, 0.84)
for name, track in [("effects", effects), ("mix", score + effects)]:
    audio = 0.87 * np.tanh(track * 1.41)
    audio[-9600:] *= np.linspace(1, 0, 9600)[:, None]
    wavfile.write(film / (name + ".wav"), rate, (audio * 32767).astype("<i2"))

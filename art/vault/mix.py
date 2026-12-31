"""48 kHz effects track. Use the same locator, air and impacts as Blackout."""

from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

root = Path(__file__).resolve().parents[2]
library = root / "output/trailer/edit/sound"
rate, effects = wavfile.read(library / "effects.wav")
assert rate == 48000
foley = effects.astype(float) / 32768
game = np.fromfile(library / "game.f32", "<f")[:, None]
mix = np.zeros((round(12.5 * rate), 2))
rng = np.random.default_rng(7)


def place(t, wave, gain, attack, decay, pan=0):
    a = round(t * rate)
    wave = wave[: len(mix) - a]
    u = np.arange(len(wave)) / rate
    env = np.minimum(1, np.minimum(u / attack, (u[-1] - u) / decay))
    mix[a : a + len(wave)] += wave * (gain * env[:, None]) * [1 - pan, 1 + pan]


def cue(t, data, at, length, gain, speed=1, pan=0, attack=0.005, decay=0.06):
    src = data[round(at * rate) : round((at + length) * rate)]
    idx = np.arange(0, len(src) - 1, speed)
    wave = np.stack([np.interp(idx, np.arange(len(ch)), ch) for ch in src.T], axis=1)
    place(t, wave, gain, attack, decay, pan)


def air(t, seconds, lo, hi, gain, attack):
    filt = signal.butter(3, [lo, hi], fs=rate, btype="band", output="sos")
    noise = signal.sosfilt(filt, rng.normal(size=(round(seconds * rate), 2)), axis=0)
    place(t, noise / noise.std(), gain, attack, seconds - attack)


def slam(t, gain, speed):
    cue(t - 0.1 / speed, foley, 5.985, 1.26, gain, speed, decay=0.14)
    # Pitch falls as the pressure front passes. Leave headroom for the metal.
    u = np.arange(round(1.75 * rate / speed)) / rate
    phase = np.cumsum(38 + 110 * speed * np.exp(-u * 12 * speed)) * 2 * np.pi / rate
    boom = (np.sin(phase) + 0.26 * np.sin(phase * 2.08)) * np.exp(-u * 2.4 * speed)
    place(t, boom[:, None], gain * 0.36, 0.006, 0.48)


def sweep(t, gain, speed, pan=0):
    cue(t - 1.11 / speed, foley, 2.025, 1.84, gain, speed, pan, 0.18, 0.17)


def ping(t, gain, speed=1, pan=0):
    cue(t, game, 38.12, 0.205, gain, speed, pan, decay=0.025)


# Lift locks, 07 calls and the packet crosses the camera.
air(0, 2.38, 42, 136, 0.054, 0.31)
slam(0.24, 0.39, 1.27)
ping(1.26, 3.6, 1, 0.29)
ping(1.53, 1.5, 1, -0.29)
sweep(2.16, 0.51, 1.66)
cue(2.69, game, 6.64, 0.32, 1.14, 1.3, decay=0.05)
ping(2.8, 3.7, 1.16)
# Separate answers from each bank. Cut the room out under the last reply.
for side in [-1, 1]:
    for j in range(1, 14):
        row, col = divmod(j, 4)
        col += int(row == 3)
        at = 2.81 + abs(3.65 * (row - 1) + 0.28 * col) * 0.064 + col * 0.315
        ping(
            at + rng.uniform(0, 0.07),
            rng.uniform(0.65, 1.75),
            rng.uniform(0.74, 1.6),
            side * 0.56,
        )
air(2.42, 2.2, 55, 315, 0.051, 2.13)
air(4.54, 0.14, 770, 6300, 0.049, 0.012)
# The incoming response is the same ping, slowed until it growls.
ping(5.39, 3.55, 0.21)
slam(5.67, 0.78, 0.67)
air(5.69, 1.07, 610, 4600, 0.032, 0.021)
cue(6.11, foley, 9.28, 4.82, 0.39, 1.32, attack=0.41, decay=0.45)
for t, pan in [(7.07, -0.5), (7.22, 0.5), (7.47, -0.25)]:
    cue(t, foley, 6.02, 0.64, 0.31, 1.62, pan)
# Wings unfold, the pressure front races past 07 and the name lands.
for side in [-1, 1]:
    sweep(8.35, 0.48, 1.26 + side * 0.15, side * 0.56)
slam(8.42, 0.79, 0.95)
air(8.35, 1.42, 88, 1760, 0.081, 0.54)
sweep(9.84, 0.48, 1.21, -0.24)
slam(10.21, 0.84, 0.58)
air(10.23, 2.2, 39, 150, 0.072, 0.04)
sweep(12.36, 0.67, 1.84)
mix[-3600:] *= np.linspace(1, 0, 3600)[:, None]
audio = 0.86 * np.tanh(mix * 1.31)
mix_file = root / "test-results/vault/mix.wav"
mix_file.parent.mkdir(parents=True, exist_ok=True)
wavfile.write(mix_file, rate, (audio * 32767).astype("<i2"))

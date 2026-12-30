import os
import subprocess as sp
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io.wavfile import write
from timeline import start, total, wake_frames

os.chdir(Path(__file__).parent / "sound")

R = 48000


def read(n):
    return np.frombuffer(
        sp.check_output(
            [
                "ffmpeg",
                "-loglevel",
                "error",
                "-i",
                n,
                "-ar",
                "48000",
                "-ac",
                "2",
                "-f",
                "f32le",
                "-",
            ]
        ),
        "<f",
    ).reshape(-1, 2)


def db(x):
    return round(float(10 * np.log10(1e-12 + np.mean(x**2))), 1)


foley = read("effects.wav")
fx = np.fromfile("game.f32", "f")[:, None]


def lay(cue, src, start=0, dur=100, gain=1, fade=0.007, out=0.048, pan=0, speed=1):
    a = round(start * R)
    b = a + round(dur * R)
    x = src[a:b] * gain
    if speed != 1:
        u = np.arange(0, len(x) - 1, speed)
        x = np.stack([np.interp(u, np.arange(len(x)), c) for c in x.T], axis=1)
    ix = round(cue * R)
    if ix < 0:
        x = x[-ix:]
        ix = 0
    x = x[: len(mix) - ix]
    u = np.arange(len(x))
    x *= np.minimum(1, np.minimum(u / (R * fade), (len(x) - 1 - u) / (R * out)))[
        :, None
    ]
    mix[ix : ix + len(x)] += x * np.column_stack(
        (1 - np.linspace(-pan, pan, len(x)), 1 + np.linspace(-pan, pan, len(x)))
    )


def hit(t, g=0.65, s=1):
    lay(t - 0.105 / s, foley, 5.985, 1.26, g, 0.018, 0.22, speed=s)


def whoosh(t, g=0.52, p=0.3, s=1.3):
    lay(t - 1.11 / s, foley, 2.025, 1.84, g, 0.18, 0.165, p, s)


def game(t, start=6.64, dur=0.29, g=1.18, s=1):
    lay(t - 0.015, fx, start, dur, g, 0.004, 0.046, speed=s)


def engine(t, d, g, f1=310, f2=45, attack=0.03, decay=0.18, pan=0):
    u = np.arange(round(R * d)) / R
    sweep = f2 + (f1 - f2) * np.exp(-u / d * 5)
    phase = np.cumsum(sweep) * np.pi * 2 / R
    low = np.sin(phase) + 0.24 * np.sin(phase * 2.013) + 0.18 * np.sin(phase * 3.1)
    lay(t, low[:, None], gain=g, fade=attack, out=decay, pan=pan)


def noise(t, d, g, lo, hi, attack=0.01, decay=0.35, pan=0):
    n = signal.sosfilt(
        signal.butter(3, [lo, hi], fs=R, btype="band", output="sos"),
        rng.normal(size=(round(R * d), 2)),
        axis=0,
    )
    lay(t, n, gain=g / n.std(), fade=attack, out=decay, pan=pan)


def crack(t):
    hit(t, 1.06, 0.82)
    engine(t, 1.91, 0.37, 174, 37, 0.009, 1.7)
    noise(t, 1.73, 0.13, 65, 1230, 0.012, 1.68)
    noise(t + 0.033, 1.19, 0.084, 900, 7400, 0.005, 1.12)
    for n in range(40):
        a = rng.uniform(0.012, 1.2)
        noise(
            t + a,
            rng.uniform(0.018, 0.18),
            0.052 * (1 - a * 0.57),
            3100,
            8900,
            0.002,
            0.062,
            rng.uniform(-0.95, 0.95),
        )


# Use the game's existing two-part locator effect throughout. A damaged
# version also ties the first transmission to the actual lock in scene 19.
locator = fx[round(38.12 * R) : round(38.32 * R)].copy()


def ping(cue, gain, speed=1, pan=0, damaged=False):
    sample = locator
    if damaged:
        t = np.arange(len(sample))[:, None] / R
        gate = np.where((t > 0.052) & (t < 0.082) | (t > 0.129) & (t < 0.146), 0.025, 1)
        sample = np.tanh(39 * sample) * gate * (1 + 0.38 * np.sin(t * 333)) / 27
    lay(cue, sample, gain=gain, fade=0.002, out=0.025, pan=pan, speed=speed)


rng = np.random.default_rng(7)
t = lambda i: start(i - 1) / 60
mix = np.zeros((total * 800, 2), dtype=np.float32)
# The action score has 686 frames of pre-roll before the first pickup shot.
offset = t(5) - 686 / 60
lay(offset + 2.6, foley, 9.3, 4.52, 0.41, 0.42, 0.75, 0.32, 1.2)
whoosh(offset + 5.78, 0.44, -0.38, 1.5)
# Pin the impact to its original sample to avoid a half-sample rounding change.
lay(offset + 364 / 60 + 18142 / R, foley, 5.985, 1.26, 0.65, 0.018, 0.22, speed=1.28)
game(offset + 364 / 60 + 0.58, 38.12, 0.36, 2.2)
engine(offset + 6.7, 1.61, 0.11, 52, 124, 1, 0.28)
noise(offset + 7.13, 2.94, 0.04, 1400, 6000, 2.44, 0.27)
lay(offset + 7.28, foley, 10.15, 3.98, 0.52, 0.39, 0.45, -0.18, 1.38)
whoosh(offset + 8.43, 0.67, -0.32, 1.1)
engine(offset + 8.43, 1.78, 0.13, 65, 215, 0.82, 0.16)
whoosh(offset + 10.21, 0.66, 0.28, 1.48)
hit(offset + 10.22, 0.91, 0.85)
whoosh(t(5) - 0.45, 0.34, 0.47, 1.52)
# Gate pickups, landings and banks
for i in [5, 6, 7, 8, 9, 11, 12, 14, 15, 16, 17, 18, 19]:
    whoosh(t(i), 0.34 if i != 16 else 0.62, 0.43 * (-1) ** i, 1.69)
for i in [5, 7, 11, 14, 18]:
    hit(t(i), 0.43, 1.28)
# Play one chirp at each real wake event as the crew grows.
for i, n in enumerate(wake_frames):
    when = t(5) + n / 60
    ping(when, 3.75 if i < 6 else 5.2, 0.82 + i * 0.046, (-1) ** i * 0.46)
    game(when, 6.64, 0.225, 1.20 if i < 6 else 1.6, 1 + i * 0.019)
whoosh(t(5) + 31 / 60, 0.38, -0.4, 2.1)
hit(t(5) + 66 / 60, 0.43, 1.65)
whoosh(t(5) + 128 / 60, 0.34, 0.58, 2.35)
hit(t(5) + 166 / 60, 0.63, 2.4)
# Volta, two ticks per output frame. The first landing is the Perfect Gather.
game(t(6) + 19 / 60, 7.12, 0.23, 1.18)
game(t(6) + 22 / 60, 7.36, 0.33, 1.54)
whoosh(t(6) + 45 / 60, 0.36, -0.46, 1.86)
hit(t(6) + 72 / 60, 0.52, 2.2)
game(t(6) + 72 / 60, 24.09, 0.43, 2)
for delay, rate, pan in [(0, 1, -0.65), (0.039, 1.25, 0), (0.083, 1.5, 0.65)]:
    ping(t(6) + 72 / 60 + delay, 3.75, rate, pan)
# Ada rail entry, three crystal pickups and two quick banks.
game(t(7) + 24 / 60, 9.79, 0.23, 1.24)
lay(t(7) + 24 / 60, foley, 9.6, 2.45, 0.18, 0.12, 0.32, 0.38, 1.4)
for tick, speed, pan in [(939, 0.94, 0.45), (995, 1.06, -0.24), (1042, 1.18, -0.44)]:
    when = t(7) + ((tick - 837 + 1) // 2) / 60
    ping(when, 3.75, speed, pan)
    game(when, 6.64, 0.225, 1.12, speed)
whoosh(t(7) + 63 / 60, 0.42, 0.64, 2.05)
whoosh(t(7) + 102 / 60, 0.49, -0.58, 1.72)
hit(t(7) + 127 / 60, 0.45, 1.78)
game(t(8) + 0.02, 38.1, 0.36, 2.1)
lay(t(8), foley, 9.6, 4, 0.25, 0.49, 0.5, 0.72, 1.4)
for n in [45, 96, 126, 162, 191, 227]:
    whoosh(t(8) + n / 60, 0.33, (-1) ** n * 0.65, 2.46)
# Blackwell approach, barrier closing, then the six-bot release.
game(t(9) + 12 / 60, 7.36, 0.3, 1.3)
game(t(9) + 71 / 60, 31.76, 0.28, 1.14)
hit(t(9) + 104 / 60, 0.34, 1.5)
hit(t(9) + 146 / 60, 0.54, 1.33)
# The first 45 frames of part 10 are now the end of the guard approach.
orbit = t(10) + 45 / 60
game(orbit + 0.1, 7.36, 0.38, 1.4)
pop = orbit + 46 / 60
# Let the charge build and drop out a few frames before the wave expands.
noise(orbit, 0.72, 0.044, 1030, 5910, 0.62, 0.065)
saved_rng, rng = rng, np.random.default_rng(108)
# Keep later foley deterministic across revisions.
saved_rng.normal(size=(round(R * 0.91) - round(R * 0.72), 2))
u = np.arange(round(0.52 * R)) / R
phase = 2 * np.pi * (110 * u + 1080 * u**3 / 3)
buzz = (np.sin(phase) + 0.26 * np.sin(3.017 * phase)) * (
    0.78 + 0.22 * np.cos(phase / 6)
)
lay(pop - 0.576, buzz[:, None], gain=0.125, fade=0.42, out=0.043)
noise(pop - 0.39, 0.34, 0.048, 3400, 8600, 0.23, 0.05, 0.6)
# Low impact and a short, bright crack above the six bot breakups.
ping(pop - 0.53, 4.2, 0.84)
ping(pop + 0.032, 5.1, 1.39)
ping(pop + 0.14, 3.1, 1.72, 0.62)
hit(pop, 1.4, 0.84)
engine(pop, 0.79, 0.29, 162, 46, 0.006, 0.66)
noise(pop, 0.35, 0.145, 95, 1120, 0.004, 0.32)
noise(pop + 0.012, 0.25, 0.067, 1700, 8100, 0.003, 0.245)
rng = saved_rng
for n in [0, 26, 40, 47]:
    game(pop + n / 60, 31.76, 0.36, 1.54)
whoosh(orbit + 107 / 60, 0.43, 0.47, 1.62)
for i, n in enumerate([23, 89, 127, 164, 211]):
    game(t(11) + n / 60, 9.79, 0.26, 0.97, 0.94 + 0.061 * i)
hit(t(11) + 217 / 60, 0.54)
for n in [3, 42, 132]:
    game(t(12) + n / 60, 6.64, 0.27, 2)
whoosh(t(12) + 1, 0.39, -0.62, 1.21)
whoosh(t(13) + 0.52, 0.58, 0.67, 0.78)
game(t(13) + 2.28, 24.09, 0.32, 1.67)
for n in [26, 63, 78]:
    game(t(14) + n / 60, 9.79, 0.23, 0.87)
for n in [47, 86, 125]:
    whoosh(t(15) + n / 60, 0.47, 0.57, 1.72)
hit(t(15) + 133 / 60, 0.76, 1.3)
# Firehawk opens its beak, then the chase camera picks up the volley.
hit(t(16) + 12 / 60, 0.95)
noise(t(16) + 12 / 60, 2.16, 0.061, 90, 1680, 0.08, 0.92)
chase = t(16) + 104 / 60
whoosh(chase, 0.46, 0.6, 1.65)
for n in [14, 92, 171]:
    hit(chase + n / 60, 0.57, 1.33)
    noise(chase + n / 60, 0.44, 0.066, 74, 1300, 0.008, 0.37)
# Ampere tick 6532 lands at frame 95, when the first gauntlet breaks.
fight = t(17)
hit(fight, 0.76, 0.86)
noise(fight + 0.09, 1.49, 0.042, 690, 4600, 0.18, 0.56, -0.39)
engine(fight + 0.1, 0.61, 0.117, 84, 450, 0.22, 0.12)
saved_rng, rng = rng, np.random.default_rng(178)
block = fight + 54 / 60
game(block, 25.48, 0.33, 1.8)
engine(block, 0.56, 0.135, 125, 530, 0.017, 0.32)
impact = fight + 95 / 60
whoosh(impact, 0.44, -0.62, 2.1)
hit(impact, 0.98, 1.42)
engine(impact, 0.33, 0.188, 180, 39, 0.006, 0.28)
for k in range(6):
    noise(impact + k * 0.03, 0.09, 0.062 - 0.007 * k, 660, 6500, 0.002, 0.075, -0.5)

# Hopper ticks 7430, 7475, 7492 and 7547. Give the landing and the
# sharper eye strike separate accents, then let the rebound ring out.
dive = t(18)
engine(dive, 1.28, 0.09, 80, 284, 0.13, 0.36)
game(dive + 40 / 60, 38.12, 0.21, 1.6, 0.84)
game(dive + 85 / 60, 7.12, 0.27, 1.32)
slam = dive + 102 / 60
whoosh(slam, 0.54, 0.35, 1.84)
hit(slam, 0.88, 1.06)
engine(slam, 0.51, 0.184, 110, 39, 0.008, 0.4)
noise(slam, 0.32, 0.064, 130, 1700, 0.003, 0.29)
stomp = dive + 157 / 60
whoosh(stomp, 0.31, -0.46, 2.4)
hit(stomp, 1.09, 1.96)
game(stomp, 24.09, 0.32, 1.76)
engine(stomp, 0.46, 0.19, 185, 42, 0.004, 0.4)
game(stomp + 0.09, 7.36, 0.28, 1.22, 1.46)
whoosh(stomp + 0.36, 0.39, 0.55, 1.95)
rng = saved_rng
# 19. Let the score fall away for the locks and bring it back when 07 faces Mirage.
vault = t(19)


def at(frame):
    # Cues refer to the original Mirage.blend frames. Only camera D
    # uses Encounter.blend, where original frame 205 maps to 287.
    local = frame - 1 if frame < 205 else 204 + round((frame - 1) * 1.4) - 286
    return vault + local / 60


# Keep the sparks independent of the random sequence used for the title hit.
score_rng = rng
rng = np.random.default_rng(1907)
lay(vault, foley, 9.84, 3.04, 0.39, 0.023, 0.51, 0.38, 0.89)
engine(vault, 2.71, 0.089, 95, 45, 0.25, 0.58)
ping(at(4), 5.9, 0.63, damaged=True)
ping(at(15), 3.7, 0.45, 0.32, True)
engine(at(12), 0.35, 0.046, 1120, 250, 0.043, 0.16, -0.5)
whoosh(at(29), 0.46, 0.65, 2.5)
hit(at(30), 1.13, 1.42)
engine(at(30), 0.64, 0.27, 194, 40, 0.006, 0.5)
for j in range(5):
    u = at(30 + j * 3)
    noise(u, 0.07, 0.091 - j * 0.012, 1500, 8800, 0.002, 0.047, (-1) ** j * 0.73)
    engine(u, 0.145, 0.067, 618, 93, 0.002, 0.11, (-1) ** j * 0.48)
# A low impact on the cut, followed by arcs jumping between the wings and cells.
hit(at(69), 0.94, 0.78)
engine(at(69), 1.31, 0.195, 164, 37, 0.012, 0.66)
for start_frame in (69, 267):
    for j in range(21):
        u = at(start_frame) + rng.uniform(0, 0.4)
        noise(
            u,
            rng.uniform(0.012, 0.076),
            rng.uniform(0.017, 0.056),
            880,
            7800,
            0.0015,
            0.032,
            rng.uniform(-0.96, 0.96),
        )
game(at(101), 38.12, 0.29, 1.88, 0.69)
engine(at(100), 0.92, 0.09, 273, 61, 0.011, 0.62)
noise(at(97), 0.98, 0.061, 390, 4000, 0.79, 0.183)
whoosh(at(151), 0.75, -0.64, 1.41)
hit(at(151), 0.85, 1.28)
engine(at(151), 1.28, 0.092, 141, 337, 0.24, 0.48, 0.29)
whoosh(at(205), 0.7, 0.57, 1.57)
hit(at(232), 0.89, 0.94)
engine(at(233), 0.67, 0.16, 189, 41, 0.021, 0.52)
game(at(288), 38.12, 0.36, 1.47, 0.83)
engine(at(300), 0.59, 0.085, 80, 326, 0.41, 0.15)
rng = score_rng
whoosh(t(20) - 0.19, 0.74, 0.38, 1.36)
# Let the final downbeat ring out under the wordmark.
end = t(20)
crack(end + 0.18)
game(end + 0.56, 25.48, 0.33, 1.8)
ping(end + 2.35, 4, 1)
game(end + 2.49, 7.12, 0.24, 1.43, 1.38)
score = read(str(next(Path(".").glob("music*.wav"))))


# Shorten the quiet rise under the portal by the city trim. Keep the
# first drum fill locked to the reveal and all subsequent gameplay cues.
def skip(src, at, frames, blend):
    i = round((at - offset) * R)
    n = round(blend * R)
    j = i + frames * 800
    f = np.linspace(0, 1, n)[:, None]
    cross = src[i : i + n] * (1 - f) + src[j : j + n] * f
    return np.concatenate([src[:i], cross.astype(src.dtype), src[j + n :]])


score = skip(score, offset + 364 / 60 + 0.76, 60, 0.38)
# Hide the 40-frame runway cut in the breath before the blast.
score = skip(score, pop - 0.145, 40, 0.09)
a = round((pop - offset) * R)
n = np.arange(-int(0.32 * R), int(0.20 * R))
score[a + n] *= np.interp(
    n / R,
    [-0.32, -0.23, -0.14, -0.05, -0.016, 0.008, 0.2],
    [1, 0.34, 0.02, 0.02, 0.15, 0.9, 1],
)[:, None]
# Bridge the two new shots with a short tail of the outgoing score.
# Copy the lead-in and final downbeat without changing their playback speed.
split = round((vault - offset) * R)
# Preserve the original 187-frame musical lead-in to the logo.
# 07 crosses the corridor on sound effects before the score returns.
pause = round((end - vault) * R) - 187 * 800
bridge = np.zeros((pause, 2), dtype=score.dtype)
fade = round(0.35 * R)
bridge[:fade] = score[split : split + fade] * np.linspace(1, 0, fade)[:, None] ** 2
bridge[-fade:] = score[split - fade : split] * np.linspace(0, 1, fade)[:, None] ** 2
score = np.concatenate((score[:split], bridge, score[split:]))
lay(offset, score, 0, end - offset + 0.16, 1.15, 0.023, 0.16)
for i in range(1, 13):
    lay(
        end - 0.22 + 0.19 * i,
        score,
        end - offset - 0.22,
        0.34,
        0.49 * 0.77**i,
        0.065,
        0.11,
        0.44 * (-1) ** i,
    )
mix = signal.sosfilt(
    signal.butter(2, 30, fs=R, btype="high", output="sos"), mix, axis=0
)
mix = 0.861 * np.tanh(mix * 1.49)
# Bring in the action cue during the map flyover. Keep all pickup
# sounds locked to the original gameplay frames after the cut.
intro = read("../../../opening/mix.wav")
cut = start(4) * 800
assert len(intro) == cut
blend = round(1.05 * R)
curve = np.linspace(0, np.pi / 2, blend)[:, None]
mix[: cut - blend] = intro[:-blend]
mix[cut - blend : cut] = intro[-blend:] * np.cos(curve) + mix[
    cut - blend : cut
] * np.sin(curve)
mix[-7200:] *= np.linspace(1, 0, 7200)[:, None]
print("dB RMS", db(mix), "peak", np.max(abs(mix)))
write("mix.wav", R, (mix * 32767).astype("<i2"))

"""The eclipse. Local zero is the cut at 25 seconds."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from stage import (
    O,
    U,
    Vector,
    amber,
    arc,
    art,
    azure,
    b,
    ball,
    box,
    brass,
    carbon,
    change,
    cos,
    disc,
    group,
    ice,
    keep,
    key,
    light,
    material,
    nebula,
    obj,
    pi,
    pink,
    plum,
    pose,
    red,
    rng,
    s,
    save,
    shot,
    sin,
    snow,
    steel,
    tau,
)

b.data.batch_remove(ids=list(keep))
s.world.color = (0.002, 0.003, 0.017)
s.view_settings.exposure = -1.24
group("01   /   Night side")
nebula(0, -87, 96)
violet = material("Ultraviolet", plum, 3)
corona = material("Antimatter", (1, 0.23, 0.44), 12)
blood = material("Infrared", red, 1.3)
opal = material("Fairy lights", (0.12, 0.49, 1), 2.2)
# Curved traces on a circular city wafer.
disc(carbon, (0, 0, -0.8), (15, 15, 1.5))
for r in [1.4, 2.4, 3.8, 5.6, 6.1, 7.8, 10.1, 11, 13, 14.9]:
    arc(steel, (0, 0, 0), r, 0.08)
    arc(azure if r < 6 else violet, (0, 0, 0.06), r, 0.023)
    for i in range(12):
        arc(brass, (0, 0, 0.021), r + 0.15, 0.04, start=i * tau / 12, span=0.43)
for i in range(270):
    a = U(0, tau)
    r = U(2, 14)
    box(
        rng.choice([steel, brass, opal]),
        (r * cos(a), r * sin(a), 0.024),
        (U(0.25, 1.4), 0.026, 0.03),
        rot=(0, 0, a),
    )
for i in range(430):
    ball(
        rng.choice([snow, opal, violet]),
        (U(-65, 65), U(18, 55), U(-8, 45)),
        U(0.009, 0.058),
    )
group("02   /   Evacuation")
for i in range(-5, 6):
    for j in range(-5, 6):
        r = (i * i + j * j) ** 0.5
        if r > 5.3 or (j < 0 and i == 0):
            continue
        x, y = i * 1.1, j * 1.1
        height = 4.8 if not r else U(1, 3.9) * (0.45 + 0.63 * (1 - r / 5.5))
        w = 0.96 if not r else U(0.47, 0.89)
        tower = obj("Sector", p=(x, y, 0.03))
        box(steel, (0, 0, height / 2), (w, w, height), tower)
        box(carbon, (0, 0, height * 0.56), (w + 0.03, w * 0.7, height * 0.94), tower)
        box(brass, (0, 0, height), (w + 0.04, w + 0.04, 0.08), tower)
        box(azure, (0, 0, height + 0.06), (w + 0.06, w + 0.06, 0.05), tower)
        box(steel, (0, 0, height + 0.22), (0.046, 0.046, 0.48), tower)
        ball(amber, (0, 0, height + 0.5), 0.041, tower)
        for k in range(1, int(height * 5.5)):
            box(
                rng.choice([azure, opal, opal, opal, amber, snow]),
                (0, 0, k * 0.175),
                (w + 0.042, w + 0.01, 0.034),
                tower,
            )

        # Each bank lights up as the field travels out from the spire.
        arrival = 11.94 + r * 0.16
        for z in [height + 0.08, height * 0.58, height * 0.24]:
            band = box(pink, (0, 0, z), (1, 1, 1), tower)
            pose(band, arrival - 0.05, k=0)
            pose(band, arrival + 0.08, k=(w + 0.095, w + 0.095, 0.12))
            pose(band, arrival + 0.36, k=(w + 0.09, w + 0.09, 0.046))

group("03   /   Event horizon")
# A clock of concentric, counter-rotating rings opens behind him.
for n, r in enumerate([4.75, 5.1, 5.24, 6.21, 6.89]):
    ring = obj("Aperture", p=(0, 8, 11.02))
    for j in range(8):
        arc(
            [pink, blood, brass, violet, blood][n],
            (0, 0, 0),
            r,
            [0.039, 0.115, 0.033, 0.019, 0.083][n],
            ring,
            j * pi / 4,
            0.71,
            True,
        )
    if n in [2, 4]:
        for j in range(64):
            a = tau * j / 64
            box(
                pink if j % 4 else corona,
                ((r + 0.32) * cos(a), 0, (r + 0.32) * sin(a)),
                (0.09, 0.058, 0.32 if j % 4 else 0.61),
                ring,
                rot=(0, pi / 2 - a, 0),
            )
    pose(ring, 0.3 + n * 0.32, r=(0, 0, 0), k=0)
    pose(ring, 3.3 + n * 0.31, r=(0, (-1) ** n, 0), k=1)
    pose(ring, 10.45, r=(0, (-1) ** n * 2.88, 0), k=1)
    pose(ring, 11.86, r=(0, (-1) ** n * 5.41, 0), k=0.53)
    pose(ring, 12.8, r=(0, (-1) ** n * 7, 0), k=2.86)

assembly = group("04   /   Materialisation")
for i in range(480):
    a = U(0, tau)
    r = U(2, 7)
    t = U(-1, 2.7)
    end = t + U(1.9, 3.44)
    glyph = box(rng.choice([violet, blood, pink, corona]), (0, 0, 0), (1,) * 3)
    pose(glyph, t, (r * cos(a), r * sin(a), U(0.5, 3)), (0, 0, a), 0)
    pose(
        glyph,
        (t + end) * 0.5,
        (r * cos(a + 0.45), r * sin(a + 0.45) + 1.4, U(4, 8)),
        (a, 0, 1),
        U(0.035, 0.138),
    )
    pose(
        glyph, end, (1.6 * cos(a + 1), 3 + sin(a + 1), 10 + 1.6 * sin(a)), (2, 1, a), 0
    )
with b.data.libraries.load(str(art / "Guardians.blend")) as (src, dst):
    dst.objects = [n for n in src.objects if n.startswith("ada")]
for part in dst.objects:
    assembly.objects.link(part)
boss, head = O["ada"], O["adaHead"]
for t, y, z, k in [
    (0.0, 4, 8, 0),
    (1.2, 4, 8, 0),
    (3.3, 3, 9.3, 1.07),
    (5.4, 3, 10, 1.12),
    (6.75, 3.3, 10.4, 1.12),
    (8.0, 3, 9.85, 1.12),
    (9.85, 2.76, 10.2, 1.12),
    (11.425, 3, 10.7, 1.12),
    (11.905, 2.7, 9.56, 1.12),
    (12.625, 2.79, 9.93, 1.12),
    (13.75, 3.1, 10.66, 1.12),
]:
    pose(boss, t, (0, y, z), k=k)
for t, r in [
    (0.0, (0.72, 0, -0.22)),
    (3.2, (0.46, 0.11, -0.18)),
    (4.5, (0.025, -0.09, 0.04)),
    (5.85, (0, 0.02, 0)),
    (7.062, (0.17, 0.09, 0.13)),
    (8.125, (0.04, -0.05, -0.08)),
    (9.438, (0.1, 0.14, -0.27)),
    (10.6, (-0.2, 0.04, 0.05)),
    (11.522, (-0.09, -0.02, 0)),
    (11.89, (0.68, 0, 0)),
    (13.75, (0.28, 0.02, 0)),
]:
    pose(head, t, r=r)
for sign, wing in [(-1, O["adaLeft"]), (1, O["adaRight"])]:
    for t, x, y, z, pitch, bank, turn in [
        (0.0, 1.4, 1, 0, 0.1, 0.76, 1.12),
        (5.9, 1.75, 1.3, -0.17, 0.23, 0.84, 0.9),
        (6.85, 3.1, 0.32, 0.82, -0.37, -0.43, -0.11),
        (7.612, 2.44, -0.05, 0.05, 0.13, 0.08, 0.08),
        (9.002, 2.18, 0.52, -0.34, 0.23, 0.27, -0.23),
        (11.425, 3.05, 0.85, 1.41, -0.49, -0.71, 0.32),
        (11.89, 2.27, -0.51, -0.47, 0.36, 0.23, -0.27),
        (13.75, 2.64, 0.85, 0.58, -0.16, -0.26, 0.22),
    ]:
        pose(wing, t, (sign * x, y, z), (pitch, sign * bank, sign * turn))
eyes = material("Bloodstone", (0.12, 0.001, 0.006), 0)
for part in head.children:
    if "Prism eye" in part.name:
        part.data.materials[0] = eyes
for t, w in [
    (0.0, 0),
    (4.03, 0),
    (4.34, 10),
    (4.74, 2.51),
    (6.062, 1.83),
    (8.5, 2.6),
    (11.8, 9),
    (12.25, 3),
]:
    change(eyes, t, w, red)
    change(b.data.materials["ada glow"], t, w * 0.7)
for p, col, power in [
    ((-6, -3, 15), (1, 0.57, 0.45), 1800),
    ((7, 3, 11), ice, 2800),
    ((-3, 8, 10), red, 4000),
    ((1, -6, 9), plum, 670),
]:
    l = light(p, col, power, 5, (0, 3, 10))
    for t, k in [
        (0.0, 0.02),
        (3.0, 0.04 if p[1] < 5 else 0.7),
        (4.33, 0.16 if p[1] < 5 else 0.9),
        (6.375, 1),
        (8.5, 0.87),
        (11.5, 1.14),
    ]:
        key(l, "energy", t, power * k)
light((-4, -5, 6), ice, 540, 5, (0, 0, 0))
light((6, 1, 3), red, 380, 4, (0, 0, 0))
group("05   /   Capture beam")
charge = obj("Singularity", p=(0, -2.39, 1.87), parent=head)
ball(corona, (0, 0, 0), 0.78, charge)
for n in range(5):
    torus = arc(pink, (0, 0, 0), 1 + n * 0.18, 0.017, charge)
    pose(torus, 9.25, r=(n, 0, n))
    pose(torus, 12.25, r=(n + 8, 3, n + 6))
for t, k in [
    (9.4, 0),
    (9.865, 0.21),
    (10.353, 0.15),
    (11.11, 0.61),
    (11.665, 0.81),
    (12.04, 0.44),
    (12.565, 0),
]:
    pose(charge, t, k=k)
pulse = light((0, 0, 0), red, 0, 1, parent=charge)
for t, k in [(9.4, 0), (10, 127), (11.69, 1450), (12.52, 0)]:
    key(pulse, "energy", t, k)
beams = [disc(m, (0, 0, 0), (1, 1, 1)) for m in (pink, corona)]
for f in range(274, 314):
    s.frame_set(f + 1)
    a = charge.matrix_world.translation
    t = f / 24
    dest = Vector((0, 0, 5.28))
    v = (dest - a) * min(1, max(0, (t - 11.65) / 0.27))
    for i, ray in enumerate(beams):
        r = (0.24 - i * 0.08) * min(1, max(0, (t - 11.65) * 7), max(0, (12.93 - t) * 4))
        pose(
            ray,
            t,
            a + v * 0.5,
            (-v).to_track_quat("Z", "Y").to_euler(),
            (r, r, v.length * 1.04),
        )
# The spire broadcasts the pulse through the intact city.
for n in range(4):
    wave = arc(pink if n else corona, (0, 0, 0), 1, 0.009)
    for t, r, z in [
        (11.9, 0, 5.28),
        (12.08, 1.52, 4.1),
        (12.47, 4.1, 2.4),
        (12.97, 7.85, 0.89),
        (13.25, 10, 0.64),
    ]:
        pose(wave, t + n * 0.067, (0, 0, z + 0.1 * n), k=r)
flash = light((0, -0.55, 5.4), red, 0, 1.4)
for t, p in [(11.7, 0), (11.95, 3300), (12.18, 940), (12.88, 140)]:
    key(flash, "energy", t, p)

group("06   /   Coverage")
s.camera = shot(
    "Gravity",
    26,
    [
        (0, (-2.2, -6.8, 2.94), (0, 0, 3.7), -0.21),
        (1.1, (-1.6, -7.5, 3.7), (0, 2, 6.1), -0.12),
        (3, (1, -8.5, 5.3), (0, 3, 9.03), 0.06),
    ],
)
shot(
    "Recognition",
    48,
    [
        (3, (-2.3, -5, 8.85), (0, 1, 8.78), 0.14),
        (4.4, (-0.44, -4, 9.93), (0, 1, 9.83), 0.016),
        (6, (0.18, -3.3, 10.31), (0, 1, 10.29), -0.013),
    ],
    1.8,
)
shot(
    "Eclipse",
    27,
    [
        (6, (0, -5, 9.7), (0, 2, 10.18), 0),
        (6.95, (0, -11.5, 8.85), (0, 3, 10.52), 0),
        (8.5, (2.75, -9.6, 7.6), (0, 3, 9.94), -0.08),
    ],
)
shot(
    "One gesture",
    32,
    [
        (8.5, (-6.31, -4.41, 10), (0, 2, 10.03), -0.14),
        (9.83, (-3.3, -6, 12.64), (0, 1, 11), 0),
        (10.75, (-0.46, -5, 13.41), (0, 1, 11.86), 0.073),
    ],
)
shot(
    "Seize the network",
    21,
    [
        (10.75, (-13, -12, 7.9), (0, 1, 6.84), -0.11),
        (11.92, (-11, -11, 6.1), (0, 1, 6.72), -0.05),
        (12.14, (-11, -12, 6.95), (0, 1, 6.32), -0.09),
    ],
)
shot(
    "Broadcast",
    26,
    [
        (12.25, (-7, -8, 10), (0, 0, 2.2), -0.15),
        (13, (1, -10, 11.4), (0, 0, 1.14), 0.04),
    ],
)
save("rise", 13)

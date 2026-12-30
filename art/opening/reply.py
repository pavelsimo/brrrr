"""08 answers. Cut to the existing pullback of 07 between shots 1 and 2."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from stage import (
    U,
    amber,
    arc,
    azure,
    b,
    ball,
    box,
    brass,
    buddy,
    carbon,
    change,
    cos,
    disc,
    group,
    hero,
    ice,
    key,
    light,
    material,
    nebula,
    obj,
    pink,
    pose,
    red,
    rng,
    s,
    save,
    shot,
    sin,
    snow,
    solid,
    steel,
    sun,
    tau,
)

s.view_settings.exposure = -1.24
s.world.color = (0.003, 0.008, 0.032)
group("01   /   Vault")
crowd = b.data.collections.new("Prisoner")
for part in buddy.children:
    cp = part.copy()
    cp.parent = None
    crowd.objects.link(cp)
    if part.name.startswith("Pearl"):
        part.data = part.data.copy()
        part.data.materials[0] = material(
            "08 • blue enamel", (0.03, 0.41, 0.88), 0.12, 0.36
        )
    if part.name.startswith("LED"):
        for t, h in [
            (0, 1),
            (2.28, 0.97),
            (2.55, 0.09),
            (2.77, 0.67),
            (3.43, 0.05),
            (4.32, 0.05),
            (4.57, 0.96),
            (5, 0.77),
            (5.4, 1),
            (6.13, 0.14),
            (6.37, 1),
        ]:
            pose(part, t, k=(1, 1, h))
buddy.name = "08   /   First response"
for t, p, r in [
    (0, (0, 0, 0.05), (-0.07, 0, 0.36)),
    (1.9, (0, 0, -0.05), (0.12, 0.13, -0.11)),
    (3.57, (0, 0, -0.33), (0.37, -0.24, 0.05)),
    (4.05, (0, 0, -0.32), (0.39, -0.23, 0.05)),
    (4.7, (0, 0, -0.14), (-0.1, 0.09, 0.13)),
    (5.43, (0, 0, 0.05), (-0.08, -0.09, 0.07)),
    (5.99, (0, 0, 0.19), (-0.21, 0.17, -0.1)),
    (6.26, (0, 0, -0.1), (0.1, -0.07, 0)),
    (6.85, (0, -0.64, 0.18), (0.18, 0.22, -0.1)),
    (7.46, (1, -5, 1.3), (0.39, 0.66, 0.1)),
]:
    pose(buddy, t, p, r)
lock = material("Lock", red, 3)
for t, k, c in [
    (0, 3, red),
    (3.77, 0.5, red),
    (4.78, 1, red),
    (5.36, 6, sun),
    (5.64, 8, ice),
    (6.1, 2.4, ice),
]:
    change(lock, t, k, c)


def cell(root, live):
    m = lock if live else pink
    for side in (-1, 1):
        cap = obj("Clamp", p=(0, 0, side * 1.04), parent=root)
        for radius, z, h, metal in [
            (0.79, 0, 0.18, steel),
            (0.76, 0.11, 0.08, brass),
            (0.7, 0.19, 0.09, carbon),
            (0.68, 0.24, 0.036, m),
            (0.61, -0.098, 0.023, m),
        ]:
            disc(metal, (0, 0, side * z), (radius, radius, h), cap)
        for k in range(12):
            a = tau * k / 12
            box(
                steel if k % 2 else brass,
                (0.76 * sin(a), -0.76 * cos(a), 0),
                (0.16, 0.14, 0.24),
                cap,
                rot=(0, 0, a),
            )
        if live:
            for t, z in [(5.43, 1.04), (5.62, 0.99), (6.31, 1.86), (7.5, 2.47)]:
                pose(cap, t, (0, 0, side * z))
    for k in range(8):
        a = tau * (k + 0.5) / 8
        bar = disc(m, (0.74 * sin(a), -0.74 * cos(a), 0), (0.014, 0.014, 2), root)
        if live:
            for t, z in [(5.33, 2), (5.5, 2), (5.82, 0)]:
                pose(
                    bar,
                    t,
                    (bar.location.x, bar.location.y, 1 - z * 0.5),
                    k=(0.014, 0.014, z),
                )


cell(None, True)
bank = group("02   /   Linked cells")
template = obj("Suspended")
cell(template, False)
out = obj("In stasis", parent=template)
out.instance_type = "COLLECTION"
out.instance_collection = crowd
s.collection.children.unlink(bank)
group("03   /   Memory banks")
for row in range(-4, 5):
    for col in range(-10, 11):
        if col == 0 and row == 0:
            continue
        sleeve = obj("Address", p=(col * 2.35, 2.9 + abs(col) * 0.46, row * 3.12))
        sleeve.instance_type = "COLLECTION"
        sleeve.instance_collection = bank
dim = material("Red glow", red, 0.38)
for i in range(-24, 25):
    box(steel, (i * 1.1, 14, 0), (0.86, 0.95, 44))
    box(dim, (i * 1.1, 13.4, 0), (0.027, 0.08, 42))
for p, c, e in [
    ((-3, -3, 2), ice, 280),
    ((2, 2, 1), red, 540),
    ((3, -2, 3), (0.8, 0.71, 1), 180),
]:
    l = light(p, c, e, 3, (0, 0, 0))
    for t, k in [
        (0, 1),
        (2.5, 0.9),
        (3.94, 0.09),
        (4.1, 0.11),
        (4.96, 0.81),
        (5.7, 1.27),
        (7.5, 1),
    ]:
        key(l, "energy", t, k * e)

group("04   /   Return packet")
gem = obj("Relay")
crystal = material("Packet", (1, 0.41, 0.032), 3)
solid("Gem", crystal, (0, 0, 0), (0.14, 0.14, 0.21), gem)
arc(amber, (0, 0, 0), 0.28, 0.018, gem, vertical=True)
flare = light((0, 0, 0), sun, 0, 0.23, parent=gem)
for t, p, k, power in [
    (4, (-1, -1.13, 0.82), 0, 0),
    (4.45, (-0.47, -0.94, 0.22), 0.68, 6),
    (5.08, (0, -0.88, 0.18), 0.68, 9),
    (5.42, (0, -0.76, 0.14), 0.54, 28),
    (5.62, (0, -0.52, 0.38), 0, 0),
]:
    pose(gem, t, p, (0, t * 3, (t - 5) * 4), k)
    key(flare, "energy", t, power)
for i in range(57):
    a = U(0, tau)
    r = U(0.56, 2.35)
    bit = box(rng.choice([azure, snow, amber]), (0, 0, 0), (1,) * 3)
    pose(bit, 5.46, (0, -0.72, 0.18), k=0)
    pose(
        bit,
        5.72,
        (0.45 * r * cos(a), -0.78, 0.18 + 0.45 * r * sin(a)),
        (a, 0, a),
        U(0.013, 0.052),
    )
    pose(
        bit, U(6, 6.8), (r * cos(a), U(-1.7, -0.9), 0.18 + r * sin(a)), (0, 2 * a, 1), 0
    )
for i in range(3):
    wave = arc(amber if i == 0 else azure, (0, -0.81, 0.18), 1, 0.009, vertical=True)
    pose(wave, 5.46 + i * 0.06, k=0)
    pose(wave, 6.17 + i * 0.06, k=4)
group("05   /   Rendezvous")
nebula(100, 36, 168)
# Offset the rendezvous from the vault. The portal flight cuts on the bank.
for i in range(900):
    ball(
        rng.choice([azure, snow, snow, amber]),
        (U(72, 128), U(8, 38), U(-15, 15)),
        U(0.004, 0.038),
    )
for p, c, e in [
    ((97, -3, 3), (1, 0.67, 0.34), 440),
    ((102, 3, 2), ice, 960),
    ((104, -2, 2), (0.48, 0.71, 1), 360),
]:
    light(p, c, e, 3, (100, 0, 0))
for i, (x, y, z) in enumerate(
    [(0, 0, 0), (-1.62, 0.41, 0.38), (0.21, 1, 1.21), (1.63, 0.37, 0.31)]
):
    if i < 2:
        bot = [hero, buddy][i]
    else:
        bot = obj("Reply")
        bot.instance_type = "COLLECTION"
        bot.instance_collection = crowd
    for t, dx, dz, banking in [
        (7.52, 1.9, 1.1, 0.64),
        (7.98, 1.05, 0.5, 0.37),
        (8.44, -0.1, 0, -0.21),
        (9.08, 0.08, 0.08, 0.16),
        (9.64, 0, -0.05, -0.13),
        (10, -0.04, 0.17, 0.23),
    ]:
        side = -1 if i == 1 else 1
        pose(
            bot,
            t,
            (
                100 + x + (dx * side if i in (1, 3) else 0),
                y,
                z + (dz if i else 0.1 * sin(t * 4)),
            ),
            (
                0.12 * sin(t * 4 + i),
                banking * side * (1 if i else 0.36),
                (-0.13 if i == 3 else 0.11) * cos(t * 6),
            ),
        )
group("06   /   Lenses")
s.camera = shot(
    "Every address",
    32,
    [
        (0, (-3.79, -8.25, 3.8), (0, 0, 0.04), 0.12),
        (2, (-0.51, -3.3, 0.33), (0, 0, 0.01), 0),
        (4, (0.17, -1.59, -0.18), (0, -0.32, -0.33), -0.1),
    ],
    1.5,
)
shot(
    "The reply",
    45,
    [
        (4, (0.65, -3.01, 0.07), (0, -0.19, -0.09), 0.05),
        (5.42, (0.22, -2.34, 0.04), (0, -0.42, 0.09), 0),
        (6, (-0.58, -3.39, 0.12), (0, 0, 0.06), -0.13),
        (7.5, (-1, -3.34, 0.09), (0, -0.31, 0.27), 0.15),
    ],
    2,
)
shot(
    "Four awake",
    35,
    [
        (7.5, (100, -3.98, 0.66), (100, 0, 0.43), -0.04),
        (8.47, (100.24, -5.2, 0.43), (100, 0, 0.44), 0.04),
        (10, (99.24, -4.81, 0.62), (100, 0, 0.43), -0.14),
    ],
)
save("reply", 10)

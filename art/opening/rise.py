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
group("02   /   Thread City")


# Light travels from the receiver down the trunk and out along the buses.
def circuit(name, arrival):
    m = material(name, ice, 3)
    change(m, arrival - 0.06, 3, ice)
    change(m, arrival + 0.04, 12, (1, 0.45, 0.68))
    change(m, arrival + 0.17, 5, red)
    return m


def radial(parent, r, a):
    root = obj("Bay", p=(r * cos(a), r * sin(a), 0), parent=parent)
    root.rotation_euler.z = a
    return root


trunk = circuit("Signal trunk", 12.02)
receiver = circuit("Receiver", 11.91)
# Stacked copper socket with a recessed luminous lens and a castellated rim.
for m, radius, z, h in [
    (steel, 1.77, 0.18, 0.35),
    (brass, 1.66, 0.39, 0.08),
    (carbon, 1.49, 0.61, 0.4),
    (trunk, 1.5, 0.74, 0.045),
    (steel, 1.19, 1.05, 0.5),
    (brass, 1.15, 1.33, 0.09),
    (carbon, 0.94, 2.85, 3.08),
    (steel, 1.1, 4.13, 0.25),
    (trunk, 1.12, 4.26, 0.06),
    (brass, 1.18, 4.36, 0.14),
    (carbon, 1.24, 4.64, 0.43),
    (steel, 1.19, 4.86, 0.07),
    (carbon, 0.89, 4.92, 0.08),
    (receiver, 0.63, 4.99, 0.075),
]:
    disc(m, (0, 0, z), (radius, radius, h))
for i in range(16):
    bay = radial(None, 0, tau * i / 16)
    box(steel, (0.945, 0, 2.76), (0.2, 0.29, 2.84), bay, 0.035)
    box(trunk, (1.052, 0, 2.74), (0.023, 0.074, 2.49), bay)
    box(brass, (1.2, 0, 4.71), (0.22, 0.29, 0.47), bay, 0.044)
    box(receiver, (1.32, 0, 4.72), (0.017, 0.18, 0.23), bay)
    box(steel, (1.01, 0, 4.98), (0.34, 0.24, 0.32), bay, 0.033)
    if i % 2:
        box(brass, (1.19, 0, 1.99), (0.27, 0.24, 2.76), bay, 0.06)
        box(amber, (1.19, 0, 3.4), (0.13, 0.13, 0.07), bay)
for z in [1.71, 2.39, 3.55, 3.7]:
    arc(brass, (0, 0, z), 1.063, 0.048)
for r in [0.26, 0.77, 1.4]:
    arc(receiver, (0, 0, 5.13), r, 0.023)
ball(receiver, (0, 0, 5.05), 0.39)
wires = [circuit(f"Bus {k}", 12.11 + 0.15 * k) for k in range(6)]
for i in range(12):
    bus = radial(None, 0, i * tau / 12)
    box(carbon, (5, 0, 0.16), (7.4, 0.41, 0.29), bus, 0.07)
    for side in (-1, 1):
        box(brass, (5, side * 0.16, 0.31), (7.34, 0.05, 0.044), bus)
    for k, wire in enumerate(wires):
        box(wire, (2.34 + 1.15 * k, 0, 0.315), (1.1, 0.066, 0.05), bus)
        box(steel, (2.92 + 1.15 * k, 0, 0.33), (0.075, 0.46, 0.1), bus)

# Share the meshes of the fins, windows and crown panels between all banks.
for row, (r, count, h, depth, width) in enumerate(
    [
        (2.38, 12, 3.54, 0.91, 0.73),
        (3.77, 24, 2.47, 1.22, 0.68),
        (5.16, 36, 1.74, 1.08, 0.61),
        (6.38, 48, 0.81, 0.86, 0.58),
    ]
):
    trace = circuit(f"Grid {row}", 12.2 + 0.18 * row)
    arc(trace, (0, 0, 0.24), r + depth * 0.58, 0.034)
    for i in range(count):
        a = tau * (i + 0.5) / count
        tower = radial(None, r, a)
        tower.scale = (depth, width, h * (0.8 + 0.19 * cos(i * 4.19 + row)))
        box(carbon, (0, 0, 0.5), (1, 1, 1), tower, 0.064)
        box(steel, (0, 0, 0.93), (1.056, 1.076, 0.14), tower, 0.035)
        box(trace, (0, 0, 0.87), (1.064, 1.08, 0.036), tower)
        box(brass, (0, 0, 1), (0.87, 0.91, 0.053), tower, 0.02)
        if i % 3 == 1:
            disc(steel, (0, 0, 1.055), (0.4, 0.4, 0.08), tower)
            arc(trace, (0, 0, 1.1), 0.3, 0.034, tower)
            disc(carbon, (0, 0, 1.1), (0.22, 0.22, 0.054), tower)
        else:
            for j in range(-2, 3):
                box(steel, (j * 0.162, 0, 1.065), (0.092, 0.74, 0.125), tower, 0.018)
            box(amber, (0.38, -0.39, 1.05), (0.09, 0.09, 0.05), tower)
        for side in (-1, 1):
            box(brass, (0.51, 0.42 * side, 0.47), (0.09, 0.09, 0.75), tower)
            for k in range(1, 7):
                if (i * 3 + k + side) % 7 > 1:
                    box(
                        trace if i % 5 else amber,
                        (0.505, side * 0.19, k * 0.118 + 0.05),
                        (0.03, 0.24, 0.039),
                        tower,
                    )
        if row < 2:
            box(steel, (0, 0.51, 0.47), (0.65, 0.088, 0.71), tower)
            box(trace, (0, 0.56, 0.49), (0.084, 0.036, 0.65), tower)
            disc(brass, (0.34, 0.37, 1.17), (0.035, 0.046, 0.34), tower)
            ball(amber, (0.34, 0.37, 1.34), 0.053, tower)
light((0, -3, 8), (0.36, 0.6, 1), 370, 5, (0, 0, 3))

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
# Drift across the skyline during the wide shot. Keep the receiver clear
# of the wings and the bolt visible in profile from both cameras.
drift = obj("Flank the city")
boss.parent = drift
for ring in [o for o in s.objects if o.name.startswith("Aperture") and not o.parent]:
    ring.parent = drift
pose(drift, 10.75, (0, 0, 0))
pose(drift, 11.83, (-2.67, 4.15, 0.06))
pose(drift, 13, (-3.15, 4.81, 0.54))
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
# Local +Z runs from the emitter to the receiver. Wind hot filaments
# around an exposed white core, with travelling collars along the shaft.
plasma = material("Plasma", (1, 0.63, 0.79), 22)
magenta = material("Ion wake", (1, 0.008, 0.23), 11)
axis = obj("Capture bolt")
disc(plasma, (0, 0, 0.5), (0.111, 0.111, 1), axis)
twist = obj("Field", parent=axis)
for i in range(6):
    strand = arc(
        magenta if i % 2 else pink, (0, 0, 0), 1, 0.025 + 0.014 * (i % 2), twist
    )
    pts = strand.data.splines[0].points
    for j, pt in enumerate(pts):
        u = j / (len(pts) - 1)
        a = i * tau / 6 + u * tau * (1.38 if i % 2 else -1.05)
        r = 0.134 + (0.24 if i % 2 else 0.13) * sin(pi * u) ** 2
        pt.co = (r * cos(a), r * sin(a), u, 1)
pose(twist, 11.6, r=(0, 0, 0))
pose(twist, 13, r=(0, 0, 15))
for n in range(5):
    wave = arc(corona, (0, 0, 0), 0.64, 0.021, axis)
    start = 11.7 + 0.188 * n
    for dt, z, k in [(0, 0, 0), (0.08, 0.18, 1), (0.25, 0.74, 0.67), (0.37, 1, 0)]:
        pose(wave, start + dt, (0, 0, z), k=(k, k, 0.24))
# Keep the rotation continuous across the -pi/pi boundary under motion blur.
rotation = axis.rotation_euler.copy()
for f in range(274, 314):
    s.frame_set(f + 1)
    a = charge.matrix_world.translation
    t = f / 24
    v = Vector((0, 0, 5.28)) - a
    reach = min(1, max(0, (t - 11.65) / 0.27))
    r = min(1, reach * 2, max(0, (12.82 - t) * 4)) * (1 + 0.12 * sin(f * 2.4))
    rotation = v.to_track_quat("Z", "Y").to_euler("XYZ", rotation)
    pose(axis, t, a, rotation, (r, r, reach * v.length))
# The impact splashes upward and showers the banks with hot particles.
for i in range(146):
    a = U(0, tau)
    speed, vz = U(2.5, 10.5), U(1, 6)
    start, life = U(11.9, 12.29), U(0.31, 0.84)
    spark = ball(rng.choice([corona, magenta, amber, plasma]), (0, 0, 0), 1)
    size = U(0.018, 0.048)
    for f in [0, 0.17, 0.49, 0.75, 1]:
        t = f * life
        v = Vector((speed * cos(a), speed * sin(a), vz - 19 * t))
        p = (t * v.x, t * v.y, 5.34 + t * (vz - 9.5 * t))
        w = size * sin(f * pi) ** 0.5
        pose(spark, start + t, p, v.to_track_quat("Z", "Y").to_euler(), (w, w, w * 4))
for n in range(3):
    wave = arc(magenta if n else corona, (0, 0, 0), 1, 0.007)
    for t, r, z in [
        (11.9, 0, 5.28),
        (12.08, 1.77, 4.77),
        (12.47, 4.3, 2.85),
        (12.97, 8.67, 0.85),
        (13.25, 10, 0.64),
    ]:
        pose(wave, t + n * 0.083, (0, 0, z + 0.1 * n), k=r)
flash = light((0, -0.55, 5.4), red, 0, 1.4)
for t, p in [(11.7, 0), (11.95, 3300), (12.18, 940), (12.88, 140)]:
    key(flash, "energy", t, p)

group("06   /   Coverage")
s.camera = shot(
    "Gravity",
    26,
    [
        (0, (-2.2, -8.7, 3.2), (0, 0, 3.93), -0.21),
        (1.1, (-1.6, -8.35, 3.85), (0, 2, 6.1), -0.12),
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
        (11.92, (-10.2, -10.7, 7.5), (-1.42, 2.45, 6.88), -0.05),
        (12.14, (-9.55, -9.7, 7.3), (-1.47, 2.31, 6.53), -0.09),
    ],
)
shot(
    "Broadcast",
    26,
    [
        (12.25, (-6, -7.5, 9.5), (0, 0, 3.67), -0.15),
        (13, (1, -10, 11.4), (0, 0, 1.14), 0.04),
    ],
)
save("rise", 13)

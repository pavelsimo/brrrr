"""Street-level pursuit. The pulse catches the back rows first, then 08."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from plume import plume_mesh
from stage import (
    U,
    arc,
    art,
    b,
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
    obj,
    pink,
    plum,
    pose,
    red,
    rng,
    s,
    save,
    shot,
    sin,
    steel,
    tau,
)

s.world.color = (0.022, 0.028, 0.16)
s.view_settings.exposure = -1.24
s.render.motion_blur_shutter = 0.34
# Use the same street as the opening, without the morning traffic or sun.
with b.data.libraries.load(str(art / "opening/rush.blend")) as (src, dst):
    dst.collections = [
        name
        for name in src.collections
        if "Silicon sunrise" in name or "The express" in name
    ]
for street in dst.collections:
    s.collection.children.link(street)
    for o in list(street.objects):
        if (
            (
                o.type == "LIGHT"
                or o.name.startswith(("Dawn", "Apricot"))
                or (o.type == "CURVE" and (o.location.y < 22 or o.location.y > 105))
            )
            or o.type == "MESH"
            and abs(o.location.y - 9.77) < 0.01
        ):
            street.objects.unlink(o)
        elif o.type == "MESH":
            for m in o.data.materials:
                if not m.node_tree:
                    continue
                m.node_tree.animation_data_clear()
                if m.name.startswith(("Light rail", "Beacon", "Daylight", "Tint")):
                    change(
                        m,
                        0,
                        0.24 if "Tint" in m.name else 1.65,
                        plum if "Beacon" in m.name else ice,
                    )

group("01   /   The advancing field")
beam = material("Pulse core", (1, 0.09, 0.19), 10)
ruby = material("Containment", red, 2.38)


# The front is the near edge of a cylinder centred on the tower.
def front(t):
    return 31 - 13 * t


for j in range(5):
    wave = arc(beam if j == 0 else ruby, (0, 0, 0), 1, 0.00127 if j == 0 else 0.00049)
    for f in range(-1, 103, 2):
        t = f / 24
        pose(wave, t, (0, 53, 0.1 + 0.106 * j), k=53 - front(t) - j * 0.36)
for sign in (-1, 1):
    for i in range(-12, 33):
        x = sign * 5.88
        t = (31 - i) / 13
        rail = box(ruby, (x, i, 0.09), (0.15, 0.98, 0.08))
        pose(rail, t - 0.04, k=0)
        pose(rail, t + 0.06, k=(0.15, 0.98, 0.08))
        if i % 3 == 0:
            mast = box(ruby, (sign * 6.02, i, 1.04), (0.13, 0.14, 2))
            pose(mast, t, k=0)
            pose(mast, t + 0.15, k=(0.13, 0.14, 2))
    flood = light((0, 0, 0), red, 1350, 2.1)
    lamp = next(o for o in s.objects if o.data == flood)
    for t in range(-1, 6):
        pose(lamp, t, (sign * 3.1, front(t), 1.25))

for i in range(215):
    y = U(-5, 28)
    x = U(-5.96, 5.96)
    t = (31 - y) / 13 + U(-0.08, 0.12)
    spark = box(rng.choice([pink, beam, ruby]), (x, y, 0), (0.02,) * 3)
    pose(spark, t, k=0)
    pose(spark, t + 0.18, (x, y, 0.67), k=(0.019, 0.019, U(0.08, 0.38)))
    pose(spark, t + U(0.42, 1.12), (x + U(-0.41, 0.41), y, U(1.7, 5.5)), k=0)

group("02   /   Signal lights")
light((-4, -5, 9), (0.57, 0.74, 1), 2200, 7, (0, 4, 0))
light((5, 0, 4), (0.38, 0.62, 1), 820, 4, (0, 1, 1))
light((0, 15, 12), ice, 3100, 9, (0, 9, 1))
light((-6, 6, 6), plum, 1650, 4, (0, 1, 1))
light((0, 10, 7), red, 1500, 5, (0, 0, 2))
light((1, -6, 5), (1, 0.78, 0.62), 340, 4, (0, 0, 4))

flight = group("03   /   Flight")
b.data.batch_remove(ids=[hero, *hero.children])
visor = material("Anti-glare glass", (0.006, 0.011, 0.036), 0.01, 0.22, 0.21)
visor.node_tree.nodes["Principled BSDF"].inputs[
    "Specular IOR Level"
].default_value = 0.1
for piece in buddy.children:
    if piece.name.startswith("Visor"):
        piece.data.materials[0] = visor
blue = material("08 • blue enamel", (0.03, 0.41, 0.88), 0.12, 0.36)
parts = list(buddy.children)


def thread(parent, scout):
    body = obj("08" if scout else "Commuter", parent=parent)
    for part in parts:
        # The rounded shell and visor depend on the source object's modifiers.
        duplicate = part.copy()
        duplicate.parent = body
        flight.objects.link(duplicate)
        if scout and part.name.startswith("Pearl"):
            duplicate.data = part.data.copy()
            duplicate.data.materials[0] = blue
        if scout and part.name.startswith("LED"):
            for t, h in [
                (1.15, 1),
                (1.24, 0.08),
                (1.33, 1),
                (2.38, 1),
                (2.49, 0.08),
                (2.64, 1.25),
                (3.1, 1),
                (4.43, 1),
                (4.56, 0.09),
                (4.76, 0.86),
            ]:
                pose(duplicate, t, k=(1, 1, h))
    return body


# Linked end plates match 08’s prison in the following shot.
clamp = group("04   /   Collar mould")
for radius, z, h, metal in [
    (0.79, 0, 0.18, steel),
    (0.76, 0.11, 0.08, brass),
    (0.7, 0.19, 0.09, carbon),
    (0.68, 0.24, 0.036, ruby),
    (0.61, -0.098, 0.023, ruby),
]:
    disc(metal, (0, 0, z), (radius, radius, h))
for k in range(12):
    a = tau * k / 12
    box(
        steel if k % 2 else brass,
        (0.76 * sin(a), -0.76 * cos(a), 0),
        (0.16, 0.14, 0.24),
        rot=(0, 0, a),
    )
s.collection.children.unlink(clamp)
group("05   /   Caught in sequence")


def imprison(root, hit):
    # The loose spiral becomes two collars. Bars extend down from the lid.
    for sign in (-1, 1):
        cap = obj("Cap", parent=root)
        cap.instance_type = "COLLECTION"
        cap.instance_collection = clamp
        for dt, z, k in [(0.93, 1.74, 0), (1.39, 1.48, 1), (1.77, 1.04, 1)]:
            pose(
                cap, hit + dt, (0, 0, z * sign), (0, 0, sign * dt * 2), (k, k, k * sign)
            )
        bind = arc(ruby, (0, 0, 0), 0.82, 0.017, root)
        for dt, z, k in [
            (-0.08, -0.64, 0),
            (0.13, -0.61, 1.18),
            (0.52, 0.04, 1),
            (0.89, 0.82 * sign, 1.1),
            (1.49, 1.27 * sign, 0.99),
            (1.77, 1.04 * sign, 0),
        ]:
            pose(
                bind,
                hit + dt,
                (0, 0, z),
                (0.23 * sin(dt * 7), sign * 0.27 * sin(dt * 5), dt * 4),
                k,
            )
    for k in range(8):
        a = tau * (k + 0.5) / 8
        bar = disc(ruby, (0, 0, 0), (1,) * 3, root)
        for dt, z, h in [
            (1.66, 1.08, 0),
            (1.79, 1.02, 0.08),
            (2.09, 0, 2.01),
            (2.17, 0, 2.01),
        ]:
            w = 0.037 if dt == 2.09 else 0.015
            pose(bar, hit + dt, (0.74 * sin(a), -0.74 * cos(a), z), k=(w, w, h))


plume = plume_mesh()


def escape(row, col):
    scout = row == 0 and col == 0
    x = 2.14 * col + (0 if scout else U(-0.17, 0.17))
    y = 10.86 + row * 3.65 + (0 if scout else U(-0.63, 0.65))
    speed = 4.8
    hit = (31 - y) / (13 - speed)
    phase = U(0, tau)
    root = obj("08 • caught" if scout else f"Thread {row} / {col}")
    body = thread(root, scout)
    lift = obj("Lift jet", plume, (0, 0, -0.44), body)
    lift.rotation_euler.x = 0.31
    spill = light((0, 0.22, -0.71), (0.03, 0.6, 1), 24, 0.28, parent=body)
    trails = []
    for side in (-1, 1):
        trail = obj("Wake", plume, (side * 0.19, 0.42, 0), body)
        trail.rotation_euler = (tau / 4 - 0.27, 0, -side * 0.09)
        trails.append(trail)

    # Bank into the turns. Keep forward momentum as the pulse kills thrust.
    for frame in range(-1, round(hit * 24) + 1):
        t = frame / 24
        angle = phase + 3.3 * t
        z = 1.36 + 0.15 * sin(angle + 1.2)
        dx = 0.34 * sin(angle)
        pose(root, t, (x + dx, y - speed * t, z))
        turn = 0.21 * cos(angle)
        if scout and 0.72 < t < 1.5:
            turn += 1.03 * sin((t - 0.72) * tau / 1.56) ** 2
        pose(body, t, r=(0.27 + 0.08 * cos(angle), -0.8 * dx, turn))
        power = 1 + 0.12 * sin(phase + 31 * t) + 0.09 * cos(angle)
        pose(lift, t, k=(0.118, 0.118, 0.68 * power))
        for trail in trails:
            pose(trail, t, k=(0.054, 0.043, 1.48 * power))
    for jet in [lift, *trails]:
        pose(jet, hit + 0.08, k=0)
    key(spill, "energy", hit, 24)
    key(spill, "energy", hit + 0.08, 0)
    y -= speed * hit
    height = 5.15 + row * 0.88 + (0.0 if scout else U(-0.85, 0.85))
    for dt, dy, z, rx, ry, rz in [
        (0.13, -0.39, 0.92, 0.32, 0.12, 0.02),
        (0.39, -0.62, 1.33, -0.23, -0.33, 0.18),
        (0.86, -0.47, 3.12, -0.14, 0.28, -0.43),
        (1.36, -0.28, height + 0.15, 0.14, -0.2, 0.22),
        (1.79, -0.23, height, 0.07, 0.07, -0.04),
        (2.12, -0.23, height - 0.13, 0.14, -0.09, 0.03),
        (2.55, -0.23, height + 0.12, 0.03, 0.09, -0.08),
        (5.8, -0.23, height + 2.6, 0.15, -0.08, 0.08),
    ]:
        pose(root, hit + dt, (x + dx * max(0, 1 - dt / 0.86), y + dy, z))
        pose(body, hit + dt, r=(rx, ry * cos(phase) if not scout else ry, rz))
    imprison(root, hit)


for row in range(5):
    for col in range(-2, 3):
        escape(row, col)
b.data.batch_remove(ids=[buddy, *parts])
group("06   /   Cameras")
s.camera = shot(
    "Full thrust",
    30,
    [
        (0, (-2.28, 5.36, 0.92), (0, 11.37, 1.37), -0.095),
        (0.84, (0.22, 1.95, 0.49), (0, 7.11, 1.25), 0.042),
        (1.58, (1.13, -1.71, 1.22), (0, 3.39, 1.38), -0.06),
    ],
)
shot(
    "No escape",
    24,
    [
        (1.58, (-4.1, -3.39, 4.52), (0, 5.22, 1.64), -0.12),
        (2.47, (-1.5, -7, 3.48), (0, 1.07, 1.62), 0.045),
    ],
)
shot(
    "Weightless",
    29,
    [
        (2.47, (0.77, -4.43, 0.48), (0, -1, 0.86), 0.073),
        (2.94, (0.28, -4.86, 0.8), (0, -1.48, 1.64), 0.034),
        (3.4, (-0.63, -5.27, 2.41), (0, -1.31, 3.73), -0.094),
        (3.8, (-1.16, -5.68, 4.18), (0, -1.17, 5.19), -0.043),
        (4.62, (0.01, -6.8, 5.44), (0, -1.17, 5.12), 0),
    ],
)
shot(
    "The roundup",
    28,
    [
        (4.62, (1, -8.6, 4.81), (0, -0.31, 5.48), 0.04),
        (134 / 24, (5.44, -13.1, 7.25), (0, 3.41, 6.65), -0.067),
    ],
)
save("capture", 134 / 24)

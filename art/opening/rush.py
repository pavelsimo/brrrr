"""Morning commute. Time is in seconds on the 24 fps negative."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from stage import (
    U,
    amber,
    arc,
    art,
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
    obj,
    pi,
    pink,
    plum,
    pose,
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

group("01   /   Silicon sunrise")
sky = material("Dawn", (0.12, 0.22, 0.52), 1.1)
horizon = material("Apricot", (1, 0.35, 0.17), 3)
box(sky, (0, 180, 40), (880, 1, 650))
disc(horizon, (15, 168, 34), (32, 32, 1), rot=(pi / 2, 0, 0))
for i in range(3):
    arc(horizon, (15, 167, 34), 34 + i * 2, 0.09, vertical=True)
ins = sky.node_tree.nodes["Principled BSDF"].inputs
nodes = sky.node_tree.nodes
sep = nodes.new("ShaderNodeSeparateXYZ")
ramp = nodes.new("ShaderNodeValToRGB")
link = sky.node_tree.links.new
link(nodes.new("ShaderNodeTexCoord").outputs["Generated"], sep.inputs[0])
link(sep.outputs["Z"], ramp.inputs[0])
cr = ramp.color_ramp
cr.elements[0].position = 0.413
cr.elements[0].color = (0.99, 0.23, 0.09, 1)
cr.elements[1].position = 0.59
cr.elements[1].color = (0.022, 0.08, 0.36, 1)
cr.elements.new(0.47).color = (1, 0.52, 0.32, 1)
cr.elements.new(0.508).color = (0.28, 0.19, 0.53, 1)
link(ramp.outputs[0], ins["Emission Color"])
dawn = light((9, 42, 19), (1, 0.39, 0.11), 45000, 19, (0, 0, 0))
fill = light((-12, -8, 22), (0.26, 0.64, 1), 18000, 22, (0, 4, 0))
# Assemble window strips as one mesh per district.
windows = [azure, amber, snow, material("Tint", (0.03, 0.24, 0.45), 0.8)]


def district(buildings):
    verts, faces, slots = [], [], []
    for x, y, z, w in buildings:
        shell = rng.choice([carbon, steel, steel])
        box(shell, (x, y, z / 2 - 9), (w, w, z + 18))
        box(brass, (x, y, z - 0.18), (w + 0.11, w + 0.11, 0.23))
        box(rng.choice(windows[:3]), (x, y, z - 0.41), (w + 0.13, w + 0.13, 0.088))
        if rng.random() < 0.54:
            box(steel, (x, y, z + 0.3), (0.72 * w, 0.7 * w, 0.65))
            box(steel, (x, y, z + 1.5), (0.1, 0.1, 3))
            ball(amber, (x, y, z + 3), 0.12)
        tint = rng.randrange(3)
        for ax, side in [(0, -1), (1, 1 if x < 0 else -1)]:
            for j in range(int((z + 10) / 0.69)):
                h = z - 0.96 - j * 0.69
                for k in range(3):
                    a = w * (k / 3 - 0.457)
                    p = w * 0.501 * side
                    v = len(verts)
                    for dx, dz in [(0, 0), (0.256, 0), (0.256, 0.166), (0, 0.166)]:
                        u = a + dx * w
                        verts.append(
                            (x + p, y + u, h + dz) if ax else (x + u, y + p, h + dz)
                        )
                    faces.append((v, v + 1, v + 2, v + 3))
                    slots.append(rng.choice([3, 3, 3, tint, tint, 1]))
    m = b.data.meshes.new("Office lights")
    m.from_pydata(verts, [], faces)
    for ma in windows:
        m.materials.append(ma)
    m.polygons.foreach_set("material_index", slots)
    obj("Windows", m)


district(
    [
        (sign * (10 + j * 6 + U(-1, 1)), y + U(-1, 1), U(3, 10 + 5 * j), U(3, 5.25))
        for sign in (-1, 1)
        for j in range(6)
        for y in range(-20, 75, 7)
    ]
)
district(
    [
        (x, 82 + j * 6, U(4, 23 + j * 5), U(3.2, 5.9))
        for x in range(-87, 88, 7)
        for j in range(4)
    ]
)
group("02   /   The express")
for i in range(-7, 19):
    y = i * 4
    box(carbon, (0, y, -0.21), (13, 3.98, 0.39), bevel=0.045)
    for side in (-1, 1):
        for x, w, m in [
            (3.38, 0.025, brass),
            (3.48, 0.05, azure),
            (4, 0.32, steel),
            (5.7, 0.1, amber),
            (6, 0.58, steel),
            (6.4, 0.05, snow),
        ]:
            box(m, (side * x, y, 0.01), (w, 3.96, 0.055))
        for k in range(4):
            box(
                brass,
                (side * 3.79, y - 1.6 + k, 0.06),
                (0.21, 0.42, 0.045),
                rot=(0, 0, side * 0.4),
            )
        box(steel, (side * 6.04, y, 1), (0.1, 0.12, 2))
        box(azure, (side * 6.04, y, 2), (0.14, 4, 0.09))
for y in [10, 23, 36, 49, 62]:
    for r, m, w in [(6, steel, 0.24), (5.74, azure, 0.046), (6.31, brass, 0.075)]:
        arc(m, (0, y, 0), r, w, span=pi, vertical=True)
    for i in range(11):
        a = pi * (i + 1) / 12
        box(
            amber,
            (5.93 * cos(a), y - 0.23, 5.93 * sin(a)),
            (0.09, 0.05, 0.33),
            rot=(0, -a, 0),
        )
group("03   /   Commuters")
traffic = b.data.collections.new("Thread • linked parts")
for part in buddy.children:
    cp = part.copy()
    cp.parent = None
    traffic.objects.link(cp)
for sign in (-1, 1):
    for j in range(3):
        for i in range(26):
            o = obj("Express")
            o.instance_type = "COLLECTION"
            o.instance_collection = traffic
            x = sign * (4.45 + j * 0.54)
            y = i * 3.4 - 14
            z = 1.05 + 1.5 * j + U(-0.3, 0.3)
            o.rotation_euler = (0.24, sign * 0.15, pi if sign > 0 else 0)
            o.scale = (0.71,) * 3
            # A wave of traffic comes to a dead stop.
            for t in (0, 5, 10, 15, 18, 19):
                pose(
                    o,
                    t,
                    (x, y + sign * (t - 12) * (3 + j * 0.33), z + 0.23 * sin(i + t)),
                )
group("04   /   The shortcut")
buddy.name = "08   /   Scout"
buddy.scale = (1.34,) * 3
for o in buddy.children:
    if o.name.startswith("Pearl"):
        o.data = o.data.copy()
        o.data.materials[0] = material(
            "08 • blue enamel", (0.03, 0.41, 0.88), 0.12, 0.36
        )
for o, times in [(hero, [2.8, 9.7, 13.4, 18.3, 21]), (buddy, [5.7, 11.67, 16.3, 19.5])]:
    for part in o.children:
        if part.name.startswith(("Eye", "LED")):
            for t in times:
                for a, h in [(-0.09, 1), (0, 0.11), (0.095, 1)]:
                    pose(part, t + a, k=(1, 1, h))
for t, x, y, z, rx, ry, rz in [
    (0, 0, 15, 3, 0.24, 0.3, -0.08),
    (3, -1, 7, 2, 0.19, -0.25, -0.1),
    (6, -1.7, 2, 2.4, 0.14, 0.12, 0.1),
    (9, -1, 0, 1.8, 0, -0.12, 0.14),
    (11, -1, 0.1, 2, -0.12, 0.03, 0.64),
    (13, -0.94, 0.09, 2.13, 0.14, -0.28, 0.72),
    (14, -0.78, 0, 2.58, -0.16, 0.22, 0.46),
    (15, -0.82, -0.1, 1.66, 0.14, 0.02, 0.22),
    (17, -1, 0, 2.12, -0.1, -0.12, 0.14),
    (18.35, -1, 0, 1.97, 0.1, 0.03, 0.2),
    (19, -1, 0, 1.9, -0.23, -0.29, 0.87),
    (20.5, -1, 0, 2.18, -0.34, 0.1, 2.86),
    (22, -1, 0, 2.08, -0.2, 0, pi),
    (25, -1, 0, 1.96, -0.42, -0.22, pi),
]:
    pose(hero, t, (x, y, z), (rx, ry, rz))
for t, x, y, z, rx, ry, rz in [
    (0, 2, 23, 3, 0.2, -0.4, 0.1),
    (5, 2, 9, 2.5, 0.1, 0.32, -0.1),
    (7, 1.7, 3, 1.4, 0.33, 0.15, -0.28),
    (8.5, 1.17, 0.23, 2.65, -0.08, -0.28, -0.45),
    (9, 1.06, 0, 2.25, 0, 0.14, -0.44),
    (11, 1.12, 0, 1.93, 0.16, 0.28, -0.6),
    (12, 1.12, 0, 1.67, 0.52, -0.1, -0.45),
    (12.7, 1.12, 0, 2.28, -0.22, 0.19, -0.42),
    (14, 1.12, 0, 2.17, -0.16, -0.21, -0.5),
    (16, 1.06, 0.1, 2.44, -0.06, 0.15, -0.48),
    (17.92, 1.19, 0.08, 2.1, 0, -0.19, -0.25),
    (18.45, 1.19, 0.08, 2, -0.25, 0.25, -1.07),
    (19.6, 1.19, 0.08, 2.19, -0.16, -0.12, -3),
    (22, 1.19, 0.08, 2.35, -0.2, 0.09, -pi),
    (25, 1.17, 0.05, 1.93, -0.33, 0, -pi),
]:
    pose(buddy, t, (x, y, z), (rx, ry, rz))
# 08 tosses a packet to 07. 07 catches it on the antenna.
gem = obj("Relay")
crystal = material("Packet", (1, 0.41, 0.032), 3)
solid("Gem", crystal, (0, 0, 0), (0.14, 0.14, 0.21), gem)
arc(amber, (0, 0, 0), 0.28, 0.018, gem, vertical=True)
light((0, 0, 0), sun, 9, 0.24, parent=gem)
for t, p, k in [
    (11.8, (1, 0, 2.2), 0),
    (12.47, (0.86, -0.42, 3.12), 1),
    (13.25, (0.13, -0.36, 3.67), 1),
    (13.98, (-0.7, -0.46, 3.41), 1),
    (14.16, (-0.87, -0.25, 3.12), 0),
]:
    pose(gem, t, p, (0, t * 3, t * 5), k)
for i in range(18):
    a = tau * i / 18
    spark = ball(amber, (0, 0, 0), 0.04)
    for t, r, k in [(14, 0, 0), (14.18, 0.58, 0.051), (14.61, 1.31, 0)]:
        pose(spark, t, (-0.81 + r * cos(a), -0.31, 3.34 + r * sin(a)), k=k)
keylight = light((-3, -4, 6), (1, 0.71, 0.46), 680, 4, (0, 0, 2))
rim = light((2, 3, 5), ice, 730, 4, (0, 0, 2))
for l in [dawn, fill, keylight, rim]:
    power = l.energy
    for t, k in [
        (17.96, 1),
        (18.1, 0.07),
        (18.22, 0.6),
        (18.48, 0.03),
        (20, 0.06),
        (23, 0.19),
    ]:
        key(l, "energy", t, power * k)
for m in [*windows, sky, horizon]:
    if m in windows:
        change(m, 0, 1, [ice, sun, (0.6, 0.9, 1), (0.03, 0.24, 0.45)][windows.index(m)])
    strength = (
        m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value
    )
    for t, k in [
        (17.95, 1),
        (18.05, 0.03),
        (18.2, 0.5),
        (18.44, 0.001),
        (19.88, 0.006),
    ]:
        change(m, t, strength * k)
    if m not in (sky, horizon):
        change(m, 19.88, 0.01, ice)
        change(m, 20.45, strength * 0.16, plum)
        change(m, 23.5, strength * 0.53, plum)
light((0, 9, 6), plum, 550, 6, (0, 0, 0))
group("05   /   Hijack")
with b.data.libraries.load(str(art / "Guardians.blend")) as (src, dst):
    dst.objects = [
        n for n in src.objects if "adaHead Prism eye" in n or "adaHead Pupil" in n
    ]
# Keep the wings inside the street and the central screen above the arch
# along both camera paths.
for j, (x, y, z, scale) in enumerate(
    [
        (0, 14, 10.25, 1.45),
        (-4.38, 8.4, 7.72, 0.64),
        (4.38, 8.4, 7.72, 0.64),
    ]
):
    root = obj("Broadcast", p=(x, y, z))
    for t, k in [(19.5 + 0.15 * j, 0), (19.75 + 0.15 * j, 1)]:
        pose(root, t, k=(scale * k, scale, scale * k))
    box(carbon, (0, 0, 0), (5, 0.21, 2.57), root, 0.11)
    for side in [-1, 1]:
        box(pink, (0, -0.13, side * 1.24), (4.77, 0.035, 0.038), root)
    for part in dst.objects:
        o = obj("Carrier", part.data, (0, 0.97, 0), root)
        if "eye" in part.name:
            o.data.materials[0] = pink
    for k in range(-9, 10):
        box(carbon, (0, -1.55, k * 0.122), (4.97, 0.01, 0.014), root)
group("06   /   Lenses")
s.camera = shot(
    "Rush hour",
    29,
    [
        (0, (-3, 6, 1.35), (0, 15, 3), -0.22),
        (1.6, (-2, 1, 2), (-0.56, 11, 2.6), 0.1),
        (4, (-1, -5, 9), (0, 9, 4), -0.14),
        (6, (5, -7, 14), (0, 14, 4), 0),
    ],
)
shot(
    "Overtake",
    35,
    [
        (6, (-3.6, -2, 2.3), (-1, 2, 2.39), -0.13),
        (7.7, (-1, -4, 1.4), (0, 0.5, 2.01), 0.05),
        (9, (0, -4.7, 2), (-0.07, 0, 2.18), 0),
    ],
)
shot(
    "Got something",
    53,
    [
        (9, (0.1, -3.47, 2.24), (1, 0, 2.26), 0.07),
        (11.9, (-0.57, -3.58, 2.13), (1, 0, 1.87), -0.06),
    ],
    1.5,
)
shot(
    "Catch",
    36,
    [
        (11.9, (1, -5.7, 2.1), (0, 0, 2.3), 0.07),
        (13.36, (0, -5.7, 2.8), (0, 0, 2.7), 0),
        (15, (-1, -5.51, 2), (-0.1, 0, 2.18), -0.08),
    ],
)
shot(
    "Show off",
    53,
    [
        (15, (0.27, -4.23, 1.95), (-0.96, 0, 1.75), -0.09),
        (17, (-0.6, -3.68, 2.17), (-1, 0, 2.19), 0.04),
        (18.8, (-1, -3.25, 2.11), (-1, 0, 2.01), 0),
    ],
    1.6,
)
shot(
    "Dead air",
    28,
    [
        (18.8, (2, -4.6, 1.05), (0, 0, 2.22), -0.09),
        (20.4, (0, -3.8, 1.44), (0, 6, 4.65), 0),
        (22, (0, -2.62, 2.37), (0, 11, 7.83), 0),
    ],
)
shot(
    "All channels",
    45,
    [
        (22, (-0.38, 1.65, 6.6), (0, 14, 10.25), 0.055),
        (25, (0, 4.2, 10), (0, 14, 10.25), 0),
    ],
)
save("rush", 25)

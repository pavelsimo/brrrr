"""Rebuild the linked accelerator array from the existing portal choreography.
blender -b output/trailer/edit/Rescue.blend --python-exit-code 1 -P output/trailer/edit/cluster.py
"""

from pathlib import Path
from math import sin, cos, pi, tau, atan2, hypot
import random
import sys
import bpy as b
from mathutils import Vector, Matrix

out = Path(__file__).resolve().parent
sys.path.insert(0, str(out.parents[2] / "art/opening"))
from plume import plume_mesh

s = b.context.scene
s.frame_set(460)
rng = random.Random(107)
O = b.data.objects
# Preserve the tunnel, reactive iris, lights and thread rigs. All surface
# geometry belongs to the new assembly, including its matching through-hole.
old = "Board|Signal plane|Aperture • cut|Substrate|Rim|Bond|Package|Die|GPU|H O P P E R    /    0 1|Bus|HBM|Cache|Heat sink|VRM|Cap|On|Tile|SM|Plug|Traces|Data|Edge|Resistor|Plate|Target|Ticks".split(
    "|"
)
for o in list(s.objects):
    if not o.parent and o.name.split(".")[0] in old:
        b.data.objects.remove(o, do_unlink=True)


def obj(name, data=None, coll=None):
    o = O.new(name, data)
    (coll or s.collection).objects.link(o)
    return o


def mat(name, c, metal=0.0, rough=0.35, emit=0.0, grain=False):
    m = b.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    bs = tree.nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = (*c, 1)
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Roughness"].default_value = rough
    if emit:
        bs.inputs["Emission Color"].default_value = (*c, 1)
        bs.inputs["Emission Strength"].default_value = emit
    if grain:
        n = tree.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = 52
        n.inputs["Detail"].default_value = 2
        tc = tree.nodes.new("ShaderNodeTexCoord")
        tree.links.new(tc.outputs["Object"], n.inputs["Vector"])
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.16
        bump.inputs["Distance"].default_value = 0.002
        tree.links.new(n.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs["Normal"], bs.inputs["Normal"])
    return m


carbon = mat("Carbon ceramic", (0.009, 0.015, 0.029), 0.58, 0.29, grain=True)
dark = mat("Blued titanium", (0.034, 0.064, 0.108), 0.86, 0.28, grain=True)
iron = mat("Milled nickel", (0.27, 0.34, 0.43), 0.91, 0.28, grain=True)
edge = mat("Polished edge", (0.53, 0.67, 0.8), 0.9, 0.18)
black = mat("Thermal gap", (0.002, 0.003, 0.008), 0.25, 0.48)
board = mat("Mask • deep teal", (0.005, 0.057, 0.063), 0.54, 0.35)
gold = mat("Bonding pad", (0.87, 0.41, 0.095), 0.88, 0.21)
cu = mat("Heat spreader", (0.52, 0.129, 0.036), 0.88, 0.25, grain=True)
glass = mat("Passivation", (0.012, 0.053, 0.094), 0.73, 0.14)
inks = [
    mat("Silicon %02d" % j, c, 0.79, 0.19)
    for j, c in enumerate(
        [
            (0.041, 0.1, 0.22),
            (0.021, 0.18, 0.24),
            (0.08, 0.069, 0.19),
            (0.1, 0.18, 0.23),
            (0.017, 0.077, 0.135),
        ]
    )
]
cyan = mat("Lane • cold", (0.008, 0.66, 1), 0.2, 0.23, 5)
frost = mat("Lane • white", (0.56, 0.87, 1), 0.15, 0.22, 6)
amber = mat("Lane • active", (1, 0.23, 0.012), 0.12, 0.2, 6)
orange = mat("Amber enamel", (1, 0.22, 0.022), 0.42, 0.24)
signal = mat("Waveguide", (0.008, 0.31, 0.52), 0.31, 0.27, 1.3)
vapor = mat("Lane • ultraviolet", (0.14, 0.125, 1), 0.1, 0.23, 2.2)
slate = mat("Laser etched", (0.46, 0.61, 0.72), 0.48, 0.29, 0.12)


def key(o, path, n, value):
    setattr(o, path, value)
    o.keyframe_insert(data_path=path, frame=n / 2)


def channel(name):
    c = b.data.collections.new(name)
    s.collection.children.link(c)
    return c


hero = channel("01   /   Gate processor")
node = b.data.collections.new("02   /   Remote accelerators")
base = b.data.collections.new("03   /   GPU carrier")
links = channel("04   /   Optical fabric")
metalwork = channel("05   /   Cooling manifold")
C = base
batches = {}


def solid(profile, lo, hi, m, bevel=0):
    v, f, idx, ms = batches.setdefault((C, bevel), ([], [], [], {}))
    k = len(v)
    n = len(profile)
    for z in [lo, hi]:
        v.extend((x, y, z) for x, y in profile)
    f.append(tuple(range(k + n - 1, k - 1, -1)))
    f.append(tuple(range(k + n, k + n * 2)))
    for i in range(n):
        a = k + i
        u = k + (i + 1) % n
        f.append((a, u, u + n, a + n))
    idx.extend([ms.setdefault(m, len(ms))] * (n + 2))


def flush():
    for (coll, bv), (v, f, idx, ms) in batches.items():
        mesh = b.data.meshes.new(coll.name)
        mesh.from_pydata(v, [], f)
        for m in ms:
            mesh.materials.append(m)
        mesh.polygons.foreach_set("material_index", idx)
        mesh.update()
        o = obj(coll.name, mesh, coll)
        if bv:
            mod = o.modifiers.new("CNC radius", "BEVEL")
            mod.segments = 2
            mod.width = bv
            mod.harden_normals = True
            mod.use_clamp_overlap = False
            o.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    batches.clear()


def box(x, y, z, w, h, d, m, r=0, bv=0, a=0):
    X = w * 0.5
    Y = h * 0.5
    pts = (
        [
            (-X + r, -Y),
            (X - r, -Y),
            (X, -Y + r),
            (X, Y - r),
            (X - r, Y),
            (-X + r, Y),
            (-X, Y - r),
            (-X, -Y + r),
        ]
        if r
        else [(-X, -Y), (X, -Y), (X, Y), (-X, Y)]
    )
    solid(
        [(x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a)) for u, v in pts],
        z - d / 2,
        z + d / 2,
        m,
        bv,
    )


def bar(x1, y1, x2, y2, z, w, d, m, bv=0):
    box(
        (x1 + x2) / 2,
        (y1 + y2) / 2,
        z,
        hypot(x1 - x2, y1 - y2),
        w,
        d,
        m,
        0,
        bv,
        atan2(y2 - y1, x2 - x1),
    )


def disc(x, y, z, r, d, m, n=24, bv=0):
    solid(
        [(x + r * cos(a * tau / n), y + r * sin(a * tau / n)) for a in range(n)],
        z - d / 2,
        z + d / 2,
        m,
        bv,
    )


def arc(x, y, z, r, R, d, m, a=0, b=tau, n=96, bv=0):
    pts = [a + (b - a) * i / n for i in range(n + 1)]
    # Two half circles keep the end faces well conditioned on a closed annulus.
    if b - a > tau - 0.00001:
        for t in (a, a + pi):
            arc(x, y, z, r, R, d, m, t, t + pi, n // 2, bv)
        return
    solid(
        [
            (x + rad * cos(u), y + rad * sin(u))
            for rad, p in [(R, pts), (r, pts[::-1])]
            for u in p
        ],
        z - d / 2,
        z + d / 2,
        m,
        bv,
    )


def frame(x, y, z, w, h, d, m, width, corner=0.6, bv=0.024):
    # Four mitred rails with relief cuts around a central opening.
    for i in (-1, 1):
        box(x, y + i * (h - width) / 2, z, w - 2 * corner, width, d, m, 0.085, bv)
        box(x + i * (w - width) / 2, y, z, width, h - 2 * corner, d, m, 0.085, bv)
        for j in (-1, 1):
            bar(
                x + i * (w / 2 - corner - 0.05),
                y + j * (h - width) / 2,
                x + i * (w - width) / 2,
                y + j * (h / 2 - corner - 0.05),
                z,
                width,
                d,
                m,
                bv,
            )


def label(text, x, y, z, size, m, face="bold.ttf"):
    font = b.data.curves.new(text, "FONT")
    font.body = text
    font.font = b.data.fonts.load(str(out / face), check_existing=True)
    font.font.pack()
    font.align_x = "CENTER"
    font.align_y = "CENTER"
    font.size = size
    font.materials.append(m)
    o = obj(text, font, C)
    o.location = (x, y, z)
    o.rotation_euler.z = pi


def bolt(x, y, z, r=0.22):
    disc(x, y, z, r, 0.07, black)
    disc(x, y, z + 0.046, r * 0.82, 0.074, iron, 16, 0.012)
    disc(x, y, z + 0.086, r * 0.42, 0.009, black, 6)


# Modules use a clear 6.3 m diameter bore. The tile sits on a stack of
# copper, ceramic and multilayer board, each chamfer catching its own light.
def slab(w, h, z, d, m, corner, bv):
    R = 3.19
    for side in (-1, 1):
        box(0, side * (h * 0.5 + R) * 0.5, z, w, h * 0.5 - R, d, m, corner, bv)
        box(side * (w * 0.5 + R) * 0.5, 0, z, w * 0.5 - R, 2 * R - 0.018, d, m, 0, bv)


slab(24.4, 21.5, -2.36, 2.8, carbon, 0.7, 0.055)
slab(24, 21, -1.05, 0.26, cu, 0.46, 0.023)
slab(23.86, 20.87, -0.84, 0.23, board, 0.44, 0.023)
slab(17, 16.3, -0.56, 0.36, dark, 0.43, 0.031)
slab(15.85, 15.2, -0.33, 0.16, iron, 0.37, 0.017)
slab(14.86, 14.4, -0.18, 0.19, black, 0.33, 0.017)
slab(14.6, 14.1, -0.068, 0.064, glass, 0.17, 0.009)
frame(0, 0, -0.31, 17.1, 16.5, 0.55, iron, 0.53, 0.9, 0.034)
frame(0, 0, -0.13, 15.7, 15.16, 0.22, gold, 0.24, 0.63, 0.018)
frame(0, 0, -0.006, 15.1, 14.56, 0.091, dark, 0.2, 0.53, 0.012)
for side in (-1, 1):
    for j in (-1, 1):
        x = side * 7.54
        y = j * 7.22
        box(x, y, 0.014, 1.87, 1.87, 0.33, dark, 0.37, 0.043)
        box(x, y, 0.17, 1.61, 1.61, 0.14, iron, 0.31, 0.02)
        bolt(x, y, 0.24, 0.5)
        for i in range(3):
            box(
                side * (6.1 - 0.18 * i),
                j * 7.85,
                0.003,
                0.1,
                0.41,
                0.063,
                orange,
                0,
                0,
                -0.33,
            )
    # HBM stacks, each with a separate cap, traces, solder rails and stacked dies.
    for k in range(4):
        x = side * 10.15
        y = (k - 1.5) * 4.12
        box(x, y, -0.55, 2.91, 3.8, 0.4, black, 0.21, 0.03)
        for z, m in [
            (-0.39, gold),
            (-0.28, carbon),
            (-0.17, iron),
            (-0.06, black),
            (0.05, iron),
        ]:
            box(x, y, z, 2.63, 3.57, 0.097, m, 0.16, 0.012)
        box(x, y, 0.19, 2.51, 3.41, 0.2, carbon, 0.13, 0.02)
        box(x, y, 0.294, 2.21, 3.12, 0.03, dark, 0.09, 0.006)
        for i in range(13):
            box(
                x + 0.132 * (i - 6),
                y + 0.25,
                0.335,
                0.059,
                2.12,
                0.065,
                iron if i % 4 == 0 else carbon,
            )
        box(x, y - 1.15, 0.33, 1.69, 0.13, 0.035, black)
        box(x + 0.47 * side, y - 1.15, 0.36, 0.68, 0.055, 0.013, signal)
        for i in range(15):
            box(side * 8.64, y + 0.19 * (i - 7), -0.42, 0.48, 0.085, 0.085, gold)
    # Retaining bar and capacitor banks.
    for i in range(8):
        x = (i - 3.5) * 2.34
        y = side * 9.35
        box(x, y, -0.48, 2.21, 1.73, 0.52, black, 0.12, 0.02)
        for n in range(6):
            q = x + (n - 2.5) * 0.341
            box(q, y, -0.1, 0.26, 1.39, 0.24, iron, 0, 0.022)
            box(q, y, 0.015, 0.212, 0.98, 0.15, carbon, 0, 0.016)
    for j in (-1, 1):
        bolt(j * 10.2, side * 9.36, -0.65, 0.53)
        for n in range(6):
            box(j * (10.98 + n * 0.105), side * 9.39, -0.69, 0.058, 1.84, 0.049, gold)
# Four arrays of patterned dies. Narrow etched lines break up the mirror finish.
for i in range(-5, 6):
    for j in range(-5, 6):
        x = i * 1.285
        y = j * 1.228
        if (
            hypot(max(0, abs(x) - 0.64), max(0, abs(y) - 0.61)) < 3.51
            or abs(i) == abs(j) == 5
        ):
            continue
        if abs(i) <= 2 and abs(j) >= 4:
            continue
        box(x, y, -0.019, 1.226, 1.17, 0.029, rng.choice(inks), 0.045)
        for k in range(4):
            box(
                x - 0.44 + 0.287 * k,
                y + 0.092,
                0.005,
                0.23,
                0.87,
                0.023,
                rng.choice(inks),
            )
            for l in range(5):
                box(
                    x - 0.44 + 0.287 * k,
                    y - 0.25 + l * 0.16,
                    0.018,
                    0.193,
                    0.026,
                    0.008,
                    iron if l == 1 else glass,
                )
        for k in range(11):
            box(
                x - 0.51 + k * 0.1,
                y - 0.45,
                0.005,
                0.063,
                0.1,
                0.018,
                cu if k % 4 else gold,
            )
for k in (-1, 1):
    for i in range(9):
        x = k * (3.46 + 0.085 * i)
        h = 4.34 - i * 0.07
        for sign in (-1, 1):
            bar(x, 0, x, sign * h, 0.037, 0.031, 0.023, gold if i % 4 == 0 else iron)
            bar(
                x,
                sign * h,
                x + 1.67 * k,
                sign * (h + 1.67),
                0.037,
                0.031,
                0.023,
                gold if i % 4 == 0 else iron,
            )
            disc(x + k * 1.67, sign * (h + 1.67), 0.04, 0.049, 0.021, gold, 10)
    for j in (-1, 1):
        for i in range(5):
            box(
                k * (5.32 + 0.228 * i),
                j * 7.47,
                0.05,
                0.145,
                0.13,
                0.11,
                cyan if i == 0 else iron,
            )
# Housing around the synchronized mechanical iris
arc(0, 0, -0.21, 3.03, 4.52, 0.46, carbon, 0, tau, 144)
arc(0, 0, 0.034, 3.08, 3.28, 0.074, iron)
arc(0, 0, 0.08, 3.26, 3.31, 0.04, gold)
for i in range(12):
    a = tau * i / 12
    arc(0, 0, 0.05, 3.34, 3.95, 0.18, dark, a + 0.014, a + tau / 12 - 0.014, 14, 0.019)
    arc(0, 0, 0.145, 3.42, 3.51, 0.028, edge, a + 0.035, a + 0.465, 12)
    arc(0, 0, 0.045, 4.01, 4.22, 0.095, cu, a + 0.009, a + 0.495, 12, 0.013)
    bolt(3.76 * cos(a + 0.266), 3.76 * sin(a + 0.266), 0.131, 0.116)
for i in range(128):
    a = i * tau / 128
    box(
        4.36 * cos(a),
        4.36 * sin(a),
        0.04,
        0.19 if i % 4 else 0.33,
        0.081,
        0.028,
        gold if i % 4 else edge,
        0,
        0,
        a,
    )
for sign in (-1, 1):
    box(0, 5.755 * sign, 0.01, 6.52, 2.43, 0.09, carbon, 0.24, 0.016)
    for side in (-1, 1):
        box(3.12 * side, 5.755 * sign, 0.07, 0.07, 1.89, 0.023, cu)
for i in range(3):
    box(1.94 + 0.34 * i, -5.7, 0.089, 0.215, 1.05, 0.035, orange, 0, 0, -0.24)
label("GPU", 0.18, -5.67, 0.086, 1.93, slate)
C = hero
label("01", -2.04, -4.37, 0.091, 1.81, orange)
C = node
label("SM", -2.04, -5.67, 0.091, 1.5, iron)
C = base
label("B R R R R     /     C O M P U T E", 0, 5.41, 0.09, 0.37, slate, "sans.ttf")
for i in range(73):
    box(-2.54 + 0.07 * i, 6.1, 0.088, rng.uniform(0.012, 0.064), 0.51, 0.037, iron)


def instance(data, x, y, z, coll):
    o = obj(data.name, None, coll)
    o.instance_type = "COLLECTION"
    o.instance_collection = data
    o.location = (x, y, z)
    return o


instance(base, 0, 1.3, 0, hero)
C = node
instance(base, 0, 0, 0, node)
disc(0, 0, -0.19, 3.15, 0.42, glass, 96)
for i in range(8):
    arc(
        0,
        0,
        0.08,
        2.54,
        2.86,
        0.16,
        iron,
        i * pi / 4 + 0.018,
        (i + 1) * pi / 4 - 0.018,
        14,
        0.017,
    )
arc(0, 0, 0.13, 2.31, 2.42, 0.05, signal)
disc(0, 0, 0.057, 2.21, 0.13, dark, 80)
for a in range(3):
    box((a - 1) * 0.66, 0, 0.17, 0.44, 2.22, 0.16, signal, 0, 0.035, -0.26)
C = hero
for i in range(12):
    a = i * tau / 12
    arc(
        0,
        1.3,
        0.16,
        3.37,
        3.49,
        0.045,
        cyan if i % 3 else amber,
        a + 0.025,
        a + 0.48,
        14,
    )
    arc(0, 1.3, 0.116, 4.02, 4.125, 0.048, amber, a + 0.02, a + 0.346, 14)
for side in (-1, 1):
    for j in range(4):
        box(side * 10.15, (j - 1.5) * 4.12 + 0.15, 0.372, 1.5, 0.082, 0.021, amber)
# Raised liquid cooling racks and linked carriers, with deep service aisles.
C = metalwork
for i in range(-2, 3):
    for j in range(-3, 4):
        if i == j == 0:
            continue
        x = i * 36
        y = 1.3 + j * 29
        z = -3 - abs(i) * 0.78 - abs(j) * 1.12
        instance(node, x, y, z, links)
for side in [-1, 1]:
    for j in [-1, 0, 1]:
        y = j * 29 + 1.3
        x = side * 18
        box(x, y, -4.88, 9.3, 22, 6.65, black, 0.65, 0.1)
        for pos in (-1, 1):
            box(x, y + pos * 8.15, -1.46, 8.2, 5.51, 3.8, iron, 0.42, 0.058)
            for i in range(32):
                box(
                    x - 3.78 + i * 0.244,
                    y + pos * 8.15,
                    1.31,
                    0.119,
                    5.28,
                    1.72,
                    dark if i % 4 else iron,
                    0,
                    0.026,
                )
            for n in (-1, 1):
                box(
                    x + n * 4.22, y + pos * 8.15, 1.38, 0.29, 5.34, 2.1, cu, 0.053, 0.02
                )
                box(x + n * 4.22, y + pos * 8.15, 2.45, 0.09, 4.7, 0.04, amber)
        for i in range(24):
            Y = y + (i - 11.5) * 0.367
            z = -1.05
            box(x, Y, z, 11.3, 0.226, 0.41, cu if i % 4 == 0 else dark, 0, 0.023)
            box(
                x,
                Y,
                z + 0.211,
                11.3,
                0.084,
                0.033,
                [signal, signal, black, black, cu, black][i % 6],
            )
        for n in [-1, 1]:
            box(x + 3.99 * n, y, -0.55, 0.97, 9.3, 0.91, dark, 0.24, 0.064)
            for i in range(12):
                box(
                    x + 3.99 * n,
                    y + (i - 5.5) * 0.732,
                    -0.081,
                    0.57,
                    0.29,
                    0.12,
                    edge,
                    0,
                    0.023,
                )
for side in (-1, 1):
    for j in (-1, 0, 1):
        x = 36 * j
        y = 1.3 + 14 * side
        box(x, y, -4.85, 27.67, 6.48, 5.25, dark, 0.62, 0.088)
        for i in range(7):
            X = x + (i - 3) * 3.76
            box(X, y, -2.14, 3.64, 6.27, 1.25, black, 0.42, 0.056)
            for k in range(8):
                dx = (k - 3.5) * 0.372
                box(X + dx, y, -1.46, 0.21, 6.17, 0.23, cu if k % 4 else iron, 0, 0.035)
                box(X + dx, y, -1.327, 0.071, 6.1, 0.017, signal if k % 3 else cyan)
            for n in (-1, 1):
                box(X, y + n * 2.08, -1.17, 3.55, 0.46, 0.54, iron, 0.084, 0.024)
                box(X, y + n * 2.08, -0.88, 2.96, 0.28, 0.05, carbon)
                box(X, y + n * 2.08, -0.831, 1.44, 0.044, 0.018, amber)


# Curving coolant and fibre bundles join the raised cold plates to the neighbors.
def pipe(pts, r, m):
    c = b.data.curves.new("Manifold", "CURVE")
    c.dimensions = "3D"
    c.bevel_depth = r
    c.bevel_resolution = 3
    c.resolution_u = 9
    c.materials.append(m)
    sp = c.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for pt, xyz in zip(sp.bezier_points, pts):
        pt.co = xyz
        pt.handle_left_type = pt.handle_right_type = "AUTO"
    obj("Refrigerant", c, C)


for row in [-3, -2, -1, 0, 1, 2, 3]:
    for col in [-2, -1, 0, 1, 2]:
        if abs(row) + abs(col) == 0:
            continue
        x = col * 36
        y = 1.3 + row * 29
        z = -3 - abs(col) * 0.78 - abs(row) * 1.12
        for k in range(9):
            if 0 < abs(row) < 3:
                box(
                    x + 0.66 * (k - 4),
                    y + (1 if row > 0 else -1) * 14.5,
                    z - 2,
                    0.35,
                    11,
                    0.48,
                    dark,
                )
                box(
                    x + 0.66 * (k - 4),
                    y + (1 if row > 0 else -1) * 14.5,
                    z - 1.74,
                    0.117,
                    11,
                    0.08,
                    signal if k % 3 else vapor,
                )
            if col in [-2, 1] or (col in [-1, 0] and abs(row) > 1):
                box(x + 18, y + 0.52 * (k - 4), z - 2, 14, 0.32, 0.5, dark)
                box(
                    x + 18,
                    y + 0.52 * (k - 4),
                    z - 1.733,
                    14,
                    0.078,
                    0.052,
                    signal if k % 4 else amber,
                )
for i in [-1, 1]:
    for j in [-1, 1]:
        for k in range(8):
            h = k * 0.385
            pts = [
                (x * i, 1.3 + y * j, z)
                for x, y, z in [
                    (7.6 + h, 10.31, -0.86),
                    (8 + h, 11.75, 0.12),
                    (11.83 + h, 12 + 0.19 * k, 0.72),
                    (15.4 + h, 11.74 + 0.28 * k, 1.46),
                    (23.1 + h, 10.81 + 0.34 * k, -0.05),
                    (25.93 + h, 9.84, -3.69),
                ]
            ]
            pipe(pts, 0.16, cu if k % 3 == 0 else dark)
            pipe(
                [(x, y, z + 0.142) for x, y, z in pts],
                0.04,
                [amber, signal, cyan, edge][k % 4],
            )
flush()
# Travelling packets accelerate from outboard memory banks to the gate.
for side in [-1, 1]:
    for k in range(11):
        C = links
        box(0, 0, 0, 1.47, 0.112, 0.049, frost if k % 3 else amber)
        prev = set(links.objects)
        flush()
        ob = next(o for o in links.objects if o not in prev)
        for f in range(390, 605, 2):
            frac = ((f - 390) / 38.0 + k * 0.37 + side * 0.41) % 1
            key(
                ob,
                "location",
                f,
                (side * (23.9 - 11.9 * frac), 1.3 + (k * 2 - 10.5) * 0.367, -0.753),
            )
            key(ob, "scale", f, (min(1, frac * 7, (1 - frac) * 7), 1, 1))
        key(ob, "scale", 608, (0.001,) * 3)


# Fight the broad blue ambient fill with narrow lights along the metal edges.
def light(name, at, to, wide, short, col, power):
    a = b.data.lights.new(name, "AREA")
    a.shape = "RECTANGLE"
    a.size = wide
    a.size_y = short
    a.color = col
    a.energy = power
    o = obj(name, a, hero)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()


light("Rake • mint", (-21, -10, 4), (1, 0, 0), 18, 2.2, (0.04, 0.67, 1), 7000)
light("Rake • tungsten", (20, 6, 5), (0, 0, 0), 19, 2.3, (1, 0.32, 0.052), 5000)
light("Front • rim", (0, 15, 7), (0, 1, 0), 15, 1.8, (0.36, 0.63, 1), 5600)
for i in (-1, 1):
    light(
        "Peripheral • blue",
        (34 * i, -5, 13),
        (36 * i, 0, -4),
        20,
        6,
        (0.09, 0.47, 1),
        6900,
    )
light("Array rim", (0, -32, 7), (0, -26, -4), 32, 3, (0.085, 0.27, 1), 12200)
# Bank the camera and the four rigs as a single flight. Ease onto the
# original alignment for the close-up and actual crossing of the portal.
pivot = obj("Insertion vector")
pivot.location = (0, 1.3, 0)
for o in [s.camera] + [
    o
    for o in s.objects
    if o.name.startswith(("07   /", "Lane   /", "Slipstream")) and not o.parent
]:
    o.parent = pivot
    o.matrix_parent_inverse = Matrix.Translation((0, -1.3, 0))
for f, angles in [
    (390, (-0.87, 0.34, -0.03)),
    (425, (-0.72, 0.24, -0.045)),
    (470, (-0.51, 0.1, -0.068)),
    (516, (-0.28, -0.075, -0.02)),
    (559, (-0.083, -0.085, 0.032)),
    (600, (0, 0, 0)),
    (864, (0, 0, 0)),
]:
    key(pivot, "rotation_euler", f, angles)
# Coast into the GPU. Each Thread brakes only when its underside nozzle
# approaches the iris. The portal drop is unpowered.
jet = plume_mesh()
crew = [o for o in pivot.children if o.name.startswith(("07   /", "Lane   /"))]
for thread in crew:
    for piece in thread.children:
        if piece.name.startswith("Accelerating"):
            piece.hide_render = True
            piece.hide_viewport = True
    lead = thread.name.startswith("07")
    radius, nozzle = (0.226, 0.86) if lead else (0.141, 0.455)
    flame = obj("Landing jet", jet)
    flame.parent = thread
    flame.location = (0, 0, -nozzle)
    spill = b.data.lights.new("Landing glow", "POINT")
    spill.color = (0.03, 0.68, 1)
    spill.shadow_soft_size = radius * 2
    lamp = obj("Landing glow", spill)
    lamp.parent = thread
    lamp.location = (0, 0, -nozzle - 0.09)
    # The scene retimes two delivery frames per animation frame.
    for frame in range(607, 679):
        s.frame_set(frame)
        gap = thread.matrix_world.translation.z - nozzle
        power = min(1, max(0, (4.25 - gap) / 1.65))
        if gap < 0.26:
            power = 0
        length = min(1.46 if lead else 1.08, max(0, gap - 0.08))
        key(flame, "scale", frame, (radius * power, radius * power, length * power))
        key(spill, "energy", frame, (15 if lead else 7) * power)
        if gap < 0.26:
            break

s.camera.data.dof.aperture_fstop = 5.8
for name in ["Orbital 1", "Orbital 2", "Orbital 3", "Bounce • copper", "Front • rim"]:
    light_data = O[name].data
    v = light_data.energy
    for f, level in [
        (390, 0.75),
        (493, 0.65),
        (563, 0.38),
        (605, 0.33),
        (632, 0.68),
        (715, 0.58),
        (754, 0.9),
    ]:
        key(light_data, "energy", f, v * level)
s.render.fps = 60
s.render.resolution_percentage = 100
s.render.image_settings.file_format = "JPEG"
s.render.image_settings.quality = 99
s.cycles.samples = 18
s.cycles.use_denoising = True
s.render.use_persistent_data = True
s.render.motion_blur_shutter = 0.46
s.frame_start = 392
s.frame_end = 864
s.frame_set(506)
s.render.filepath = "//../../../test-results/cut/cluster/frames/"
s.render.film_transparent = False
b.context.preferences.filepaths.save_version = 0
b.ops.wm.save_as_mainfile(filepath=str(out / "GPU-Cluster.blend"), compress=True)

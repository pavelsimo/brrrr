"""Scene 19. Build from the repository root with blender -b -P output/trailer/edit/mirage.py."""

from pathlib import Path
from math import sin, cos, pi, tau
import random

import bpy as b
import bmesh
from mathutils import Vector, Quaternion

edit = Path(__file__).resolve().parent
art = edit.parents[2] / "art"
b.ops.wm.open_mainfile(filepath=str(art / "Overdrive.blend"))
s = b.context.scene
s.frame_set(112)
s.animation_data_clear()
s.timeline_markers.clear()
s.frame_start, s.frame_end = 1, 337
s.render.fps = 60
s.render.frame_map_old = s.render.frame_map_new = 100
s.render.motion_blur_shutter = 0.46
s.render.image_settings.file_format = "JPEG"
s.render.image_settings.quality = 99
s.render.filepath = "//../../../test-results/cut/prison/frames/"
s.cycles.samples = 16
s.cycles.max_bounces = 5
s.cycles.diffuse_bounces = 2
s.cycles.glossy_bounces = 3
s.cycles.sample_clamp_indirect = 4
s.cycles.use_denoising = True
s.cycles.use_adaptive_sampling = True
s.cycles.adaptive_threshold = 0.045
s.render.use_persistent_data = True
s.view_settings.exposure = -1.24
glare = s.compositing_node_group.nodes["Glare"].inputs
glare["Threshold"].default_value = 0.97
glare["Strength"].default_value = 0.84
s.world = b.data.worlds.new("The vault")
s.world.color = (0.008, 0.009, 0.025)
rng = random.Random(107)
U = rng.uniform
prefs = b.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"
prefs.refresh_devices()
for gpu in prefs.devices:
    gpu.use = gpu.type == "OPTIX"
s.cycles.device = "GPU" if any(gpu.use for gpu in prefs.devices) else "CPU"
O = b.data.objects
hero = O["07   /   Main thread"]
lane = O["Lane   /   01"]
keep = {hero, lane} | {
    o
    for o in s.objects
    if o.parent in [hero, lane]
    and o.type in ["MESH", "FONT"]
    and not o.name.startswith("Accelerating")
}
b.data.batch_remove(ids=[o for o in s.objects if o not in keep])
for o in keep:
    o.animation_data_clear()
    o.hide_render = False
    o.scale = (1, 1, 1)
    o.rotation_mode = "XYZ"
for m in b.data.materials:
    if m.node_tree:
        m.node_tree.animation_data_clear()


def group(name):
    c = b.data.collections.new(name)
    s.collection.children.link(c)
    return c


def new(name, data=None, loc=(0, 0, 0), parent=None):
    o = O.new(name, data)
    layer.objects.link(o)
    o.parent = parent
    o.location = loc
    return o


def keys(o, k, *items):
    for f, v in items:
        setattr(o, k, v)
        o.keyframe_insert(data_path=k, frame=f)


def size(o, *items):
    keys(o, "scale", *((f, (v,) * 3) for f, v in items))


def material(name, col, metal=0.65, rough=0.24, light=0):
    m = b.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF").inputs
    p["Base Color"].default_value = (*col, 1)
    p["Metallic"].default_value = metal
    p["Roughness"].default_value = rough
    if light:
        p["Emission Color"].default_value = (*col, 1)
        p["Emission Strength"].default_value = light
    return m


def glow(name, col, w):
    return material(name, col, 0.16, 0.28, w)


def energy(m, *items):
    keys(
        m.node_tree.nodes.get("Principled BSDF").inputs["Emission Strength"],
        "default_value",
        *items,
    )


def light(name, loc, col, power, width, target=None, parent=None):
    data = b.data.lights.new(name, "AREA" if target else "POINT")
    data.color = col
    data.energy = power
    o = new(name, data, loc, parent)
    if target:
        data.shape = "DISK"
        data.size = width
        o.rotation_euler = (
            (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        )
    else:
        data.shadow_soft_size = width
    return data


black = material("Carbon nitride", (0.018, 0.021, 0.047), 0.76, 0.3)
steel = material("Blue steel", (0.105, 0.125, 0.195), 0.92, 0.26)
brass = material("Burnished copper", (0.42, 0.14, 0.065), 0.91, 0.25)
red = material("Oxblood", (0.31, 0.006, 0.034), 0.73, 0.24)
chrome = material("Mirror black", (0.036, 0.054, 0.096), 0.72, 0.23)
# Brushed, broken-up highlights on the runway.
nt = chrome.node_tree
tex = nt.nodes.new("ShaderNodeTexNoise")
tex.inputs["Scale"].default_value = 36
tex.inputs["Detail"].default_value = 5
r = nt.nodes.new("ShaderNodeMapRange")
r.inputs["To Min"].default_value = 0.12
r.inputs["To Max"].default_value = 0.39
nt.links.new(tex.outputs["Fac"], r.inputs["Value"])
nt.links.new(r.outputs[0], nt.nodes["Principled BSDF"].inputs["Roughness"])
ruby = (1, 0.004, 0.046)
fire = (1, 0.109, 0.009)
frost = (0.016, 0.44, 1)
violet = (0.19, 0.035, 1)
hot = glow("Containment • ruby", ruby, 4)
ember = glow("Furnace", fire, 8)
rose = glow("Arc • core", (1, 0.17, 0.285), 17)
garnet = glow("Running lamps", (0.58, 0.002, 0.013), 0.72)
azure = glow("Blue corona", frost, 4.6)
ivory = glow("007 • wake", (1, 0.56, 0.14), 19)
purple = glow("Resonance", violet, 3.8)

models = {}


def solid(style, mat, name, loc, dims, parent=None, rot=None):
    shape, n, bev = style
    cache = (style, mat, dims if bev else None)
    if cache not in models:
        bm = bmesh.new()
        if shape == "box":
            bmesh.ops.create_cube(bm, size=1)
        elif shape == "drum":
            bmesh.ops.create_cone(
                bm, cap_ends=True, segments=n, radius1=1, radius2=1, depth=1
            )
        elif shape == "spark":
            bmesh.ops.create_icosphere(bm, subdivisions=n, radius=1)
        if bev:
            bmesh.ops.scale(bm, vec=dims, verts=bm.verts)
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=bev,
                segments=3,
                affect="EDGES",
                clamp_overlap=True,
            )
        mesh = b.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(mat)
        models[cache] = mesh
    o = new(name, models[cache], loc, parent)
    if not bev:
        o.scale = dims
    if rot:
        o.rotation_euler = rot
    return o


def box(mat, p, dim, root=None, bevel=0, rot=None, name="Armour"):
    return solid(("box", 0, bevel), mat, name, p, dim, root, rot)


def drum(mat, p, r, h, root=None, n=48, bevel=0):
    return solid(("drum", n, bevel), mat, "Collar", p, (r, r, h), root)


def orb(mat, p, r, root=None):
    return solid(("spark", 2, 0), mat, "Emitter", p, (r,) * 3, root)


def wire(mat, pts, width, root=None, name="Filament", closed=False):
    c = b.data.curves.new(name, "CURVE")
    c.dimensions = "3D"
    c.resolution_u = 1
    c.bevel_depth = width
    c.bevel_resolution = 2
    c.materials.append(mat)
    spline = c.splines.new("POLY")
    spline.points.add(len(pts) - 1)
    for pt, p in zip(spline.points, pts):
        pt.co = (*p, 1)
    spline.use_cyclic_u = closed
    return new(name, c, parent=root)


def arc(mat, r, z, width, root=None, a=0, span=tau):
    n = max(6, int(110 * span / tau))
    return wire(
        mat,
        [
            (r * cos(a + i * span / n), r * sin(a + i * span / n), z)
            for i in range(n + 1)
        ],
        width,
        root,
        "Bus ring",
    )


def curve(mat, points, width, root=None):
    o = wire(mat, points, width, root, "Conduit")
    sp = o.data.splines[0]
    sp.type = "NURBS"
    sp.order_u = min(4, len(points))
    sp.use_endpoint_u = True
    o.data.resolution_u = 10
    return o


layer = group("01   /   The black cathedral")
# The floor and both banks of the suspended approach.
box(black, (0, -9, -0.35), (31, 66, 0.52))
for j in range(-14, 6):
    y = 3 * j
    box(chrome, (0, y, -0.089), (6.13, 2.973, 0.17), bevel=0.024)
    for sign in (-1, 1):

        def rail(mat, x, z, w, l, h):
            return box(mat, (sign * x, y, z), (w, l, h))

        rail(steel, 3.18, -0.045, 0.16, 2.96, 0.14)
        rail(hot, 3.31, -0.02, 0.049, 2.81, 0.062)
        rail(black, 3.53, -0.01, 0.31, 2.98, 0.081)
        rail(steel, 3.73, -0.011, 0.03, 2.98, 0.07)
        rail(chrome, 6.2, -0.057, 4.85, 2.94, 0.11)
        rail(garnet, 2.7, 0.001, 0.012, 2.93, 0.006)
        for m in range(6):
            box(
                brass,
                (sign * 3.53, y + m * 0.43 - 1.08, 0.04),
                (0.24, 0.09, 0.025),
                rot=(0, 0, 0.4 * sign),
            )
        for m in range(3):
            box(
                rng.choice([steel, steel, garnet]),
                (sign * (2.45 - 0.055 * m), y + 0.41 * m, 0.003),
                (0.017, U(0.32, 1.3), 0.007),
            )
        if j % 2 == 0:
            for x in (4.1, 6.8, 8.4):
                rail(garnet, x, 0, 0.025, 4.6, 0.01)
for sign in (-1, 1):
    for j in range(21):
        y = -42 + 3 * j
        root = new("Cathedral rib", loc=(sign * 10, y, 0))
        root.rotation_euler.y = sign * 0.126
        box(black, (0, 0, 7), (1.4, 2.9, 17), root, 0.08)
        box(steel, (-sign * 0.75, 0, 7), (0.4, 1.2, 17), root, 0.07)
        for x in (-0.43, 0.43):
            box(
                hot if j % 3 == 0 else garnet,
                (-sign * 0.958, x, 7),
                (0.034, 0.036, 17),
                root,
            )
        for k in range(9):
            z = 1.7 * k
            box(black, (-sign * 0.96, 0, z), (0.32, 1.75, 0.53), root, 0.07)
            for i in range(3):
                box(
                    rng.choice([steel, steel, hot, garnet]),
                    (-sign * 1.127, -0.51 + i * 0.21, z),
                    (0.03, 0.085, 0.064),
                    root,
                )
        for offset in (-1.13, 1.13):
            drum(
                brass if j % 2 else steel,
                (-sign * 0.74, offset, 7),
                0.124,
                16,
                root,
                12,
            )
        if j % 2 == 0:
            curve(
                steel,
                [
                    (-sign, 0, 2),
                    (-sign * 1.8, 0, 4),
                    (-sign, 0, 8),
                    (-sign * 1.6, 0, 12),
                    (-sign * 7, 0, 15),
                ],
                0.21,
                root,
            )
        for k in range(2):
            box(
                steel,
                (sign * U(2.4, 6.4), y, 13.4),
                (0.32, 0.44, U(1.5, 4)),
                rot=(0, sign * 0.59, 0),
            )
        if j % 4 == 0:
            for x in range(4):
                box(ember, (sign * (3 + x * 0.39), y, 11), (0.16, 1.2, 0.12))
box(black, (0, -9, 16), (40, 70, 1))
for y in (12, -42):
    box(black, (0, y, 6), (34, 1, 23))
    for j in range(-16, 17):
        h = U(1, 14)
        box(steel, (j, y - 0.57, h * 0.5), (0.86, 0.64, h), bevel=0.035)
        box(garnet, (j, y - 0.92, h * 0.5), (0.03, 0.07, h))
# A counter-rotating turbine creates an eclipse behind the crown.
hub = new("Containment engine", loc=(0, 9.1, 5.35))
hub.rotation_euler.x = pi / 2
drum(black, (0, 0, -0.55), 8.5, 1, hub, 96)
for j, (rad, w, m) in enumerate(
    [
        (3.55, 0.026, hot),
        (4.1, 0.17, steel),
        (4.36, 0.06, hot),
        (4.51, 0.02, rose),
        (5.4, 0.05, garnet),
        (6.15, 0.12, brass),
        (6.36, 0.05, hot),
        (7.7, 0.055, garnet),
    ]
):
    arc(m, rad, 0.05 + j * 0.05, w, hub)
for n, rad, delta in [(64, 3.35, 0.35), (48, 5.15, -0.67), (34, 7.23, 0.25)]:
    root = new("Iris", parent=hub)
    keys(root, "rotation_euler", (0, (0, 0, 0)), (350, (0, 0, delta)))
    for k in range(n):
        a = tau * k / n
        pos = (rad * cos(a), rad * sin(a), 0.16)
        box(
            steel if k % 4 else brass,
            pos,
            (1.12, 0.18, 0.26),
            root,
            0.025,
            (0, 0.24, a + 0.31),
        )
        arc(
            hot if k % 4 == 0 else garnet,
            rad + 0.47,
            0.34,
            0.036,
            root,
            a,
            tau * 0.76 / n,
        )
        if k % 2 == 0:
            orb(
                ember, ((rad - 0.35) * cos(a), (rad - 0.35) * sin(a), 0.45), 0.048, root
            )
for sign in (-1, 1):
    for k in range(7):
        x = sign * (6.85 + 0.65 * k)
        h = 11.2 - k * 0.9
        box(
            black,
            (x, 6 + 0.3 * k, h * 0.5),
            (0.59, 0.86, h),
            bevel=0.06,
            rot=(0, sign * 0.16, 0),
        )
        box(
            hot if k % 2 else garnet,
            (x, 5.5 + 0.3 * k, h * 0.5),
            (0.033, 0.06, h),
            rot=(0, sign * 0.16, 0),
        )
        curve(
            steel,
            [(sign * 4, 7, 5), (x, 6, 6), (x, 3, 7 + k * 0.2), (x, 1.4, 12)],
            0.08,
        )
for k in range(5):
    drum(
        black if k % 2 == 0 else steel,
        (0, 5.1, 0.09 + k * 0.18),
        3.7 - 0.35 * k,
        0.18,
        n=80,
        bevel=0.04,
    )
    arc(
        hot if k % 2 == 0 else garnet, 3.68 - 0.35 * k, 0.12 + k * 0.18, 0.026
    ).location.y = 5.1
layer = group("02   /   Twenty-eight prisoners")
# Powered bars close between toothed mechanical collars.
gate = glow("Lock • incandescent", (1, 0.012, 0.04), 5)
energy(
    gate,
    (1, 0.04),
    (16, 1.3),
    (29, 13),
    (37, 3.1),
    (65, 2.7),
    (130, 1.75),
    (260, 1.25),
    (302, 2.7),
    (336, 1.25),
)
for sign in [-1, 1]:
    for j in range(14):
        row = j // 4
        col = j % 4
        if row == 3:
            col += 1
        x = sign * (5.12 + col * 1.72 + row * 0.36)
        y = -0.62 + col * 0.54 + row * 0.53
        z = 1.55 + row * 2.7 + 0.35 * col
        delay = (j % 4) * 3 + row * 2 + (sign + 1) * 2
        base = new("Cell • %02d" % (j + 1 + (14 if sign == 1 else 0)), loc=(x, y, z))
        for side in (-1, 1):
            cap = new("Clamp", parent=base)
            h = side * 1.03
            keys(
                cap,
                "location",
                (1, (0, 0, h + side * 0.31)),
                (14 + delay, (0, 0, h + side * 0.19)),
                (30 + delay, (0, 0, h)),
                (34 + delay, (0, 0, h + side * 0.033)),
                (40 + delay, (0, 0, h)),
            )
            for rr, zz, th, m in [
                (0.79, 0, 0.16, black),
                (0.74, 0.11, 0.08, steel),
                (0.65, 0.155, 0.018, gate),
                (0.67, 0.2, 0.08, black),
                (0.6, -0.087, 0.026, brass),
                (0.47, -0.112, 0.03, gate),
            ]:
                drum(m, (0, 0, zz * side), rr, th, cap, 32, 0.012 if th > 0.03 else 0)
            for k in range(10):
                a = tau * (k + 0.5) / 10
                box(
                    brass if k % 2 else steel,
                    (0.742 * sin(a), -0.742 * cos(a), 0),
                    (0.16, 0.15, 0.22),
                    cap,
                    0.016,
                    (0, 0, a),
                )
                box(
                    hot,
                    (0.824 * sin(a), -0.824 * cos(a), 0),
                    (0.08, 0.013, 0.043),
                    cap,
                    rot=(0, 0, a),
                )
        for k in range(10):
            a = tau * (k + 0.5) / 10
            q = new(
                "Emitter • %d" % k,
                loc=(0.715 * sin(a), -0.715 * cos(a), 1),
                parent=base,
            )
            drum(gate, (0, 0, -0.5), 0.019, 1, q, 10)
            f = delay + (k % 2) * 2
            keys(
                q,
                "scale",
                (1, (1, 1, 0.001)),
                (10 + f, (1, 1, 0.001)),
                (28 + f, (1, 1, 2.01)),
                (31 + f, (2.25, 2.25, 2.01)),
                (37 + f, (1, 1, 2.01)),
            )
        wire(steel, [(0, 0.86, -1.2), (0, 0.86, 1.3)], 0.09, base)
        if row == 0:
            drum(steel, (0, 0, -z / 2 - 0.6), 0.42, z - 1.11, base, 24)
        if row == 2 or row == 3:
            curve(
                black,
                [
                    (0, 0, 1.25),
                    (0, 0, 1.6),
                    (sign * 0.22, 1, 2.4),
                    (sign * 2, 3, 2.9),
                    (sign * 1.5, 4, 6),
                ],
                0.077,
                base,
            )
        captive = new("Thread • %02d" % (j + 1 + (14 if sign == 1 else 0)), parent=base)
        for part in lane.children:
            o = part.copy()
            layer.objects.link(o)
            o.parent = captive
            if o.name.startswith("LED"):
                keys(
                    o,
                    "scale",
                    (1, (1, 1, 1)),
                    (25 + delay, (1, 1, 1)),
                    (30 + delay, (1, 1, 0.11)),
                    (38 + delay, (1, 1, 1)),
                    (67 + delay, (1, 1, 0.58)),
                    (109 + delay, (1, 1, 1)),
                )
        phase = U(-pi, pi)
        keys(
            captive,
            "location",
            (1, (0, -0.11, 0.07)),
            (22 + delay, (0, -0.06, 0.08)),
            (30 + delay, (0, 0.07, -0.12)),
            (48 + delay, (0, 0, 0.03)),
            *((f, (0, 0, 0.099 * sin(0.056 * f + phase))) for f in range(72, 367, 24)),
        )
        keys(
            captive,
            "rotation_euler",
            (1, (-0.17, 0.23 * sign, -0.25 * sign)),
            (23 + delay, (0.19, -0.12 * sign, 0.03)),
            (31 + delay, (-0.28, 0.07 * sign, -0.13 * sign)),
            (49 + delay, (-0.04, -0.16 * sign, -0.16 * sign)),
            (90, (0.17, 0.09 * sign, -0.51 * sign)),
            (212, (0.03, 0.18 * sign, -0.29 * sign)),
            (312, (0.12, -0.14 * sign, -0.35 * sign)),
        )
b.data.batch_remove(ids=[lane, *lane.children])
layer = group("03   /   Mirage")
with b.data.libraries.load(str(art / "Guardians.blend")) as (src, dst):
    dst.objects = [n for n in src.objects if n.startswith("ada")]
for o in dst.objects:
    layer.objects.link(o)
boss = O["ada"]
head = O["adaHead"]
boss.scale = (1.22,) * 3
keys(
    boss,
    "location",
    (0, (0, 5.2, 5.48)),
    (29, (0, 4.8, 4.83)),
    (80, (0, 5, 5.15)),
    (115, (0, 4.85, 5.52)),
    (155, (0, 4.4, 5.05)),
    (246, (0, 4.7, 5.34)),
    (303, (0, 4.1, 5.7)),
    (344, (0, 3.4, 4.68)),
)
keys(
    head,
    "rotation_euler",
    (0, (0.07, 0.08, -0.13)),
    (35, (0.39, -0.07, -0.18)),
    (74, (0.29, -0.13, -0.31)),
    (110, (0.03, 0.085, 0.055)),
    (152, (0.12, -0.024, 0.04)),
    (219, (0.04, 0.062, -0.14)),
    (275, (0.21, -0.11, 0.08)),
    (327, (0.28, 0.022, 0)),
)
for name, side in [("Left", -1), ("Right", 1)]:
    wing = O["ada" + name]
    keys(
        wing,
        "rotation_euler",
        *(
            (f, (pitch, side * bank, side * turn))
            for f, pitch, bank, turn in [
                (0, -0.38, -0.55, 0.65),
                (31, 0.38, 0.32, -0.35),
                (70, 0.11, 0.23, -0.27),
                (116, -0.33, -0.57, 0.51),
                (143, 0.24, 0.18, -0.34),
                (247, 0.19, 0.28, 0.36),
                (295, -0.35, -0.34, 0.08),
                (334, 0.17, 0.1, -0.28),
            ]
        ),
    )
    keys(
        wing,
        "location",
        *(
            (f, (side * x, y, z))
            for f, x, y, z in [
                (0, 2.3, 0.4, 0.78),
                (30, 2.45, -0.58, -0.43),
                (115, 2.1, 1.04, 0.9),
                (139, 2.58, -0.17, 0.23),
                (244, 2.04, 1.08, -0.18),
                (285, 2.9, 0.46, 0.74),
                (333, 2.4, -0.17, -0.1),
            ]
        ),
    )
eyes = glow("Mirage • bloodstone", (1, 0.0005, 0.018), 4)
for o in head.children:
    if "Prism eye" in o.name:
        o.data.materials[0] = eyes
eyes.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (
    0.13,
    0.001,
    0.01,
    1,
)
energy(
    eyes,
    (1, 2),
    (31, 8),
    (68, 0.08),
    (89, 0.16),
    (103, 9),
    (113, 1.65),
    (132, 2.1),
    (215, 1.65),
    (297, 2.1),
    (329, 8),
)
energy(
    b.data.materials["ada glow"],
    (1, 1.6),
    (28, 8),
    (69, 1.2),
    (125, 1.3),
    (138, 6),
    (174, 2.8),
    (300, 1.6),
    (334, 7),
)
# Filaments carry the charge from each wing to the locks.
for sign in [-1, 1]:
    for n in range(5):
        for f, h in [(11 + n * 4, 4), (65 + n * 5, 7), (264 + n * 6, 7)]:
            dest = Vector((sign * 5.12, -0.62, 2.79))
            src = Vector((sign * 3.1, 3.54, 4.77))
            pts = []
            for i in range(29):
                a = i / 28
                pts.append(
                    src.lerp(dest, a)
                    + sin(a * pi)
                    * Vector(
                        (
                            U(-0.18, 0.18) + sign * 0.56,
                            U(-0.23, 0.23),
                            U(-0.2, 0.2) - 0.45,
                        )
                    )
                )
            o = wire(rose if n % 2 else hot, pts, 0.014, name="Discharge")
            keys(
                o.data,
                "bevel_depth",
                (f - 1, 0),
                (f, 0.018),
                (f + h, 0.033),
                (f + h + 1, 0),
            )
            keys(o.data, "bevel_factor_end", (f - 1, 0), (f + 2, 1))
layer = group("04   /   Last thread")
hero.rotation_euler = (0, 0, pi)
keys(
    hero,
    "location",
    (0, (0, -37, 1.29)),
    (146, (-1.35, -28, 1.71)),
    (175, (0.78, -20, 1.08)),
    (204, (-0.1, -13, 1.88)),
    (232, (-0.44, -7.2, 0.96)),
    (255, (0, -5.7, 1.36)),
    (268, (0, -5.5, 1.09)),
    (294, (0, -5.32, 1.3)),
    (312, (0, -5.89, 1.12)),
    (323, (0, -5.73, 1.16)),
    (339, (0, -0.8, 2.09)),
)
keys(
    hero,
    "rotation_euler",
    (145, (0.13, 0.37, pi - 0.16)),
    (175, (0.18, -0.27, pi + 0.13)),
    (200, (-0.03, 0.09, pi)),
    (223, (0.09, 0.24, pi - 0.1)),
    (236, (-0.32, -0.07, pi + 0.1)),
    (258, (-0.12, 0.025, pi)),
    (303, (-0.27, -0.06, pi)),
    (317, (-0.15, 0.05, pi)),
    (340, (-0.2, -0.25, pi - 0.09)),
)
keys(
    O["Eye"],
    "scale",
    (140, (1, 1, 1)),
    (173, (1, 1, 1)),
    (180, (1, 1, 0.19)),
    (188, (1, 1, 0.98)),
    (198, (1, 1, 0.67)),
    (321, (1, 1, 0.9)),
)
for sign in [-1, 1]:
    for j in range(4):
        pts = [
            (
                sign * (0.76 + 0.08 * sin(i * 0.27 + j)),
                0.08 + i * 0.39,
                -0.18 + 0.1 * cos(i * 0.49 + j) - 0.12 * i / 22,
            )
            for i in range(23)
        ]
        wake = wire(ember if j else ivory, pts, 0.016, hero, "Thrust")
        for i, q in enumerate(wake.data.splines[0].points):
            q.radius = (1 - i / 22) ** 1.4
        keys(
            wake,
            "scale",
            (142, (1, 1, 1)),
            (218, (1, 1, 1)),
            (243, (1, 0.007, 0.01)),
            (315, (1, 0.007, 0.01)),
            (338, (1, 1, 1)),
        )
light("07 • kick", (0, 0, -0.68), fire, 37, 0.58, parent=hero)
light("07 • key", (-2, -3, 3), (0.91, 0.89, 1), 266, 3, (0, 0, 0), hero)
light("07 • rim", (2, 1, 2), frost, 326, 2, (0, 0, 0), hero)
light("07 • backplate", (-1, 3, 1.5), (1, 0.54, 0.22), 124, 2, (0, 0, 0), hero)
layer = group("05   /   Lighting")
light("Crown key", (-5, -1, 10), (1, 0.54, 0.57), 530, 4, (0, 4, 5))
light("Violet cut", (6, 3, 7), violet, 1480, 4, (0, 4, 5))
light("Ice edge", (-4, 7, 5), frost, 2050, 3, (0, 4, 5))
light("Underlight", (0, 2, 1), ruby, 188, 2, (0, 5, 5))
light("Prison moon", (-4.3, -4.8, 4), (0.45, 0.72, 1), 130, 3, (-4, 0, 2))
for side in [-1, 1]:
    light("Flank", (side * 4, 2, 2.9), ruby, 166, 3, (side * 4, 0, 2))
    light("Sky shaft", (side * 4, -11, 7), frost, 1340, 4, (0, -10, 0))
    l = light("Overload", (side * 3.9, -1.5, 2.6), ruby, 109, 0.88)
    keys(
        l,
        "energy",
        (1, 4),
        (19, 7),
        (31, 432),
        (42, 71),
        (118, 54),
        (133, 365),
        (163, 87),
        (265, 76),
        (315, 195),
        (337, 50),
    )
for j in range(4):
    root = new("Cinders")
    keys(root, "location", (1, (0, 0, -1)), (338, (U(-1, 1), 0, U(2.5, 6))))
    for k in range(86):
        x = U(-9, 9)
        o = orb(
            rng.choice([ember, hot, ember, azure]), (x, U(-24, 7), U(-2, 9)), 1, root
        )
        r = U(0.003, 0.019)
        o.scale = (r, r, r * U(1, 3.6))
# Hot fragments fall from the shutter at the moment of sealing.
for side in [-1, 1]:
    for j in range(46):
        q = orb(rng.choice([rose, ember, ember]), (0, 0, 0), 1)
        a = U(0, tau)
        f = rng.randint(27, 34)
        p = Vector((side * 5.12 + 0.7 * cos(a), -0.62 + 0.7 * sin(a), 0.62))
        v = Vector((cos(a) * U(1, 3), sin(a) * U(1, 3), U(0.7, 3.2)))
        keys(
            q,
            "location",
            *(
                (f + i, p + v * i / 24 - Vector((0, 0, 4 * (i / 24) ** 2)))
                for i in range(0, 32, 5)
            ),
        )
        size(q, (f - 1, 0), (f, 0.013), (f + 11, 0.012), (f + 29, 0))

# Cold air from the breach on the opposite end of the hall.
for j in range(7):
    rim = new("Induction", loc=(0, -39 + j * 3, 2.2))
    rim.rotation_euler.x = pi / 2
    for r, m in [(4.57, steel), (4.5, azure if j % 2 == 0 else purple), (4.35, black)]:
        arc(m, r, 0, 0.043 if m == azure else 0.11, rim)
    for i in range(20):
        a = tau * i / 20
        box(
            steel,
            (5 * cos(a), 5 * sin(a), 0),
            (0.86, 0.31, 0.52),
            rim,
            0.04,
            (0.29, 0, a),
        )
        box(
            azure if j % 2 else purple,
            (5 * cos(a), 5 * sin(a), 0.28),
            (0.39, 0.09, 0.04),
            rim,
            rot=(0, 0, a),
        )
for j in range(38):
    a = U(0, tau)
    r = U(2.4, 6.6)
    box(
        rng.choice([azure, azure, purple]),
        (r * cos(a), U(-31, -17), 2.3 + r * sin(a)),
        (0.02, U(1.4, 8), 0.02),
    )
light("Ice", (0, -39, 3), frost, 2900, 3)
light("Magenta", (-4, -17, 4), ruby, 1400, 3)
light("Veil", (1, 7, 5), violet, 1650, 2)
mist = b.data.materials.new("Arc haze")
mist.use_nodes = True
mt = mist.node_tree
vol = mt.nodes.new("ShaderNodeVolumeScatter")
vol.inputs["Density"].default_value = 0.009
vol.inputs["Color"].default_value = (0.54, 0.6, 0.87, 1)
vol.inputs["Anisotropy"].default_value = 0.33
mt.links.new(vol.outputs[0], mt.nodes["Material Output"].inputs["Volume"])
mt.nodes.remove(mt.nodes["Principled BSDF"])
box(mist, (0, -15, 6), (19, 51, 13))
s.cycles.volume_bounces = 0
layer = group("06   /   Cameras")


def shot(name, f, lens, aperture, points):
    data = b.data.cameras.new(name)
    cam = new(name, data)
    cam.rotation_mode = "QUATERNION"
    data.dof.use_dof = True
    data.dof.aperture_fstop = aperture
    data.dof.aperture_blades = 9
    data.dof.aperture_ratio = 1.6
    data.lens = lens
    s.timeline_markers.new(name, frame=f).camera = cam
    for frame, pos, look, roll, focus in points:
        vec = Vector(look) - Vector(pos)
        q = vec.to_track_quat("-Z", "Y") @ Quaternion((0, 0, 1), roll)
        if cam.rotation_quaternion.dot(q) < 0:
            q.negate()
        keys(cam, "location", (frame, pos))
        keys(cam, "rotation_quaternion", (frame, q))
        keys(data.dof, "focus_distance", (frame, focus or vec.length))
    return cam


s.camera = shot(
    "A   /   Lockdown",
    1,
    49,
    1.8,
    [
        (0, (-5.71, -3.39, 1.31), (-5.12, -0.87, 1.58), -0.12, 2.4),
        (26, (-5.18, -4.49, 1.82), (-5.12, -0.87, 1.53), -0.023, 3.43),
        (31, (-5.02, -4.94, 1.77), (-5.12, -0.87, 1.48), 0.007, 3.88),
        (69, (-4.94, -8.49, 2.87), (-4.54, -0.5, 2.19), 0.085, 7.56),
    ],
)
shot(
    "B   /   The warden",
    69,
    35,
    3.2,
    [
        (68, (-1.05, -14.5, 2.14), (0, 3.37, 4.53), -0.103, 16),
        (104, (-1.3, -6.22, 3.49), (0, 3.28, 5.35), -0.035, 9.16),
        (123, (0.19, -4.41, 4.34), (0, 3.19, 5.18), 0.045, 7.4),
        (152, (0.71, -2.3, 4.42), (0, 2.36, 5.05), 0.04, 4.84),
    ],
)
shot(
    "C   /   Incoming",
    151,
    39,
    2.9,
    [
        (145, (-0.56, -21.65, 1.37), (-1.35, -28, 1.68), 0.2, 5.82),
        (175, (0.28, -15.65, 0.88), (0.78, -20, 1.05), -0.13, 3.75),
        (205, (-0.15, -10.22, 1.98), (-0.1, -13, 1.91), 0.02, 2.09),
    ],
)
shot(
    "D   /   Challenge",
    205,
    24,
    5.6,
    [
        (204, (1.68, -17.35, 1.59), (-0.05, -9, 2.18), -0.119, 4.48),
        (233, (-0.48, -13.1, 1.63), (0, -0.1, 3.18), 0.038, 10),
        (264, (-0.76, -12.82, 1.48), (0, 0.26, 3.24), 0.03, 9.52),
        (305, (0.35, -11.88, 1.54), (0, 0.5, 3.14), -0.012, 7.88),
        (323, (0.13, -11.31, 1.31), (0, -0.3, 2.91), 0, 8.78),
        (340, (-0.025, -7.6, 1.7), (0, 1, 3.1), 0, 7.6),
    ],
)
s.frame_set(286)
b.context.preferences.filepaths.save_version = 0
b.ops.wm.save_as_mainfile(filepath=str(edit / "Mirage.blend"), compress=True)

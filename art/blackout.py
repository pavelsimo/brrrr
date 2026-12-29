"""Build the Mirage prologue. Run from the repo with blender -b -P art/blackout.py."""

import math
import random
from pathlib import Path

import bpy
from mathutils import Vector

art = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(art / "Overdrive.blend"))
scene = bpy.context.scene
scene.frame_set(1)
scene.timeline_markers.clear()
scene.frame_end = 330
scene.render.fps = 30
scene.render.frame_map_new = 100
scene.render.motion_blur_shutter = 0.32
scene.cycles.samples = 32
rng = random.Random(7)
objects = bpy.data.objects
# Keep the processor, deep field, optics and light rig from 07's approach.
bpy.data.batch_remove(
    ids=[
        o
        for o in scene.objects
        if o.parent
        and o.parent.name.startswith(("07 ", "Lane "))
        or o.name.startswith(
            ("Slipstream", "Lane   /", "07   /", "Wake ring", "Plus four", "Pickup")
        )
        or o.type == "CAMERA"
    ]
)
scene.animation_data_clear()
for o in scene.objects:
    o.animation_data_clear()
    if o.type == "LIGHT":
        o.data.animation_data_clear()


def group(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


def obj(name, data=None, parent=None):
    o = bpy.data.objects.new(name, data)
    layer.objects.link(o)
    o.parent = parent
    return o


def animate(o, prop, *keys):
    for frame, value in keys:
        setattr(o, prop, value)
        o.keyframe_insert(data_path=prop, frame=frame)


def scale(o, *keys):
    animate(o, "scale", *((f, (x,) * 3) for f, x in keys))


def aim(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


def lamp(name, loc, color, power, size, at=None):
    d = bpy.data.lights.new(name, "AREA" if at else "POINT")
    d.color = color
    d.energy = power
    o = obj(name, d)
    o.location = loc
    if at:
        d.shape = "DISK"
        d.size = size
        aim(o, at)
    else:
        d.shadow_soft_size = size
    return d


def material(name, col, strength, metal=0.42):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF").inputs
    p["Base Color"].default_value = (*col, 1)
    p["Metallic"].default_value = metal
    p["Roughness"].default_value = 0.24
    p["Emission Color"].default_value = (*col, 1)
    p["Emission Strength"].default_value = strength
    return m


layer = group("01  /  The last signal")
pink = (1, 0.006, 0.22)
ice = (0.02, 0.68, 1)
hot = material("Corruption", pink, 6)
core = material("Arc", (1, 0.34, 0.64), 16)
blue = material("Network", ice, 4)
light = material("Relay", (0.48, 1, 1), 6)
gold = material("Packets", (1, 0.32, 0.02), 5)
alloy = material("Graphite", (0.018, 0.075, 0.19), 0.16, 0.65)
glass = material("Silicon", (0.025, 0.25, 0.48), 0.45)
# A single mesh for each linked type keeps the city and debris light.
bpy.ops.mesh.primitive_cube_add(size=1)
block = bpy.context.object
cube = block.data
bpy.data.objects.remove(block, do_unlink=True)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1)
ball = bpy.context.object
sphere = ball.data
bpy.data.objects.remove(ball, do_unlink=True)
bpy.ops.mesh.primitive_torus_add(
    major_radius=1, minor_radius=0.012, major_segments=128, minor_segments=6
)
ring = bpy.context.object
circle = ring.data
bpy.data.objects.remove(ring, do_unlink=True)
meshes = {}


def mesh(name, shape, mat, pos, dim, parent=None):
    if (shape, mat) not in meshes:
        data = shape.copy()
        data.materials.append(mat)
        meshes[shape, mat] = data
    o = obj(name, meshes[shape, mat], parent)
    o.location = pos
    o.scale = dim
    return o


# Towers fold down outwards from the point of impact.
for i in range(-5, 6):
    for j in range(-5, 6):
        r = math.hypot(i, j)
        if r > 5.3 or (r > 1 and rng.random() < 0.18):
            continue
        x, y = 0.356 * i, 0.356 * j + 1.3
        h = 2.58 if r == 0 else 0.22 + (1 - r / 6) * rng.uniform(0.54, 2.1)
        w = rng.uniform(0.16, 0.29)
        root = obj(f"Address {i} {j}")
        root.location = x, y, 0.17
        start = 158 + round(r * 2.7)
        animate(
            root,
            "scale",
            (start, (1, 1, 1)),
            (start + 3, (1.15, 1.15, 1.1)),
            (start + 10, (0.001,) * 3),
        )
        mesh("Tower", cube, alloy, (0, 0, h * 0.5), (w, w, h), root)
        mesh("Crown", cube, blue, (0, 0, h), (w + 0.005, w + 0.005, 0.022), root)
        mesh("Mast", cube, light, (0, 0, h * 1.07), (0.014, 0.014, h * 0.14), root)
        mesh("Trunk", cube, glass, (0, 0, h * 0.5), (w * 0.66, w + 0.003, h), root)
        for k in range(1, int(h * 10)):
            mesh(
                "Window",
                cube,
                rng.choice([blue, glass, glass, light, gold]),
                (0, 0, 0.097 * k),
                (w + 0.002, w + 0.005, 0.019),
                root,
            )
        for n in range(4):
            bit = mesh(
                "Fragment",
                cube,
                rng.choice([hot, blue, hot, gold, light]),
                (0, 0, 0),
                (1,) * 3,
            )
            a = rng.uniform(0, math.tau)
            d = rng.uniform(0.3, 5.4)
            end = start + rng.randint(19, 70)
            z = rng.uniform(0.15, h + 0.2)
            v = Vector((math.cos(a) * d, math.sin(a) * d, rng.uniform(0.35, 4)))
            src = Vector((x, y, z))
            animate(
                bit,
                "location",
                (start, src),
                (start + 9, src + v * 0.54),
                (end, src + v),
            )
            animate(bit, "rotation_euler", (start, (0, 0, a)), (end, (a * 2, a, a * 3)))
            scale(bit, (start, 0), (start + 4, rng.uniform(0.018, 0.131)), (end, 0))
for i in range(3):
    wave = mesh("Deletion front", circle, hot, (0, 1.3, 0.24 + 0.08 * i), (1,) * 3)
    scale(wave, (158 + i * 3, 0), (181 + i * 3, 17), (197 + i * 3, 55))
    animate(wave, "hide_render", (184 + i * 3, False), (185 + i * 3, True))

layer = group("02  /  Mirage")
with bpy.data.libraries.load(str(art / "Guardians.blend")) as (src, dst):
    dst.objects = [n for n in src.objects if n.startswith("ada")]
for o in dst.objects:
    layer.objects.link(o)
mirage = objects["ada"]
head = objects["adaHead"]
animate(
    mirage,
    "location",
    (1, (0, 8, 15)),
    (44, (0, 6, 9)),
    (73, (0, 4, 5.3)),
    (90, (0, 4, 5.65)),
    (120, (0, 4, 5.32)),
    (148, (0, 4.4, 6.35)),
    (158, (0, 3.8, 5.4)),
    (183, (0, 3.7, 5.5)),
    (218, (-0.2, 2, 4.6)),
    (254, (0, 1.3, 4.25)),
    (279, (0, 1.3, 5.2)),
    (304, (0, 1.3, -1)),
    (330, (0, 1.3, -32)),
)
animate(
    mirage,
    "rotation_euler",
    (1, (0, 0, -0.8)),
    (85, (-0.25, 0, 0.12)),
    (110, (0, 0, 0)),
    (147, (-0.22, 0, 0)),
    (158, (0.67, 0, 0)),
    (188, (0.5, 0, 0)),
    (218, (0, -0.1, -0.28)),
    (244, (-0.15, 0.06, 0.2)),
    (268, (0, 0, 0)),
    (287, (0.54, 0, -1)),
    (306, (1.57, 0, -6.28)),
    (330, (1.57, 0, -8)),
)
scale(mirage, (1, 0.72), (271, 0.72), (300, 0.29), (330, 0.28))
animate(
    head,
    "rotation_euler",
    (85, (0, 0, 0)),
    (103, (0.09, 0.14, 0.12)),
    (122, (0, -0.13, -0.04)),
    (152, (0.12, 0, 0)),
    (191, (0.11, 0, 0)),
    (226, (-0.17, 0.18, 0.1)),
    (242, (0.1, -0.13, -0.1)),
    (265, (0, 0, 0)),
)
for side, sign in [("Left", -1), ("Right", 1)]:
    wing = objects["ada" + side]
    animate(
        wing,
        "rotation_euler",
        *(
            (f, (a, sign * y, sign * z))
            for f, a, y, z in [
                (1, 0.1, 0.84, 1),
                (57, 0.14, 0.67, 0.91),
                (81, -0.15, -0.15, -0.28),
                (113, 0.16, 0.03, 0.35),
                (146, -0.52, -0.65, 0.21),
                (159, 0.43, 0.28, -0.38),
                (205, 0.09, -0.05, -0.21),
                (259, -0.1, 0.22, 0.21),
                (277, -0.3, -0.4, 0.07),
                (300, -0.7, 0.3, 1.3),
            ]
        ),
    )
    animate(
        wing,
        "location",
        *(
            (f, (sign * x, y, z))
            for f, x, y, z in [
                (1, 2, 0.4, 0),
                (78, 2.6, 0.6, 0.4),
                (118, 2, 0.4, -0.1),
                (145, 3, 0.75, 1.1),
                (160, 2, -0.63, -0.35),
                (199, 2.6, 0.4, 0.4),
                (263, 2.2, 0.6, 0),
                (301, 1.7, 1, 0),
            ]
        ),
    )
glow = (
    bpy.data.materials["ada glow"]
    .node_tree.nodes.get("Principled BSDF")
    .inputs["Emission Strength"]
)
animate(
    glow, "default_value", (1, 0.3), (95, 0.5), (105, 7), (119, 3), (153, 9), (185, 3)
)
# The charge grows on Mirage's star. A bright core and sleeve cut the link.
orb = mesh("Capacitor", sphere, hot, (0, -2.36, 1.87), (1,) * 3, head)
scale(orb, (117, 0), (143, 0.43), (155, 0.85), (162, 0.34), (181, 0))
for n, mat, w in [("Eraser", hot, 0.21), ("Plasma", core, 0.135)]:
    ray = mesh(n, sphere, mat, (0, 0, 0), (1,) * 3)
    for f in range(151, 183):
        scene.frame_set(f)
        a = head.matrix_world @ orb.location
        dest = Vector((0, 1.3, max(0.25, 2.65 - (f - 157) * 0.46)))
        b = a + (dest - a) * min(1, (f - 151) / 6)
        ray.location = (a + b) * 0.5
        aim(ray, b)
        rad = w * min(1, (f - 151) / 3, (182 - f) / 6)
        ray.scale = (rad, rad, (b - a).length * 0.53)
        for prop in ["location", "rotation_euler", "scale"]:
            ray.keyframe_insert(data_path=prop, frame=f)
lamp("Magenta rim", (-3, 6, 6), pink, 1100, 4, (0, 3, 5))
lamp("Arctic rim", (5, 2, 6), ice, 900, 3, (0, 4, 5))
lamp("Key", (-4, -3, 8), (1, 0.68, 0.94), 650, 5, (0, 3, 5))
pulse = lamp("Discharge", (0, 1.3, 2), pink, 0, 1)
animate(
    pulse,
    "energy",
    (126, 0),
    (152, 290),
    (158, 6800),
    (164, 900),
    (186, 35),
    (284, 145),
    (303, 2350),
    (320, 0),
)
for i in range(3):
    gate = mesh("Breach", circle, hot, (0, 1.3, 0.21 + 0.06 * i), (1,) * 3)
    scale(
        gate,
        (165 + i * 4, 0),
        (202 + i * 4, 2 + i * 0.35),
        (282, 2 + i * 0.25),
        (309, 0.3),
        (318, 0),
    )

# Wake of the escaping guardian. Spark paths fall into the open aperture.
for i in range(125):
    a = rng.uniform(0, math.tau)
    r = rng.uniform(0.52, 2.1)
    f = rng.randint(282, 310)
    x, y = r * math.cos(a), r * math.sin(a) + 1.3
    spark = mesh("Slip", cube, rng.choice([core, hot, hot]), (x, y, 4), (1,) * 3)
    animate(
        spark,
        "location",
        (f, (x, y, 4)),
        (f + 11, (x * 0.74, 1.3 + (y - 1.3) * 0.74, -1)),
        (f + 27, (x, y, -28)),
    )
    animate(
        spark,
        "scale",
        (f, (0,) * 3),
        (f + 7, (0.019, 0.019, 0.36)),
        (f + 22, (0.012, 0.012, 0.98)),
        (f + 27, (0,) * 3),
    )
layer = group("03  /  Coverage")


def shot(name, start, end, lens, keys, stop=2.8):
    data = bpy.data.cameras.new(name)
    cam = obj(name, data)
    data.dof.use_dof = True
    data.dof.aperture_fstop = stop
    data.lens = lens
    scene.timeline_markers.new(name, frame=start).camera = cam
    for t, pos, look, roll in keys:
        cam.location = pos
        aim(cam, look)
        cam.rotation_euler.rotate_axis("Z", roll)
        data.dof.focus_distance = (Vector(look) - cam.location).length
        for o, prop in [
            (cam, "location"),
            (cam, "rotation_euler"),
            (data.dof, "focus_distance"),
        ]:
            o.keyframe_insert(data_path=prop, frame=t)
    return cam


scene.camera = shot(
    "Signal",
    1,
    54,
    34,
    [(1, (-5, -2, 2.1), (0, 1.3, 1.58), -0.1), (55, (1, -6, 3.8), (0, 1.3, 1.58), 0)],
    1.2,
)
shot(
    "Intruder",
    55,
    90,
    29,
    [(54, (-4, -8, 2), (0, 3, 4.6), 0.15), (91, (1, -6, 3.2), (0, 4, 5.86), 0)],
)
shot(
    "Recognition",
    91,
    126,
    60,
    [
        (90, (1.8, -2, 5.7), (0, 2.8, 5.72), -0.08),
        (127, (-0.86, -1, 5.3), (0, 2.65, 5.29), 0.04),
    ],
)
shot(
    "Erase",
    127,
    192,
    22,
    [
        (126, (-10, -5, 4), (0, 2, 4.16), -0.12),
        (157, (-9, -5, 4.5), (0, 2, 4.17), -0.045),
        (162, (-9.45, -5.7, 4.9), (0, 2, 3.62), -0.08),
        (193, (-6, -9, 5), (0, 2, 2.9), 0.045),
    ],
)
shot(
    "Aftershock",
    193,
    225,
    31,
    [(192, (3.7, -4, 2.65), (0, 1.3, 1.42), 0.1), (226, (6, -7, 4), (0, 1.3, 3.4), 0)],
)
shot(
    "Caught",
    226,
    261,
    39,
    [
        (225, (-2, -4, 4.6), (0, 1.3, 4.65), 0.16),
        (262, (0.7, -5, 4.12), (0, 1, 4.42), -0.06),
    ],
)
shot(
    "Escape",
    262,
    330,
    26,
    [
        (261, (-4, -7, 12), (0, 1.3, 3.4), -0.17),
        (282, (-0.5, -5, 14), (0, 1.3, 3.2), 0.05),
        (303, (0.3, 0.6, 9), (0, 1.3, 0), 0.26),
        (330, (0, 1.1, -20), (0.05, 1.3, -32), 0.58),
    ],
)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(art / "Blackout.blend"), compress=True)

"""Run from repo root with blender -b art/Overdrive.blend -P output/trailer/edit/portal.py"""

import random
from math import cos, pi, sin, tau
from pathlib import Path

import bpy as b
from mathutils import Quaternion, Vector

out = Path(__file__).resolve().parent
s = b.context.scene
rand = random.Random(327)
p = b.context.preferences.addons["cycles"].preferences
p.compute_device_type = "OPTIX"
p.refresh_devices()
for d in p.devices:
    d.use = d.type == "OPTIX"
s.cycles.device = "GPU"
s.cycles.samples = 16
s.cycles.use_denoising = True
s.render.use_persistent_data = True
s.render.motion_blur_shutter = 0.59
s.render.image_settings.file_format = "JPEG"
s.render.image_settings.quality = 99
s.render.filepath = "//../../../test-results/cut/portal/"
s.render.fps = 60
M = b.data.materials
blue, white, orange, pink = [
    M["Fiber • " + k] for k in ("ion", "white", "solar", "plasma")
]


def pose(o, prop, n, value):
    setattr(o, prop, value)
    o.keyframe_insert(data_path=prop, frame=n / 2)


def obj(name, data=None, parent=None):
    o = b.data.objects.new(name, data)
    s.collection.objects.link(o)
    o.parent = parent
    return o


def spin(o, start, end, amount):
    for f, a in [(start, 0), (end, amount)]:
        pose(o, "rotation_euler", f, (0, 0, a))


# Thin irregular winding arcs, progressively tighter towards the throat.
for j in range(3):
    pivot = obj("Ignition / %d" % j)
    pivot.location = (0, 1.3, 0)
    spin(pivot, 426, 772, (-1) ** j * (4 + j))
    for frame, sc in [
        (393, 0.001),
        (470, 0.28),
        (548, 0.77),
        (623, 1),
        (690, 1.05),
        (748, 0.001),
    ]:
        pose(pivot, "scale", frame, (sc,) * 3)
    for i in range(26):
        curve = b.data.curves.new("Plasma", "CURVE")
        curve.dimensions = "3D"
        curve.bevel_depth = rand.uniform(0.003, 0.013)
        curve.bevel_resolution = 1
        curve.materials.append(
            rand.choice([white, blue, blue, orange if j == 1 else pink])
        )
        path = curve.splines.new("POLY")
        path.points.add(63)
        a = rand.random() * tau
        span = rand.uniform(0.31, 2.88)
        r = rand.uniform(1.50, 2.25)
        for k, pt in enumerate(path.points):
            t = k / 63
            angle = a + span * t
            radius = (
                r + 0.36 * t + 0.04 * sin(angle * 11 + i) + rand.uniform(-0.012, 0.012)
            )
            pt.co = (
                radius * cos(angle),
                radius * sin(angle),
                0.14 + 0.09 * j + 0.26 * t + 0.075 * sin(angle * 4 + i),
                1,
            )
            pt.radius = 0.03 + sin(pi * t) ** 0.72
        obj("Corona", curve, pivot)
# Luminous airborne fragments with trailing tips
for j in range(5):
    v = []
    faces = []
    indices = []
    for n in range(172):
        a = rand.uniform(0, tau)
        r = rand.uniform(2.4, 8.5)
        z = rand.uniform(0.2, 4.5) * (rand.random() ** 2)
        p = Vector((cos(a) * r, sin(a) * r, z))
        size = rand.uniform(0.003, 0.015)
        d = Vector((-sin(a), cos(a), 0.33)) * size * rand.uniform(1, 11)
        x = Vector((cos(a), sin(a), 0)) * size
        k = len(v)
        v.extend([p + d, p - x, p + Vector((0, 0, size)), p + x, p - 2 * d])
        faces.extend([(k + l, k + l + 1, k + m) for m in [0, 4] for l in [1, 2]])
        indices.extend([rand.randint(0, 2)] * 4)
    mesh = b.data.meshes.new("Ejecta")
    mesh.from_pydata(v, [], faces)
    for m in [orange, blue, white]:
        mesh.materials.append(m)
    mesh.polygons.foreach_set("material_index", indices)
    o = obj("Discharge", mesh)
    o.location = (0, 1.3, 0)
    spin(o, 500, 780, 1.6 + j * 0.4)
    for f, r in [(390, 0.01), (535, 1), (642, 0.72), (705, 0.83), (745, 1.6)]:
        pose(o, "scale", f, (r, r, r * (0.44 + j * 0.18)))
for i in range(2):
    data = b.data.lights.new("Gate pulse", "POINT")
    data.color = [(0.014, 0.54, 1), (1, 0.118, 0.015)][i]
    data.shadow_soft_size = 1.8
    o = obj("Pulse", data)
    o.location = ((-1) ** i * 1.65, 1.3, 0.62)
    for f, e in [
        (390, 0),
        (504, 220),
        (569, 80),
        (621, 340),
        (645, 56),
        (706, 330),
        (742, 1250),
        (763, 0),
    ]:
        pose(data, "energy", f, e * (1 - 0.45 * i))
# New close tracking move around the pilot as the wingmen form up.
cam = s.camera
for frame in range(210, 391, 2):
    s.frame_set(frame)
    hero = b.data.objects["07   /   Main thread"].location.copy()
    u = (frame - 210) / 180
    ang = -0.93 + 1.23 * u
    r = 3.24 + 4.09 * (1 - (1 - u) ** 2)
    eye = hero + Vector((r * sin(ang), -r * cos(ang), 0.93 - 1.42 * u))
    target = hero + Vector((-0.22 * (1 - u), 0.14, 0.15))
    q = (target - eye).to_track_quat("-Z", "Y") @ Quaternion((0, 0, 1), 0.16 - u * 0.27)
    if q.dot(cam.rotation_quaternion) < 0:
        q.negate()
    pose(cam, "rotation_quaternion", frame, q)
    pose(cam, "location", frame, eye)
    pose(cam.data, "lens", frame, 41 - 5 * u)
    pose(cam.data.dof, "focus_distance", frame, r - 0.41)
s.frame_set(558)
b.ops.wm.save_as_mainfile(filepath=str(out / "Rescue.blend"), compress=True)

"""Mirage splits into three over the GPU. Build with blender -b -P art/decoys.py."""

import math
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

art = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(art / "GPU-World.blend"))
scene = bpy.context.scene
scene.frame_set(1)
scene.render.frame_map_new = 100
scene.render.fps = 30
scene.frame_end = 132
scene.timeline_markers.clear()
scene.camera.animation_data_clear()
scene.camera.data.animation_data_clear()
scene.camera.data.clip_end = 5000
scene.camera.data.dof.use_dof = False
scene.render.motion_blur_shutter = 0.36
scene.cycles.samples = 24
for o in scene.objects:
    if o.parent and o.parent.name.startswith(("Hero", "Sleeper", "T0", "Portal")):
        o.hide_render = True
    if "blades" in o.name:
        o.rotation_euler.z = 0
        o.keyframe_insert(data_path="rotation_euler", frame=1)
        o.rotation_euler.z = 18
        o.keyframe_insert(data_path="rotation_euler", frame=132)


def pose(o, f, pos, angles, scale):
    o.location = pos
    o.rotation_euler = angles
    o.scale = (scale,) * 3
    for p in ["location", "rotation_euler", "scale"]:
        o.keyframe_insert(data_path=p, frame=f)


for side in [0, -1, 1]:
    with bpy.data.libraries.load(str(art / "Guardians.blend")) as (src, dst):
        dst.objects = [n for n in src.objects if n.startswith("ada")]
    layer = bpy.data.collections.new(["Mirage", "Echo A", "Echo B"][side])
    scene.collection.children.link(layer)
    for o in dst.objects:
        layer.objects.link(o)
        if not o.parent:
            boss = o
        if o.name.startswith(("adaLeft", "adaRight")) and o.type == "EMPTY":
            sign = 1 if "Right" in o.name else -1
            for f in range(1, 140, 11):
                a = math.sin(0.114 * f + side)
                pose(
                    o,
                    f,
                    (sign * (2.3 + 0.3 * a), 0.45, 0.55 * a),
                    (0.21 * a, sign * a * 0.32, sign * 0.32),
                    1,
                )
    for f, x, y, z, bank, turn, pitch in [
        (1, 0, -148, 138, 0.4, -0.48, 0.65),
        (25, 0, -91, 108, -0.13, -0.09, 0.28),
        (42, 0, -67, 96, 0.075, 0.08, 0.04),
        (55, 12, -53, 93, 0.21, 0.17, -0.18),
        (74, 16, -32, 88, -0.08, 0.1, 0),
        (86, 17, -23, 86, 0.12, 0.17, 0.11),
        (95, 18, -15, 85, 0.39, 0.27, 0.15),
        (111, 36, 23, 70, 0.79, 0.69, 0.65),
        (132, 65, 57, 24, 1.3, 1, 0.84),
    ]:
        size = 1.28 if not side else (0 if f <= 42 else 1.03)
        pose(
            boss,
            f,
            (x * side, y - abs(side) * 4, z + side * min(x, 4)),
            (pitch, bank * (side or 1), math.pi + turn * (side or 1)),
            size,
        )
    for i, (pos, color, energy) in enumerate(
        [
            ((4, -6, 5), (1, 0.65, 0.82), 610),
            ((-3, -4, 1), (0.2, 0.8, 1), 420),
            ((1, 3, 3), (1, 0.025, 0.32), 1800),
        ]
    ):
        data = bpy.data.lights.new("Softbox", "AREA")
        data.energy = energy
        data.shape = "DISK"
        data.size = 5
        o = bpy.data.objects.new("Softbox", data)
        layer.objects.link(o)
        data.color = color
        o.parent = boss
        o.location = pos
        o.rotation_euler = (-Vector(pos)).to_track_quat("-Z", "Y").to_euler()
cam = scene.camera
cam.rotation_mode = "XYZ"
cam.constraints.clear()
for f, pos, lens in [
    (1, (14, -53, 99), 26),
    (26, (4, -67, 102), 32),
    (42, (1, -53, 96), 38),
    (56, (2, -24, 92), 27),
    (76, (1, 1, 86), 23),
    (96, (4, 6, 82), 29),
    (104, (3, 6, 82), 24),
    (111, (4, 4, 80), 24),
    (132, (10, 26, 72), 25),
]:
    cam.location = pos
    cam.data.lens = lens
    cam.keyframe_insert(data_path="location", frame=f)
    cam.data.keyframe_insert(data_path="lens", frame=f)
# Track the lead copy through the two camera passes, with a hard cut on the flyby.
path = []
for f in range(1, 133):
    scene.frame_set(f)
    pos = cam.location.copy()
    target = scene.objects["ada"].location.copy()
    if f < 26:
        target.x -= 18 * ((26 - f) / 25) ** 2
    if f > 103:
        pos = Vector(
            (4 + (f - 104) * 0.21, -6 + (f - 104) * 1.1, 83 - (f - 104) * 0.33)
        )
    q = (target - pos).to_track_quat("-Z", "Y")
    q = q @ Quaternion((0, 0, 1), -0.085 * math.cos(f * 0.086))
    path.append((pos, q))
cam.animation_data_clear()
cam.rotation_mode = "QUATERNION"
for f, (pos, q) in enumerate(path, 1):
    cam.location = pos
    if f > 1 and cam.rotation_quaternion.dot(q) < 0:
        q.negate()
    cam.rotation_quaternion = q
    cam.keyframe_insert(data_path="location", frame=f)
    cam.keyframe_insert(data_path="rotation_quaternion", frame=f)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(art / "Decoys.blend"), compress=True)

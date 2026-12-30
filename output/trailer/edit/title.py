"""blender -b output/trailer/edit/Rescue.blend -P output/trailer/edit/title.py"""

import math
from math import cos, sin
from pathlib import Path

import bpy as b
from mathutils import Vector

out = Path(__file__).resolve().parent
s = b.context.scene
p = b.context.preferences.addons["cycles"].preferences
p.compute_device_type = "OPTIX"
p.refresh_devices()
for d in p.devices:
    d.use = d.type == "OPTIX"
cam = s.camera
hero = b.data.objects["07   /   Main thread"]
s.frame_set(112)
cam.animation_data_clear()
cam.data.animation_data_clear()
hero.animation_data_clear()
s.animation_data_clear()
s.view_settings.exposure = -0.56
cam.data.lens = 47
cam.data.dof.aperture_fstop = 2.3
eye = b.data.objects["Eye"]
eye.animation_data_clear()
eye.scale = (1, 1, 1)
if not eye.data.shape_keys:
    hero_key = eye.shape_key_add(name="Basis")
wink = eye.shape_key_add(name="See you inside")
for v in wink.data:
    if v.co.x > 0:
        v.co.z = 0.014 + 0.158 * v.co.z
for f, v in [(133, 0), (140, 1), (148, 1), (156, 0)]:
    wink.value = v
    wink.keyframe_insert(data_path="value", frame=f / 2)


def key(o, k, v):
    setattr(o, k, v)
    o.keyframe_insert(data_path=k, frame=f / 2)


for f in range(0, 224, 2):
    u = f / 224
    a = 0.67 - 0.60 * u
    r = 6.9 - 3.1 * math.exp(-f / 12) - 0.4 * u
    h = Vector((0, 0, 53.8))
    pos = h + Vector((r * sin(a), -r * cos(a), 0.33 + 0.52 * cos(4 * u)))
    key(cam, "location", pos)
    key(cam, "rotation_quaternion", (h - pos).to_track_quat("-Z", "Y"))
    key(cam.data, "shift_x", -0.242 + 0.012 * sin(u * 3.1))
    key(cam.data.dof, "focus_distance", r - 0.47)
    key(hero, "location", h + Vector((0, 0, 0.112 * sin(f * 0.054))))
    key(
        hero,
        "rotation_euler",
        (
            0.042 * sin(u * 14),
            -0.13 + 0.12 * sin(2 + u * 5) + 0.095 * math.exp(-(((f - 145) / 14) ** 2)),
            -0.23 + 0.29 * math.sin(4 * u - 1),
        ),
    )
for digit in [1, 3, 5]:
    for child in b.data.objects["Lane   /   0" + str(digit)].children_recursive:
        child.hide_render = True
s.frame_end = 220
s.frame_set(135)
s.render.filepath = "//../../../test-results/cut/title/"
b.ops.wm.save_as_mainfile(filepath=str(out / "Signoff.blend"), compress=True)

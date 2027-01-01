"""Generate the editable Thread 07 splash shot and its game animation (Blender 5.3)."""

from math import cos, radians, sin, tau
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector

art = Path(__file__).resolve().parent
public = art.parent / "public"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 60
scene.frame_start, scene.frame_end = 0, 66


def node(name, mesh=None):
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return obj


def enamel(name, color, glow=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = 0.18
    bsdf.inputs["Emission Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Strength"].default_value = glow
    return mat


# Key the body about its centre of mass. The game supplies the live costume.
pilot = node("Pilot")
pilot.rotation_mode = "ZXY"
for frame, x, y, height, pitch, roll, yaw, stretch in [
    (0, -0.44, 0.28, 3.18, 19, -25, -108, 1.12),
    (7, -0.16, 0.09, 1.96, -8, 8, -39, 1.09),
    (12, 0, 0, 0.76, -24, 21, -6, 1.03),
    (16, 0.08, -0.04, 0.18, -38, 13, 14, 0.82),
    (24, 0.1, -0.08, 0.59, -29, -14, 21, 1.06),
    (30, 0.05, -0.1, 0.48, -22, -9, 8, 1),
    (37, -0.01, -0.1, 0.28, -34, 13, -9, 1),
    (44, -0.05, -0.09, 0.06, -39, 4, -15, 1),
    (52, -0.09, -0.07, -0.62, -22, -21, 7, 1),
    (60, -0.13, -0.03, -1.65, -12, -32, 24, 1),
    (66, -0.15, 0, -2.35, -7, -38, 28, 1),
]:
    pilot.location = (x, y, height)
    pilot.rotation_euler = tuple(map(radians, (pitch, roll, yaw)))
    pilot.scale = (stretch ** -0.5, stretch ** -0.5, stretch)
    for prop in ("location", "rotation_euler", "scale"):
        pilot.keyframe_insert(data_path=prop, frame=frame)

# A folded sheet with a rolled lip. Preserve the trough facing the lens so
# the eyes are still legible as the back of the sheet breaks into droplets.
steps = 224
profile = [(0, 0), (0.25, 0.18), (0.44, 0.48), (0.73, 0.81), (0.94, 0.95),
           (1, 1), (1.055, 0.96), (0.94, 0.83), (0.71, 0.51), (0.84, 0.19), (1.51, 0)]


def sheet(radius, width, lift, curl):
    for i, (r, h) in enumerate(profile):
        for j in range(steps):
            a = tau * j / steps
            peak = (0.5 + 0.5 * sin(9 * a + 1.19 * sin(4 * a))) ** 2
            fold = sin(7 * a + 0.56 * sin(5 * a)) + 0.46 * cos(19 * a)
            height = (0.58 + 0.16 * fold + 0.62 * peak) * (1 + 0.62 * sin(a))
            reach = radius + r * width + h * (0.082 * fold + 0.13 * peak)
            reach += curl * h**3 + 0.06 * sin(5 * a)
            reach += 0.083 * sin(11 * a + h * 5) * h + 0.07 * sin(17 * a) * h**4
            angle = a + 0.104 * h * cos(3 * a) + 0.04 * h * sin(7 * a)
            z = lift * h * height - 0.065
            yield reach * cos(angle), reach * sin(angle), z


faces = []
for i in range(len(profile) - 1):
    for j in range(steps):
        p = i * steps + j
        q = i * steps + (j + 1) % steps
        faces.append((p, q, q + steps, p + steps))
mesh = bpy.data.meshes.new("Rolled crest")
mesh.from_pydata(list(sheet(0.39, 0.21, 0, 0)), [], faces)
mesh.update()
for poly in mesh.polygons:
    poly.use_smooth = True
uv = mesh.uv_layers.new()
for loop in mesh.loops:
    i, j = divmod(loop.vertex_index, steps)
    uv.data[loop.index].uv = (j / steps, profile[i][1])
crown = node("Crown", mesh)
mesh.materials.append(enamel("Glacial blue", (0.025, 0.54, 0.88), 0.38))
crown.shape_key_add(name="Still")
for name, start, apex, end, params in [
    ("Displace", 12, 16, 22, (0.49, 0.33, 0.57, 0)),
    ("Break", 16, 22, 30, (0.68, 0.43, 1.03, 0.21)),
    ("Peel", 22, 30, 40, (0.86, 0.61, 0.56, 0.24)),
    ("Wash", 30, 40, 50, (1.38, 0.67, 0.17, 0.09)),
    ("Settle", 40, 50, 66, (2.12, 0.99, 0, 0)),
]:
    key = crown.shape_key_add(name=name)
    for point, co in zip(key.data, sheet(*params)):
        point.co = co
    for frame, value in [(start, 0), (apex, 1), (end, 0)]:
        key.value = value
        key.keyframe_insert(data_path="value", frame=frame)

scene.frame_set(0)
with TemporaryDirectory() as folder:
    raw = str(Path(folder) / "plunge.glb")
    bpy.ops.export_scene.gltf(
        filepath=raw, export_animation_mode="SCENE",
        export_frame_range=True, export_force_sampling=True, export_morph_normal=True,
        export_cameras=False, export_lights=False,
    )
    # Keep the crest UV and both animation targets in metres.
    run(["gltfpack", "-i", raw, "-o", str(public / "plunge.glb"),
         "-cc", "-kn", "-kv", "-vpf", "-vtf", "-af", "60"], check=True)

# Stage a scrubbable preview after export, keeping the duplicate robot,
# lighting and reference plane out of the web asset.
bpy.ops.import_scene.gltf(filepath=str(public / "lane.glb"))
for obj in bpy.context.selected_objects:
    if obj.parent is None:
        obj.parent = pilot
        obj.scale *= 0.85
        obj.location *= 0.85
bpy.ops.mesh.primitive_plane_add(size=100)
bpy.context.object.data.materials.append(enamel("Coolant", (0.004, 0.044, 0.13)))
for loc, tint, watts in [
    ((-3, -3, 5), (1, 0.72, 0.51), 500),
    ((2, 3, 4), (0.07, 0.55, 1), 1100),
]:
    bpy.ops.object.light_add(type="AREA", location=loc)
    light = bpy.context.object
    light.data.color, light.data.energy, light.data.size = tint, watts, 3
    light.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
bpy.ops.object.camera_add(location=(0, -4.65, 3.85))
scene.camera = bpy.context.object
scene.camera.rotation_euler = (Vector((0, 0, 0.54)) - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
scene.camera.data.lens = 35
for name, frame in [("Contact", 12), ("Crest", 22), ("Last look", 37), ("Submerge", 52)]:
    scene.timeline_markers.new(name, frame=frame)
scene.frame_set(24)
bpy.ops.wm.save_as_mainfile(filepath=str(art / "Plunge.blend"), compress=True)

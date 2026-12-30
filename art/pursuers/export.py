"""Bake the actor collection from an open concept scene to a rigidly skinned game asset.
blender -b art/pursuers/Railjaw.blend --python-exit-code 1 -P art/pursuers/export.py
"""

from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import bpy
from mathutils import Matrix

scene = bpy.context.scene
source = Path(bpy.data.filepath)
actor = bpy.data.collections[source.stem]
parts = [obj for obj in actor.objects if obj.type == "MESH"]
# Each shell has exactly one pivot. Bake its world transform to an independent
# bone so the entire creature can be drawn in one pass per material.
frames = []
for f in range(1, 145):
    scene.frame_set(f)
    frames.append([part.matrix_world.copy() for part in parts])

bpy.ops.object.select_all(action="DESELECT")
arm = bpy.data.armatures.new(source.stem)
rig = bpy.data.objects.new("Pursuit", arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
names = []
for part in parts:
    bone = arm.edit_bones.new(part.parent.name)
    bone.head = (0, 0, 0)
    bone.tail = (0, 1, 0)
    names.append(bone.name)
bpy.ops.object.mode_set(mode="OBJECT")
rig.select_set(False)
for name, part in zip(names, parts):
    part.parent = None
    part.matrix_world = Matrix.Identity(4)
    part.vertex_groups.new(name=name).add(list(range(len(part.data.vertices))), 1, "REPLACE")
    part.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
mesh = bpy.context.object
mesh.name = "Plating"
mesh.parent = rig
mesh.modifiers.new("Plating", "ARMATURE").object = rig
rig.select_set(True)
# Match the end of the six-second take to the opening pose for looping.
for i, pose in enumerate(frames + [frames[0]]):
    fade = max(0, (i - 132) / 12)
    for name, m, first in zip(names, pose, frames[0]):
        bone = rig.pose.bones[name]
        loc, rot, _ = m.lerp(first, fade).decompose()
        if rot.dot(bone.rotation_quaternion) < 0:
            rot.negate()
        bone.location = loc
        bone.rotation_quaternion = rot
        for key in ("location", "rotation_quaternion"):
            bone.keyframe_insert(data_path=key, frame=i + 1)
scene.frame_end = 145
scene.frame_set(1)
rig.animation_data.action.name = source.stem
with TemporaryDirectory() as temp:
    src = str(Path(temp) / "rig.glb")
    bpy.ops.export_scene.gltf(
        filepath=src,
        export_format="GLB",
        use_selection=True,
        export_animation_mode="ACTIVE_ACTIONS",
        export_force_sampling=True,
    )
    target = source.parents[2] / "public" / (source.stem.lower() + ".glb")
    subprocess.run(
        [
            "npx",
            "--yes",
            "gltfpack@1.3.0",
            "-i",
            src,
            "-o",
            str(target),
            "-kn",
            "-cc",
            "-ce",
            "ext",
            "-vp",
            "15",
            "-af",
            "24",
            "-si",
            "0.49",
        ],
        check=True,
    )

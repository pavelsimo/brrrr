"""Export the same 96 rigid Mirage parts that scene 19 of the trailer uses.

Run blender -b --factory-startup --python-exit-code 1 -P art/warden.py
with gltfpack 1.3 on PATH. Leaves both Blender sources untouched.
"""

from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

import bpy

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(str(root / "art/Guardians.blend")) as (src, dst):
    dst.objects = [name for name in src.objects if name.startswith("ada")]
for obj in dst.objects:
    bpy.context.scene.collection.objects.link(obj)
assert sum(obj.type == "MESH" for obj in dst.objects) == 96
bpy.data.objects["ada"].location = (0, 0, 0)
with TemporaryDirectory() as folder:
    raw = Path(folder) / "warden.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(raw),
        export_format="GLB",
        export_texcoords=False,
        export_apply=True,
        export_animations=False,
        export_cameras=False,
    )
    run(
        [
            "gltfpack",
            "-i",
            str(raw),
            "-o",
            str(root / "public/warden.glb"),
            "-kn",
            "-km",
            "-cc",
            "-ce",
            "ext",
            "-vp",
            "15",
        ],
        check=True,
    )

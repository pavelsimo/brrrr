"""Rebuild Frostbite.blend and the vertex-painted meshes for Kepler.

npx --yes --package=gltfpack@1.3.0 -- blender -b --factory-startup --python-exit-code 1 -P art/frostbite.py
"""

import itertools
from math import cos, sin, tau
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

import bmesh
import bpy
from mathutils import Vector

art = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
objects = scene.collection.objects

# Deep pavilion, body, internal reflection, crown, polished edge, tip.
sapphire = ["0a0955", "0924c1", "006dff", "04cbff", "83faff", "f4ffff"]
ruby = ["39052e", "870027", "f00027", "ff163b", "ff6262", "fff5c2"]
glacier = ["061332", "082b61", "104a85", "0b87b4", "2797c5", "67d9ff"]


class Cut:
    def __init__(self, name, palette):
        self.name = name
        self.palette = [
            tuple(n / 255 for n in bytes.fromhex(c)) + (1,) for c in palette
        ]
        self.bm = bmesh.new()
        self.color = self.bm.loops.layers.color.new("Fire")

    def stone(self, base, tip, radius, profile, sides, spin, bevel):
        """Lap a section at a time around the growth axis. Alternate the
        pavilion and crown offsets to give the long faces a kite cut."""
        base = Vector(base)
        axis = Vector(tip) - base
        rot = axis.to_track_quat("Z", "Y")
        bm = bmesh.new()
        rows = []
        for h, width, twist in profile:
            center = base + h * axis
            row = []
            for j in range(sides):
                a = spin + (j + twist) * tau / sides
                offset = rot @ Vector((cos(a), sin(a), 0)) * (radius * width)
                row.append(bm.verts.new(center + offset))
            rows.append(row)
        bm.faces.new(rows[0][::-1]).material_index = 1
        bm.faces.new(rows[-1]).material_index = 5
        for k, (lower, upper) in enumerate(itertools.pairwise(rows)):
            for i in range(sides):
                a, b = lower[i - 1], lower[i]
                d, c = upper[i - 1], upper[i]
                shade = (0, 2, 1, 0, 1, 2, 0, 1)[i]
                crown = k == len(rows) - 2
                tone = shade + (2 if crown else 0 if k == 0 else 1)
                if profile[k][2] == profile[k + 1][2]:
                    bm.faces.new([a, b, c, d]).material_index = tone
                else:
                    if profile[k][2] < profile[k + 1][2]:
                        a, b, c, d = b, c, d, a
                    bm.faces.new([a, b, c]).material_index = tone
                    bm.faces.new([a, c, d]).material_index = (
                        4 - shade if crown else 2 - shade
                    )
        bm.normal_update()
        if bevel:
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges) + list(bm.verts),
                offset=bevel,
                segments=1,
                affect="EDGES",
                material=6,
            )
        # Paint each face independently so a reflection ends sharply at a cut.
        verts = {v: self.bm.verts.new(v.co) for v in bm.verts}
        for face in bm.faces:
            f = self.bm.faces.new([verts[v] for v in face.verts])
            i = face.material_index
            for loop in f.loops:
                h = (loop.vert.co - base).dot(axis) / axis.length_squared
                if i == 6:
                    tone = 5 if h > 0.80 else 4 if h > 0.57 else 3 if h > 0.30 else 2
                else:
                    tone = (
                        min(5, i + 1) if h > 0.97 or (0.25 < h < 0.45 and i >= 2) else i
                    )
                loop[self.color] = self.palette[tone]
        bm.free()

    def finish(self):
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.update()
        mesh.color_attributes.active_color_index = 0
        mat = bpy.data.materials.new(self.name + " | crystal")
        shader = mat.node_tree.nodes.get("Principled BSDF")
        paint = mat.node_tree.nodes.new("ShaderNodeVertexColor")
        paint.layer_name = "Fire"
        paint.location = (-500, 300)
        for key in ["Base Color", "Emission Color"]:
            mat.node_tree.links.new(paint.outputs["Color"], shader.inputs[key])
        shader.inputs["Emission Strength"].default_value = 0.48
        shader.inputs["Roughness"].default_value = 0.16
        shader.inputs["Metallic"].default_value = 0.36
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(self.name, mesh)
        objects.link(obj)
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        return obj


jewel = Cut("PolarStar", sapphire)
brilliant = [
    (0, 0.051, 0),
    (0.42, 0.94, 0),
    (0.61, 1, 0.5),
    (0.71, 0.91, 0),
    (1, 0.044, 0),
]
jewel.stone((0, 0, 0.33), (0, 0, 3.51), 1.03, brilliant, 7, 0.19, 0.009)
# Small detached splinters frame the lower point as the stone turns.
spark = [(0, 0.035, 0), (0.47, 1, 0), (1, 0.045, 0)]
for j in range(5):
    a = j * tau / 5
    x, y = cos(a), sin(a)
    h = 1.04 + 0.26 * sin(2 * a)
    jewel.stone(
        (x * 0.82, y * 0.82, h - 0.34),
        (x * 1.32, y * 1.32, h + 0.5),
        0.172,
        spark,
        5,
        a,
        0,
    )
blue = jewel.finish()

# Two fangs frame a low bed of fractured red ice. The negative space
# between their tips keeps the danger silhouette legible from above.
thorn = [(0, 0.64, 0), (0.32, 1, 0), (0.62, 0.68, 0.39), (1, 0.029, 0.39)]
hazard = Cut("BloodIce", ruby)
for x, y, z, width, spin in [
    (-1.09, 0.11, 2.64, 0.50, 0.18),
    (0.99, 0.32, 2.91, 0.54, 0.7),
    (-0.14, 0.66, 1.96, 0.44, 0.1),
    (1.34, -0.25, 1.21, 0.29, 0.1),
    (-1.39, -0.22, 1.39, 0.32, 0.9),
    (-0.32, -0.88, 1.03, 0.37, 0.1),
    (0.63, -0.8, 0.79, 0.29, 0.8),
]:
    hazard.stone((x * 0.16, y * 0.19, -0.19), (x, y, z), width, thorn, 6, spin, 0.007)
red = hazard.finish()

volley = Cut("Icefall", ruby)
volley.stone(
    (0, 0, 1.43),
    (0, 0, -1.78),
    0.86,
    [(0, 0.055, 0), (0.28, 1, 0), (0.56, 0.87, 0.4), (1, 0.029, 0.4)],
    7,
    0.12,
    0.012,
)
for j in range(5):
    x, y = cos(j * tau / 5), sin(j * tau / 5)
    volley.stone(
        (0.26 * x, 0.26 * y, 0.71),
        (1.15 * x, 1.15 * y, -1.14 + 0.26 * x),
        0.39,
        thorn,
        5,
        j,
        0.006,
    )
shot = volley.finish()

wall = Cut("Serac", glacier)
quartz = [(0, 0.72, 0), (0.37, 1, 0), (0.80, 0.81, 0.21), (1, 0.12, 0.21)]
for i, (x, y, z, r) in enumerate(
    [
        (-4.65, 0.04, 1.9, 1.08),
        (-3.81, 0.35, 4.52, 1.13),
        (-1.09, 0.8, 3.84, 1.5),
        (0.54, 0.07, 6.05, 1.52),
        (2.43, 0.32, 4.06, 1.06),
        (4.38, 0.43, 3.33, 1.24),
        (-2.03, -1.45, 2.17, 0.98),
        (0.14, -1.45, 0.34, 1.18),
        (2.45, -1.16, 1.83, 0.91),
        (4.36, -1.1, 0.44, 0.91),
        (-4.23, -1.28, 0.52, 0.94),
    ]
):
    wall.stone((x * 0.42, y * 0.54, -6.6), (x, y, z), r, quartz, 6, i * 0.89, 0.023)
bank = wall.finish()

with TemporaryDirectory() as tmp:
    path = str(Path(tmp) / "frostbite.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_vertex_color="ACTIVE",
        export_materials="NONE",
    )
    run(
        [
            "gltfpack",
            "-i",
            path,
            "-o",
            str(art.parent / "public" / "frostbite.glb"),
            "-kn",
            "-cc",
            "-vpf",
        ],
        check=True,
    )

# Separate the game pivots for the editable studio scene.
blue.location.x = -1.77
red.location.x = 1.77
shot.location = (6, 0, 1.8)
bank.location = (14, 0, 2)
for name, point, power in [("Key", (-4, -5, 6), 520), ("Rim", (2, 3, 5), 750)]:
    light = bpy.data.lights.new(name, "AREA")
    light.energy, light.size = power, 3.5
    lamp = bpy.data.objects.new(name, light)
    objects.link(lamp)
    lamp.location = point
    lamp.rotation_euler = (
        (Vector((0, 0, 1.5)) - lamp.location).to_track_quat("-Z", "Y").to_euler()
    )
camera = bpy.data.objects.new("Cuts", bpy.data.cameras.new("Portrait"))
objects.link(camera)
camera.location = (0, -12, 5)
camera.rotation_euler = (
    (Vector((0, 0, 1.53)) - camera.location).to_track_quat("-Z", "Y").to_euler()
)
camera.data.lens = 57
scene.camera = camera
scene.world = bpy.data.worlds.new("Polar night")
scene.world.node_tree.nodes.get("Background").inputs["Color"].default_value = (
    0.009,
    0.021,
    0.055,
    1,
)
scene.render.resolution_x, scene.render.resolution_y = 1400, 860
scene.render.engine = "CYCLES"
scene.cycles.samples = 32
scene.view_settings.view_transform = "Khronos PBR Neutral"
bpy.ops.wm.save_as_mainfile(filepath=str(art / "Frostbite.blend"), compress=True)

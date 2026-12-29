"""Build the extended shop catalog with Blender 5.3.
Run blender -b art/Shop.blend --python-exit-code 1 -P art/headgear.py
"""

import subprocess
from math import cos, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory

import bmesh
import bpy

out = Path(__file__).resolve().parents[1] / "public"
scene = bpy.context.scene
for obj in list(scene.objects):
    if obj.type == "MESH":
        bpy.data.objects.remove(obj, do_unlink=True)

# Work in the pilot's local coordinates, with the head joint at the origin.
ink, pearl, gold, honey = 0x182043, 0xFAFCFF, 0xFFBD27, 0xFFF279
coral, ruby, rose, plum = 0xFF4A23, 0xBD1145, 0xFF499F, 0x7520AD
sky, ice, aqua, sea = 0x3371F5, 0x91EFFF, 0x23FFD3, 0x008BA2
parts = []
items = []


def plate(color, points, front=0.1, bevel=0.014):
    mesh = bmesh.new()
    # Repeat the relief on the back for the chase camera. The minimum
    # thickness keeps the outer feathers readable from the side.
    extent = max(front, 0.03)
    rings = [[mesh.verts.new((x, -z, y)) for x, y in points] for z in (extent, -extent)]
    a, b = rings
    for ring in rings:
        mesh.faces.new(ring)
    for i in range(len(a)):
        mesh.faces.new([a[i - 1], a[i], b[i], b[i - 1]])
    bmesh.ops.recalc_face_normals(mesh, faces=list(mesh.faces))
    if bevel:
        bmesh.ops.bevel(
            mesh,
            geom=list(mesh.edges),
            offset=bevel,
            segments=1,
            affect="EDGES",
            clamp_overlap=True,
        )
    parts.append((mesh, color))


def pair(color, points, *args):
    for sign in (-1, 1):
        plate(color, [(x * sign, y) for x, y in points], *args)


def disc(color, x, y, r, front, n=16):
    plate(
        color,
        [(x + r * cos(i * tau / n), y + r * sin(i * tau / n)) for i in range(n)],
        front,
        min(0.01, r / 6),
    )


def star(color, x, y, r, front, n=4):
    points = []
    for i in range(2 * n):
        a = i * tau / (2 * n) + tau / 4
        size = r * (0.46 if i % 2 else 1)
        points.append((x + size * cos(a), y + size * sin(a)))
    plate(color, points, front, 0.005)


def band(color):
    plate(
        color, [(-0.49, -0.02), (0.49, -0.02), (0.54, 0.13), (0, 0.21), (-0.54, 0.13)]
    )


def finish(name):
    verts, faces, colors = [], [], []
    for mesh, color in parts:
        base = len(verts)
        mesh.verts.index_update()
        verts.extend(tuple(v.co) for v in mesh.verts)
        for f in mesh.faces:
            faces.append([base + v.index for v in f.verts])
            colors.append(
                tuple(((color >> shift) & 255) / 255 for shift in (16, 8, 0)) + (1,)
            )
        mesh.free()
    parts.clear()
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    attr = data.color_attributes.new("Color", "BYTE_COLOR", "CORNER")
    for face, color in zip(data.polygons, colors):
        for i in face.loop_indices:
            attr.data[i].color_srgb = color
    data.color_attributes.active_color_index = 0
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    items.append(obj)


band(sea)
plate(0x66D63D, [(-0.05, 0.12), (-0.13, 0.55), (0.03, 0.42), (0.06, 0.1)], 0.12)
for side, h, color in [(-1, 0.62, 0x85F142), (1, 0.79, 0x35DA76)]:
    plate(
        color,
        [
            (0, 0.32),
            (side * 0.1, h - 0.17),
            (side * 0.42, h),
            (side * 0.75, h - 0.02),
            (side * 0.54, 0.32),
            (side * 0.27, 0.25),
        ],
    )
    plate(0xD6FF74, [(0, 0.32), (side * 0.55, h - 0.1), (side * 0.22, 0.32)], 0.14)
disc(honey, 0, 0.13, 0.12, 0.19)
finish("Sprout")

band(ruby)
pair(coral, [(0.4, 0.04), (0.8, 0.15), (0.94, 0.54), (0.4, 0.39)])
pair(pearl, [(0.46, 0.21), (0.83, 0.33), (0.87, 0.44), (0.45, 0.33)], 0.14)
for x in (-0.29, 0.29):
    for r, color, z in [(0.315, ink, 0.16), (0.27, gold, 0.2), (0.216, sea, 0.23)]:
        disc(color, x, 0.28, r, z, 12)
    disc(ice, x - 0.05, 0.34, 0.11, 0.25)
    disc(pearl, x - 0.1, 0.39, 0.05, 0.27, 8)
finish("Turbo")

band(plum)
disc(0x953DFF, 0, 0.41, 0.39, 0.12, 20)
disc(rose, -0.055, 0.48, 0.29, 0.14, 18)
disc(pearl, -0.16, 0.61, 0.076, 0.16)
plate(
    gold,
    [
        (-0.86, 0.12),
        (-0.63, 0.26),
        (0.83, 0.67),
        (0.72, 0.53),
        (0.05, 0.26),
        (-0.6, 0.11),
    ],
    0.21,
)
star(honey, -0.68, 0.59, 0.15, 0.15)
star(ice, 0.58, 0.18, 0.15, 0.19)
finish("Orbit")

band(ink)
for i in range(3):
    x, y = 0.83 - i * 0.12, 0.14 * i
    pair(
        [ruby, coral, ink][i],
        [(0, y), (x, y), (x - 0.18, y + 0.2), (0, y + 0.3)],
        0.1 + i * 0.015,
    )
pair(
    gold,
    [(0, 0.12), (0.28, 0.18), (0.6, 0.39), (0.76, 0.88), (0.38, 0.53), (0, 0.38)],
    0.2,
)
disc(ruby, 0, 0.32, 0.22, 0.24, 8)
disc(honey, 0, 0.32, 0.145, 0.27, 4)
finish("Ronin")

band(sky)
for i in range(-2, 3):
    x, h = i * 0.26, 0.91 - 0.16 * abs(i)
    k = i * 0.145
    z = 0.2 - abs(i) * 0.06
    plate(
        ice,
        [
            (x - 0.13, 0.04),
            (x + 0.13, 0.04),
            (x + k + 0.12, h - 0.22),
            (x + k, h),
            (x + k - 0.15, h - 0.18),
        ],
        z,
    )
    plate(
        sky,
        [
            (x - 0.11, 0.06),
            (x + k, h - 0.04),
            (x + k * 0.6, h * 0.52),
            (x + 0.12, 0.04),
        ],
        z + 0.01,
    )
star(pearl, 0, 0.32, 0.22, 0.25)
finish("Glacier")

for side in (-1, 1):
    for i in range(3):
        x = side * (0.2 + 0.27 * i)
        disc([plum, rose, plum][i], x, 0.11 + 0.04 * i, 0.18, 0.09)
        disc(0xFF98D3, x, 0.11 + 0.04 * i, 0.082, 0.13, 8)
disc(rose, 0, 0.45, 0.43, 0.18, 16)
for x in (-0.17, 0.17):
    disc(ink, x, 0.48, 0.097, 0.21, 10)
    disc(pearl, x - 0.022, 0.51, 0.035, 0.23, 8)
disc(ruby, 0, 0.28, 0.103, 0.22, 10)
disc(ink, 0, 0.28, 0.056, 0.24, 10)
finish("Kraken")

band(ink)
pair(
    ruby,
    [
        (0.22, 0.06),
        (0.61, 0.01),
        (0.83, 0.36),
        (0.75, 0.88),
        (0.58, 0.51),
        (0.25, 0.36),
    ],
)
pair(
    coral,
    [(0.31, 0.08), (0.6, 0.1), (0.8, 0.4), (0.75, 0.85), (0.66, 0.37)],
    0.14,
)
pair(gold, [(0.48, 0.18), (0.64, 0.13), (0.72, 0.24), (0.5, 0.3)], 0.17)
plate(
    coral,
    [
        (-0.3, 0.01),
        (-0.34, 0.49),
        (-0.18, 0.33),
        (0.02, 0.84),
        (0.17, 0.35),
        (0.32, 0.5),
        (0.27, 0.01),
    ],
    0.18,
)
plate(honey, [(-0.16, 0.04), (0, 0.52), (0.16, 0.04)], 0.21)
finish("Inferno")

band(plum)
for i in range(12):
    a = tau * i / 12
    x, y = 0.47 * cos(a), 0.44 + 0.47 * sin(a)
    if y > 0.12:
        star(gold, x, y, 0.12, 0.04)
disc(gold, 0, 0.43, 0.423, 0.1, 24)
disc(ink, 0.035, 0.464, 0.365, 0.135, 24)
star(ice, 0.11, 0.53, 0.16, 0.18)
for sign in (-1, 1):
    star(rose, sign * 0.72, 0.36, 0.19, 0.11)
    disc(ice, sign * 0.87, 0.62, 0.06, 0.12, 8)
finish("Eclipse")

band(ruby)
for i, color in enumerate([ruby, coral, gold, honey]):
    y, x = 0.12 + i * 0.18, 0.76 + 0.1 * i
    pair(
        color,
        [
            (0.06, 0.1),
            (x - 0.23, y - 0.09),
            (x, y + 0.19),
            (0.39, y + 0.02),
            (0.16, 0.37),
        ],
        0.13 - i * 0.04,
    )
plate(
    coral,
    [
        (0, 0.02),
        (0.23, 0.35),
        (0.13, 0.85),
        (0, 0.68),
        (-0.21, 0.81),
        (-0.13, 0.52),
        (-0.27, 0.32),
    ],
    0.19,
)
star(honey, 0, 0.38, 0.28, 0.24)
disc(pearl, 0, 0.38, 0.083, 0.26, 6)
finish("Phoenix")

band(gold)
for i, color in enumerate([plum, sky, aqua]):
    h = 0.38 + i * 0.2
    pair(
        color,
        [(0.03, 0.03), (0.72, h - 0.26), (1.06, h), (0.55, h - 0.1), (0.2, 0.28)],
        0.09 - i * 0.045,
    )
pair(gold, [(0, 0.03), (0.56, 0.18), (0.81, 0.88), (0.37, 0.45), (0, 0.56)], 0.15)
pair(ink, [(0, 0.1), (0.49, 0.23), (0.64, 0.6), (0.31, 0.36), (0, 0.43)], 0.18)
star(honey, 0, 0.48, 0.48, 0.21)
disc(sea, 0, 0.48, 0.256, 0.25, 4)
disc(aqua, 0, 0.48, 0.194, 0.28, 4)
star(pearl, 0, 0.51, 0.123, 0.31)
finish("Zenith")

# Wardrobe attaches geometry directly to the helmet, so preserve the local
# vertex coordinates and node names when compressing the catalog.
with TemporaryDirectory() as tmp:
    path = str(Path(tmp) / "items.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_active_vertex_color_when_no_material=True,
    )
    subprocess.run(
        [
            "npx",
            "--yes",
            "gltfpack@1.3.0",
            "-i",
            path,
            "-o",
            str(out / "headgear.glb"),
            "-noq",
            "-kn",
            "-cc",
        ],
        check=True,
    )

# Use the original showroom lights and camera for transparent shop thumbnails.
material = bpy.data.materials.new("Enamel")
nodes = material.node_tree.nodes
colors = nodes.new("ShaderNodeVertexColor")
colors.layer_name = "Color"
shader = nodes.get("Principled BSDF")
material.node_tree.links.new(colors.outputs["Color"], shader.inputs["Base Color"])
shader.inputs["Roughness"].default_value = 0.3
shader.inputs["Metallic"].default_value = 0.18
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 144
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.cycles.samples = 96
scene.cycles.use_denoising = True
scene.camera.location.z += 0.38
for obj in items:
    obj.data.materials.append(material)
    obj.hide_render = True
for obj in items:
    obj.hide_render = False
    scene.camera.data.ortho_scale = max(1.6, obj.dimensions.x * 1.14)
    scene.render.filepath = str(out / "shop" / (obj.name + ".png"))
    bpy.ops.render.render(write_still=True)
    obj.hide_render = True

"""Tesla's reusable cooling and power components, in metres (Blender Z up).
blender -b --factory-startup --python-exit-code 1 -P art/copper.py
Requires gltfpack 1.3. See DEVELOPMENT.md for the export contract.
"""

from math import cos, pi, sin, tau
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
copper, gold = "de6934", "ffbd66"
ink, iron, alloy, pearl = "18223a", "405375", "a4adc0", "ffe3b5"
teal, mint, fascia = "218a89", "38ffdc", "9cceb3"
material = bpy.data.materials.new("Copper Works")
nodes = material.node_tree.nodes
paint = nodes.new("ShaderNodeVertexColor")
paint.layer_name = "Enamel"
paint.location = (-460, 300)
bsdf = nodes.get("Principled BSDF")
material.node_tree.links.new(paint.outputs["Color"], bsdf.inputs["Base Color"])
bsdf.inputs["Metallic"].default_value = 0.38
points, faces, colors, smooth = [], [], [], []


def emit(p, color):
    # Slightly darken the foot of a rack, deep inside the board.
    v = 0.47 + 0.53 * min(1, max(0, p[2] / 18))
    colors.extend([*(v * (c / 255) ** 2.2 for c in bytes.fromhex(color)), 1.0])
    points.append(p)


def store(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.materials.append(material)
    data = mesh.color_attributes.new(name="Enamel", type="BYTE_COLOR", domain="POINT")
    data.data.foreach_set("color", colors)
    for i in smooth:
        mesh.polygons[i].use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    points.clear()
    faces.clear()
    colors.clear()
    smooth.clear()
    return obj


def loft(rows, color, polished=False):
    """Connect counter-clockwise profile rings. Sharp end caps on turned parts."""
    count = len(rows[0])
    start = len(points)
    for i, row in enumerate(rows):
        for p in row:
            emit(p, color)
        if i:
            for j in range(count):
                a = start + (i - 1) * count + j
                b = start + (i - 1) * count + (j + 1) % count
                if polished:
                    smooth.append(len(faces))
                faces.append((a, b, b + count, a + count))
    faces.extend(
        [
            tuple(reversed(range(start, start + count))),
            tuple(range(len(points) - count, len(points))),
        ]
    )


def slab(x, y, z, w, d, h, color, cut=0.0, roll=0.0):
    def ring(a, b, height):
        c = min(cut, a * 0.8, b * 0.8)
        xy = [(-a, -b), (a, -b), (a, b), (-a, b)]
        if c:
            xy = [
                (-a + c, -b),
                (a - c, -b),
                (a, -b + c),
                (a, b - c),
                (a - c, b),
                (-a + c, b),
                (-a, b - c),
                (-a, -b + c),
            ]
        return [(x + u, y + v, z + height) for u, v in xy]

    a, b, k = w / 2, d / 2, h / 2
    rings = [ring(a, b, -k + roll), ring(a, b, k - roll)]
    if roll:
        rings = [ring(a - roll, b - roll, -k), *rings, ring(a - roll, b - roll, k)]
    loft(rings, color)


def pipe(path, radius, color, n=12):
    pts = list(map(Vector, path))
    normal = Vector((0, 1, 0))
    rings = []
    for i, p in enumerate(pts):
        tangent = (pts[min(len(pts) - 1, i + 1)] - pts[max(i - 1, 0)]).normalized()
        across = tangent.cross(normal).normalized()
        normal = across.cross(tangent).normalized()
        rings.append(
            [
                p + radius * (normal * cos(tau * j / n) + across * sin(tau * j / n))
                for j in range(n)
            ]
        )
    loft(rings, color, True)


def lathe(x, y, profile, color, n=24):
    loft(
        [
            [(x + r * cos(tau * i / n), y + r * sin(tau * i / n), z) for i in range(n)]
            for z, r in profile
        ],
        color,
        True,
    )


def cooler():
    # A heat sink with three bent, flattened vapour return tubes.
    slab(0, 0, 10, 8, 7.6, 20, ink, 0.65, 0.16)
    for i in range(10):
        slab(0, 0, 1 + i * 1.78, 8.48, 8, 0.35, iron, 0.67)
    for side in (-1, 1):
        for k in range(3):
            slab(4 * side, -2 + k * 2, 10, 0.48, 0.86, 20, copper, 0.095)
        slab(3.2 * side, -3.84, 9, 0.48, 0.36, 18, pearl, 0.1)
        slab(3.2 * side, -4.04, 10, 0.19, 0.09, 14, teal)
    slab(0, -3.84, 9, 4.87, 0.4, 16, teal, 0.16)
    for j in range(6):
        slab(0, -4.08, 3 + j * 2.35, 4.42, 0.19, 1.96, ink, 0.06)
        for k in range(5):
            slab(-1.68 + k * 0.84, -4.24, 2.1 + j * 2.35, 0.32, 0.21, 0.23, gold)
    slab(0, 0, 18.3, 9.3, 8.7, 1.36, pearl, 0.6, 0.16)
    slab(0, 0, 19.24, 9.1, 8.56, 0.54, copper, 0.55, 0.09)
    slab(0, 0, 19.65, 8.7, 8.1, 0.2, mint, 0.45)
    slab(0, 0, 23.1, 7.3, 7.1, 6.6, ink, 0.41)
    for i in range(9):
        slab(
            0,
            0,
            20.33 + i * 0.71,
            9.44,
            8.65,
            0.32,
            copper if i % 3 == 0 else alloy,
            0.52,
            0.06,
        )
    slab(0, 0, 26.61, 8.84, 8.15, 0.85, teal, 0.6, 0.12)
    slab(0, 0, 27, 8.22, 7.65, 0.36, fascia, 0.56)
    for i in range(3):
        y = (i - 1) * 2.1
        z = 29.5 + 0.62 * i
        path = [(-3, y, 26)]
        for sign in (-1, 1):
            for j in range(7):
                angle = pi - (sign + 1) * pi / 4 - j * pi / 12
                path.append((sign * 1.5 + 1.5 * cos(angle), y, z + 1.5 * sin(angle)))
            lathe(sign * 3, y, [(27.1, 0.8), (27.5, 0.8), (27.72, 0.62)], iron, 12)
        pipe(path + [(3, y, 26)], 0.53, copper)
        slab(0, y, z + 1.5, 0.52, 1.23, 1.27, gold, 0.17, 0.12)
    return store("HeatSink")


def capacitor():
    # An electrolytic can, exposed aluminium score lines and polarity band.
    slab(0, 0, 2, 6.8, 6.8, 4, iron, 0.82, 0.16)
    slab(0, 0, 4.08, 6.64, 6.64, 0.36, gold, 1)
    lathe(
        0,
        0,
        [(4.26, 2.95), (4.6, 3.15), (5, 3.15), (5.2, 3), (18, 3), (18.3, 2.82)],
        teal,
        32,
    )
    for i in range(8):
        a = tau * i / 8
        pipe(
            [(3 * cos(a), 3 * sin(a), 5), (3 * cos(a), 3 * sin(a), 17.3)],
            0.106,
            fascia,
            6,
        )
    for k in range(5):
        slab(0, -3, 6.4 + k * 2, 1.28, 0.19, 0.37, pearl, 0.05)
    for z, col in [
        (5, copper),
        (5.7, ink),
        (15.75, ink),
        (16.4, mint),
        (17.36, gold),
        (18, pearl),
    ]:
        lathe(
            0,
            0,
            [(z - 0.24, 3), (z - 0.13, 3.15), (z + 0.17, 3.15), (z + 0.25, 2.97)],
            col,
        )
    lathe(0, 0, [(18.24, 2.8), (18.36, 2.8), (18.37, 2.42)], alloy, 32)
    for i in range(3):
        a = i * tau / 3
        pipe([(0, 0, 18.37), (2.27 * cos(a), 2.27 * sin(a), 18.37)], 0.07, iron, 6)
    return store("Capacitor")


def relay():
    # Stepped ceramic towers over open lanes of a stacked memory package.
    slab(0, 0, 16, 7, 7, 32, iron, 0.96, 0.24)
    for sign in (-1, 1):
        slab(sign * 3, 0, 14, 1.95, 6.88, 28, pearl, 0.48, 0.23)
        slab(sign * 3, -3.44, 13, 0.83, 0.33, 26, copper, 0.12)
        slab(sign * 3, -3.62, 16, 0.22, 0.07, 17, gold)
        for i in range(4):
            slab(sign * 3.96, -2 + i * 1.27, 14, 0.18, 0.5, 26, teal)
    for i in range(8):
        z = 3.82 + i * 3.2
        slab(0, -3.57, z, 4.43, 0.5, 2.74, ink, 0.13)
        slab(0, -3.89, z - 1.02, 4.74, 0.56, 0.45, copper, 0.21, 0.09)
        for j in range(4):
            slab(
                -1.46 + j * 0.96,
                -3.88,
                z + 0.35,
                0.61,
                0.21,
                1.26,
                mint if (i + j * 3) % 7 == 0 else teal,
            )
    for i in range(3):
        w = 8.5 - i * 1.6
        z = 28 + i * 3
        slab(0, 0, z, w, w, 0.6, copper, 0.61, 0.12)
        slab(0, 0, z + 0.45, w - 0.37, w - 0.37, 0.32, mint, 0.71)
        slab(0, 0, z + 1.8, w - 0.21, w - 0.18, 2.38, pearl, 0.83, 0.15)
        for j in range(-2, 3):
            slab(j * 0.62, -w / 2, z + 1.7, 0.32, 0.37, 2, iron)
    slab(0, 0, 37.25, 4.41, 4.41, 0.63, teal, 0.54, 0.12)
    for j in (-1, 0, 1):
        h = 6 - abs(j) * 3
        lathe(
            j * 1.3, 0, [(37, 0.52), (39, 0.52), (39, 0.21), (38 + h, 0.21)], copper, 10
        )
        lathe(j * 1.3, 0, [(38 + h, 0.27), (38.6 + h, 0.27)], gold, 10)
    return store("Relay")


parts = [cooler(), capacitor(), relay()]
with TemporaryDirectory() as temp:
    src = str(Path(temp) / "works.glb")
    bpy.ops.export_scene.gltf(
        filepath=src,
        export_format="GLB",
        export_vertex_color="ACTIVE",
        export_texcoords=False,
        export_cameras=False,
    )
    run(
        [
            "gltfpack",
            "-i",
            src,
            "-o",
            str(root / "public/copper.glb"),
            "-kn",
            "-cc",
            "-ce",
            "ext",
            "-vp",
            "15",
        ],
        check=True,
    )

# Separate the editable pieces on the presentation floor after export.
for i, part in enumerate(parts):
    part.location.x = (i - 1) * 13
bpy.ops.object.light_add(type="SUN", rotation=(0.65, -0.55, -0.58))
bpy.context.object.data.energy = 3
scene.world = bpy.data.worlds.new("Daylight")
scene.world.color = (0.32, 0.37, 0.45)
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.overlay.show_overlays = False
        view.shading.color_type = "VERTEX"
        view.region_3d.view_distance = 56
        view.region_3d.view_location = (0, 0, 19)
        view.region_3d.view_rotation = Vector((0.45, 1, -0.38)).to_track_quat("-Z", "Y")
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root / "art/Copper.blend"), compress=True)

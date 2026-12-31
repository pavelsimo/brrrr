"""Painted hard-surface parts shared by the Blender course generators."""

from math import cos, sin, tau
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
material = bpy.data.materials.new("Enamel")
nodes = material.node_tree.nodes
paint = nodes.new("ShaderNodeVertexColor")
paint.layer_name = "Enamel"
paint.location = (-460, 300)
bsdf = nodes.get("Principled BSDF")
material.node_tree.links.new(paint.outputs["Color"], bsdf.inputs["Base Color"])
bsdf.inputs["Metallic"].default_value = 0.38
points, faces, colors, smooth = [], [], [], []


foot_light = 1.0


def emit(p, color):
    # Slightly darken the foot of a rack, deep inside the board.
    v = foot_light + (1 - foot_light) * min(1, max(0, p[2] / 18))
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
        if abs(tangent.dot(normal)) > 0.999:
            normal = tangent.orthogonal().normalized()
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


def export(name, parts, separation, distance, height):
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
                str(root / "public" / (name.lower() + ".glb")),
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
        part.location.x = (i - (len(parts) - 1) / 2) * separation
    bpy.ops.object.light_add(type="SUN", rotation=(0.65, -0.55, -0.58))
    bpy.context.object.data.energy = 3
    scene.world = bpy.data.worlds.new("Daylight")
    scene.world.color = (0.32, 0.37, 0.45)
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.overlay.show_overlays = False
            view.shading.color_type = "VERTEX"
            view.region_3d.view_distance = distance
            view.region_3d.view_location = (0, 0, height)
            view.region_3d.view_rotation = Vector((0.45, 1, -0.38)).to_track_quat(
                "-Z", "Y"
            )
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(
        filepath=str(root / "art" / (name + ".blend")), compress=True
    )

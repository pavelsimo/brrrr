"""Rebuild Warp-Split.blend and public/warp-split.glb with Blender 5.3.

blender -b --factory-startup --python-exit-code 1 -P art/warp-split.py
The two guides face +Y here, which exports as -Z. The deck is at height 0.
"""

from math import cos, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

art = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
objects = scene.collection.objects


def srgb(rgb):
    return tuple(i / 255 for i in bytes.fromhex(rgb)) + (1,)


class Finish:
    """One vertex-painted batch per surface finish, one draw per batch."""

    def __init__(self, label, name, metallic, rough, glow=None):
        self.label = label
        self.vertices, self.faces, self.paint = {}, [], []
        self.material = mat = bpy.data.materials.new(name)
        mat.use_backface_culling = True
        shader = mat.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Metallic"].default_value = metallic
        shader.inputs["Roughness"].default_value = rough
        color = mat.node_tree.nodes.new("ShaderNodeVertexColor")
        color.layer_name = "Finish"
        color.location = (-500, 300)
        mat.node_tree.links.new(color.outputs["Color"], shader.inputs["Base Color"])
        if glow:
            shader.inputs["Emission Color"].default_value = (*glow, 1)
            shader.inputs["Emission Strength"].default_value = 1

    def face(self, points, rgb):
        self.faces.append(
            [self.vertices.setdefault(p, len(self.vertices)) for p in points]
        )
        self.paint.append([srgb(rgb(p) if callable(rgb) else rgb) for p in points])

    def build(self):
        mesh = bpy.data.meshes.new(self.label)
        mesh.from_pydata(list(self.vertices), [], self.faces)
        colors = mesh.color_attributes.new(
            name="Finish", type="BYTE_COLOR", domain="CORNER"
        )
        for face, color in zip(mesh.polygons, self.paint):
            for i, rgba in zip(face.loop_indices, color):
                colors.data[i].color_srgb = rgba
        mesh.materials.append(self.material)
        obj = bpy.data.objects.new(self.label, mesh)
        objects.link(obj)
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj


shell = Finish("Split chassis", "WarpEnamel", 0.26, 0.43)
metal = Finish("Anodized rails", "WarpMetal", 0.72, 0.28)
gold = Finish("Port guide", "WarpGold", 0.08, 0.24, (1, 0.385, 0.027))
mint = Finish("Starboard guide", "WarpMint", 0.08, 0.24, (0.028, 0.96, 0.72))
black, ink, blue, lip = "070b18", "101930", "223253", "465e84"
steel, silver = "657599", "d9e8ff"


def outline(points):
    ring = [Vector(p) for p in points]
    if sum(ring[i - 1].cross(p) for i, p in enumerate(ring)) < 0:
        ring.reverse()
    return ring


def inset(ring, d):
    normals = []
    for i, p in enumerate(ring):
        dx, dy = (p - ring[i - 1]).normalized()
        normals.append(Vector((-dy, dx)))
    normals.append(normals[0])
    return [
        p + (a + b) * (d / (1 + a.dot(b)))
        for p, a, b in zip(ring, normals, normals[1:])
    ]


def profile(points, base, steps, cap):
    """Sweep a stepped bevel cross section around a plan view polygon."""
    ring = outline(points)
    row = [(*p, base) for p in ring]
    for distance, height, finish, color in steps:
        next_row = [(*p, height) for p in inset(ring, distance)]
        for i in range(len(ring)):
            finish.face([row[i - 1], row[i], next_row[i], next_row[i - 1]], color)
        row = next_row
    cap[0].face(row, cap[1])


def panel(points, z, finish, color):
    finish.face([(*p, z) for p in outline(points)], color)


def octagon(x, y, radius):
    return [
        (x + radius * cos(a * tau / 8), y + radius * sin(a * tau / 8)) for a in range(8)
    ]


# The bright cut edge follows the shoulders and wraps around the nose.
half = [
    (1.26, -2.2),
    (1.51, -2.1),
    (1.9, -1.67),
    (1.9, -0.46),
    (1.83, -0.3),
    (1.83, 0.48),
    (1.9, 0.64),
    (1.9, 1.73),
    (1.43, 2.2),
    (0.43, 2.2),
    (0.30, 2.09),
]
body = half + [(-x, y) for x, y in reversed(half)]
shell.face([(x, y, 0) for x, y in reversed(body)], black)
profile(
    body,
    0,
    [
        (0, 0.044, shell, ink),
        (0.048, 0.080, metal, steel),
        (0.062, 0.083, metal, silver),
        (0.10, 0.083, metal, lip),
        (0.113, 0.073, shell, black),
    ],
    (shell, black),
)
field = [
    (1.04, -2.04),
    (1.56, -1.51),
    (1.56, 1.71),
    (1.35, 1.92),
    (0.38, 1.92),
    (0.25, 1.82),
]
profile(
    field + [(-x, y) for x, y in reversed(field)],
    0.073,
    [
        (0.036, 0.106, shell, lip),
        (0.053, 0.11, shell, blue),
    ],
    (shell, ink),
)


def guide_assembly(side, lamp, anodized, bright, lens, tail, tip):
    def mirrored(points):
        return [(x * side, y) for x, y in points]

    def stripe(points, height, finish, color):
        panel(mirrored(points), height, finish, color)

    # A single broad luminous inlay runs continuously through each bend.
    guide = mirrored(
        [
            (0.040, -1.83),
            (0.356, -1.67),
            (0.356, -0.75),
            (1.137, 0.418),
            (1.464, 0.035),
            (1.396, 1.739),
            (0.105, 0.678),
            (0.774, 0.685),
            (0.040, -0.568),
        ]
    )

    def prism(p):
        # Cores deepen in color toward the tail of each guide.
        if p[1] > 1.5:
            return tip
        if p[1] > 0:
            return lens
        return tail

    profile(
        guide,
        0.11,
        [
            (0.014, 0.122, metal, anodized),
            (0.041, 0.147, metal, bright),
            (0.060, 0.159, lamp, bright),
        ],
        (lamp, prism),
    )

    # Paired grooves follow the inner edges of the arrowheads.
    stripe(
        [(0.045, 0.914), (1.10, 1.77), (0.965, 1.77), (0.045, 1.025)],
        0.113,
        shell,
        blue,
    )
    stripe(
        [(0.045, 1.116), (0.841, 1.77), (0.757, 1.77), (0.045, 1.185)],
        0.113,
        metal,
        lip,
    )

    # Twin machined rails. The thin continuous light is interrupted by the
    # paired collars at the waist of the frame.
    for sign in (-1, 1):
        rail = [
            (1.58, 0.29),
            (1.687, 0.39),
            (1.778, 0.69),
            (1.778, 1.624),
            (1.49, 1.92),
            (1.362, 1.92),
            (1.58, 1.672),
        ]
        profile(
            mirrored([(x, sign * y) for x, y in rail]),
            0.073,
            [
                (0.028, 0.136, metal, steel),
                (0.039, 0.146, metal, silver),
            ],
            (metal, blue),
        )
        stripe(
            [
                (x, sign * y)
                for x, y in [(1.63, 0.63), (1.729, 0.8), (1.729, 1.6), (1.63, 1.697)]
            ],
            0.15,
            lamp,
            lens,
        )
    profile(
        mirrored([(1.58, -0.269), (1.707, -0.37), (1.707, 0.367), (1.58, 0.266)]),
        0.073,
        [(0.019, 0.13, metal, lip)],
        (metal, anodized),
    )
    for j in range(3):
        y = 0.179 * (j - 1)
        stripe(
            [
                (1.603, y - 0.074),
                (1.684, y - 0.028),
                (1.684, y + 0.074),
                (1.603, y + 0.028),
            ],
            0.134,
            lamp,
            lens,
        )

    # Two graphite cheek plates sit in the negative space under the fork.
    cheek = mirrored(
        [
            (0.50, -1.672),
            (0.763, -1.83),
            (1.035, -1.83),
            (1.467, -1.406),
            (1.467, -0.19),
            (1.31, -0.071),
            (1.085, -0.071),
            (0.50, -0.945),
        ]
    )
    profile(
        cheek,
        0.11,
        [(0.028, 0.133, metal, lip), (0.055, 0.142, shell, blue)],
        (shell, "1d2b46"),
    )
    for j in range(3):
        y = -1.388 + 0.267 * j
        x = 0.666 + 0.177 * j
        stripe(
            [(x, y), (1.357, y), (1.357, y + 0.142), (x + 0.093, y + 0.142)],
            0.145,
            shell,
            black,
        )
        stripe(
            [(x, y), (1.357, y), (1.357, y + 0.029), (x + 0.019, y + 0.029)],
            0.147,
            metal,
            steel,
        )
        stripe(
            [(x, y), (x + 0.078, y), (x + 0.172, y + 0.142), (x + 0.093, y + 0.142)],
            0.149,
            metal,
            bright,
        )
    for x, y in [(0.844, -1.629), (1.297, -0.313)]:
        panel(octagon(side * x, y, 0.091), 0.145, shell, black)
        profile(
            octagon(side * x, y, 0.064),
            0.145,
            [
                (0.012, 0.156, metal, silver),
                (0.028, 0.156, metal, steel),
                (0.034, 0.149, metal, lip),
            ],
            (shell, ink),
        )

    # Wide threshold lights are visible from the low chase camera.
    stripe(
        [(0.13, -1.958), (0.569, -1.958), (0.449, -1.846), (0.339, -1.846)],
        0.115,
        lamp,
        lens,
    )
    stripe(
        [(0.514, 1.985), (1.277, 1.985), (1.362, 2.066), (0.594, 2.066)],
        0.078,
        lamp,
        lens,
    )

    # The approach lights follow the angled bevel on the entry skirt.
    for i in range(3):
        x = 0.12 + i * 0.371
        strip = [
            (x, -2.196, 0.053),
            (x + 0.315, -2.196, 0.053),
            (x + 0.286, -2.161, 0.080),
            (x + 0.029, -2.161, 0.080),
        ]
        lamp.face([(side * a, y, z) for a, y, z in strip[::side]], lens)


guide_assembly(-1, gold, "aa441d", "ffaf3a", "ffc056", "ef7b19", "fff8bf")
guide_assembly(1, mint, "096973", "32faca", "4dffdc", "0bac95", "bcfffb")
for batch in (shell, metal, gold, mint):
    batch.build()

bpy.ops.export_scene.gltf(
    filepath=str(art.parent / "public" / "warp-split.glb"),
    export_format="GLB",
    use_selection=True,
    export_vertex_color="ACTIVE",
)


# Only the modeling scene includes the studio lights and camera.
def studio(data, pos):
    obj = bpy.data.objects.new(data.name, data)
    objects.link(obj)
    obj.location = pos
    obj.rotation_euler = (-obj.location).to_track_quat("-Z", "Y").to_euler()
    return obj


for name, pos, color, power in [
    ("Softbox", (-3, -4, 6), (0.77, 0.86, 1), 510),
    ("Sunset", (-4, 3, 3), (1, 0.49, 0.21), 330),
    ("Sky", (4, 2, 4), (0.29, 0.68, 1), 420),
]:
    lamp = bpy.data.lights.new(name, "AREA")
    lamp.size = 4
    lamp.energy = power
    lamp.color = color
    studio(lamp, pos)

scene.world = bpy.data.worlds.new("Twilight")
scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (
    0.021,
    0.032,
    0.069,
    1,
)
scene.camera = studio(bpy.data.cameras.new("Approach"), (0, -6.5, 7.7))
scene.camera.data.lens = 60
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.render.resolution_x = 1000
scene.render.resolution_y = 900
scene.view_settings.view_transform = "Standard"
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.region_3d.view_perspective = "CAMERA"
        view.overlay.show_overlays = False
        view.shading.color_type = "VERTEX"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(art / "Warp-Split.blend"), compress=True)

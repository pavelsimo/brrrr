"""Blender 5.3. Run blender -b --python-exit-code 1 -P art/mirage.py from the repo root.
The timeline stages all three forms. Each runtime pivot is one vertex-painted mesh.
"""

import subprocess
from math import cos, pi, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory

import bmesh
import bpy
from mathutils import Matrix, Vector

out = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
objects = scene.collection.objects
parts = {}


# Geometry is laid out in camera coordinates (right, up, toward the camera).
def point(x, y, z):
    return Vector((x, -z, y))


def start():
    global bm, ink
    bm = bmesh.new()
    ink = bm.loops.layers.color.new("Color")


def finish(name):
    data = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    data.color_attributes.active_color_index = 0
    obj = bpy.data.objects.new(name, data)
    objects.link(obj)
    parts[name] = obj
    return obj


def paint(faces, col):
    for f in faces:
        for loop in f.loops:
            loop[ink] = (*col, 1)


def solid(col, p, dim, angle=0, n=0, bevel=0):
    if n:
        vs = bmesh.ops.create_cone(
            bm, cap_ends=True, segments=n, radius1=0.5, radius2=0.5, depth=1
        )["verts"]
    else:
        vs = bmesh.ops.create_cube(bm, size=1)["verts"]
    bmesh.ops.scale(bm, vec=(dim[0], dim[2], dim[1]), verts=vs)
    if bevel:
        r = bmesh.ops.bevel(
            bm,
            geom=list({e for v in vs for e in v.link_edges}),
            offset=bevel,
            segments=2,
            affect="EDGES",
        )
        vs = list({v for f in r["faces"] for v in f.verts})
    bmesh.ops.rotate(bm, matrix=Matrix.Rotation(-angle, 3, "Y"), verts=vs)
    bmesh.ops.translate(bm, vec=point(*p), verts=vs)
    paint({f for v in vs for f in v.link_faces}, col)


def polygon(col, coords, z, depth):
    rings = [[bm.verts.new(point(x, y, d)) for x, y in coords] for d in (z, z - depth)]
    faces = [bm.faces.new(row) for row in rings]
    a, b = rings
    faces += [bm.faces.new([a[i - 1], a[i], b[i], b[i - 1]]) for i in range(len(a))]
    paint(faces, col)


def ring(col, r, width, z, depth=0.12, n=112):
    for i in range(n):

        def p(j, d):
            a = tau * j / n
            return (cos(a) * (r + d), sin(a) * (r + d))

        polygon(col, [p(i, 0), p(i + 1, 0), p(i + 1, width), p(i, width)], z, depth)


def shard(cols, x, y, z, length, w, angle):
    def v(dx, dy, d):
        return bm.verts.new(
            point(
                x + dx * cos(angle) - dy * sin(angle),
                y + dx * sin(angle) + dy * cos(angle),
                z + d,
            )
        )

    tip = v(length, 0, 0)
    base = v(0, 0, 0)
    row = [
        v(length * 0.36, w * cos(i * tau / 6), w * 0.73 * sin(i * tau / 6))
        for i in range(6)
    ]
    for i, m in enumerate(cols):
        paint(
            [
                bm.faces.new([base, row[i - 1], row[i]]),
                bm.faces.new([tip, row[i], row[i - 1]]),
            ],
            m,
        )


black = (0.009, 0.013, 0.036)
steel = (0.046, 0.058, 0.119)
brass = (0.37, 0.112, 0.055)
red = (1, 0.008, 0.035)
wine = (0.23, 0.004, 0.024)
pink = (1, 0.21, 0.23)
ice = (0.14, 0.91, 1)
bone = (0.65, 0.72, 0.84)
gold = (1, 0.52, 0.11)
fire = (1, 0.09, 0.005)
plum = (0.18, 0.024, 0.39)
blue = (0.035, 0.13, 0.55)
# The rotary lock and its two independent toothed races.
start()
solid(black, (0, 3, -2.4), (62, 41, 1))
for side in [-1, 1]:
    solid(black, (side * 23, 3, 14), (1, 41, 35))
    for k in range(11):
        solid(steel, (side * 22.2, 3, k * 3), (0.8, 35, 1.3))
        solid(red if k % 3 == 0 else wine, (side * 21.73, 3, k * 3), (0.16, 35, 0.07))
    for j in range(9):
        x = side * (11 + j * 1.35)
        solid(steel, (x, 3, -1), (1, 30, 1.2), side * 0.17)
        solid(wine, (x, 3, -0.36), (0.055, 30, 0.1), side * 0.17)
    for k in range(4):
        solid(pink, (side * (6 + k * 0.6), 9.2, 0), (0.28, 1.5, 0.4), side * 0.29)
for r, w, z, m in [
    (3.9, 0.12, 0.1, red),
    (4.15, 0.42, 0, steel),
    (5, 0.12, 0.3, red),
    (5.27, 0.065, 0.28, pink),
    (5.7, 0.32, 0.1, brass),
    (6.8, 0.07, 0.27, wine),
    (7.5, 0.19, 0.3, steel),
    (8.3, 0.09, 0.4, red),
    (8.55, 0.055, 0.32, pink),
    (10.7, 0.09, 0.3, wine),
]:
    ring(m, r, w, z)
finish("Vault")
for name, n, r in [("Inner", 48, 4.35), ("Outer", 60, 7.3)]:
    start()
    for i in range(n):
        a = tau * i / n
        for offset, w, h, z, col in [
            (0, 1.1, 0.31, 0.15, steel if i % 4 else brass),
            (0.44, 0.16, 0.28, 0.39, wine if i % 3 else red),
            (-0.58, 0.075, 0.09, 0.38, pink),
        ]:
            solid(
                col,
                ((r + offset) * cos(a), (r + offset) * sin(a), z),
                (w, h, 0.21),
                a + 0.24,
            )
    finish(name)
# One reusable prisoner, cell and shutter assembly.
start()
for s in [-1, 1]:
    for r, h, y, m in [
        (1.13, 0.23, 1.45, black),
        (1.05, 0.12, 1.61, steel),
        (0.95, 0.05, 1.69, red),
        (0.84, 0.055, 1.31, pink),
    ]:
        solid(m, (0, y * s, 0), (2 * r, h, 2 * r), n=20)
    for i in range(12):
        a = tau * i / 12
        solid(brass, (1.09 * sin(a), s * 1.44, 1.09 * cos(a)), (0.17, 0.18, 0.17))
solid(steel, (0, 0, -1.03), (0.24, 3.8, 0.24))
finish("Cell")
start()
for i in range(8):
    a = tau * (i + 0.5) / 8
    solid(red, (1.04 * sin(a), 0, 1.04 * cos(a)), (0.045, 2.78, 0.045))
finish("Bars")
start()
solid(bone, (0, 0, 0), (1.48, 1.07, 1.02), bevel=0.22)
solid(black, (0, 0, 0.395), (1.29, 0.89, 0.41), bevel=0.17)
for s in [-1, 1]:
    solid(ice, (s * 0.245, 0.01, 0.61), (0.12, 0.38, 0.04))
    solid(steel, (s * 0.745, 0, 0), (0.2, 0.52, 0.56), bevel=0.08)
    solid(ice, (s * 0.85, 0, 0), (0.06, 0.27, 0.25))
solid(steel, (0, 0.62, 0), (0.05, 0.4, 0.05))
solid(ice, (0, 0.84, 0), (0.16, 0.16, 0.16), bevel=0.05)
solid(black, (0, -0.55, 0), (0.83, 0.23, 0.83), n=14)
solid(ice, (0, -0.69, 0), (0.72, 0.07, 0.72), n=14)
finish("Thread")
# Reflections. A pair of floating masks with split brows and a blue diadem.
start()
outline = [(-2, 1.32), (0, 1.01), (2, 1.32), (1.52, -0.65), (0, -1.86), (-1.52, -0.65)]
for scale, z, m in [(1.16, -0.1, blue), (1.08, 0.24, ice), (1.01, 0.36, black)]:
    polygon(m, [(x * scale, y * scale) for x, y in outline], z, 0.52)
for s in [-1, 1]:
    polygon(
        ice,
        [
            (s * x, y)
            for x, y in [
                (0.21, 0.17),
                (1.58, 0.66),
                (1.14, -0.38),
                (0.65, -0.65),
                (0.27, -0.32),
            ]
        ],
        0.48,
        0.13,
    )
    polygon(
        black,
        [
            (s * x, y)
            for x, y in [(0.74, 0.26), (0.94, -0.04), (0.74, -0.39), (0.54, -0.04)]
        ],
        0.52,
        0.1,
    )
    polygon(
        plum,
        [
            (s * x, y)
            for x, y in [
                (0.08, 0.33),
                (0.27, 0.75),
                (1.63, 1.21),
                (2.14, 2.52),
                (2.05, 0.94),
            ]
        ],
        0.55,
        0.35,
    )
    shard(
        [plum, blue, ice, blue, black, blue],
        1.29 * s,
        -0.6,
        0.02,
        2.85,
        0.49,
        0.79 if s > 0 else pi - 0.79,
    )
shard([blue, ice, plum, blue, black, blue], 0, 0.44, 0.47, 2.24, 0.65, pi / 2)
finish("Reflection")
# Eclipse. Paired, articulated banks of solar blades and a serrated crown.
start()
for i in range(7):
    a = 0.98 - i * 0.313
    length = [5.7, 6.45, 6.8, 6.45, 5.5, 4.4, 3.4][i]
    x, y = 1.05 * cos(a), 1.81 * sin(a)
    shard([wine, red, brass, gold, black, brass], x, y, -0.55, length, 0.91, a)
    shard(
        [brass, fire, gold, fire, brass, wine],
        x + 0.27,
        y,
        0.08,
        length * 0.94,
        0.39,
        a,
    )
    shard(
        [fire, gold, pink, gold, red, wine], x + 0.66, y, 0.43, length * 0.49, 0.14, a
    )
finish("Pinion")
start()
for i in range(19):
    a = tau * i / 19 + pi / 2
    shard(
        [wine, gold, fire, brass, wine, black],
        2.42 * cos(a),
        2.42 * sin(a),
        0,
        2.5 if i % 2 == 0 else 1.87,
        0.36,
        a,
    )
ring(gold, 2.7, 0.085, 0.38)
ring(fire, 3.22, 0.06, 0.37)
finish("Corona")
# Export the reusable parts before staging the three poses.
with TemporaryDirectory() as tmp:
    path = str(Path(tmp) / "vault.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=True,
    )
    subprocess.run(
        [
            "npx",
            "--yes",
            "@gltf-transform/cli@4.5.1",
            "meshopt",
            path,
            str(out.parent / "public/mirage.glb"),
            "--quantize-position",
            "16",
        ],
        check=True,
    )

# Editable look development and transform timing. Append the trailer's hero rig.
with bpy.data.libraries.load(str(out / "Guardians.blend")) as (src, dst):
    dst.objects = [n for n in src.objects if n.startswith("ada")]
for obj in dst.objects:
    objects.link(obj)
boss = bpy.data.objects["ada"]
boss.location = point(0, 5.6, -8.5)
boss.scale = (1.34,) * 3
lens = bpy.data.materials.new("Bloodstone")
lens.diffuse_color = (*red, 1)
lens.use_nodes = True
glass = lens.node_tree.nodes.get("Principled BSDF").inputs
glass["Base Color"].default_value = (0.11, 0, 0.005, 1)
glass["Emission Color"].default_value = (1, 0, 0.025, 1)
glass["Emission Strength"].default_value = 2.3
for pupil in bpy.data.objects["adaHead"].children:
    if "Prism eye" in pupil.name:
        pupil.data.materials[0] = lens

# The game shades the playable deck procedurally. Model it here for blocking.
start()
solid(black, (0, -0.23, 0), (46, 0.4, 42))
for side in [-1, 1]:
    for j in range(4):
        x = side * (4.4 + j * 4.2)
        solid(brass, (x, 0, 0), (0.26, 0.06, 40))
        solid(red, (x, 0.04, 0), (0.08, 0.03, 40))
        for k in range(38):
            solid(
                pink if k % 4 == 0 else wine,
                (x + side * 0.35, 0.04, k - 19),
                (0.28, 0.03, 0.43),
            )
for j in range(13):
    solid(steel, (0, 0, j * 3 - 18), (42, 0.03, 0.06))
finish("Runway")
start()
ring(red, 1, 0.045, 0.02, 0.055)
ring(pink, 1.05, 0.013, 0.02, 0.055)
finish("Pulse")
start()
shard([gold, pink, gold, fire, gold, fire], 0, 0, 0, 1.85, 0.68, pi / 2)
finish("Target")
mat = bpy.data.materials.new("Vault enamel")
mat.use_nodes = True
nodes = mat.node_tree.nodes
bs = nodes.get("Principled BSDF").inputs
rgb = nodes.new("ShaderNodeVertexColor")
rgb.layer_name = "Color"
mat.node_tree.links.new(rgb.outputs[0], bs["Base Color"])
mat.node_tree.links.new(rgb.outputs[0], bs["Emission Color"])
bs["Emission Strength"].default_value = 0.55
bs["Metallic"].default_value = 0.5
for obj in parts.values():
    obj.data.materials.append(mat)


def place(name, loc, copy=False):
    obj = parts[name]
    if copy:
        obj = obj.copy()
        obj.animation_data_clear()
        objects.link(obj)
    obj.location = point(*loc)
    return obj


def pose(obj, scale, keys):
    for frame, u in keys:
        obj.scale = Vector(scale) * max(0.0001, u)
        obj.keyframe_insert(data_path="scale", frame=frame)


# Mark the Warden's high prism, alternating mirror shots, then twin shockwaves.
pose(place("Target", (-3, 1.4, 1)), (1,) * 3, [(1, 1), (82, 1), (96, 0)])
for i, (x, z, begin, end, r) in enumerate(
    [
        (0, 3, 22, 61, 2.4),
        (-4, 1, 112, 146, 2.6),
        (4, 1, 152, 186, 2.6),
        (0, -6, 226, 260, 17),
        (0, -6, 261, 295, 17),
    ]
):
    pulse = place("Pulse", (x, 0.18, z), i > 0)
    pulse.rotation_euler.x = pi / 2
    pose(
        pulse,
        (r, r, 1),
        [(begin - 1, 0), (begin, 0.05 if i >= 3 else 0.85), (end, 1), (end + 1, 0)],
    )
for name in ["Vault", "Inner", "Outer"]:
    gear = place(name, (0, 6.5, -17))
    if name != "Vault":
        for frame, angle in [(1, 0), (300, 1.8 if name == "Inner" else -1.2)]:
            gear.rotation_euler.y = angle
            gear.keyframe_insert(data_path="rotation_euler", frame=frame)
for s in [-1, 1]:
    for i in range(14):
        row, col = divmod(i, 4)
        col += int(row == 3)
        for name in ["Cell", "Bars", "Thread"]:
            o = place(
                name,
                (
                    s * (10.3 + col * 2.52 + row * 0.27),
                    2 + row * 3.65 + col * 0.28,
                    -11.4 + col * 1.19,
                ),
                s == 1 or i > 0,
            )
            o.rotation_euler.z = -s * 0.32
    mask = place("Reflection", (s * 7, 6, -8), s > 0)
    pose(mask, (1, 1, 1), [(1, 0), (90, 0), (120, 1), (182, 1), (209, 0)])
    wing = place("Pinion", (s * 2.3, 5.6, -10), s > 0)
    pose(wing, (s * 1.34, 1.34, 1.34), [(1, 0), (200, 0), (230, 1)])
pose(place("Corona", (0, 5.6, -11)), (1.34,) * 3, [(1, 0), (184, 0), (218, 1)])
for name, s in [("adaLeft", -1), ("adaRight", 1)]:
    wing = bpy.data.objects[name]
    for f, angle in [
        (1, 0.18),
        (90, -0.3),
        (120, 1.03),
        (178, 0.74),
        (224, -0.22),
        (295, 0.22),
    ]:
        wing.rotation_euler.y = s * angle
        wing.keyframe_insert(data_path="rotation_euler", frame=f)
for name, frame in [
    ("I   Warden", 1),
    ("II   Reflections", 105),
    ("III   Eclipse", 205),
]:
    scene.timeline_markers.new(name, frame=frame)


def studio(name, data, coords):
    obj = bpy.data.objects.new(name, data)
    objects.link(obj)
    obj.location = Vector(coords)
    obj.rotation_euler = (
        (Vector((0, 9, 5.6)) - obj.location).to_track_quat("-Z", "Y").to_euler()
    )
    return obj


for x, col in [(-8, (1, 0.19, 0.23)), (8, (0.16, 0.52, 1)), (0, (1, 0.75, 0.49))]:
    lamp = bpy.data.lights.new("Softbox", "AREA")
    lamp.energy = 2300
    lamp.size = 7
    lamp.color = col
    studio("Softbox", lamp, (x, 4 if x else -4, 12))
scene.camera = studio("Challenge", bpy.data.cameras.new("Challenge"), (0, -17, 3.3))
scene.camera.data.lens = 24
scene.render.fps = 30
scene.frame_end = 300
scene.frame_set(48)
scene.render.engine = "CYCLES"
scene.cycles.samples = 16
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.region_3d.view_perspective = "CAMERA"
        view.overlay.show_overlays = False
        view.shading.color_type = "VERTEX"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(out / "Mirage.blend"), compress=True)

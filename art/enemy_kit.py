"""Hard surface drawing tools for the city cast. Model in game coordinates (+Y up, +Z nose)."""

import gzip
from math import acos, atan2, cos, hypot, sin, tau
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
points, faces, slots, smooth = [], [], [], []
materials = {}
layout = []
sides = (-1, 1)
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
ink = "Visor_091128"
iron = "Graphite_364361"
steel = "Titanium_B6D6F1"
gold = "Gilt_FFAB33"
cu = "Gilt_E97437"
white = "Enamel_FFF1D4"
red = "Enamel_F3263A"
yellow = "Enamel_FFA408"
teal = "Enamel_00B8AD"
blue = "Enamel_135BD2"
green = "Enamel_05855D"
pink = "Enamel_E82175"
purple = "Enamel_8431D8"
ice = "Crystal_6DD9FF"
rose = "Crystal_F7A1D5"
iris = "Crystal_AE8BFF"
lime = "Slime_B7FC20"
light = "Glow_FFF1A6"
fire = "Glow_FF6405"
hot = "Glow_FF1444"
mint = "Glow_44FFE7"
beam = "Glow_FF33B8"
uv = "Glow_B734FF"


def paint(key):
    if key in materials:
        return materials[key]
    kind, hexcode = key.split("_")
    rgb = tuple((c / 255) ** 2.2 for c in bytes.fromhex(hexcode)) + (1,)
    m = bpy.data.materials.new(key)
    m.diffuse_color = rgb
    p = m.node_tree.nodes["Principled BSDF"].inputs
    p["Base Color"].default_value = rgb
    p["Metallic"].default_value = (
        0.79 if kind in ("Gilt", "Titanium", "Graphite") else 0.24
    )
    p["Roughness"].default_value = 0.31 if kind == "Graphite" else 0.2
    p["Coat Weight"].default_value = 0.45
    if kind == "Glow":
        p["Emission Color"].default_value = rgb
        p["Emission Strength"].default_value = 1.6
    if kind in ("Crystal", "Slime"):
        p["Transmission Weight"].default_value = 0.24
        p["Thin Film Thickness"].default_value = 380
    materials[key] = m
    return m


def xyz(v):
    x, y, z = v
    return x, -z, y


def city(name, index):
    global collection, row
    row = index
    collection = bpy.data.collections.new(name.title())
    scene.collection.children.link(collection)


def role(name, index):
    global prefix, column
    prefix = collection.name.lower() + "_" + name + "_"
    column = index


def save(label, position=(0, 0, 0), rotation=0, *, rebase=False):
    name = prefix + label
    mesh = bpy.data.meshes.new(name)
    # Draw mechanisms in their closed pose, then move them to joint space.
    if rebase:
        pivot = Vector(xyz(position))
        points[:] = [Vector(v) - pivot for v in points]
    mesh.from_pydata(points, [], faces)
    palette = list(dict.fromkeys(slots))
    for k in palette:
        mesh.materials.append(paint(k))
    mesh.polygons.foreach_set("material_index", [palette.index(k) for k in slots])
    mesh.polygons.foreach_set("use_smooth", smooth)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    obj.location = xyz(position)
    layout.append((obj, column, row, position, rotation))
    points.clear()
    faces.clear()
    slots.clear()
    smooth.clear()


def loft(rows, c, polished=False):
    """Profiles wind around the direction of travel. Ends have a hard normal break."""
    start = len(points)
    n = len(rows[0])
    for i, ring in enumerate(rows):
        points.extend(xyz(p) for p in ring)
        if i:
            for j in range(n):
                a = start + (i - 1) * n + j
                b = start + (i - 1) * n + (j + 1) % n
                faces.append((a, b, b + n, a + n))
                smooth.append(polished)
                slots.append(c)
    faces.extend(
        (
            tuple(reversed(range(start, start + n))),
            tuple(range(len(points) - n, len(points))),
        )
    )
    smooth.extend((False, False))
    slots.extend((c, c))


def plate(c, outline, z, d=0.1, bevel=0.04):
    # A chamfer on both faces catches the moving strip lights.
    n = len(outline)
    x = sum(p[0] for p in outline) / n
    y = sum(p[1] for p in outline) / n
    if (
        sum(a * v - b * u for (a, b), (u, v) in zip(outline, outline[1:] + outline[:1]))
        < 0
    ):
        outline = list(reversed(outline))
    b = min(d * 0.39, bevel)

    def ring(depth, f):
        return [(x + (a - x) * f, y + (v - y) * f, z + depth) for a, v in outline]

    k = d / 2
    loft(
        [ring(-k, 0.91), ring(-k + b, 1), ring(k - b, 1), ring(k, 0.91)]
        if b
        else [ring(-k, 1), ring(k, 1)],
        c,
    )


def box(c, x, y, z, w, h, d, r=0.075, a=0):
    u, v = w / 2, h / 2
    k = min(r, u * 0.65, v * 0.65)
    contour = (
        [
            (-u + k, -v),
            (u - k, -v),
            (u, -v + k),
            (u, v - k),
            (u - k, v),
            (-u + k, v),
            (-u, v - k),
            (-u, -v + k),
        ]
        if k
        else [(-u, -v), (u, -v), (u, v), (-u, v)]
    )
    plate(
        c,
        [
            (x + i * cos(a) - j * sin(a), y + i * sin(a) + j * cos(a))
            for i, j in contour
        ],
        z,
        d,
        k * 0.51,
    )


def lathe(c, p, profile, axis=Y, n=20, polished=True):
    t = Vector(axis).normalized()
    u = t.orthogonal().normalized()
    v = t.cross(u)
    unit = [u * cos(tau * i / n) + v * sin(tau * i / n) for i in range(n)]
    loft([[Vector(p) + t * h + b * r for b in unit] for h, r in profile], c, polished)


def disc(c, x, y, z, r, h, axis=Y, n=20):
    k = min(h * 0.21, r * 0.14)
    lathe(
        c,
        (x, y, z),
        [(-h / 2, r - k), (-h / 2 + k, r), (h / 2 - k, r), (h / 2, r - k)],
        axis,
        n,
    )


def tube(c, path, r, n=10):
    pts = list(map(Vector, path))
    normal = (pts[1] - pts[0]).orthogonal().normalized()
    rows = []
    for i, p in enumerate(pts):
        tangent = (pts[min(len(pts) - 1, i + 1)] - pts[max(i - 1, 0)]).normalized()
        if abs(normal.dot(tangent)) > 0.998:
            normal = tangent.orthogonal().normalized()
        across = tangent.cross(normal).normalized()
        normal = across.cross(tangent)
        radius = r[i] if isinstance(r, list) else r
        rows.append(
            [
                p + radius * (normal * cos(tau * j / n) + across * sin(tau * j / n))
                for j in range(n)
            ]
        )
    loft(rows, c, True)


def ball(c, x, y, z, w, h=None, d=None, n=16, facets=False):
    h = h or w
    d = d or w
    rows = []
    for j in range(6 if facets else 11):
        a = (j / (5 if facets else 10) - 0.5) * 3.02
        rows.append(
            [
                (
                    x + w * cos(a) * cos(tau * i / n),
                    y + h * sin(a),
                    z - d * cos(a) * sin(tau * i / n),
                )
                for i in range(n)
            ]
        )
    loft(rows, c, not facets)


def arc(c, x, y, z, r, width, start=0, end=tau, n=24):
    tube(
        c,
        [
            (
                x + r * cos(start + (end - start) * i / n),
                y + r * sin(start + (end - start) * i / n),
                z,
            )
            for i in range(n + 1)
        ],
        width,
        8,
    )


def chip(x, y, z, w=0.56, c=iron):
    box(ink, x, y, z, w, 0.09, w)
    box(c, x, y + 0.05, z, w * 0.76, 0.043, w * 0.76, 0.025)
    for s in sides:
        for i in range(-2, 3):
            box(
                gold,
                x + i * w * 0.155,
                y + 0.022,
                z + s * w * 0.49,
                w * 0.088,
                0.044,
                w * 0.18,
                0,
            )


def wheel(x, y, z, r, c):
    s = 1 if x > 0 else -1
    for m, dx, k, h in [
        (ink, 0, 1, 0.28),
        (c, 0.13, 0.8, 0.08),
        (iron, 0.18, 0.59, 0.05),
        (gold, 0.21, 0.26, 0.06),
    ]:
        disc(m, x + s * dx, y, z, k * r, h, X, 14)


def spring(x, y, z, r, h, c=cu):
    tube(
        c,
        [
            (x + r * cos(tau * i / 10), y + h * i / 32, z + r * sin(tau * i / 10))
            for i in range(33)
        ],
        0.048,
        7,
    )


def display():
    """Build complete, selectable robots from the same linked moving parts as the renderer."""
    # Match the braced stance from scoreboard.ts and unblinking optics from
    # threat-motion.ts. These poses are for the Blender gallery only.
    height = 0.84
    stance = {
        "hopper": (0.77, 0.91),
        "kepler": (0.96, 1.1),
        "fermi": (0.82, 0.81),
        "rubin": (1.12, 0.77),
        "pascal": (0.91, 1.13),
    }
    optics = {
        "tesla": (0.188, 0.018, 0.76, 1.36, 0.34),
        "hopper": (0.189, 0.036, 1.13, 0.86, -0.24),
        "volta": (0.201, -0.008, 1.17, 1.43, 0.06),
        "ampere": (0.184, 0.01, 1.19, 0.78, 0.46),
        "kepler": (0.212, -0.026, 0.87, 1.49, -0.13),
        "rubin": (0.161, 0.018, 1.11, 0.59, 0.03),
        "fermi": (0.177, 0.02, 0.78, 1.28, -0.43),
        "maxwell": (0.219, 0.048, 0.92, 1.01, 0.28),
        "pascal": (0.155, -0.011, 0.68, 1.4, 0.02),
        "turing": (0.209, 0.012, 0.83, 1.21, 0.71),
        "blackwell": (0.182, -0.012, 1.26, 0.53, 0.42),
        "ada": (0.204, -0.017, 0.85, 1.04, 0.62),
    }
    parents = {}
    for obj, col, row, (x, y, z), angle in layout:
        name, kind, part = obj.name.split("_")
        group = obj.users_collection[0]
        if (row, col) not in parents:
            base = bpy.data.objects.new(name.title() + " / " + kind.title(), None)
            base.empty_display_size = 0.27
            base.location = xyz((col * 4.4, 0, -row * 4.6))
            group.objects.link(base)
            parents[row, col] = base
        base = parents[row, col]
        obj.parent = base

        def pose(index, position, roll=0, yaw=0, obj=obj, group=group):
            node = obj
            if index:
                node = obj.copy()
                group.objects.link(node)
            node.location = xyz(position)
            node.rotation_euler = (0, -roll, yaw)
            return node

        if part in ("arm", "shin", "foot"):
            # Rest pose of the beetle's two-link suspension.
            length = hypot(0.69, 0.59)
            upper = atan2(-0.59, 0.69) + acos(
                (length**2 + 0.46**2 - 0.63**2) / (2 * length * 0.46)
            )
            knee = 0.46 * cos(upper)
            lift = 0.46 * sin(upper)
            lower = atan2(-0.59 - lift, 0.69 - knee)
            for i, (s, d) in enumerate((s, d) for s in sides for d in (-1, 0, 1)):
                dx, dz = s * cos(d * 0.744), sin(d * 0.744)
                r, h, a = {
                    "arm": (0, 0, upper),
                    "shin": (knee, lift, lower),
                    "foot": (0.69, -0.59, 0),
                }[part]
                pose(
                    i,
                    (
                        s * (0.714 - 0.13 * abs(d)) + r * dx,
                        0.71 + h,
                        d * 0.411 + r * dz,
                    ),
                    a,
                    atan2(-dz, dx),
                )
        elif part == "mount":
            obj.scale.z = height
        elif part in ("leg", "boot"):
            across, along = stance.get(name, (1, 1))
            for i, (s, d) in enumerate([(1, 1), (1, -1), (-1, 1), (-1, -1)]):
                x, z = 1.195 * s * across, 0.801 * d * along
                if part == "leg":
                    pivot = (0.27 * s, 0.617 * height, 0.174 * d)
                    dx, dy, dz = x - pivot[0], 0.355 - pivot[1], z - pivot[2]
                    roll = atan2(dy, hypot(dx, dz))
                    pose(i, pivot, roll, atan2(-dz, dx)).scale.x = hypot(dx, dy, dz)
                else:
                    pose(i, (x, 0, z), 0, atan2(-z, x))
        elif part in ("lit", "lamp"):
            for i in range(3):
                # Alternating lit and unlit lamps to show both materials.
                s = 1 if part == "lit" else -1
                # Match the three hinge arrangements in Scoreboards.draw.
                if name in ("tesla", "ampere", "fermi", "pascal"):
                    pos = (s * (0.89 - 0.34 * i), 1.63, -0.078)
                    pose(i, pos).scale.z = 0.73 + 0.21 * i
                elif name in ("volta", "kepler", "turing", "ada"):
                    a = 1.97 - 0.795 * i
                    pose(i, (s * 0.55 * sin(a), 1.34 + 0.55 * cos(a), 0.122), -s * a)
                else:
                    a = 0.82 - 0.32 * i
                    pose(i, (s * (0.69 - 0.24 * i), 1.66 + 0.105 * i, -0.048), -s * a)
        elif part == "wing":
            pose(0, (x, y, z), angle)
            pose(1, (-x, y, z), -angle).scale.x = -1
        elif kind == "miss" and part == "body":
            # In-game these are animated in the separate blinking eye batch.
            gap, lift, width, tall, slant = optics[name]
            for s in sides:
                bpy.ops.mesh.primitive_cube_add(size=1)
                eye = bpy.context.object
                eye.name = name + "_flight_eye"
                eye.users_collection[0].objects.unlink(eye)
                group.objects.link(eye)
                eye.parent = base
                eye.location = xyz((s * gap, 1.15 + lift, 0.614))
                eye.scale = (0.255 * width, 0.04, 0.159 * tall)
                eye.rotation_euler.y = -s * slant
                eye.data.materials.append(paint(light))
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = None


def export():
    with TemporaryDirectory() as temp:
        path = str(Path(temp) / "cast.glb")
        bpy.ops.export_scene.gltf(
            filepath=path,
            export_format="GLB",
            export_texcoords=False,
            export_cameras=False,
        )
        packed = Path(temp) / "city-enemies.glb"
        run(
            [
                "gltfpack",
                "-i",
                path,
                "-o",
                str(packed),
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
        # Meshopt leaves repeated material tables and joint profiles compressible.
        (root / "public/city-enemies.glb.gz").write_bytes(
            gzip.compress(packed.read_bytes(), compresslevel=9, mtime=0)
        )
    display()
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.color = (0.34, 0.4, 0.58)
    bpy.ops.object.light_add(type="SUN", rotation=(0.68, -0.46, -0.55))
    bpy.context.object.data.energy = 3
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            v = area.spaces.active
            v.overlay.show_overlays = False
            v.shading.color_type = "MATERIAL"
            v.shading.studio_light = "paint.sl"
            v.region_3d.view_distance = 40
            v.region_3d.view_location = (15, 25, 1)
            v.region_3d.view_rotation = Vector((0.12, 1, -1.25)).to_track_quat(
                "-Z", "Y"
            )
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(
        filepath=str(root / "art/City-Enemies.blend"), compress=True
    )

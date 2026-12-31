"""Generate the GPU cluster, in meters. Blender Z is up, Y is north.
blender -b --factory-startup --python-exit-code 1 -P art/cluster.py
"""

import json
import random
import subprocess
from math import cos, pi, sin, sqrt, tau
from pathlib import Path

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
stops = json.loads((root / "src/cluster-layout.json").read_text())
# Take the order and signal colours from the same course data used by Free Play.
catalog, mounts = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            (
                "import {levels} from './src/levels.ts';"
                "import {districtColor, districtParts} from './src/cluster-parts.ts';"
                "const props = levels.map(districtParts);"
                "console.log(JSON.stringify([levels.map(id => [id, districtColor(id)]), props]))"
            ),
        ],
        cwd=root,
    )
)
names = [key.capitalize() for key, _ in catalog]
themes = [f"{value:06x}" for _, value in catalog]
assert len(stops) == len(catalog)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
random.seed(773)
rand, pick = random.uniform, random.choice
silver, navy, blue, cyan, gold = "536b91", "101837", "184681", "33e6ff", "ffa41d"
black, iron, copper, ice = "070e24", "293a61", "b25a32", "a3ecff"


# Mesh batches are local to a district for frustum culling. Use vertex
# paint for gradients, status lights and coloured rims.
def paint(hexcode):
    return tuple((v / 255.0) ** 2.2 for v in bytes.fromhex(hexcode))


def clamp(x):
    return max(0, min(1, x))


def smooth(x):
    x = clamp(x)
    return x * x * (3 - 2 * x)


mat = bpy.data.materials.new("Anodized aluminium")
mat.use_nodes = True
tree = mat.node_tree
attr = tree.nodes.new("ShaderNodeVertexColor")
attr.layer_name = "Paint"
attr.location = (-500, 300)
tree.links.new(attr.outputs["Color"], tree.nodes.get("Principled BSDF").inputs["Base Color"])
points, faces, colors, smooth_faces = [], [], [], []


def point(pos, color, value=1):
    points.append(pos)
    colors.extend([*(min(1.0, c * value) for c in color), 1.0])


def flush(name, origin=(0, 0, 0)):
    if not points:
        return
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.materials.append(mat)
    layer = mesh.color_attributes.new(name="Paint", type="BYTE_COLOR", domain="POINT")
    layer.data.foreach_set("color", colors)
    if smooth_faces:
        for i in smooth_faces:
            mesh.polygons[i].use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    if origin != (0, 0, 0):
        # Meshopt recentres the vertex data. Keep the mechanical axis on a parent.
        axle = bpy.data.objects.new("Axle_" + name, None)
        scene.collection.objects.link(axle)
        axle.location = origin
        obj.parent = axle
    points.clear()
    faces.clear()
    colors.clear()
    smooth_faces.clear()


def join(start, n, soft=True):
    if soft:
        smooth_faces.extend(range(len(faces), len(faces) + n))
    for j in range(n):
        k = start + (j + 1) % n
        faces.append((start + j, k, k + n, start + j + n))


# Extrude rounded footprints with one or more coloured storeys.
def loft(x, y, z, outline, sections, angle=0, tilt=0, soft=True):
    a, b, u, v = cos(angle), sin(angle), cos(tilt), sin(tilt)
    n = len(outline)
    for i, (h, r, c, gain) in enumerate(sections):
        col = paint(c)
        start = len(points)
        for dx, dy in outline:
            p, q = dx * r, dy * r * u - h * v
            point((x + a * p - b * q, y + b * p + a * q, z + dy * r * v + h * u), col, gain)
        if i:
            join(start - n, n, soft)
        else:
            faces.append(tuple(reversed(range(start, start + n))))
    faces.append(tuple(range(start, start + n)))


def circle(n):
    return [(cos(i * tau / n), sin(i * tau / n)) for i in range(n)]


def box(x, y, z, w, d, h, c, r=0, a=0, t=0):
    if r:
        r = min(r, w * 0.49, d * 0.49)
        shape = [
            (
                sx * (w * 0.5 - r) + r * cos((i + j * 0.5) * pi / 2),
                sy * (d * 0.5 - r) + r * sin((i + j * 0.5) * pi / 2),
            )
            for i, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)])
            for j in range(3)
        ]
    else:
        shape = [(w * 0.5, d * 0.5), (-w * 0.5, d * 0.5), (-w * 0.5, -d * 0.5), (w * 0.5, -d * 0.5)]
    loft(x, y, z, shape, [(0, 1, c, 0.62), (h, 1, c, 1)], a, t, bool(r))


def drum(x, y, z, r, h, c, n=20, t=0, a=0, top=1):
    loft(x, y, z, circle(n), [(0, r, c, 0.67), (h, r * top, c, 1)], a, t)


def tube(coords, r, c, n=8):
    col = paint(c)
    for j, pos in enumerate(coords):
        direction = Vector(coords[min(j + 1, len(coords) - 1)]) - Vector(coords[max(j - 1, 0)])
        side = direction.cross(Vector((0, 0, 1))).normalized()
        if side.length < 0.01:
            side = Vector((1, 0, 0))
        up = direction.cross(side).normalized()
        start = len(points)
        for a, b in circle(n):
            point(Vector(pos) + side * (r * a) + up * (r * b), col)
        if j:
            join(start - n, n)


def hoop(x, y, z, r, thick, c, tilt=0):
    tube(
        [
            (x + r * cos(a), y + r * sin(a) * cos(tilt), z + r * sin(a) * sin(tilt))
            for a in [tau * i / 40 for i in range(41)]
        ],
        thick,
        c,
    )


# Endpoints and tangents are shared with the live flight path.
def path(i, t):
    x, y, h = stops[i] if i >= 0 else (-27, 0, 3.3)
    u, v, k = stops[i + 1]
    # Vertical links loop around the outside of the rooftop machinery.
    bow = (13 if x else -13) * sin(t * pi) if x == u else 0
    return (
        x + (u - x) * t + bow,
        y + (v - y) * smooth(t) - (2.5 * sin(t * tau) if x != u else 0),
        h + (k - h) * smooth(t) + 1.2 * sin(t * pi) ** 2,
    )


# Geometry below the main route is a continuous backplane. Rows of compute
# trays recede into the same hall, with the fibre trunks hung above the aisles.
def rack(x, y, base, w, d, h, c, near=False):
    box(x, y, base, w, d, h, navy, 0.12)
    box(x, y, base + h - 0.25, w + 0.07, d + 0.07, 0.29, iron, 0.12)
    box(x, y, base + h + 0.04, w * 0.91, d * 0.9, 0.09, black, 0.12)
    for k in (-1, 1):
        box(x + k * w * 0.454, y, base, 0.078, d + 0.08, h, silver if near else iron)
        box(x + k * w * 0.33, y, base + h + 0.14, 0.074, d * 0.68, 0.035, c if near else blue)
    # Front service doors, hot-swap handles, power LEDs, vertical edge lighting.
    face = y - d * 0.5
    bay = 0.54 if near else 1.28
    n = max(1, int((h - 0.45) / bay))
    for j in range(n):
        z = base + h - 0.29 - (j + 1) * bay
        box(x, face - 0.022, z, w * 0.84, 0.102, bay * 0.94, iron if j % 4 == 0 else black)
        box(x, face - 0.082, z + bay * 0.69, w * 0.63, 0.04, 0.034, silver if near else blue)
        box(x - w * 0.32, face - 0.095, z + 0.16, 0.077, 0.037, 0.066, pick([c, cyan, blue, blue]))
        if not near and j % 2 == 0:
            box(x + w * 0.24, face - 0.094, z + 0.16, 0.32, 0.029, 0.044, cyan if j % 4 else gold)
        if near:
            for k in range(3):
                box(
                    x + w * (0.09 + 0.08 * k),
                    face - 0.097,
                    z + 0.15,
                    w * 0.055,
                    0.045,
                    0.055,
                    pick([ice, c, blue]),
                )
            box(x, face - 0.101, z + 0.14, w * 0.05, 0.039, 0.096, silver)
        if j % 2 == 0:
            box(x - w * 0.5 - 0.015, y, z + 0.08, 0.042, d * 0.82, 0.089, blue if j % 4 else iron)
    box(x - w * 0.46, face - 0.066, base + h * 0.18, 0.05, 0.082, h * 0.72, c if near else blue)
    for a in range(5 if near else 2):
        box(x + (0.19 - a * 0.075) * w, y, base + h + 0.141, 0.065, d * 0.55, 0.03, iron)
    if near:
        box(x, face - 0.06, base + h - 0.17, w * 0.75, 0.09, 0.08, c)
        box(x - w * 0.505, y, base + h - 0.17, 0.04, d * 0.85, 0.065, c)


def hose(x, y, h, k, c):
    # Right-angle liquid cooling return with a swept elbow.
    spine = [(x, y, -3), (x, y, h)]
    for j in range(1, 9):
        a = j * pi / 16
        spine.append((x, y + 0.75 * (1 - cos(a)), h + 0.75 * sin(a)))
    spine.append((x, y + 3.1, h + 0.75))
    tube(spine, 0.17, c, 12)
    for height in (h - 0.24, h - 0.64, h * 0.5):
        drum(x, y, height, 0.21, 0.17, iron, 14)
        drum(x, y, height + 0.05, 0.214, 0.043, k, 14)


def floor_tile(x, y, z, c):
    box(x, y, z - 0.48, 4.42, 4.42, 0.46, navy)
    for sign in (-1, 1):
        box(x + sign * 2.03, y, z + 0.055, 0.038, 3.8, 0.03, c)
        box(x + sign * 1.25, y + 1.85, z + 0.088, 0.86, 0.038, 0.03, blue)


def hall(i, x, y):
    c = themes[max(0, min(i, len(stops) - 1))]
    # A continuous service floor with parallel copper traces and lower crosslinks.
    box(x, y, -6.5, 27, 34, 1, black)
    for j in range(6):
        u = x - 11.25 + 4.5 * j
        for k in range(-3, 4):
            v = y + 4.5 * k
            floor_tile(u, v, -5.45, blue)
        for offset in (-0.22, 0.22):
            box(u + 1.6 + offset, y, -5.2, 0.085, 50, 0.05, blue if j % 2 else copper)
    for j in range(3):
        a = x - 9 + j * 9
        b = y - 14
        box(a, b, -5.4, 6.85, 5.9, 1.66, navy, 0.48)
        for k in range(4):
            u = a + (k - 1.5) * 1.6
            h = rand(1.7, 3.2)
            box(u, b, -3.82, 1.52, 4.86, h, navy, 0.11)
            box(u, b, h - 3.82, 1.38, 4.62, 0.08, iron, 0.06)
            for vent in range(6):
                box(u, b - 1.42 + vent * 0.45, h - 3.74, 1.03, 0.22, 0.022, black)
            box(u, b + 1.79, h - 3.74, 0.94, 0.06, 0.025, blue if k else c)
            box(u, b - 2.427, h - 4.1, 1.14, 0.032, 0.045, blue)
    for j in range(12):
        # Foreground memory banks sit under and alongside the travel lane.
        u = x - 12.1 + 2.2 * j
        v = y - 8.6
        if abs(u - x) < 3.5:
            continue
        h = rand(3.2, 5.4)
        box(u, v, -5.4, 1.91, 2.51, h, navy, 0.16)
        box(u, v, h - 5.38, 1.77, 2.33, 0.11, iron, 0.08)
        for k in range(7):
            box(u, v + (k - 3) * 0.254, h - 5.26, 1.37, 0.183, 0.03, black)
        for k in range(3):
            box(u - 0.952, v, h - 5.92 - k * 0.49, 0.04, 2.13, 0.061, blue if k else c)
        box(u, v - 1.22, h - 5.68, 1.68, 0.08, 0.063, blue)
    for j in range(6):
        v = y - 4 - j * 0.29
        tube(
            [(x + a - 13.5, v, -2.61) for a in (0, 27)],
            0.113,
            [copper, iron, blue, copper, iron, blue][j],
        )
    for offset in (-1, 1):
        # A lower level of inter-rack conduits carrying traffic across the main span.
        for j in range(5):
            u = x + offset * (8.7 + j * 0.32)
            tube([(u, v, -2.92) for v in (y - 16, y + 18)], 0.095, [blue, iron, cyan, iron, copper][j])
        for k in range(8):
            box(x + 9.34 * offset, y - 14 + k * 4, -5.7, 1.95, 0.29, 2.67, iron, 0.08)
    flush(f"Bus_{i + 1:02d}")
    if y < 68:
        return
    # High racks on the far side. Leave sightlines to the next district.
    for j in range(8):
        u = x + (j - 3.5) * 3.35
        v = y + 16.7
        h = rand(7, 12.5)
        rack(u, v, -5.4, 3.17, 4.3, h, blue)
        if j % 3 == 0:
            for k in range(3):
                hose(u - 1 + k * 0.59, v - 3, h - 5.7, cyan if k == 1 else c, copper if k == 1 else iron)
    for j in range(6):
        u = x + (j - 2.5) * 4.5
        v = y + 26
        h = rand(12, 21)
        rack(u, v, -5.3, 4.15, 5.6, h, blue)
        if j % 2 == 1:
            for k in range(2):
                box(u - 1.82 + k * 0.15, v - 2.85, -3, 0.072, 0.096, h - 3, c if j == 3 else cyan)
    flush(f"Cabinets_{i + 1:02d}")
    for j in range(6):
        u = x + (j - 2.5) * 4.5
        v = y + 38
        top = rand(16, 26)
        box(u, v, -4, 4.2, 7, top + 4, iron, 0.25)
        for n in range(11):
            box(u, v - 3.5, top - n * 1.42, 3.7, 0.15, 1.22, navy)
            box(u - 0.8, v - 3.6, top - n * 1.42 + 0.23, 1.6, 0.06, 0.085, pick([cyan, blue, c]))
    # Overhead cable trays, long light strips and structural columns.
    for j in range(3):
        u = x + (j - 1) * 9
        v = y + 31
        box(u, v, -4, 1.28, 1.54, 39, navy, 0.12)
        for k in (-0.54, 0.54):
            box(u + k, v - 0.73, -4, 0.14, 0.22, 37, silver)
        for z in [8, 17, 26]:
            box(u, v - 0.86, z, 0.56, 0.14, 4.8, ice)
    for row, h in ((35, 15), (18, 20), (-3, 24)):
        for dy, dz, r, col in ((0, 0, 0.58, iron), (-0.58, -0.34, 0.09, ice), (0.74, 0.65, 0.25, copper)):
            tube([(u, y + row + dy, h + dz) for u in (x - 13.5, x + 13.5)], r, col)
    flush(f"Gantry_{i + 1:02d}")


def bridge(i):
    start = 0
    c = themes[max(0, i)]
    other = themes[i + 1]

    def lane(x, offset, height):
        t = x / 27
        u, v, h = path(i, t)
        a, b, _ = path(i, t + 0.001)
        c, d, _ = path(i, t - 0.001)
        scale = offset / sqrt((a-c)**2 + (b-d)**2)
        return u - (b-d)*scale, v + (a-c)*scale, h + height

    # A single broad interconnect, with two pairs of full duplex fibres.
    for j in range(97):
        x = start + j * 27 / 96
        col = paint(navy)
        cross = [(-1.06, -0.48), (1.06, -0.48), (1.18, -0.21), (1.18, 0.12), (-1.18, 0.12), (-1.18, -0.21)]
        begin = len(points)
        for offset, h in cross:
            point(lane(x, offset, h), col)
        if j:
            join(begin - len(cross), len(cross), False)
    for s in (-1, 1):
        for offset, h, r, col in [
            (1.13, -0.02, 0.105, silver),
            (1.15, 0.095, 0.044, gold),
            (0.98, 0.15, 0.043, ice),
            (0.67, 0.133, 0.036, blue),
            (0.24, 0.133, 0.036, blue),
            (0.085, 0.12, 0.03, silver),
            (0.85, -0.46, 0.092, copper),
            (0.75, -0.39, 0.14, iron),
        ]:
            tube([lane(start + j * 27 / 96, s * offset, h) for j in range(97)], r, col)
        for j in range(48):
            x = start + j * 27 / 48
            tube(
                [lane(u, s * 0.91, 0.165) for u in (x, x + 0.29)],
                0.034,
                (c if j < 24 else other) if j % 4 == 0 else silver,
                6,
            )
    for j in range(1, 9):
        x, y, z = path(i, j / 9)
        box(x, y, -5.41, 0.7, 1.17, z + 4.81, iron, 0.11)
        box(x, y, z - 1.1, 1.13, 1.86, 0.64, navy, 0.16)
        box(x, y, z - 1, 1.14, 1.89, 0.084, c if j < 5 else other, 0.08)
        box(x, y, -5.4, 1.35, 1.98, 0.59, silver, 0.16)
        for side in (-1, 1):
            box(x + 0.33 * side, y - 0.59, -4.88, 0.073, 0.11, z + 3.64, copper)
    flush(f"InfiniBand_{i + 1:02d}")


def hub(i, x, y, z):
    c = themes[i]
    # Each district is a package plugged into the same backplane.
    for w, d, h, top, m in [
        (11.9, 10.6, 4.2, -2.4, black),
        (12.3, 10.75, 0.28, -2.15, iron),
        (11.8, 10.4, 0.12, -2.04, c),
        (11.8, 10.4, 1.38, -0.69, navy),
        (12, 10.55, 0.29, -0.42, iron),
        (11.75, 10.3, 0.09, -0.32, black),
    ]:
        box(x, y + 5.62, z + top - h, w + 2.64, d + 0.8, h, m, 0.64)
    # Front I/O bays below the heatsink.
    for side in (-1, 1):
        u = x + 4 * side
        box(u, y - 0.175, z - 5.67, 3.31, 0.26, 3.12, iron, 0.13)
        for k in range(5):
            h = z - 5.56 + k * 0.585
            box(u, y - 0.32, h, 3.04, 0.105, 0.52, black, 0.04)
            box(u, y - 0.39, h + 0.08, 2.24, 0.08, 0.28, iron)
            for j in range(8):
                box(u + (j - 3.5) * 0.27, y - 0.437, h + 0.11, 0.214, 0.02, 0.2, black)
            for j in (-1, 1):
                box(u + j * 1.31, y - 0.39, h + 0.16, 0.18, 0.04, 0.092, pick([blue, cyan, c]))
    for j in range(24):
        u = x + (j - 11.5) * 0.43
        box(u, y - 0.016, z - 1.87, 0.31, 0.16, 1.03, iron, 0.03)
        box(u, y - 0.11, z - 1.66, 0.14, 0.06, 0.62, copper)
        box(u, y - 0.135, z - 1.02, 0.13, 0.07, 0.07, c if j % 3 else cyan)
    # Keep an open socket for the miniature route and its course machinery.
    for s in (-1, 1):
        u = x + 6.96 * s
        box(u, y + 5.61, z - 0.38, 0.05, 10.1, 0.08, c)
        for j in range(20):
            box(u, y + 0.7 + j * 0.51, z - 1.62, 1, 0.29, 0.88, iron)
        for j in range(3):
            hose(u + 0.85 * s, y + 4.1 + j * 0.82, z - 0.42, c, copper if j % 2 else blue)
        for k in range(4):
            box(x + s * (5.8 + k * 0.22), y + 5.6, z - 0.3, 0.067, 10, 0.035, c if k == 0 else copper)
        for j in range(5):
            box(x + s * (3.3 + j * 0.58), y + 0.86, z - 0.29, 0.46, 1.23, 0.073, iron, 0.05)
            box(x + s * (3.3 + j * 0.58), y + 0.48, z - 0.2, 0.16, 0.34, 0.02, c)
        # Etched traces leading to gold-plated vias below the miniature.
        for j in range(4):
            u, v = 2.44 + 0.26 * j, 2.15 + 0.22 * j
            pad = (x + s * (u + 1.64), y + v + 3.9, z - 0.297)
            tube(
                [
                    (x + s * u, y + 0.65, pad[2]),
                    (x + s * u, y + v, pad[2]),
                    (pad[0], y + v + 1.64, pad[2]),
                    pad,
                ],
                0.037,
                copper if j else silver,
                5,
            )
            drum(*pad, 0.127, 0.043, copper, 10)
            drum(*pad, 0.058, 0.049, navy, 10)
    # The illuminated launch pad and the roadway share a deck height.
    for r, h, d, m in [
        (2.32, -3.76, 3.24, navy),
        (2.41, -0.66, 0.22, iron),
        (2.34, -0.44, 0.14, c),
        (2.31, -0.3, 0.45, black),
        (2.19, 0.15, 0.04, iron),
        (1.95, 0.19, 0.04, navy),
    ]:
        drum(x, y, z + h, r, d, m, 56)
    for r, m in [(2.18, c), (1.95, cyan), (1.24, c)]:
        hoop(x, y, z + 0.238, r, 0.043, m)
    for j in range(32):
        a = tau * j / 32
        box(
            x + 1.81 * cos(a),
            y + 1.81 * sin(a),
            z + 0.234,
            0.12,
            0.145,
            0.022,
            c if j % 4 == 0 else silver,
            0,
            a,
        )
    for s in (-1, 1):
        box(x + s * 1.21, y + 3, z - 0.26, 0.07, 2.2, 0.23, c)
    for j in range(3):
        for s in (-1, 1):
            box(x + s * 0.34, y + 2.47 + j * 0.49, z - 0.255, 0.82, 0.16, 0.03, c, 0, -s * 0.44)
    for h in (-3.29, -3.02, -1.34):
        hoop(x, y, z + h, 2.325, 0.072, iron)
    for j in range(13):
        a = pi + pi * j / 12
        box(x + 2.32 * cos(a), y + 2.32 * sin(a), z - 2.99, 0.08, 0.12, 1.64, iron, 0.02, a)
    # Fibre junction bolted to the front of the launch pad.
    box(x, y - 2.28, z - 2.89, 3.37, 0.35, 1.31, iron, 0.12)
    box(x, y - 2.48, z - 2.83, 3.2, 0.11, 1.19, black, 0.05)
    for s in (-1, 1):
        box(x + s * 1.49, y - 2.546, z - 2.68, 0.04, 0.03, 0.87, c)
    if i + 1 < len(stops):
        a, b, h = path(i, 0.31)
        for s in (-1, 1):
            box(a + s * 1.62, b - 4, -4.41, 0.104, 0.18, h + 5.28, silver)
            box(a + s * 1.62, b - 4.1, h - 0.64, 0.056, 0.055, 1.06, cyan)
        box(a, b - 4, h + 0.54, 4.29, 0.17, 1.29, iron, 0.07)
        box(a, b - 4.1, h + 0.59, 4.17, 0.08, 1.19, black, 0.03)
        box(a, b - 4.18, h + 0.62, 4.02, 0.04, 0.044, cyan)
    flush(names[i] + "_Tray")


def fan(x, y, z, r, c):
    for radius, depth, offset, m in [
        (1.04, 0.55, -0.33, iron),
        (1, 0.19, 0.22, black),
        (0.95, 0.11, 0.41, silver),
        (0.9, 0.08, 0.52, navy),
    ]:
        drum(x, y - offset * r, z, r * radius, depth * r, m, 48, pi / 2)
    hoop(x, y - 0.62 * r, z, r * 0.935, 0.03 * r, c, pi / 2)
    flush("Shroud")
    for j in range(9):
        a = j * tau / 9
        shape = [
            (0.21, -0.055),
            (0.54, -0.055),
            (0.75, 0.076),
            (0.842, 0.245),
            (0.741, 0.428),
            (0.64, 0.46),
            (0.56, 0.306),
            (0.42, 0.162),
            (0.21, 0.072),
        ]
        blade = [(r * (u * cos(a) - v * sin(a)), r * (u * sin(a) + v * cos(a))) for u, v in shape]
        loft(
            0,
            0,
            0,
            blade,
            [(0, 1, black, 0.5), (0.105, 1, blue, 1), (0.14, 0.96, silver, 0.64)],
            tilt=pi / 2,
            soft=False,
        )
    drum(0, 0, 0, 0.335 * r, 0.24, black, 32, pi / 2)
    hoop(0, -0.245, 0, 0.27 * r, 0.03 * r, c, pi / 2)
    flush("Rotor", (x, y - 0.62 * r, z))


def arc(x, y, z, r, color, tilt=pi / 2):
    tube(
        [
            (x + r * cos(a), y + r * sin(a) * cos(tilt), z + r * sin(a) * sin(tilt))
            for a in [tau * i / 16 for i in range(17)]
        ],
        0.038,
        color,
        5,
    )


def ribbon(route, width, finish, light, bank=0):
    """Sweep a banked deck and two illuminated kerbs down the same centreline."""

    def sample(i, edge, lift):
        p = Vector(route[i])
        along = Vector(route[min(len(route) - 1, i + 1)]) - Vector(route[max(i - 1, 0)])
        side = along.cross(Vector((0, 0, 1))).normalized()
        return p + edge * side + Vector((0, 0, lift + bank * (edge / width) ** 2))

    # Constant thickness across the camber, including the dark underside.
    outline = [(-1, -0.22), (1, -0.22), (1, 0), (0.5, 0), (0, 0), (-0.5, 0), (-1, 0)]
    for i in range(len(route)):
        start = len(points)
        for u, h in reversed(outline):
            point(sample(i, u * width, h), paint(iron if h else finish), 0.77 if abs(u) == 1 else 1)
        if i:
            join(start - len(outline), len(outline))
        else:
            faces.append(tuple(reversed(range(start, start + len(outline)))))
    faces.append(tuple(range(start, start + len(outline))))
    for s in (-1, 1):
        for u, r, m in [(1, 0.091, iron), (0.9, 0.041, light), (0.8, 0.021, silver)]:
            tube([sample(i, s * width * u, 0.067) for i in range(len(route))], r, m, 6)


def ice_bank(x, y, z, side):
    """Fractured glacier shelves below each coolant spillway."""
    for j in range(13):
        cx = x + side * (3.4 + (j % 3) * 1.03 + rand(-0.15, 0.15))
        cy = y + 2.24 + j // 3 * 0.96 + rand(-0.23, 0.23)
        height = 0.74 + (j % 3) * 0.43 + (cy - y - 2) * 0.36 + rand(-0.36, 0.36)
        lean = rand(-0.38, 0.38)
        profile = [(a * rand(0.65, 1.02), b * rand(0.55, 1), rand(-0.23, 0.23)) for a, b in circle(7)]
        for k, (t, r, color) in enumerate(
            [
                (0, 1.02, "0b2354"),
                (0.63, 0.93, "145a96"),
                (0.88, 0.82, "2187be"),
                (0.94, 0.86, "5eaec4"),
                (1, 0.72, "93b8c5"),
            ]
        ):
            start = len(points)
            for dx, dy, dh in profile:
                point(
                    (cx + r * dx + lean * t, cy + dy * r, z - 0.35 + t * (height + dh)), paint(color), 1 + dh
                )
            if k:
                join(start - len(profile), len(profile), soft=False)
        faces.append(tuple(range(start, start + len(profile))))


def city_route(level, x, y, z, c):
    """Build the playable motif between the dock and the course's machine mounts."""
    mint, amber, pink = "49f4ce", "ffbc3b", "ff3189"

    def plate(u, v, h, w, d, edge, top=iron, piston=False):
        for dh, k, depth, m in [(-0.38, 0.93, 0.22, black), (-0.21, 1, 0.15, edge), (-0.08, 0.96, 0.08, top)]:
            box(x + u, y + v, z + h + dh, w * k, d * k, depth, m, 0.12)
        for s in (-1, 1):
            box(x + u + s * (w * 0.5 - 0.14), y + v, z + h, 0.055, d * 0.82, 0.023, edge)
            for k in (-1, 1):
                box(
                    x + u + s * (w * 0.5 - 0.15),
                    y + v + k * (d * 0.5 - 0.13),
                    z + h,
                    0.12,
                    0.12,
                    0.04,
                    silver,
                )
        if piston:
            drum(x + u, y + v, z - 0.32, 0.45, h, silver, 12)
            for dh, r, m in [(0, 0.61, iron), (0.23, 0.59, edge), (0.35, 0.51, navy)]:
                drum(x + u, y + v, z - 0.25 + dh, r, 0.19, m, 12)

    def disc(u, v, h, r, edge, finish=iron):
        drum(x + u, y + v, z - 0.31, r * 0.39, h, navy, 12)
        for dh, k, depth, m in [
            (-0.46, 0.86, 0.18, black),
            (-0.28, 1, 0.22, edge),
            (-0.08, 0.94, 0.08, finish),
        ]:
            drum(x + u, y + v, z + h + dh, k * r, depth, m, 24)
        arc(x + u, y + v, z + h + 0.018, r * 0.76, edge, 0)

    def coin(u, v, h):
        arc(x + u, y + v, z + h, 0.244, amber)

    def curve(fn, n=32):
        return [(x + a, y + b, z + h) for a, b, h in (fn(i / n) for i in range(n + 1))]

    def spring(u, v, h, r, angle, samples):
        return curve(lambda t: (u + r * cos(t * angle), v + r * sin(t * angle), h * t), samples)

    def rail(fn, color=mint):
        path = curve(fn)
        tube(path, 0.139, copper)
        tube([(u, v, h + 0.119) for u, v, h in path], 0.084, color)
        for t in (0.27, 0.58, 0.82):
            a, b, h = fn(t)
            coin(a, b, h + 0.57)

    if level == "tesla":
        # Vapor returns, copper bus and the first narrow crossing under the intake.
        fan(x - 1.21, y + 8.29, z + 3.5, 2.91, amber)
        for j in range(10):
            box(x - 1.18, y + 8.64, z + j * 0.59, 6.63, 1.8, 0.3, copper, 0.08)
        plate(0.06, 3.26, 0.85, 5.32, 1.63, mint, "b95b30")
        plate(-0.61, 6.58, 1.81, 4.65, 1.48, mint, "c56733")
        rail(lambda t: (0.06 - 0.67 * t, 3.7 + 2.65 * t, 0.88 + 0.99 * t))
        for s in (-1, 1):
            for j in range(3):
                u, v = x + s * (2.26 + j * 0.28), y + 3.91
                tube(
                    [
                        (u, v, z),
                        (u, v, z + 0.98),
                        (u, v + 0.32, z + 1.3),
                        (u, v + 1.82, z + 1.3),
                        (u, v + 2.15, z + 0.97),
                        (u, v + 2.15, z),
                    ],
                    0.122,
                    "dd7531",
                )
    elif level == "hopper":
        # The clock frames the junction of the curved PCIe rail and HBM spring pads.
        disc(0, 3.12, 0.75, 1.6, c)
        rail(lambda t: (-1.1 - 2.93 * sin(t * pi * 0.79), 3.24 + 4.25 * t, 0.86 + t * 1.75), cyan)
        for j in range(3):
            u, v, h = 2.57 + 0.57 * j, 3.63 + j * 1.54, 1.06 + j * 0.93
            tube(
                spring(u, v, h, 0.39, 7 * pi, 40),
                0.076,
                copper,
            )
            disc(u, v, h, 0.79, pink)
            coin(u, v, h + 0.6)
        for s in (-1, 1):
            for j in range(5):
                box(x + s * 4.84, y + 8.8, z + j * 0.86, 2.12, 1.96, 0.73, iron, 0.1)
                box(x + s * 4.84, y + 7.79, z + j * 0.86 + 0.46, 1.7, 0.066, 0.09, cyan if j % 2 else c)
    elif level == "volta":
        # Insulating pads on exposed copper springs with a branching current rail.
        for u, v, h in [(0, 3.18, 0.67), (1.55, 5.1, 1.54), (-1.02, 6.63, 2.54)]:
            tube(
                spring(u, v, h, 0.73, tau * 3, 50),
                0.118,
                "da743c",
            )
            disc(u, v, h, 1.31, mint, "1c685c")
            for k in range(8):
                a = k * pi / 4
                box(
                    x + u + 0.72 * sin(a),
                    y + v + 0.72 * cos(a),
                    z + h + 0.05,
                    0.28,
                    0.38,
                    0.04,
                    "77c9ab",
                    0.07,
                    -a,
                )
            coin(u, v, h + 0.64)
        for s in (-1, 1):
            tube(
                curve(lambda t, s=s: (s * (4 + 0.63 * cos(t * tau)), 3.05 + t * 4, 0.28 + 1.8 * t)), 0.118, c
            )
    elif level in ("ampere", "maxwell"):
        # A sealed tank with a pair of rolling crossfeeds. The liquid is drawn
        # by the course shaders, just above the floor and below the slides.
        hot = level == "ampere"
        for s in (-1, 1):
            box(x + s * 6.78, y + 5.61, z - 0.38, 0.48, 10.74, 0.62, iron, 0.12)
            for j in range(14):
                box(x + s * 6.78, y + 0.54 + 0.77 * j, z + 0.24, 0.4, 0.45, 0.028, amber if hot else cyan)
        flush(f"Tank_{level}")
        for j in range(3):
            v, h = 2.82 + j * 1.32, 0.69 + j * 0.22
            u = [-0.5, 1.6, -0.12][j] if hot else [1.42, 2.32, 1.12][j]
            if hot:
                for k in (-1, 1):
                    box(x, y + v + k * 0.4, z + h - 0.52, 9.18, 0.13, 0.17, silver)
                for k in range(9):
                    box(x - 4.1 + k, y + v, z + h - 0.72, 0.19, 1.27, 0.16, iron)
                flush(f"CastingTrack_{j}")
            plate(u, v, h, 2.31, 1.17, amber if hot else ice, "ce5118" if hot else iron, not hot)
            coin(u, v, h + 0.54)
            flush(f"Slide_{level}_{j}")
    elif level == "kepler":
        # Banked, frozen flume with a ribbed manifold at the mouth.
        def flume(t):
            return 1.57 * sin(t * tau - 0.7), 2.09 + t * 7.21, 0.54 + t * t * 2.72

        ribbon(curve(flume, 56), 1.15, "3095cb", ice, 0.54)
        for t in (0.19, 0.42, 0.58, 0.78):
            u, v, h = flume(t)
            coin(u, v, h + 0.56)
        for j in range(4):
            hoop(x - 0.98, y + 9.34 + 0.39 * j, z + 4.06, 1.49, 0.19, iron if j % 2 else cyan, pi / 2)
        for s in (-1, 1):
            ice_bank(x, y, z, s)
    elif level == "rubin":
        for u, v, h in [(-3.87, 4, 1.14), (3.67, 3.61, 1.83), (-1.34, 7.17, 3)]:
            plate(u, v, h, 2.7, 1.89, c, navy, True)
        rail(lambda t: (-3.81 + t * 7.22, 4 + 1.24 * sin(t * tau) - t * 0.47, 1.22 + 0.77 * t))
        rail(lambda t: (3.66 - t * 5, 3.66 + t * 3.49 + 0.96 * sin(pi * t), 1.9 + 1.26 * t))
        hoop(x + 0.29, y + 5.31, z + 3.53, 1.2, 0.124, amber, pi / 2)
    elif level == "fermi":
        for j in range(9):
            u = (j - 4) * 0.91
            h = 0.87 + (j % 4) * 0.22
            plate(u, 4.22 + 0.4 * cos(j), h, 0.88, 3.66, "e59336", "c6bc9d")
            if j in (0, 1, 3, 4, 5, 7):
                box(x + u + 0.43, y + 5.3, z + h, 0.43, 1.86, 0.23, black, 0.03)
            box(x + u, y + 3.11 + 0.4 * cos(j), z + h, 0.47, 0.18, 0.04, mint)
            flush(f"Key_{j}")
        for s in (-1, 1):
            disc(5.3 * s, 4.39, 2.28, 1.09, amber, "be9558")
    elif level == "pascal":
        lifts = (-2.99, -0.46, 2.04, 0.68)
        for j, u in enumerate(lifts):
            drum(x + u, y + 3.3 + j * 1.22, z - 0.38, 0.67, 0.65, iron, 12)
        flush("Lift_bases")
        for j, u in enumerate(lifts):
            h = 1.12 + j * 0.87
            v = 3.3 + j * 1.22
            plate(u, v, h, 2.35, 1.82, c, "656a39", True)
            for k in range(5):
                box(
                    x + u - 0.83 + k * 0.41, y + v - 0.915, z + h - 0.34, 0.21, 0.05, 0.28, amber, 0, 0, -0.25
                )
            coin(u, v, h + 0.53)
            flush(f"Lift_{j}")
    elif level == "turing":

        def fold(t):
            return 2.63 * sin(t * pi * 1.75 - 0.7), 2.1 + 6.22 * t, 0.56 + 2.4 * t + 0.64 * sin(t * pi * 3)

        ribbon(curve(fold, 48), 0.95, "a22459", pink, 0.27)
        for k in range(4):
            u, v, h = fold(0.18 + k * 0.19)
            coin(u, v, h + 0.58)
        for j in range(3):
            u, v, h = 4.2 + j * 0.48, 3.3 + j * 0.97, 1.58 + j * 0.81
            plate(u, v, h, 1.25, 1.04, pink)
            for s in (-1, 1):
                box(x + u + s * 0.84, y + v, z + h, 0.48, 0.92, 0.09, "b73664", 0.03, 0, s * 0.64)
    elif level == "blackwell":
        # Broken orbital rails lead towards the live accretion disc.
        for k in range(8):
            a = k * tau / 8
            u, v, h = 4.41 * cos(a), 5.96 + 2.98 * sin(a), 1.45 + 1.13 * sin(a + 0.46)
            disc(u, v, h, 0.84, c, "614598")
            if not k % 2:
                coin(u, v, h + 0.57)
        tube(
            curve(
                lambda a: (
                    4.41 * cos(a * tau),
                    5.96 + 2.98 * sin(a * tau),
                    1.44 + 1.13 * sin(a * tau + 0.46),
                ),
                64,
            ),
            0.082,
            amber,
        )
        for j in range(18):
            a = pi * j / 9
            r = rand(0.09, 0.38)
            box(x + cos(a) * 5.91, y + 6.43 + 3 * sin(a), z + rand(1.33, 5.4), r, r, r, iron, 0, a, a)
    elif level == "ada":
        for j, u in enumerate((-0.57, 1.32, -0.55, -1.32, 0.81)):
            h, v = 0.8 + j * 0.5, 3.05 + j * 1.09
            loft(
                x + u,
                y + v,
                z + h,
                circle(6),
                [
                    (-0.95, 0.08, "430a47", 1),
                    (-0.16, 1.04, "b52778", 1),
                    (-0.07, 1.14, amber, 1),
                    (0, 1.05, "6c4a99", 1),
                ],
                soft=False,
            )
            coin(u, v, h + 0.52)
        for s in (-1, 1):
            for j in range(4):
                h = 1.91 + 2.46 * sin(j * 0.87)
                loft(
                    x + s * (3.47 + j * 0.72),
                    y + 3.66 + cos(j * 0.64),
                    z - 0.26,
                    circle(5),
                    [(0, 0.32, "551942", 1), (0.7 * h, 0.54, "b5398b", 1), (h, 0.02, pink, 1)],
                    soft=False,
                )


def skyline(i, x, y, z):
    level = catalog[i][0]
    hub(i, x, y, z)
    city_route(level, x, y, z, themes[i])
    # Backplane socket and dual edge contacts shared by every district.
    for k in (-1, 1):
        box(x + 6.64 * k, y + 10.92, z - 0.27, 0.61, 0.49, 0.52, iron, 0.05)
        box(x + 6.64 * k, y + 10.92, z + 0.25, 0.37, 0.24, 0.04, themes[i])
    flush(names[i] + "_City")


for row in range(-1, 3):
    for col in range(-1, 5):
        i = row * 6 + col + 2
        random.seed(773 + i * 37)
        hall(i, col * 27, row * 34)
for i, (x, y, z) in enumerate(stops):
    random.seed(i + 33)
    skyline(i, x, y, z)
    bridge(i - 1)

bpy.ops.object.select_all(action="SELECT")
(root / "tmp").mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(root / "tmp/cluster.glb"),
    export_format="GLB",
    export_vertex_color="ACTIVE",
    export_texcoords=False,
    export_cameras=False,
)
# The GLB contains the board and routes. Instance the real course meshes in
# the editing scene after export, just as the client does at runtime.
parts = {name for district in mounts for name in district}
library = {}
for kit in ["Copper", "Carriers", "Silicon"]:
    with bpy.data.libraries.load(str(root / "art" / (kit + ".blend"))) as (source, dest):
        dest.meshes = [name for name in source.meshes if name in parts]
    library.update({mesh.name: mesh for mesh in dest.meshes})
for (x, y, z), district in zip(stops, mounts):
    for name, placements in district.items():
        for u, v, h, scale, angle in placements:
            obj = bpy.data.objects.new(name, library[name])
            scene.collection.objects.link(obj)
            obj.location = (x + u, y + v, z + h)
            obj.rotation_euler.z = angle
            obj.scale = (scale,) * 3

bpy.ops.object.light_add(type="SUN", rotation=(0.55, -0.58, -0.3))
bpy.context.object.data.energy = 3
scene.world = bpy.data.worlds.new("Compute hall")
scene.world.color = (0.048, 0.074, 0.18)
bpy.ops.object.camera_add(location=(-10, -23, 14))
scene.camera = bpy.context.object
scene.camera.data.lens = 29
scene.camera.rotation_euler = (
    (Vector((1, 4, 3.3)) - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
)
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        area.spaces.active.region_3d.view_perspective = "CAMERA"
        area.spaces.active.shading.color_type = "VERTEX"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root / "art/Cluster.blend"), compress=True)

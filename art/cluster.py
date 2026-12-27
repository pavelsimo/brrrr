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
catalog = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            (
                "import {courses,levels} from './src/levels.ts';"
                "console.log(JSON.stringify(levels.map(id => [id, courses[id].color])))"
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


def ball(x, y, z, w, d, h, c, n=9):
    col = paint(c)
    for i, (r, k) in enumerate([(0.18, -0.97), (0.82, -0.6), (1, 0.05), (0.71, 0.71), (0.19, 0.98)]):
        start = len(points)
        for dx, dy in circle(n):
            point((x + dx * r * w, y + dy * r * d, z + k * h), col, 0.65 + 0.36 * k)
        if i:
            join(start - n, n)
    faces.append(tuple(range(start, start + n)))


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
    return (x + (u-x)*t + bow, y + (v-y)*t - (2.5*sin(t*tau) if x != u else 0),
            h + (k-h)*smooth(t) + 1.2*sin(t*pi)**2)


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
    # Each district is a package plugged into the same backplane. HBM
    # towers flank the die on both sides, with trunks going into the floor.
    for w, d, h, top, m in [
        (11.9, 10.6, 4.2, -2.4, black),
        (12.3, 10.75, 0.28, -2.15, iron),
        (11.8, 10.4, 0.12, -2.04, c),
        (11.8, 10.4, 1.38, -0.69, navy),
        (12, 10.55, 0.29, -0.42, iron),
        (11.75, 10.3, 0.09, -0.32, black),
    ]:
        box(x, y + 5.25, z + top - h, w, d, h, m, 0.64)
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
    for s in (-1, 1):
        u = x + 5.65 * s
        box(u, y + 5.32, z - 0.31, 0.05, 9, 0.03, c)
        for j in range(20):
            box(u, y + 0.7 + j * 0.475, z - 1.62, 1, 0.29, 0.88, iron)
        for j in range(4):
            hose(u + 0.9 * s, y + 3.2 + j * 0.82, z - 0.27, c, copper if j % 2 else blue)
        for j in range(3):
            a, b = x + s * (2.85 + j * 0.93), y + 1.45 + j * 0.24 + (1 if s < 0 else 0)
            rack(a, b, z - 0.31, 0.86, 1.49, 1.22 + 0.43 * j, c, True)
        for j in range(2):
            for k in range(2):
                h = [3.6, 4.84, 5.92, 4.32][j + 2 * k] * rand(0.78, 1.16)
                a, b = x + s * (3.28 + j * 1.37), y + 4.16 + k * 3.13 + (0.86 if s < 0 else 0)
                if i in (2, 6, 8) and k == 0:
                    drum(a, b, z - 0.31, 0.68, h, blue, 24)
                    for n in range(5):
                        drum(a, b, z + h - 0.48 - n * 0.24, 0.72, 0.093, copper if n % 2 else c, 24)
                    drum(a, b, z + h - 0.31, 0.63, 0.11, navy, 24)
                else:
                    rack(a, b, z - 0.31, 1.3, 2.91, h, c, True)
        for k in range(4):
            box(x + s * (1.55 + k * 0.16), y + 3.66, z - 0.267, 0.055, 4.69, 0.035, c if k == 0 else copper)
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


def skyline(i, x, y, z):
    c = themes[i]
    hub(i, x, y, z)
    y += 5.84
    for r, h, m in [(2.53, -0.34, iron), (2.47, 0.05, navy), (2.38, 0.41, blue), (2.32, 0.56, navy)]:
        drum(x, y, z + h, r, 0.44, m, 32)
    hoop(x, y, z + 0.8, 2.37, 0.066, c)
    if i == 0:
        # The Tesla dynamo. Copper windings and a raised bolt on its spindle.
        box(x, y, z + 0.4, 5.2, 2.34, 5.99, iron, 0.37)
        box(x, y - 1.15, z + 0.76, 4.95, 0.42, 5.43, navy, 0.19)
        for s in (-1, 1):
            for j in range(13):
                box(x + s * 2.54, y, z + 1 + j * 0.41, 0.35, 2.8, 0.16, copper, 0.068)
            box(x + s * 2.38, y - 1.48, z + 0.88, 0.07, 0.095, 5.17, c)
        fan(x, y - 0.82, z + 3.61, 2.16, c)
        shape = [
            (-0.08, 1.51),
            (-1.1, -0.27),
            (-0.17, -0.27),
            (-0.52, -1.57),
            (1.14, 0.35),
            (0.22, 0.35),
            (0.71, 1.51),
        ]
        loft(
            x, y - 2.42, z + 3.61, shape, [(0, 0.36, copper, 1), (0.086, 0.36, c, 1)], tilt=pi / 2, soft=False
        )
        for j in range(13):
            box(x, y - 0.92 + j * 0.154, z + 6.39, 4.43, 0.083, 0.15, silver, 0.033)
    elif i == 1:
        for j in range(8):
            box(x, y, z + 1 + j * 0.62, 3.58, 3.58, 0.54, iron, 0.27)
            box(x, y, z + 1.44 + j * 0.62, 3.68, 3.68, 0.068, c if j % 2 else cyan, 0.27)
        tube(
            [(x + 2.53 * cos(k * 0.102), y + 2.53 * sin(k * 0.102), z + 1 + k * 0.036) for k in range(148)],
            0.103,
            c,
            10,
        )
    elif i == 3:
        for j in (-1, 1):
            box(x + j * 1.28, y, z + 0.87, 2.4, 2.81, 5.64, blue, 0.21)
            for k in (0, 1):
                fan(x + j * 1.28, y - 1.32, z + 2.38 + k * 2.56, 1.20, c)
        box(x, y, z + 6.5, 5.11, 2.82, 0.15, iron)
    elif i == 9:
        for j in range(-5, 6):
            h = 3 + 2.71 * cos(0.61 * j) ** 2
            box(x + j * 0.425, y, z + 0.8, 0.37, 2.63, h, iron, 0.135)
            box(x + j * 0.425, y - 1.33, z + 1, 0.24, 0.086, h - 0.36, c)
        for j in range(3):
            hoop(x, y - 1.8 + j * 0.89, z + 3.38, 2.65, 0.105, c if j == 0 else copper, pi / 2)
    elif i in (2, 5, 8):
        drum(x, y, z + 0.93, 1.16, 4.65, blue, 32, top=0.75)
        for j in range(11):
            drum(x, y, z + 1.04 + j * 0.42, 1.33 - j * 0.027, 0.145, iron, 32)
        for j in range(2 if i == 5 else 1):
            if i == 5:
                hoop(x, y, z + 3.7, 2.57, 0.23, c, (1 - j * 2) * 0.86)
            else:
                tube(
                    [
                        (x + 2.06 * cos(k * 0.122), y + 2.06 * sin(k * 0.122), z + 1 + k * 0.039)
                        for k in range(125)
                    ],
                    0.225,
                    c,
                    12,
                )
        ball(x, y, z + 5.9, 1, 1, 1, c, 24)
        if i == 8:
            hoop(x, y, z + 6.15, 1.95, 0.24, iron)
            drum(x, y, z + 6.3, 0.46, 1.81, c, 18, top=0.04)
    elif i in (3, 4, 6, 11):
        for j in range(-3, 4):
            h = 6.7 - abs(j) * 1.12 + sin(j * 3.7)
            u, v = x + j * 0.74, y + 0.37 * cos(j * pi)
            if i in (4, 11):
                loft(
                    u,
                    v,
                    z + 0.85,
                    circle(6),
                    [(0, 0.64, blue, 0.56), (h * 0.77, 0.69, c, 1), (h, 0.061, ice, 1)],
                    soft=False,
                )
            else:
                drum(u, v, z + 0.89, 0.38, h, blue, 16)
                drum(u, v, z + h + 0.72, 0.43, 0.28, iron, 16)
                drum(u, v, z + h + 1, 0.32, 0.11, navy, 16)
                for k in range(3):
                    drum(u, v, z + 1.4 + k * 0.34, 0.4, 0.105, c, 16)
        hoop(x, y - 1.37, z + 2, 1.72, 0.24, iron, pi / 2)
        hoop(x, y - 1.42, z + 2, 1.44, 0.093, c, pi / 2)
    elif i == 7:
        for j in (-1, 1):
            u, v = x + j * 1.38, y + j * 0.47
            box(u, v, z + 0.94, 0.62, 0.68, 5.17, gold, 0.06)
            box(u - j * 0.66, v, z + 5, 4.6, 0.72, 0.56, c, 0.12)
            box(u, v, z + 4.1, 1, 1.1, 0.82, blue, 0.12)
            drum(u - j * 2.63, v, z + 2.77, 0.062, 2.3, navy, 8)
            box(u - j * 2.63, v, z + 2, 1.48, 0.93, 0.87, blue, 0.055)
    else:
        ball(x, y, z + 3.7, 1.84, 1.84, 1.84, "241446", 36)
        for j in range(5):
            hoop(x, y, z + 3.7, 1.91 + j * 0.21, 0.089, [gold, iron, c, "c439f8", c][j], 0.48)
        hoop(x, y, z + 3.7, 2.18, 0.13, c, pi / 2)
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

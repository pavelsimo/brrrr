"""Five passing encounters, drawn in Blender metres. +X is travel, -Y faces camera.
npx --yes --package=gltfpack@1.3.0 -- blender -b --factory-startup --python-exit-code 1 -P art/city_passes.py
"""

import sys
from math import cos, pi, sin, sqrt, tau
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
import itertools

import hardware_kit as kit
from hardware_kit import lathe, loft, pipe, root, scene, slab, store

# Red or green at full intensity tags warm lamps or cold LEDs.
ink, rubber, steel, silver = "10203a", "080f20", "425470", "a5bcd3"
navy, blue, teal, ivory = "0b304b", "145c8a", "127c84", "fae5c4"
orange, yellow, copper, gold = "f86815", "fcab16", "b4441e", "eb9041"
amber, warm, ice, cyan, red = "ff7810", "ffce61", "aeffff", "18fffe", "ff1912"
sides = (-1, 1)


def ring(x, y, z, r, axis="x", n=48):
    for j in range(n):
        a, b = r * cos(tau * j / n), r * sin(tau * j / n)
        if axis == "x":
            yield x, y + a, z + b
        elif axis == "y":
            yield x + a, y, z - b
        else:
            yield x + a, y + b, z


def tube(x, y, z, r, thickness, c, axis="x", n=40):
    path = list(ring(x, y, z, r, axis, n))
    pipe(path + [path[0]], thickness, c, 10)


def shell(rows, colors, flip=False):
    for i, row in enumerate(rows):
        offset = len(kit.points)
        for j, p in enumerate(row):
            kit.emit(p, colors if isinstance(colors, str) else colors[i])
        if i:
            for j in range(len(row)):
                a, b = offset + j, offset + (j + 1) % len(row)
                f = (a - len(row), b - len(row), b, a)
                kit.smooth.append(len(kit.faces))
                kit.faces.append(f[::-1] if flip else f)


def barrel(profile, c, y=0, z=0, n=48):
    shell([list(ring(x, y, z, r, "x", n)) for x, r in profile], c)


def roundbox(x, y, z, w, d, h, r, c):
    # A radiused extrusion in the visible XZ plane, with bevelled rim.
    k = min(r * 0.3, d * 0.24)
    rows = []
    for depth, inset in [(-d / 2, k), (-d / 2 + k, 0), (d / 2 - k, 0), (d / 2, k)]:
        row = []
        for i, (u, v) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
            for j in range(5):
                a = (i + j / 4) * pi / 2
                row.append(
                    (
                        x + u * (w / 2 - r) + (r - inset) * cos(a),
                        y + depth,
                        z - v * (h / 2 - r) - (r - inset) * sin(a),
                    )
                )
        rows.append(row)
    loft(rows, c, True)


def axle(x, y, z, r, d, c):
    pipe([(x, y - d / 2, z), (x, y + d / 2, z)], r, c, 32)


def rod(a, b, r, c):
    pipe([a, b], r, c, 12)


def post(x, y, z, h, r, c):
    lathe(x, y, [(z, r), (z + h, r)], c)


def rivets(x, y, z, r, n, sz, c):
    for i in range(n):
        t = tau * (i + 0.5) / n
        axle(x + r * cos(t), y, z + r * sin(t), sz, sz * 0.7, c)


# Occlusion is stored separately so that luminous inlays are never dimmed by
# the housing. Bake against the actual part, without the moving neighbours.
def cavity(obj):
    from mathutils.bvhtree import BVHTree

    mesh = obj.data
    if obj.name in {"Glass", "Tube", "Canopy", "Windows"}:
        return
    mesh.update()
    tree = BVHTree.FromPolygons(
        [v.co for v in mesh.vertices], [p.vertices[:] for p in mesh.polygons]
    )
    colors = mesh.color_attributes["Enamel"].data
    rays = []
    for j in range(16):
        t = (j + 0.5) / 16
        rays.append((cos(j * 2.4) * sqrt(t), sin(j * 2.4) * sqrt(t), sqrt(1 - t)))
    for v, normal in zip(mesh.vertices, [v.normal.copy() for v in mesh.vertices]):
        a = normal.orthogonal().normalized()
        b = normal.cross(a)
        start = v.co + normal * 0.012
        ao = 0
        for x, y, z in rays:
            d = tree.ray_cast(start, a * x + b * y + normal * z, 0.76)[3]
            if d is not None:
                ao += 1 - d / 0.76
        colors[v.index].color[3] = max(0.22, 1 - ao / 17)


def sphere(x, y, z, w, d, h, c, n=20):
    rows = []
    for j in range(13):
        b = pi * (j / 12 - 0.5)
        rows.append(
            [
                (
                    x + w * cos(a * tau / n) * cos(b),
                    y + d * sin(a * tau / n) * cos(b),
                    z + h * sin(b),
                )
                for a in range(n)
            ]
        )
    loft(rows, c, True)


def strip(rows, c, reverse=False):
    # Open strips never connect the two edges across the panel.
    first = len(kit.points)
    for i, row in enumerate(rows):
        for j, p in enumerate(row):
            kit.emit(p, c)
            if i and j:
                k = first + i * len(row) + j
                q = (k - 1 - len(row), k - len(row), k, k - 1)
                kit.smooth.append(len(kit.faces))
                kit.faces.append(q[::-1] if reverse else q)


def stencil(text, at, height, c, stroke=0.132):
    # Inline monoline stencil, drawn on a curved surface in local coordinates.
    glyphs = {
        "4": ["090464", "5950"],
        "7": ["096920"],
        "A": ["00096960", "0565"],
        "T": ["0969", "3930"],
        "-": ["1555"],
    }
    for i, char in enumerate(text):
        for path in glyphs[char]:
            pts = [
                at(
                    height * ((i - (len(text) - 1) * 0.5) * 0.94 + (int(x) - 3) / 9),
                    height * (int(z) / 9 - 0.5),
                )
                for x, z in zip(path[::2], path[1::2])
            ]
            for a, b in itertools.pairwise(pts):
                pipe([a, b], height * stroke * 0.5, c, 6)


def passenger():
    # A domed visor over a pressure suit. Each hand grips the sill.
    roundbox(0, 0, -0.55, 1.04, 0.45, 0.82, 0.22, orange)
    for z, col in [(-0.39, ink), (-0.34, steel), (-0.29, gold)]:
        lathe(0, 0, [(z, 0.54), (z + 0.045, 0.54)], col)
    roundbox(0, 0, 0.18, 1.47, 0.71, 1.35, 0.49, ivory)
    roundbox(0, -0.33, 0.16, 1.38, 0.21, 1.17, 0.43, steel)
    roundbox(0, -0.43, 0.16, 1.26, 0.19, 1.05, 0.39, rubber)
    sphere(0, -0.48, 0.16, 0.612, 0.16, 0.5, "071732")
    for s in sides:
        roundbox(0.23 * s, -0.638, 0.17, 0.138, 0.059, 0.4, 0.068, cyan)
        roundbox(0.23 * s, -0.665, 0.23, 0.069, 0.021, 0.23, 0.032, ice)
        roundbox(0.692 * s, -0.02, 0.16, 0.218, 0.44, 0.53, 0.098, orange)
        roundbox(0.718 * s, -0.25, 0.16, 0.116, 0.061, 0.32, 0.052, gold)
        roundbox(s * 0.45, -0.43, -0.449, 0.36, 0.33, 0.32, 0.115, ink)
        for j in range(3):
            roundbox(
                s * (0.339 + 0.108 * j), -0.622, -0.452, 0.103, 0.17, 0.241, 0.05, ivory
            )
    roundbox(0, -0.327, 0.773, 0.38, 0.12, 0.08, 0.032, orange)
    for i, (u, v, w) in enumerate(kit.points):
        kit.points[i] = (u, v * 0.64, w)
    return store("Passenger")


def tesla():
    # Three pressure ports in a turned copper torpedo, with a sprung buffer,
    # ceramic brake vanes and a stepped turbine at the tail.
    brass = "ed962e"
    barrel(
        [
            (-5.83, 0),
            (-5.83, 1.19),
            (-5.21, 1.72),
            (-3.85, 1.99),
            (-3.68, 1.95),
            (3.68, 1.95),
            (3.96, 2.01),
            (4.36, 1.96),
            (4.97, 1.67),
            (5.5, 1.23),
            (5.8, 0.74),
            (5.89, 0),
        ],
        "ed5808",
        n=80,
    )
    for x, r, w, col in [
        (-5.68, 1.39, 0.21, steel),
        (-5.35, 1.65, 0.11, brass),
        (-5.12, 1.73, 0.11, ink),
        (-4.75, 1.84, 0.09, cyan),
        (4.41, 1.92, 0.1, ivory),
        (4.56, 1.87, 0.051, ivory),
        (5.54, 1.14, 0.11, ink),
        (5.65, 1.01, 0.066, brass),
    ]:
        tube(x, 0, 0, r, w, col)
    barrel([(5.55, 0.97), (5.76, 0.99), (5.91, 0.78), (5.93, 0)], ink)
    barrel([(5.92, 0), (5.94, 0.701), (6.02, 0.56), (6.05, 0)], warm)
    tube(6.018, 0, 0, 0.44, 0.064, ice)
    for s in sides:
        for x, r, w, col in [
            (3.54, 1.95, 0.064, rubber),
            (3.64, 1.983, 0.052, brass),
            (3.94, 1.96, 0.29, ink),
            (3.82, 2.223, 0.049, steel),
            (4.08, 2.202, 0.061, copper),
            (4.23, 1.987, 0.108, brass),
        ]:
            tube(s * x, 0, 0, r, w, col, n=64)
        for i in range(18):
            a = tau * i / 18
            rod(
                (3.826 * s, 2.229 * cos(a), 2.229 * sin(a)),
                (4.028 * s, 2.229 * cos(a), 2.229 * sin(a)),
                0.067,
                warm if i % 3 == 0 else silver,
            )
        for z, col in [(1.48, copper), (1.62, ivory), (1.71, ink)]:
            y = s * sqrt(1.95**2 - z**2)
            rod((-3.49, y, z), (3.49, y, z), 0.053, col)
            rod((-3.49, y, -z), (3.49, y, -z), 0.053, col)
    # Fluted drive housing. Fins fit entirely inside the tube.
    for j in range(24):
        a = tau * j / 24

        def spoke(x, r, t=0, angle=a):
            return (x, r * cos(angle + t), r * sin(angle + t))

        rod(
            spoke(-5.38, 1.69),
            spoke(-4.37, 1.99, 0.057),
            0.096,
            steel if j % 2 else ink,
        )
        if j % 4 == 0:
            loft(
                [
                    [
                        spoke(x, r, t)
                        for r, t in [
                            (bottom, -0.06),
                            (top, -0.022),
                            (top, 0.022),
                            (bottom, 0.06),
                        ]
                    ]
                    for x, bottom, top in [
                        (-6.34, 2.39, 2.46),
                        (-5.92, 1.66, 2.52),
                        (-5.44, 1.43, 2.49),
                        (-4.22, 1.94, 2.04),
                    ]
                ],
                orange,
                True,
            )
            rod(spoke(-6.29, 2.47), spoke(-5.63, 2.51), 0.052, warm)
    barrel([(-6.31, 1.31), (-6.21, 1.44), (-6.02, 1.44), (-5.67, 1.22)], ink)
    tube(-6.28, 0, 0, 1.31, 0.069, cyan)
    barrel([(-6.26, 0), (-6.26, 1.18), (-6.09, 1.22)], ice)
    roundbox(0, -1.685, 0, 7.37, 0.68, 2.82, 0.78, copper)
    roundbox(0, -1.928, 0, 7.24, 0.5, 2.69, 0.75, orange)
    for s in sides:
        for x in [-2.34, 0, 2.34]:
            roundbox(x, -2.167, s * 1.155, 1.33, 0.106, 0.133, 0.066, rubber)
            roundbox(x, -2.211, s * 1.155, 1.14, 0.07, 0.066, 0.032, warm)
        for i in range(7):
            x = s * (1.17 + 0.027 * (i - 3))
            roundbox(x, -2.205, 0.122 * (i - 3), 0.17, 0.121, 0.064, 0.03, ink)
        for j in range(3):
            x = 4.64 + j * 0.151
            y = -(1.804 - j * 0.092)
            rod((x - 0.031, y, -0.27), (x + 0.023, y, 0.31), 0.069, ink)
        roundbox(3.13 * s, -1.99, 1.07, 0.75, 0.344, 0.39, 0.1, ink)
    for x in [-2.34, 0, 2.34]:
        for y, r, d, col in [
            (2.19, 1.17, 0.251, copper),
            (2.32, 1.12, 0.15, ink),
            (2.39, 1.048, 0.09, "895326"),
            (2.44, 0.955, 0.095, rubber),
        ]:
            axle(x, -y, 0, r, d, col)
        for r, y, d, c in [
            (1.108, 2.393, 0.039, brass),
            (0.944, 2.491, 0.065, gold),
            (0.881, 2.512, 0.021, warm),
        ]:
            tube(x, -y, 0, r, d, c, "y", 52)
        rivets(x, -2.466, 0, 1.031, 14, 0.034, silver)
    pod = store("Capsule")
    for x in [-2.34, 0, 2.34]:
        rows = [
            list(ring(x, -y, 0, r, "y", 48))
            for y, r in [(2.483, 0.94), (2.78, 0.76), (2.91, 0.47), (2.96, 0)]
        ]
        shell(rows, silver, True)
    windows = store("Glass")
    barrel([(-18, 3.04), (18, 3.04)], silver, n=80)
    glass = store("Tube")
    for s in sides:
        for x, r, w, c in [
            (16.7, 3.26, 0.33, copper),
            (16.65, 3.32, 0.23, gold),
            (17.36, 3.3, 0.51, ink),
            (17.28, 3.65, 0.084, cyan),
            (18, 3.45, 0.34, orange),
            (18.6, 3.56, 0.31, copper),
        ]:
            tube(x * s, 0, 0, r, w, c)
        # Recessed receiver and opaque sleeve mask both ends of the run.
        barrel(sorted([(s * 18, 3.15), (s * 19, 3.22), (s * 32, 3.22)]), rubber)
        barrel(sorted([(s * 18.7, 3.85), (s * 31.7, 3.85), (s * 32, 3.6)]), teal)
        for i in range(5):
            tube(s * (19.5 + i * 2.7), 0, 0, 3.86, 0.13, steel)
        for x in [20, 28]:
            slab(s * x, 0, -16, 5.7, 7, 27, navy, 0.6, 0.14)
            for i in range(7):
                slab(
                    s * x,
                    0,
                    -3.3 - i * 0.78,
                    6.7,
                    8,
                    0.49,
                    ivory if i % 2 else copper,
                    0.56,
                    0.08,
                )
            for j in [-1, 1]:
                post(s * x + j * 1.53, -3.57, -22, 14, 0.34, copper)
                post(s * x + j * 1.53, -3.57, -9, 0.45, 0.39, cyan)
    return [pod, glass, store("Receiver"), passenger(), windows]


def interpolate(path, t):
    i = min(int(t), len(path) - 2)
    u = t - i
    return tuple(
        b
        + 0.5
        * u
        * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
        for a, b, c, d in zip(
            path[max(0, i - 1)], path[i], path[i + 1], path[min(i + 2, len(path) - 1)]
        )
    )


def foil(path, c, n=20):
    # Airfoils are drawn from port to starboard, leading edge towards +X.
    rows = []
    for i in range((len(path) - 1) * 5 + 1):
        y, x, z, w, h = interpolate(path, i / 5)
        rows.append(
            [(x + w * cos(tau * j / n), y, z - h * sin(tau * j / n)) for j in range(n)]
        )
    loft(rows, c, True)


def whale():
    # Long caudal peduncle, arched rostrum, pleated throat. Cross sections
    # are (longitudinal position, beam, depth, spine height).
    shape = [
        (-11, 0.4, 0.19, 0.04),
        (-10, 0.64, 0.43, 0.05),
        (-8.1, 0.81, 0.94, 0),
        (-6, 1.22, 1.37, 0),
        (-4, 1.96, 2.1, 0),
        (-1.5, 2.77, 2.78, 0),
        (1.2, 3.09, 3.02, 0),
        (3.8, 3.18, 2.98, 0.12),
        (6, 2.97, 2.59, 0.23),
        (7.7, 2.4, 1.96, 0.43),
        (9.37, 1.7, 1.39, 0.79),
        (10.47, 1.02, 0.87, 1.04),
        (11.13, 0.018, 0.018, 1.23),
    ]

    def at(t, a, side, offset=0):
        x, w, h, z = interpolate(shape, t)
        return x, side * (w + offset) * cos(a), z + (h + offset) * sin(a)

    for s in sides:
        # Latitude runs from belly to crown. The pleats roll into the jaw.
        bands = [
            (-0.277, "f1f7fa"),
            (-0.249, "7494bd"),
            (-0.227, ink),
            (-0.179, "020624"),
            (-0.157, "1d3265"),
            (-0.149, "254575"),
            (-0.141, ink),
            (0.04, "031237"),
            (0.35, "0b3073"),
            (0.72, "102f77"),
            (1.11, "0c2f66"),
            (1.49, "10234f"),
            (pi / 2, "164085"),
        ]

        def lip(t):
            return (
                -0.09 * sin(t * 0.58) + 0.29 * sin((t - 8) * 0.68)
                if t > 8
                else -0.09 * sin(t * 0.58)
            )

        def skinpt(t, a, off=0, side=s):
            return at(t, a + lip(t) * cos(a), side, off)

        # Share normals along the spine. The pleats are in the skin itself.
        latitudes = [
            (-pi / 2 + (0.5 * pi - 0.294) * i / 72, "c4d6eb" if i % 8 < 2 else "e5f1fb")
            for i in range(73)
        ]
        bands = latitudes + bands
        # Match the spacing of the actual celestial map at the crown.
        dense = []
        for (a, c), (b, d) in itertools.pairwise(bands):
            n = max(1, int((b - a) * 23))
            dense.extend((a + (b - a) * k / n, c) for k in range(n))
        dense.append(bands[-1])
        for i in range(97):
            u = i / 8
            for j, (a, c) in enumerate(dense):
                crease = (
                    -0.072 * max(0, cos(j * pi / 4)) ** 3 * sin(pi * u / 12)
                    if j < 72
                    else 0
                )
                kit.emit(skinpt(u, a, crease), c)
                if i and j:
                    k = len(kit.points) - 1
                    face = (k - 1 - len(dense), k - len(dense), k, k - 1)
                    kit.smooth.append(len(kit.faces))
                    kit.faces.append(face if s > 0 else face[::-1])
        for j in range(1, 9):
            a = -0.294 - j * 0.14186
            pts = [skinpt(t / 5, a, -0.022) for t in range(14 + j, 60)]
            pipe(pts, 0.038, "4c6990", 6)
            pipe([(x, y, z - 0.029) for x, y, z in pts], 0.018, ivory, 6)
        for t in [2, 3.6, 5.1, 7.36, 9.45]:
            pipe(
                [
                    skinpt(t + 0.22 * sin(a * 2), a, 0.012)
                    for a in [-0.14 + j * 0.057 for j in range(31)]
                ],
                0.027,
                ink,
                7,
            )

        # Sculpted orbit swept into the jaw. The concentric ellipses face
        # along the surface so the iris sits under the brow, not on a stalk.
        def orbit(radius, relief, angle, side=s):
            u, v = cos(angle), sin(angle)
            return skinpt(
                7.05 + radius * 0.465 * u,
                0.085 + radius * (0.21 * v + 0.064 * u),
                relief,
            )

        for radius, relief, col in [
            (1.26, 0.092, "070f29"),
            (1.09, 0.185, "153172"),
            (0.95, 0.218, "040925"),
        ]:
            shell(
                [
                    [orbit(r * radius, h * relief, j * tau / 44) for j in range(44)]
                    for r, h in [(1, 0), (0.88, 0.9), (0.6, 1), (0, 1.08)]
                ],
                col,
                s > 0,
            )
        eye = skinpt(7.05, 0.085, 0.23)
        x, y, z = eye
        sphere(x, y, z, 0.382, 0.161, 0.363, "005db2")
        sphere(x, y + s * 0.085, z, 0.303, 0.14, 0.302, cyan)
        sphere(x + 0.05, y + s * 0.175, z, 0.181, 0.086, 0.206, "031933")
        sphere(x + 0.104, y + s * 0.26, z + 0.091, 0.084, 0.032, 0.087, ice)
        sphere(x - 0.09, y + s * 0.26, z - 0.069, 0.026, 0.018, 0.026, ice)
        for angle, r, c in [
            (0.09, 0.96, gold),
            (-0.07, 1.1, "256795"),
            (-0.154, 1.24, ink),
        ]:
            path = [orbit(r, 0.145, angle + j * 0.099) for j in range(31)]
            pipe(path, 0.05, c, 8)
        for j in range(3):
            pts = [
                skinpt(
                    6.6 - 2.44 * k / 30,
                    0.145 - 0.073 * j - 0.22 * sin(k * pi / 30) + 0.14 * k / 30,
                    0.044,
                )
                for k in range(31)
            ]
            pipe(pts, 0.058 - 0.01 * j, "cf8434" if j == 0 else "254992", 9)
        # Traces swept back from the temples shade the gills.
        for j in range(4):
            path = [
                skinpt(
                    6.45 - j * 0.167 - i * 0.016, 0.037 - i * 0.013 - 0.026 * j, 0.062
                )
                for i in range(11)
            ]
            pipe(path, 0.054, ink, 8)
            pipe([(x, y, z + 0.05) for x, y, z in path], 0.021, ice, 6)
        chart = [
            (1, 0.25),
            (2.2, 0.51),
            (2.8, 0.22),
            (4, 0.43),
            (4.55, 0.18),
            (5.65, 0.57),
            (6.1, 0.53),
            (7.15, 0.87),
            (8.4, 0.55),
            (9, 0.72),
            (10.2, 0.5),
        ]
        for idx, (t, a) in enumerate(chart):
            p = Vector(skinpt(t, a, 0.046))
            v = Vector(skinpt(t, a, 0.22)) - p
            rod(p, p + v * 0.45, 0.109 if idx % 3 else 0.145, warm)
            if idx:
                t0, a0 = chart[idx - 1]
                pipe(
                    [
                        skinpt(t0 + (t - t0) * j / 10, a0 + (a - a0) * j / 10, 0.039)
                        for j in range(11)
                    ],
                    0.04,
                    "ff9c36",
                    6,
                )
            if idx in [3, 5, 7, 9]:
                pipe(
                    [
                        skinpt(t + 0.57 * j / 10, a + 0.52 * j / 10, 0.044)
                        for j in range(11)
                    ],
                    0.019,
                    warm,
                    6,
                )
                p = skinpt(t + 0.57, a + 0.52, 0.07)
                rod(p, (p[0], p[1] + 0.06 * s, p[2]), 0.094, warm)
        # Small sensory lights trace the upper jaw and fade away at the tail.
        for j in range(26):
            t = 7.6 + j * 0.151
            p = skinpt(t, -0.028 + 0.045 * sin(j * 0.46), 0.018)
            rod(
                p,
                skinpt(t, -0.028 + 0.045 * sin(j * 0.46), 0.068),
                0.042,
                ice if j % 4 else warm,
            )
        for i in range(48):
            t = 3.4 + (i * 0.754 % 1) * 5.8
            a = 0.21 + (0.569 * i % 1) * 0.92
            rod(
                skinpt(t, a, 0.036),
                skinpt(t, a, 0.064),
                0.02 + (i % 4) * 0.009,
                ice if i % 2 else gold,
            )
        # Swept flukes with a notch and long scalloped pectorals.
        for path, c in [
            (
                [
                    (0, -10.9, 0.05, 1.03, 0.22),
                    (1, -11, 0, 1.83, 0.34),
                    (2.8, -11.63, 0.18, 1.53, 0.3),
                    (4.4, -12.3, 0.57, 0.97, 0.22),
                    (5.65, -13.7, 0.74, 0.085, 0.045),
                ],
                blue,
            ),
            (
                [
                    (2.34, 1.4, -0.64, 1.38, 0.49),
                    (3, 1.06, -0.93, 1.64, 0.52),
                    (4.13, 0.14, -1.44, 1.77, 0.46),
                    (5.8, -1.1, -2.05, 1.59, 0.32),
                    (7.62, -3.36, -2.43, 1.1, 0.18),
                    (9.21, -6.21, -2.11, 0.066, 0.025),
                ],
                "174984",
            ),
        ]:
            side = [(y * s, x, z, w, h) for y, x, z, w, h in path]
            foil(side[::s], c)

            def web(u, v, top, sections=side):
                y, x, z, w, h = interpolate(sections, u)
                return (x + w * v, y, z + top * (h * sqrt(1 - v * v) + 0.016))

            last = len(side) - 1
            for top in sides:
                # The leading edge carries the same inlaid star map as the back.
                for v, rad, c in [
                    (0.96, 0.065, gold),
                    (0.77, 0.03, warm),
                    (-0.85, 0.042, "9caecb"),
                ]:
                    pipe([web(i * last / 36, v, top) for i in range(37)], rad, c, 7)
                for k in range(3):
                    pipe(
                        [
                            web(
                                last * (0.19 + 0.78 * i / 30),
                                -0.72 + 0.234 * k + 0.42 * i / 30,
                                top,
                            )
                            for i in range(31)
                        ],
                        0.027,
                        "477fc0",
                        7,
                    )
                for j in range(6):
                    a = 0.17 + j * 0.124
                    v = 0.63 if j % 2 else -0.096
                    p = web(a * last, v, top)
                    sphere(*p, 0.104, 0.11, 0.057, warm, 10)
                    if j:
                        pipe(
                            [
                                web(
                                    (a - 0.124 + 0.124 * k / 8) * last,
                                    v + (0.534 - 2 * v) * (1 - k / 8),
                                    top,
                                )
                                for k in range(9)
                            ],
                            0.032,
                            warm,
                            7,
                        )
    loft(
        [
            [(x + w * cos(tau * i / 20), d * sin(tau * i / 20), z) for i in range(20)]
            for x, z, w, d in [
                (-3.3, 1.7, 1.15, 0.4),
                (-3.5, 2.5, 0.85, 0.23),
                (-4.46, 3.27, 0.13, 0.06),
            ]
        ],
        navy,
        True,
    )
    return [store("Cetacean")]


def ampere():
    # Suspended steelworks crucible with an open, firebrick-lined lip.
    def band(z, r, h, c, cut=0.047):
        k = min(cut, h * 0.38)
        lathe(0, 0, [(z, r - k), (z + k, r), (z + h - k, r), (z + h, r - k)], c, 72)

    lathe(
        0,
        0,
        [(-6.34, 2.13), (-6.28, 2.46), (-4.18, 3.02), (-2.41, 3.25), (-1.03, 3.41)],
        "401e23",
        72,
    )
    for z, r, h, c in [
        (-6.49, 2.32, 0.26, "471e1b"),
        (-6.42, 2.61, 0.26, steel),
        (-6.22, 2.79, 0.32, "1e222b"),
        (-5.99, 2.88, 0.18, orange),
        (-5.84, 3.07, 0.23, ink),
        (-5.63, 3.1, 1.51, "ef9612"),
        (-4.2, 3.25, 0.25, ink),
        (-3.99, 3.26, 0.092, gold),
        (-3.88, 3.22, 0.19, steel),
        (-3.72, 3.1, 1.29, "231820"),
        (-2.56, 3.32, 0.23, copper),
        (-2.38, 3.45, 0.21, ink),
        (-2.19, 3.49, 0.12, amber),
        (-2.09, 3.44, 0.37, copper),
        (-1.74, 3.47, 0.16, orange),
        (-1.59, 3.39, 0.14, "ff5505"),
        (-1.46, 3.38, 0.19, amber),
        (-1.29, 3.39, 0.13, warm),
        (-1.16, 3.45, 0.13, ink),
        (-1.05, 3.58, 0.22, steel),
        (-0.88, 3.48, 0.12, copper),
        (-0.8, 3.29, 0.08, warm),
        (-6.57, 2.17, 0.09, copper),
        (-6.62, 2.08, 0.089, "ff4902"),
        (-6.64, 1.84, 0.086, warm),
        (-6.65, 1.53, 0.1, "fff1ac"),
        (-6.66, 0.94, 0.096, amber),
        (-6.7, 0.76, 0.12, ink),
        (-6.71, 0.55, 0.054, "ff4303"),
    ]:
        band(z, r, h, c)
    for i in range(16):
        t = tau * i / 16

        def p(a, r, z, zero=t):
            return (r * cos(a + zero), r * sin(a + zero), z)

        strip(
            [
                [p(0.207 * u + 0.024 * j, 3.118, -5.64 + u * 1.52) for j in range(9)]
                for u in [0, 0.5, 1]
            ],
            rubber,
        )
        for z, r in [(-6.06, 2.756), (-4.08, 3.249), (-2.298, 3.415), (-0.951, 3.535)]:
            rod(p(0, r, z), p(0, r + 0.116, z), 0.086, silver)
        for da in [-0.15, 0.15]:
            rod(p(da, 3.181, -3.78), p(da, 3.272, -2.482), 0.089, steel)
        for da in [-0.07, 0, 0.07]:
            rod(p(da, 3.156, -3.58), p(da, 3.197, -2.71), 0.054, amber)
        for u in range(3):
            a = 0.036 + u * 0.098
            rod(
                p(a, 3.426, -1.69),
                p(a, 3.431, -1.88 - 0.18 * sin(3 * i + u)),
                0.041,
                "ff6303",
            )
        rod(p(0.08, 1.92, -6.61), p(0.08, 2.62, -6.29), 0.088, ink)
        rod(p(0, 3.38, -1.66), p(0.023, 3.477, -1.068), 0.092, "632e22")
    for s in sides:
        for y, r, d, c in [
            (3.27, 0.854, 0.75, ink),
            (3.68, 0.74, 0.28, yellow),
            (3.87, 0.594, 0.22, steel),
            (4, 0.456, 0.15, rubber),
            (4.1, 0.327, 0.15, copper),
            (4.21, 0.212, 0.12, silver),
        ]:
            axle(0, s * y, -3.06, r, d, c)
        rivets(0, s * 3.857, -3.06, 0.657, 10, 0.053, ink)
        # Diagonal catenaries of alternating links. The upper shackles
        # stay on the spreader, the trunnion swings below them.
        for sign in sides:
            for j in range(9):
                x = sign * (0.39 + 0.191 * j)
                z = -2.708 + j * 0.57
                y = s * (3.894 - 0.069 * j)
                profile = []
                for k in range(20):
                    a = tau * k / 20
                    v = 0.422 * cos(a) + 0.11 * (1 if cos(a) > 0 else -1)
                    u = 0.242 * sin(a)
                    profile.append(
                        (
                            x + sign * 0.318 * v + u * (0.87 if j % 2 else 0.26),
                            y + 0.77 * u * (1 if not j % 2 else -0.44) * s,
                            z + 0.948 * v - sign * 0.3 * u,
                        )
                    )
                pipe(profile + [profile[0]], 0.102, "686578" if j % 2 else "373847", 9)
            axle(sign * 1.99, s * 3.27, 2.05, 0.354, 0.791, ink)
            axle(sign * 1.99, s * 3.668, 2.05, 0.217, 0.063, gold)
    vessel = store("Crucible")
    slab(0, 0, 2.453, 5.22, 7.44, 0.61, "232332", 0.48, 0.08)
    for s in sides:
        roundbox(0, s * 2.35, 4.24, 5.95, 0.58, 2.61, 0.42, ink)
        roundbox(0, s * 2.669, 4.26, 5.69, 0.2, 2.31, 0.31, "ed800a")
        roundbox(0, s * 2.785, 4.256, 2.634, 0.155, 1.684, 0.27, "172134")
        stencil(
            "A-4",
            lambda x, z, sign=s: (-sign * x, sign * 2.893, 4.21 + z),
            0.765,
            ivory,
        )
        for x in [-2.57, -1.494, 1.494, 2.57]:
            for z in [3.37, 5.13]:
                axle(x, s * 2.755, z, 0.099, 0.156, silver)
        for sign in sides:
            for i in range(4):
                x = sign * (1.68 + 0.21 * i)
                rod((x, s * 2.801, 3.77), (x + 0.276, s * 2.801, 4.733), 0.075, rubber)
            for y, r, c in [
                (1.26, 1.16, ink),
                (1.6, 1.076, steel),
                (1.825, 0.89, copper),
                (1.989, 0.71, gold),
                (2.14, 0.55, ink),
                (2.416, 0.32, silver),
            ]:
                axle(sign * 1.71, s * y, 5.985, r, 0.424, c)
            rivets(sign * 1.71, s * 2.219, 5.985, 0.623, 10, 0.064, ink)
            roundbox(sign * 1.97, s * 3.64, 2.43, 0.79, 0.27, 0.87, 0.19, orange)
            axle(sign * 1.97, s * 3.782, 2.32, 0.181, 0.11, silver)
            rod((sign * 2.15, s * 2.36, 3.12), (sign * 2.15, s * 3.1, 2.61), 0.3, steel)
        for i in range(3):
            roundbox((i - 1) * 0.72, s * 3.708, 2.453, 0.581, 0.13, 0.14, 0.05, warm)
    truck = store("Trolley")
    for z, w, h, c in [
        (3.14, 3.36, 0.47, steel),
        (4.03, 1.4, 1.53, copper),
        (4.57, 3.8, 0.46, ink),
        (4.77, 3.86, 0.11, silver),
    ]:
        slab(0, 0, z, 68, w, h, c, 0.05)
    for i in range(-10, 11):
        for s in sides:
            roundbox(i * 2.52, s * 0.72, 3.92, 1.98, 0.14, 0.56, 0.15, ink)
            roundbox(
                i * 2.52,
                s * 0.81,
                3.92,
                1.79,
                0.07,
                0.29,
                0.12,
                amber if i % 2 else gold,
            )
    for s in sides:
        # Open-front transfer bays. Tall enough to keep the travelling pot above the road.
        slab(s * 28, 0, 7.88, 14, 13, 1.89, ink, 0.45, 0.2)
        slab(s * 28, 0, -9, 14, 13, 4, steel, 0.5, 0.16)
        for u in sides:
            slab(s * 28, u * 5.69, 0.3, 14, 1.35, 16.3, navy, 0.32, 0.1)
            slab(s * 20.94, u * 5.69, 0.25, 0.23, 0.54, 14.4, amber, 0.08)
            for i in range(4):
                slab(s * (21.6 + 3 * i), u * 6.41, -6, 1, 0.6, 27, copper, 0.11, 0.08)
        for i in [-1, 1]:
            slab(s * 28.4, i * 4, -25, 7, 3, 30, ink, 0.25, 0.12)
        slab(s * 35, 0, 0, 1.32, 12, 16, rubber, 0.25)
    return [vessel, truck, store("Bridge")]


def maxwell():
    # The bow flares out above the waterline. The stern is almost square.
    def hull(profile, c):
        rows = []
        for z, front, back, width in profile:
            ring = []
            for i in range(56):
                t = i * tau / 56
                u = cos(t)
                ring.append(
                    ((front if u > 0 else back) * u, width * sin(t) * (1 - 0.23 * u), z)
                )
            rows.append(ring)
        loft(rows, c, True)

    hull(
        [
            (-1.3, 4.4, 4.31, 1.69),
            (-0.54, 5.1, 4.81, 2.1),
            (0.41, 5.58, 5.06, 2.43),
            (1.38, 6, 5.15, 2.7),
            (1.53, 6.03, 5.21, 2.73),
        ],
        navy,
    )
    hull(
        [(0.36, 5.6, 5.08, 2.47), (0.47, 5.66, 5.11, 2.5), (0.79, 5.8, 5.17, 2.59)],
        orange,
    )
    hull(
        [
            (1.31, 6.1, 5.27, 2.8),
            (1.45, 6.23, 5.34, 2.91),
            (1.85, 6.24, 5.38, 2.95),
            (2.01, 6.08, 5.32, 2.84),
        ],
        rubber,
    )
    hull(
        [
            (2, 6, 5.23, 2.75),
            (2.22, 5.98, 5.24, 2.78),
            (2.97, 5.93, 5.03, 2.64),
            (3.04, 5.86, 5, 2.58),
        ],
        orange,
    )
    hull(
        [(3.03, 5.89, 5, 2.59), (3.13, 5.99, 5.06, 2.65), (3.26, 5.92, 5.01, 2.61)], ink
    )
    for s in sides:
        # A row of tyres hung on shackles.
        for x in [-3.7, -1.69, 0.44, 2.46, 4.19]:
            y = 2.91 * sqrt(1 - (x / 5.73) ** 2) * (1 - 0.039 * x)
            for j in sides:
                rod(
                    (x + 0.38 * j, s * y, 2.04),
                    (x + 0.54 * j, s * (y - 0.31), 3.12),
                    0.076,
                    steel,
                )
            tube(x, y * s, 1.59, 0.67, 0.26, rubber, "y", 28)
            tube(x, (y + 0.229) * s, 1.59, 0.69, 0.048, steel, "y", 28)
            tube(x, (y + 0.23) * s, 1.59, 0.56, 0.043, ink, "y", 28)
        for x in [-4.02, 3.26]:
            post(x, s * 1.16, 3.24, 0.47, 0.19, steel)
            post(x, s * 1.16, 3.65, 0.093, 0.27, ink)
    # Follow the sheer line around the bow, interrupted at the two gates.
    for sign in sides:

        def along(a, z, side=sign):
            return (
                (5.83 if cos(a) > 0 else 4.93) * cos(a),
                side * 2.52 * sin(a) * (1 - 0.23 * cos(a)),
                z,
            )

        for start, end in [(0, 1.66), (1.96, 2.77)]:
            for z, c in [(3.49, steel), (3.799, "e6cca6")]:
                pipe(
                    [along(start + (end - start) * i / 16, z) for i in range(17)],
                    0.054,
                    c,
                    8,
                )
            for i in range(7):
                t = start + (end - start) * i / 6
                rod(along(t, 3.239), along(t, 3.78), 0.044, silver)
        for j in range(9):
            u = 0.18 + j * 0.144
            rod(along(u, 2.544), along(u, 2.697), 0.057, steel)
        for j in range(4):
            t = 0.13 + 0.067 * j

            def cleat(a, z, s=sign):
                return (5.99 * cos(a), s * 2.73 * sin(a) * (1 - 0.23 * cos(a)), z)

            rod(cleat(t, 2.25), cleat(t + 0.148, 2.901), 0.065, ivory)
        # Large rope fenders across the stem.
        for j in range(3):
            pipe(
                [
                    (
                        6.12 * cos(a),
                        sign * 2.87 * sin(a) * (0.99 - 0.23 * cos(a)),
                        1.54 + j * 0.187,
                    )
                    for a in [i * 0.045 for i in range(18)]
                ],
                0.129,
                "0a1422",
                10,
            )
    # Raised pilothouse foundation and access hatches.
    slab(0.08, 0, 3.35, 5.151, 3.78, 0.23, ink, 0.531, 0.063)
    slab(0.08, 0, 3.889, 4.981, 3.675, 1.061, "18465b", 0.48, 0.06)
    slab(0.08, 0, 4.448, 5.36, 3.975, 0.156, gold, 0.57, 0.036)
    for s in sides:
        for i in range(4):
            axle(-1.27 + 0.867 * i, s * 1.822, 3.887, 0.29, 0.098, ink)
            tube(-1.27 + 0.867 * i, s * 1.897, 3.887, 0.217, 0.037, gold, "y", 18)
            axle(-1.27 + 0.867 * i, s * 1.89, 3.887, 0.191, 0.064, amber)
        for j in range(4):
            rod(
                (2.61, s * 0.2, 3.563 + 0.16 * j),
                (2.61, s * 1.13, 3.563 + 0.16 * j),
                0.049,
                steel,
            )
        for i in range(3):
            x = -1.24 + i * 1.03
            post(x, s * 1.949, 4.48, 0.39, 0.029, ivory)
        rod((-1.37, s * 1.949, 4.868), (1.395, s * 1.949, 4.868), 0.042, ivory)
        # Twin raked funnels with cowls and perforated heat shields.
        for z, r, h, c in [
            (3.3, 0.51, 2.799, ink),
            (4.94, 0.533, 0.22, orange),
            (5.16, 0.532, 0.11, ivory),
            (5.99, 0.558, 0.22, copper),
            (6.2, 0.61, 0.09, steel),
            (6.259, 0.45, 0.037, rubber),
        ]:
            a = len(kit.points)
            post(-2.51, s * 1.168, z, h, r, c)
            for j in range(a, len(kit.points)):
                x, y, w = kit.points[j]
                kit.points[j] = x - 0.227 * (w - 3), y, w - 0.23 * (x + 2.51)
        for k in range(5):
            rod(
                (-2.61 - 0.056 * k, s * 1.66, 4.01 + k * 0.21),
                (-3.05 - 0.056 * k, s * 1.66, 4.01 + k * 0.21),
                0.036,
                silver,
            )
        tube(-1.438, 2.024 * s, 4.223, 0.396, 0.132, "ea430c", "y", 24)
        for j in range(4):
            a = pi * 0.5 * j + 0.785
            pipe(
                [
                    (
                        -1.438 + 0.396 * cos(a + t * 0.068),
                        2.024 * s,
                        4.223 + 0.396 * sin(a + t * 0.068),
                    )
                    for t in [-2, 0, 2]
                ],
                0.14,
                ivory,
                10,
            )
    # Negative rake protects the windows from spray. Separate panes, mullions,
    # headlining and dashboard surround a tug skipper and a brass wheel.
    profile = [
        (1, 0.0),
        (0.959, 0.414),
        (0.801, 0.757),
        (0.524, 0.956),
        (0.132, 1),
        (-0.303, 1),
        (-0.775, 1),
        (-0.977, 0.756),
        (-1, 0.305),
    ]
    profile += [(-1, -0.305)] + [(x, -y) for x, y in reversed(profile[1:-1])]

    def bridge(z, f=1):
        return [(0.26 + x * 2.314 * f, y * 1.817 * f, z) for x, y in profile]

    for a, b, w, d, c in [
        (4.515, 4.65, 0.967, 0.986, orange),
        (4.648, 4.798, 0.96, 0.96, ink),
        (6.127, 6.237, 1.069, 1.086, ink),
        (6.233, 6.365, 1.149, 1.149, ivory),
        (6.36, 6.462, 1.126, 1.084, orange),
        (6.46, 6.533, 1.086, 1.017, navy),
    ]:
        loft([bridge(a, w), bridge(b, d)], c, True)
    base, top = bridge(4.795, 0.949), bridge(6.141, 1.069)
    for a, b in zip(base, top):
        rod(a, b, 0.071, navy)
        rod(
            (a[0], a[1], 4.84),
            (0.5 * (a[0] + b[0]), 0.5 * (a[1] + b[1]), 5.025),
            0.081,
            gold,
        )
    for z, col in [(6.073, warm), (4.897, copper)]:
        path = bridge(z, 1.024 if z > 5 else 0.927)
        pipe(path + path[:1], 0.043, col)
    slab(-1.395, 0, 5.472, 0.549, 3.027, 1.423, "84340b", 0.23, 0.04)
    for x in [-1.019, -0.096, 0.905]:
        rod((x, -1.082, 6.039), (x, 1.082, 6.039), 0.072, warm)
    slab(1.748, 0, 4.971, 0.558, 2.736, 0.436, "3b2a25", 0.212, 0.06)
    for j in range(5):
        slab(
            1.878,
            -0.94 + 0.464 * j,
            5.239,
            0.181,
            0.35,
            0.19,
            cyan if j % 2 else warm,
            0.047,
            0.03,
        )
    roundbox(0.447, 0, 5.066, 0.786, 0.948, 0.699, 0.19, orange)
    sphere(0.634, 0, 5.566, 0.571, 0.579, 0.482, ivory)
    sphere(0.937, 0, 5.556, 0.36, 0.509, 0.384, rubber)
    for s in sides:
        sphere(1.273, s * 0.156, 5.58, 0.028, 0.052, 0.134, cyan)
        sphere(0.72, s * 0.537, 5.614, 0.191, 0.098, 0.261, orange)
        sphere(1.342, s * 0.368, 5.245, 0.114, 0.137, 0.151, ivory)
    tube(1.39, 0, 5.134, 0.479, 0.032, gold)
    for j in range(8):
        t = tau * j / 8
        rod(
            (1.39, 0, 5.134),
            (1.39, 0.53 * cos(t), 5.134 + 0.53 * sin(t)),
            0.022,
            copper,
        )
    # Antiglare visor with a row of bronze downlights.
    for p in bridge(6.234, 1.115):
        post(p[0], p[1], 6.186, 0.062, 0.054, warm)
    for s in sides:
        for i in range(3):
            t = (i + 1) * 0.34
            rod((1.719, 1.52 * s * t, 6.58), (0.617, 1.52 * s * t, 6.58), 0.048, steel)
        y = s * 1.341
        post(1.724, y, 6.467, 0.432, 0.098, steel)
        for x, r, col in [
            (1.722, 0.338, ink),
            (1.975, 0.305, gold),
            (2.062, 0.244, warm),
        ]:
            rod((x - 0.095, y, 6.932), (x + 0.095, y, 6.932), r, col)
        post(-0.584, s * 1.797, 6.406, 0.173, 0.166, ink)
        post(-0.584, s * 1.797, 6.571, 0.186, 0.126, red if s < 0 else cyan)
    # Mast lights and aerials.
    for z, r, h, c in [
        (6.5, 0.549, 0.232, ink),
        (6.718, 0.393, 0.47, steel),
        (7.188, 0.387, 0.104, gold),
        (7.292, 0.144, 1.194, navy),
        (8.42, 0.257, 0.122, steel),
        (8.541, 0.181, 0.245, amber),
    ]:
        post(-0.31, 0, z, h, r, c)
    for s in sides:
        rod((-0.31, s * 1.416, 6.548), (-0.31, s * 0.107, 7.99), 0.068, steel)
        rod((-0.31, 0, 7.761), (-0.31, s * 1.56, 7.761), 0.071, ivory)
        post(-0.31, 1.455 * s, 7.708, 0.467, 0.078, ink)
        rod((-1.367, s * 0.923, 6.47), (-1.799, s * 0.923, 8.255), 0.031, silver)
    for x in [-3.61, -4.76]:
        slab(x, 0, 3.39, 0.24, 1.42, 0.29, steel, 0.08, 0.04)
    for s in sides:
        pipe(
            [
                (-4, s * 0.61, 3.36),
                (-5.4, s * 1.12, 3.5),
                (-6.9, s * 1.3, 2.96),
                (-9.85, s * 1.32, 2.24),
            ],
            0.097,
            "c38d51",
        )
    tug = store("Tug")
    shell([base, top], silver)
    windows = store("Windows")
    # Low, wide barge carrying the finished cooling fan upright.
    for z, w, d, h, c in [
        (-0.05, 8.53, 5.28, 1.73, navy),
        (0.83, 8.65, 5.45, 0.33, orange),
        (1.17, 8.68, 5.53, 0.39, rubber),
        (1.49, 8.51, 5.3, 0.32, steel),
    ]:
        slab(-14, 0, z, w, d, h, c, 0.7, 0.089)
    for s in sides:
        post(-9.98, s * 1.32, 1.64, 0.72, 0.24, steel)
    cargo = len(kit.points)
    for s in sides:
        slab(-14 + 3.23 * s, 0, 4.87, 0.52, 1.77, 6.93, navy, 0.14, 0.07)
        slab(-14, 0, 4.87 + 3.22 * s, 6.9, 1.8, 0.5, steel, 0.14, 0.07)
        for j in sides:
            rod(
                (-14 + 3.64 * s, j * 2.33, 1.58),
                (-14 + 3.18 * s, j * 0.78, 7.99),
                0.11,
                yellow,
            )
            roundbox(-14 + 3.26 * s, j * 0.91, 7.98, 0.38, 0.14, 0.24, 0.08, amber)
            roundbox(-14 + 2.42 * s, j * 2.704, 0.81, 1.96, 0.14, 0.2, 0.08, warm)
    tube(-14, 0, 4.93, 3.04, 0.252, ink, "y")
    for i in range(9):
        a = tau * i / 9

        def blade(r, t, y, angle=a):
            return (-14 + r * cos(t + angle), y, 4.93 + r * sin(t + angle))

        rows = []
        for j in range(13):
            f = j / 12
            k = 0.77 * f * f
            w = 0.6 - 0.28 * f
            rows.append(
                [
                    blade(0.63 + 2.24 * f, k + v * w, u + v * 0.44)
                    for u, v in [(-0.069, 0), (0.069, 0), (0.069, 1), (-0.069, 1)]
                ]
            )
        loft(rows, silver, True)
    axle(-14, 0, 4.93, 0.89, 1.42, ink)
    axle(-14, 0, 4.93, 0.72, 1.57, steel)
    axle(-14, 0, 4.93, 0.33, 1.63, gold)
    for i in range(cargo, len(kit.points)):
        x, y, z = kit.points[i]
        kit.points[i] = (
            -14 + (x + 14) * 0.76 + y * 0.62,
            -(x + 14) * 0.62 + y * 0.76,
            z,
        )
    return [tug, store("Tow"), windows]


def turing():
    # The upper and lower hull meet at a hard chine running to the pitot.
    white = "d7e6f9"
    body = [
        (-5.71, 1.04, 0.662, 0),
        (-5.14, 1.24, 0.836, 0),
        (-3.13, 1.72, 0.976, 0),
        (-0.74, 1.787, 1.079, 0),
        (2, 1.513, 0.956, 0),
        (4.247, 1.014, 0.711, 0.05),
        (6.462, 0.533, 0.392, 0.179),
        (8.123, 0.042, 0.034, 0.25),
    ]

    def frames(profile):
        return [interpolate(profile, k / 6) for k in range(6 * (len(profile) - 1) + 1)]

    stations = frames(body)

    def skin(row, a, sign=1, raise_by=0):
        x, w, h, z = row
        return (x, sign * (w + raise_by) * cos(a), z + (h + raise_by) * sin(a))

    for s in sides:
        for lo, hi, c in [
            (-pi / 2, -0.44, ink),
            (-0.44, -0.16, "39597a"),
            (-0.16, -0.065, steel),
            (-0.065, 0.016, orange),
            (0.016, 0.14, "f27316"),
            (0.14, 0.211, navy),
            (0.211, pi / 2, white),
        ]:
            n = max(1, int((hi - lo) * 16))
            strip(
                [
                    [skin(row, lo + (hi - lo) * j / n, s) for j in range(n + 1)]
                    for row in stations
                ],
                c,
                s < 0,
            )
        for k in [6, 12, 17, 24, 30, 35, 38]:
            pipe(
                [skin(stations[k], j * pi / 32, s, 0.005) for j in range(-14, 17)],
                0.016,
                steel,
                6,
            )
        for a, b, r, c in [
            (0, 33, 0.033, amber),
            (-0.43, 31, 0.022, cyan),
            (0.208, 36, 0.024, ink),
        ]:
            pipe([skin(row, a, s, 0.019) for row in stations[3:b]], r, c, 7)
        for j in range(4):
            k = 17 + j
            pipe(
                [
                    skin(
                        interpolate(body, (k + 0.52 * t / 6) / 6),
                        0.39 + t * 0.088,
                        s,
                        0.019,
                    )
                    for t in range(7)
                ],
                0.073,
                navy,
                8,
            )
        stencil(
            "T-7",
            lambda x, z, sign=s: skin(
                interpolate(body, 4.36 - x * sign * 0.407),
                0.504 + z * 1.21,
                sign,
                0.026,
            ),
            0.342,
            ink,
        )
        for j in range(3):
            pipe(
                [
                    skin(
                        interpolate(body, 5.25 + 0.122 * j + 0.115 * k / 8),
                        0.252 + k * 0.064,
                        s,
                        0.011,
                    )
                    for k in range(9)
                ],
                0.041,
                orange,
            )
    barrel(
        [(7.47, 0.219), (7.582, 0.208), (8.127, 0.075), (8.65, 0.018)], ink, 0, 0.235
    )
    tube(7.624, 0, 0.24, 0.167, 0.029, cyan)
    # A two-piece blown canopy with a pressure arch, inset instrument
    # binnacle, harness and a pilot looking into the bank.
    canopy = [
        (-2.486, 0.17, 0.082, 0.916),
        (-1.183, 0.79, 0.506, 0.985),
        (0.374, 1.017, 0.954, 0.988),
        (1.524, 0.998, 1.014, 0.96),
        (2.767, 0.875, 0.737, 0.856),
        (4.294, 0.579, 0.264, 0.645),
        (5.213, 0.12, 0.02, 0.564),
    ]
    dome = frames(canopy)
    for s in sides:
        for a, b, c in [(-0.72, 0.08, ink), (0.08, 0.188, cyan), (0.188, 0.29, steel)]:
            strip(
                [[skin(row, a + (b - a) * j / 4, s) for j in range(5)] for row in dome],
                c,
                s < 0,
            )
        for k in [9, 20, 22, 32]:
            pipe(
                [skin(dome[k], j * pi / 40, s, 0.019) for j in range(1, 21)],
                0.058 if k in [9, 22] else 0.031,
                ink,
                9,
            )
        pipe([skin(row, 0.28, s, 0.022) for row in dome], 0.042, navy, 9)
        pipe([skin(row, 0.024, s, 0.021) for row in dome], 0.023, ice, 9)
        strip(
            [
                [skin(row, 0.269 + (pi / 2 - 0.269) * i / 16, s) for i in range(17)]
                for row in dome[:10]
            ],
            navy,
            s < 0,
        )
        strip(
            [
                [skin(row, 0.269 + (pi / 2 - 0.269) * i / 16, s) for i in range(17)]
                for row in dome[32:]
            ],
            ink,
            s < 0,
        )
    slab(0.186, 0, 1.304, 0.429, 1.317, 0.684, ink, 0.12, 0.077)
    slab(0.38, 0, 1.504, 0.185, 1.281, 0.336, copper, 0.088, 0.034)
    sphere(1.165, 0, 1.398, 0.501, 0.491, 0.469, ivory)
    sphere(1.427, 0, 1.418, 0.325, 0.471, 0.325, ink)
    for s in sides:
        sphere(1.71, s * 0.143, 1.42, 0.037, 0.054, 0.155, cyan)
        axle(1.041, s * 0.469, 1.39, 0.202, 0.149, orange)
        axle(1.041, s * 0.55, 1.39, 0.122, 0.066, silver)
        rod((0.77, s * 0.619, 1.119), (1.158, s * 0.311, 1.06), 0.124, orange)
    slab(2.411, 0, 1.04, 0.529, 1.502, 0.358, ink, 0.141, 0.029)
    for j in range(4):
        slab(2.26, 0.315 * j - 0.469, 1.217, 0.161, 0.253, 0.061, cyan, 0.034)
    # Split mainplanes. Distinct hot leading edges, rib fairings and
    # control surfaces wrap both faces of the wing.
    for s in sides:
        stations = [
            (y * s, x, z, w, h)
            for y, x, z, w, h in [
                (0.75, -0.473, -0.01, 4.972, 0.438),
                (2, -1.082, 0.041, 4.741, 0.39),
                (3.03, -1.739, 0.087, 3.669, 0.283),
                (4.78, -3.009, 0.12, 2.52, 0.194),
                (6.39, -4.473, 0.286, 1.633, 0.13),
                (7.744, -5.942, 0.638, 0.562, 0.055),
                (8.074, -6.492, 0.957, 0.071, 0.016),
            ]
        ]

        def wing(u, v, top=1, off=0, sections=stations):
            y, x, z, w, h = interpolate(sections, u)
            return (x + w * v, y, z + top * (h * sqrt(max(0, 1 - v * v)) + off))

        for t in sides:
            for a, b, c in [
                (-1, -0.848, ink),
                (-0.848, -0.793, orange),
                (-0.793, -0.61, "556984"),
                (-0.61, -0.58, ink),
                (-0.58, -0.361, white),
                (-0.361, -0.274, navy),
                (-0.274, 0.053, "ed4709"),
                (0.053, 0.169, ivory),
                (0.169, 0.716, white),
                (0.716, 0.774, ink),
                (0.774, 0.959, "ef520e"),
                (0.959, 1, amber),
            ]:
                strip(
                    [
                        [wing(i / 7, a + (b - a) * j / 4, t) for j in range(5)]
                        for i in range(43)
                    ],
                    c,
                    s * t < 0,
                )
            for u in [1.71, 2.2, 2.878, 3.112, 3.947, 4.56]:
                pipe(
                    [wing(u, -0.98 + 0.079 * j, t, 0.012) for j in range(25)],
                    0.0165,
                    steel,
                    6,
                )
            for k in range(4):
                ux = 1.968 + k * 0.181
                pipe(
                    [
                        wing(ux + j * 0.039, 0.209 + j * 0.051, t, 0.01)
                        for j in range(8)
                    ],
                    0.061,
                    ink,
                    8,
                )
            for k in range(6):
                a = 3.2 + k * 0.173
                pipe(
                    [wing(a + j * 0.024, -0.887, t, 0.022) for j in range(5)],
                    0.043,
                    amber,
                    7,
                )
            for a in [2.615, 3.945]:
                x, y, z = wing(a, -0.798, t)
                barrel(
                    [
                        (x - 0.667, 0),
                        (x - 0.437, 0.091),
                        (x + 0.313, 0.144),
                        (x + 0.617, 0),
                    ],
                    steel,
                    y,
                    z,
                )
        pipe([wing(i / 7, 1) for i in range(7, 43)], 0.048, warm, 9)
        rod(
            (-6.686, 7.833 * s, 0.781),
            (-5.64, 7.833 * s, 0.781),
            0.09,
            red if s < 0 else cyan,
        )

        # Twin canted tail fins with a contrasting rudder and swept chevrons.
        def rudder(u, v, side=s):
            return (
                -3.33 - 2.63 * u + (2.19 - 1.6 * u) * v,
                side * (1.55 + 1.328 * u),
                0.223 + 3.165 * u,
            )

        for a, b, c in [
            (0, 0.25, navy),
            (0.25, 0.36, orange),
            (0.36, 0.79, ink),
            (0.79, 0.88, ivory),
            (0.88, 0.96, orange),
            (0.96, 1, amber),
        ]:
            loft(
                [
                    [
                        (x, y + w * (0.169 - u * 0.097), z)
                        for i in range(22)
                        for x, y, z, w in [
                            (*rudder(u, cos(tau * i / 22)), sin(tau * i / 22))
                        ]
                    ]
                    for u in [a, b]
                ],
                c,
                True,
            )
        for j in range(3):
            x, y, z = rudder(0.46 + j * 0.081, 0.162)
            rod(
                (x - 0.445, y + 0.133 * s, z),
                (x + 0.499, y + 0.133 * s, z),
                0.052,
                ivory,
            )
        # Annular turbofan intake, swept stator blades and overlapping
        # vector nozzle petals with an incandescent ceramic throat.
        y = s * 1.945
        z = -0.156
        barrel(
            [
                (-6.191, 0.685),
                (-5.084, 0.869),
                (-4.335, 0.959),
                (-2.244, 0.97),
                (-0.62, 0.82),
                (1.06, 0.762),
                (1.317, 0.736),
                (1.29, 0.623),
                (0.97, 0.531),
                (0.97, 0),
            ],
            navy,
            y,
            z,
        )
        barrel(
            [
                (-4.934, 0.925),
                (-4.504, 0.986),
                (-2.554, 1.016),
                (-1.203, 0.971),
                (-0.85, 0.866),
            ],
            white,
            y,
            z,
        )
        for x, r, c in [
            (-6.13, 0.683, steel),
            (-5.821, 0.766, cyan),
            (-5.081, 0.859, ink),
            (-4.96, 0.909, orange),
            (-4.776, 0.964, ink),
            (-3.563, 1.009, steel),
            (-1.202, 0.932, steel),
            (-0.934, 0.901, orange),
            (-0.706, 0.835, ink),
            (0.642, 0.77, copper),
            (1.214, 0.734, orange),
            (1.309, 0.664, silver),
        ]:
            tube(x, y, z, r, 0.048, c, n=32)
        barrel([(-6.18, 0), (-6.18, 0.586), (-6.078, 0.626)], ice, y, z)
        barrel([(1.06, 0.22), (1.373, 0.144), (1.517, 0.007)], silver, y, z)
        for j in range(16):

            def radial(x, r, u, y0=y, z0=z, angle=tau * j / 16):
                return (x, y0 + r * cos(angle + u), z0 + r * sin(angle + u))

            strip(
                [
                    [radial(x, r, a + k * 0.098) for k in range(4)]
                    for x, r, a in [
                        (-6.362, 0.657, 0.11),
                        (-5.784, 0.817, 0.076),
                        (-5.133, 0.903, 0),
                    ]
                ],
                steel if j % 2 else ink,
            )
            rod(radial(1.091, 0.192, 0.12), radial(1.134, 0.577, 0.417), 0.044, steel)
            rod(radial(-0.789, 0.836, 0.074), radial(0.629, 0.794, 0.03), 0.029, steel)
            if j % 2 == 0:
                rod(radial(-4.31, 1.006, 0), radial(-3.846, 1.024, 0.033), 0.042, ink)
        for j in range(6):
            x = -3.234 + j * 0.222
            rod((x, s * 2.88, 0.216), (x + 0.094, s * 2.671, 0.568), 0.077, navy)
        # Foreplanes echo the sweep of the main wing.
        fore = [
            (s * y, x, z, w, h)
            for y, x, z, w, h in [
                (1.011, 3.225, 0.133, 0.987, 0.116),
                (1.887, 2.894, 0.159, 0.517, 0.077),
                (3.057, 2.101, 0.29, 0.068, 0.025),
            ]
        ]
        foil(fore[::s], white)
        pipe([(x + w, y, z) for y, x, z, w, h in fore], 0.045, orange)
    jet = store("Dart")
    for s in sides:
        strip(
            [
                [skin(row, 0.266 + (pi / 2 - 0.266) * i / 16, s) for i in range(17)]
                for row in dome[9:33]
            ],
            "0d749c",
            s < 0,
        )
    return [jet, store("Canopy")]


def export(build):
    parts = build()
    bpy.ops.object.select_all(action="DESELECT")
    for obj in parts:
        cavity(obj)
        obj.select_set(True)
    with TemporaryDirectory() as temp:
        file = str(Path(temp) / "traffic.glb")
        bpy.ops.export_scene.gltf(
            filepath=file,
            export_format="GLB",
            use_selection=True,
            use_active_scene=True,
            export_vertex_color="ACTIVE",
            export_texcoords=False,
            export_cameras=False,
        )
        run(
            [
                "gltfpack",
                "-i",
                file,
                "-o",
                str(root / "public" / ("pass-" + build.__name__ + ".glb")),
                "-kn",
                "-cc",
                "-ce",
                "ext",
                "-vp",
                "16",
            ],
            check=True,
        )
    # Give each assembled vehicle its own editable scene.
    library = bpy.data.scenes.new(build.__name__.title())
    library.world = bpy.data.worlds.new("Twilight")
    library.world.color = (0.24, 0.29, 0.45)
    for obj in parts:
        scene.collection.objects.unlink(obj)
        library.collection.objects.link(obj)
        if obj.name == "Passenger":
            for i, tilt in enumerate([0.05, -0.13, 0.14]):
                child = obj if i == 0 else obj.copy()
                if i:
                    library.collection.objects.link(child)
                child.location = ((i - 1) * 2.34, -2.395, 0)
                child.rotation_euler = (0.045, -tilt, 0.0)
        if obj.name in {"Glass", "Tube", "Canopy", "Windows"}:
            glass = bpy.data.materials.new("Fused glass")
            shader = glass.node_tree.nodes.get("Principled BSDF")
            shader.inputs["Alpha"].default_value = 0.16
            obj.data.materials[0] = glass
            obj.display_type = "WIRE"
            shader.inputs["Base Color"].default_value = (0.092, 0.39, 0.61, 1)
            shader.inputs["Roughness"].default_value = 0.12
    for pos, hue in [((6, -11, 13), (1, 0.81, 0.62)), ((-3, 8, 7), (0.31, 0.77, 1))]:
        lamp = bpy.data.lights.new("Softbox", "AREA")
        lamp.color, lamp.energy, lamp.size = hue, 7800, 16
        light = bpy.data.objects.new("Light", lamp)
        library.collection.objects.link(light)
        light.location = pos
        light.rotation_euler = (-Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Lens"))
    library.collection.objects.link(camera)
    library.camera = camera
    pos, target = {
        "tesla": ((7, -21, -3), (0, 0, 0)),
        "ampere": ((11, -31, -8), (0, 0, 0)),
        "whale": ((11, -36, -8), (-1, 0, 0)),
        "maxwell": ((16, -30, 10), (-5, 0, 3)),
        "turing": ((11, -24, 16), (0, 0, 0)),
    }[build.__name__]
    camera.location = pos
    camera.rotation_euler = (
        (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    )
    camera.data.lens = 40
    return library


cities = [export(b) for b in [tesla, ampere, whale, maxwell, turing]]
cities[2].name = "Kepler"
bpy.context.window.scene = cities[0]
bpy.data.scenes.remove(scene)
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.overlay.show_overlays = False
        view.shading.color_type = "VERTEX"
        view.region_3d.view_distance = 21
        view.region_3d.view_rotation = Vector((-0.38, 1, 0.14)).to_track_quat("-Z", "Y")
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(
    filepath=str(root / "art" / "City-Passes.blend"), compress=True
)

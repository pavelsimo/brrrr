"""Card-scale machinery. Blender +Y is along the track, -Y faces the runner."""

import sys
from math import cos, pi, sin, tau
from pathlib import Path

from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from hardware_kit import export, lathe, loft, pipe, slab, store

ink, pcb, steel, edge = "0b1021", "18263e", "435677", "93abc5"
bronze, brass, porcelain = "a95129", "ec9548", "d2ccbb"
# Reserved vertex colours for the two LED rails and the optical elements.
signal, pilot, glass = "00ffff", "ff00ff", "001aff"


def strut(a, b, w, depth, paint):
    up = (Vector(b) - Vector(a)).normalized()
    right = Vector((0, 1, 0)).cross(up).normalized()
    back = up.cross(right)
    loft(
        [
            [
                Vector(p) + u * w * right / 2 + v * depth * back / 2
                for u, v in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            ]
            for p in (a, b)
        ],
        paint,
    )


def wheel(x, y, z, radius, width, depth, paint, n=48, start=0, angle=tau):
    # Section through the lip of an aperture, extruded around Y.
    a, b = radius - width / 2, radius + width / 2
    k = min(width, depth) * 0.18
    profile = [
        (a, -depth / 2 + k),
        (a + k, -depth / 2),
        (b - k, -depth / 2),
        (b, -depth / 2 + k),
        (b, depth / 2 - k),
        (b - k, depth / 2),
        (a + k, depth / 2),
        (a, depth / 2 - k),
    ]
    loft(
        [
            [
                (
                    x + r * cos(start + angle * i / n),
                    y + d,
                    z + r * sin(start + angle * i / n),
                )
                for r, d in profile
            ]
            for i in range(n + 1)
        ],
        paint,
        True,
    )


def collar(x, y, z, r, h, paint, n=16):
    k = min(r * 0.13, h * 0.22)
    lathe(
        x,
        y,
        [
            (z - h / 2, r - k),
            (z - h / 2 + k, r),
            (z + h / 2 - k, r),
            (z + h / 2, r - k),
        ],
        paint,
        n,
    )


def post(x, y, bottom, top, radius, paint=steel):
    lathe(x, y, [(bottom, radius), (top, radius)], paint, 16)
    for h in (bottom + 0.32, top - 0.32):
        collar(x, y, h, radius * 1.21, 0.56, bronze)
        collar(x, y, h, radius * 1.26, 0.15, brass)


def bed(w, depth=6):
    slab(0, 1, -17, w * 0.92, depth - 1, 18, ink, 0.74)
    slab(0, 1, -7.91, w, depth, 1.2, steel, 1, 0.12)
    slab(0, 1, -7.27, w - 0.42, depth - 0.5, 0.2, bronze, 0.66)
    for s in [-1, 1]:
        x = s * (w / 2 - 1.6)
        slab(x, 1, -12, 1.85, depth, 8, pcb, 0.38)
        for i in range(4):
            slab(
                x,
                1 - depth / 2,
                -9.6 - i * 0.65,
                1.32,
                0.24,
                0.31,
                signal if i == 0 else steel,
            )
    for j in range(8):
        slab(
            (j - 3.5) * 0.81,
            1 - depth / 2,
            -11.65,
            0.42,
            0.71,
            6,
            bronze if j % 3 == 0 else pcb,
        )


def oscillator():
    bed(14)
    for s in [-1, 1]:
        post(5 * s, 1, -7.5, 8, 1, pcb)
        strut((6.2 * s, -0.6, -7.25), (3 * s, -0.6, 2), 1.0, 1.6, bronze)
        for i in range(6):
            slab(s * 5, 1, -6 + i * 0.88, 3.8, 4, 0.34, steel, 0.49, 0.07)
    for r, w, d, y, p in [
        (8, 1.14, 2.4, 0.62, pcb),
        (8.44, 0.24, 0.35, -0.67, edge),
        (7.39, 0.31, 0.52, -0.72, bronze),
        (7.15, 0.095, 0.15, -0.94, signal),
        (6.45, 0.82, 0.84, -0.35, ink),
        (5.09, 0.22, 0.46, 0.74, brass),
        (4.72, 0.1, 0.25, 0.7, pilot),
        (2, 1.8, 1.98, -0.1, steel),
        (1.45, 0.37, 0.45, -1.23, bronze),
        (0.91, 0.18, 0.6, -1.41, signal),
    ]:
        wheel(0, y, 5, r, w, d, p)

    def spoke(a, u, v, y, w, d, p):
        strut(
            (u * cos(a), y, 5 + u * sin(a)),
            (v * cos(a), y, 5 + v * sin(a)),
            w,
            d,
            p,
        )

    for i in range(48):
        a = tau * i / 48

        spoke(
            a,
            5.71 if i % 4 == 0 else 6.26,
            6.83,
            -0.93,
            0.32 if i % 4 == 0 else 0.13,
            0.26,
            pilot if i % 4 == 0 else edge,
        )
        if i % 4 == 0:
            spoke(a, 2.5, 6.8, 1.13, 0.58, 0.72, steel)
            spoke(a, 7.5, 8.87, -0.08, 0.94, 2.4, bronze)
            spoke(a, 7.78, 8.51, -1.31, 0.47, 0.12, brass)
    return store("Oscillator")


def hand():
    for x, z, w, p in [
        (0, 5.63, 0.32, signal),
        (-3.2, 1.4, 0.57, brass),
        (0.65, -1.9, 0.45, bronze),
    ]:
        strut((0, 0, 0), (x, 0, z), w, 0.32, p)
    wheel(0, -0.17, 0, 0.47, 0.88, 0.71, pcb, 20)
    wheel(0, -0.56, 0, 0.25, 0.46, 0.17, pilot, 16)
    return store("Escapement")


def induction():
    bed(13)
    for s in [-1, 1]:
        x = s * 3.46
        post(x, 0.4, -7.8, 15.2, 1.07, ink)
        for j in range(3):
            z = -5.4 + j * 5.36
            collar(x, 0.4, z, 2.37, 1.34, pcb)
            collar(x, 0.4, z + 0.44, 2.43, 0.22, signal)
            for k in range(5):
                collar(x, 0.4, z + 1 + k * 0.78, 1.79 - 0.09 * k, 0.43, porcelain)
            # Exposed copper helix around the insulator.
            pipe(
                [
                    (
                        x + 2.04 * cos(i * tau / 10),
                        0.4 + 2.04 * sin(i * tau / 10),
                        z + 0.9 + i * 0.077,
                    )
                    for i in range(51)
                ],
                0.214,
                bronze,
                7,
            )
        collar(x, 0.4, 10.8, 2.47, 0.94, steel)
        collar(x, 0.4, 11.38, 2.38, 0.21, pilot)
        collar(x, 0.4, 13.55, 1.98, 0.83, bronze)
        pipe(
            [(x, 0.4, 14), (x, 0.4, 15), (s * 2.7, 0.4, 15.7), (s * 1.9, 0.4, 15.7)],
            0.53,
            brass,
        )
        for y in (-1.9, 2.7):
            pipe(
                [
                    (x * 1.69, y, -7.4),
                    (x * 1.69, y, 7.9),
                    (x * 1.44, y, 8.7),
                    (x, y, 8.7),
                ],
                0.27,
                steel,
            )
    return store("Inductor")


# The blue channel marks ice for the Kepler shader. Red adds frost to the
# hanging tips and faceted shelf, leaving the pour itself deep blue.
ice, rime, shelf = "409fff", "d3f4ff", "86d1ff"


def frozen_pour(x, lip, i):
    # Sweep from inside the nozzle, turning the top of the stream outwards
    # as it falls. Each section gives forward reach, height, pitch, and radii.
    reach = 6.85 + 0.18 * i
    sections = [(3.94, lip - 0.45, 0, 1.12, 0.64)]
    for j in range(9):
        a = j * pi / 16
        sections.append(
            (
                4.3 + (reach - 4.3) * sin(a),
                lip - 0.45 - 3.2 * (1 - cos(a)),
                a,
                1.17 + 0.46 * sin(a),
                0.71 + 0.24 * sin(a),
            )
        )
    for j in range(1, 7):
        t = j / 6
        sections.append(
            (
                reach + 0.34 * sin(pi * t),
                (lip - 3.65) * (1 - t) - 0.7 * t,
                pi / 2,
                1.63 - 0.33 * sin(pi * t),
                0.95 - 0.12 * sin(pi * t),
            )
        )
    sections.extend(
        [
            (reach + 0.07, -1.68, pi / 2, 1.53, 1.11),
            (reach + 0.08, -2.32, pi / 2, 1.87, 1.56),
            (reach + 0.11, -2.89, pi / 2, 2.26, 2.11),
        ]
    )
    rows = []
    for j, (d, h, pitch, w, depth) in enumerate(sections):
        row = []
        flow = min(1, j / 7)
        for k in range(28):
            a = tau * k / 28
            # Offset the flutes down the face, flattening the waterline in the pipe.
            phase = 7 * a + 1.8 * i + 0.31 * j
            flute = flow * (0.105 * sin(phase) + 0.088 * cos(4 * a - 0.4 * j))
            u = w * cos(a) * (1 + flute) + 0.16 * flow * sin(0.52 * j + i)
            v = depth * (sin(a) * (1 + flute) - (1 - flow) * 0.42 * max(0, sin(a)) ** 2)
            row.append((x + u, -d - v * sin(pitch), h + v * cos(pitch)))
        rows.append(row)
    loft(rows, ice, True)

    # Grow the icicles from the sides of the overhang, away from the curtain.
    for side in (-1, 1):
        for j in range(5):
            u, v, h = rows[2 + j][0 if side > 0 else 14]
            length = 0.86 + 2.61 * sin(4 * j + i + side) ** 4
            loft(
                [
                    [
                        (u + side * offset + r * cos(k * tau / 6), v + r * sin(k * tau / 6), h + dz)
                        for k in range(6)
                    ]
                    for offset, r, dz in [
                        (0.38, 0.014, -length),
                        (0.24, 0.17, -0.5),
                        (-0.04, 0.34, 0),
                    ]
                ],
                rime,
            )

    # A broken, snow-covered foot spreads out over the collector.
    rows = []
    for h, radius in [(-4.05, 2.81), (-2.8, 2.43), (-2.58, 2.15), (-2.02, 1.24)]:
        row = []
        for j in range(18):
            a = tau * j / 18
            r = radius * (1 + 0.085 * sin(5 * a + i) + 0.06 * cos(8 * a))
            row.append(
                (x + r * cos(a), -reach + r * sin(a), h + 0.22 * sin(3 * a + i) + 0.11 * cos(7 * a))
            )
        rows.append(row)
    loft(rows, shelf)


def cryogen():
    bed(15, 9)
    slab(0, -5.84, -5.68, 15, 7.64, 3.91, pcb, 0.89, 0.15)
    slab(0, -5.84, -3.74, 14.76, 7.49, 0.32, shelf, 0.87, 0.11)
    for i in range(3):
        x = (i - 1) * 4.4
        z = 7.6 + 3 * i
        post(x, 1, -7.7, z - 2.1, 1.87, pcb)
        for j in range(13):
            collar(x, 1, z - 3.3 - j * 0.61, 2.13, 0.26, steel if j % 4 else edge, 12)
        # Recess the dark bore behind the lip. The two pipe caps used to coincide.
        pipe(
            [(x, 1, -6), (x, 1, z - 2.3)]
            + [
                (x, -1.6 + 2.6 * cos(a * pi / 12), z - 2.3 + 2.6 * sin(a * pi / 12))
                for a in range(1, 7)
            ]
            + [(x, -3.94, z + 0.3)],
            1.74,
            edge,
            16,
        )
        pipe([(x, -3.9, z + 0.3), (x, -4.08, z + 0.3)], 1.51, ink, 24)
        for y in [-1.6, -2.33, -3.92]:
            wheel(x, y, z + 0.3, 1.8, 0.51, 0.49, pcb, 24)
            wheel(x, y - 0.19, z + 0.3, 2.02, 0.13, 0.14, signal, 24)
        wheel(x, -4.18, z + 0.3, 1.43, 0.42, 0.21, edge, 24)
        frozen_pour(x, z + 0.3, i)
    return store("Cryostat")


def switch():
    bed(12)
    # Twin optical transceivers and a staggered backplane.
    for j in range(3):
        x = (j - 1) * 3.82
        h = [17, 22, 12][j]
        slab(x, 1, (h - 7) * 0.5, 3.62, 5.8, h + 7, pcb, 0.67, 0.21)
        slab(x, -1.8, (h - 7) * 0.5, 2.75, 0.54, h + 5, ink, 0.19)
        slab(x - 0.98, -2.14, (h - 7) * 0.5, 0.14, 0.12, h + 3, pilot)
        for i in range(int((h + 5) / 3)):
            z = h - 2.1 - 3 * i
            slab(x + 0.26, -2.16, z, 1.81, 0.61, 2.46, steel, 0.14, 0.1)
            slab(x + 0.26, -2.51, z, 1.53, 0.22, 1.73, ink, 0.1)
            for k in range(4):
                slab(
                    x + 0.26,
                    -2.68,
                    z - 0.54 + k * 0.36,
                    1.17,
                    0.23,
                    0.15,
                    signal if (j + i + k) % 5 == 1 else bronze,
                )
        for i in range(6):
            slab(x, 1, h + 0.25 + i * 0.42, 3.23, 5.22, 0.19, steel, 0.39)
        for s in [-1, 1]:
            q = x + 0.52 * s
            pipe(
                [
                    (q, 1, h),
                    (q, 1, h + 3.1),
                    (q, 0, h + 4.1),
                    (q, -2.6, h + 4.1),
                    (q, -3.54, h + 3.1),
                    (q, -3.54, h - 0.19),
                ],
                0.24,
                bronze,
            )
    for y in (-3.82, -4.29):
        for i in range(3):
            a = -5 + 6.46 * i
            strut(
                (-5.7, y, a),
                (5.7, y, a + 4.86),
                0.47,
                0.34,
                steel if y > -4 else signal,
            )
    return store("Crossbar")


def organ():
    bed(16)
    for i in range(7):
        x = 2.16 * (i - 3)
        h = [10, 16, 19, 24, 17, 13, 7][i]
        post(x, 0.4, -7.51, h, 0.94, bronze)
        collar(x, 0.4, h, 0.94, 0.11, ink)
        for z in [h - 0.42, h - 1.18, 1, -3.24]:
            collar(x, 0.4, z, 1.07, 0.26, brass)
        slab(x, -0.57, 2.6, 1.27, 0.14, 1.93, ink)
        slab(x, -0.68, 3.5, 1.42, 0.23, 0.26, brass)
        slab(x, -0.69, 2.14, 1.14, 0.11, 0.73, signal)
        for n in range(8):
            slab(
                x, -0.61, 4.71 + n * 0.5, 1.12, 0.17, 0.23, pilot if n == 7 else signal
            )
        pipe(
            [
                (x, 0.4, -5.7),
                (x, -1.84, -5.7),
                (x, -2.64, -4.9),
                (x, -2.64, -1.4),
                (x, -1.84, -0.6),
                (x, 0.4, -0.6),
            ],
            0.59,
            brass,
        )
        collar(x, -2.64, -3.16, 0.71, 1.36, pcb)
        collar(x, -2.64, -3.16, 0.74, 0.28, signal)
    return store("Resonator")


def press():
    bed(14, 9)
    for s in [-1, 1]:
        x = 5.1 * s
        post(x, 0.34, -7.5, 21, 0.77, edge)
        for h in [-4, 16]:
            collar(x, 0.34, h, 1.47, 6.2, pcb, 12)
            for j in range(6):
                collar(
                    x,
                    0.34,
                    h + 2.31 - j * 0.89,
                    1.61,
                    0.39,
                    steel if j % 3 else brass,
                    12,
                )
        pipe(
            [
                (x, 0.34, 19),
                (x, 0.34, 22),
                (x, -0.55, 23),
                (x, -2.54, 23),
                (x, -3.41, 22),
                (x, -3.41, -6.7),
            ],
            0.43,
            bronze,
        )
        for i in range(14):
            slab(x, -3.94, 1 + i * 0.84, 1.02, 0.35, 0.29, pilot if i > 10 else signal)
    for y in [-1.73, 2.39]:
        strut((-5.68, y, 14.2), (5.68, y, 19), 1, 0.8, steel)
    for z in (0, 20):
        slab(0, 0.35, z, 10.8, 6, 1.78, pcb, 0.83, 0.21)
        slab(0, 0.35, z - 0.59, 9.28, 6.12, 0.31, brass, 0.41)
        for i in range(10):
            slab(i * 0.79 - 3.54, -2.7, z + 0.12, 0.51, 0.26, 0.56, steel)
    post(0, 0.35, 12.4, 19, 2.43, edge)
    collar(0, 0.35, 12.4, 3.25, 1.32, steel)
    for i in range(7):
        slab(0, 0.35, 1.5 + i * 1.21, 6.24, 5.4, 0.96, pcb, 0.53, 0.12)
        slab(0, 0.35, 1.64 + i * 1.21, 6.48, 5.65, 0.23, bronze, 0.44)
        slab(0, -2.42, 1.6 + i * 1.21, 3.8, 0.2, 0.11, signal)
    return store("StackPress")


def anvil():
    slab(0, 0, 0, 7.69, 6.26, 2, steel, 0.77, 0.23)
    slab(0, 0, -0.87, 7.84, 6.43, 0.42, ink, 0.63, 0.1)
    slab(0, 0, -1.09, 7.34, 6.01, 0.22, pilot, 0.49)
    for i in range(14):
        strut(
            (-3.25 + 0.49 * i, -3.13, -0.52),
            (-2.87 + 0.49 * i, -3.13, 0.51),
            0.32,
            0.12,
            brass if i % 2 else ink,
        )
    return store("Ram")


def optic():
    bed(13)
    for i in range(3):
        a = tau * i / 3 + pi * 0.5
        b = a + tau / 3
        for r, y, w, d, p in [
            (10, 0.33, 1.92, 2.9, pcb),
            (10, -1.19, 0.67, 0.35, steel),
            (9.21, -1.44, 0.23, 0.36, signal),
            (7.16, -0.7, 0.33, 0.41, pilot),
            (6.14, 1.5, 1.78, 1.41, bronze),
        ]:
            strut(
                (r * cos(a), y, 4 + r * sin(a)),
                (r * cos(b), y, 4 + r * sin(b)),
                w,
                d,
                p,
            )
        wheel(10 * cos(a), -1.4, 4 + 10 * sin(a), 0.84, 0.77, 0.81, steel, 12)
        wheel(10 * cos(a), -1.87, 4 + 10 * sin(a), 0.41, 0.63, 0.32, pilot, 12)
        for k in range(6):
            f = (k + 0.5) / 6

            x = f * cos(a) + (1 - f) * cos(b)
            z = f * sin(a) + (1 - f) * sin(b)
            end = 14 - 3 * f
            strut(
                (10 * x, 0.33, 4 + 10 * z),
                (end * x, 0.33, 4 + end * z),
                0.76,
                1.94,
                steel,
            )
    wheel(0, -0.19, 4, 2.89, 0.44, 1.06, steel)
    wheel(0, -0.88, 4, 2.63, 0.19, 0.12, signal)
    return store("RayGate")


def singularity():
    bed(17)
    for s in [-1, 1]:
        post(6 * s, 0.41, -7, 11, 1.32, pcb)
        for j in range(7):
            collar(6 * s, 0.41, -6 + j * 0.61, 1.8, 0.36, steel, 12)
    for r, w, y, d, p in [
        (8.6, 1.1, 0.38, 2.54, pcb),
        (9.2, 0.27, 0.39, 2, edge),
        (8, 0.37, -1, 1, bronze),
        (7.62, 0.16, -1.31, 0.47, signal),
        (6.8, 0.5, 0.5, 2, ink),
        (6.43, 0.11, -0.33, 0.27, pilot),
    ]:
        wheel(0, y, 5, r, w, d, p, 56)
    for i in range(16):
        a = i * tau / 16
        for u, v, y, w, d, p in [
            (8, 10, 0.4, 2.2, 3.88, steel),
            (8.5, 9.72, -1.6, 1.82, 0.38, pcb),
            (8.58, 9.51, -1.87, 0.32, 0.13, pilot if i % 4 == 0 else bronze),
        ]:
            strut(
                (u * cos(a), y, 5 + u * sin(a)),
                (v * cos(a), y, 5 + v * sin(a)),
                w,
                d,
                p,
            )
    return store("EventHorizon")


def vault():
    bed(16)
    for i in range(-2, 3):
        x = 3.12 * i
        h = 22 - abs(i) * 4
        y = abs(i) * 0.97
        slab(x, y, (-7 + h) * 0.5, 2.92, 3, h + 7, pcb, 0.53, 0.21)
        for sign in [-1, 1]:
            slab(x + 1.21 * sign, y - 1.38, (h - 7) * 0.5, 0.19, 0.37, h + 6, brass)
            slab(x + 0.94 * sign, y - 1.51, (h - 7) * 0.5, 0.09, 0.16, h + 6, signal)
        for j in range(3):
            slab(x, y - 1.61, -4 + 1.27 * j, 1.76, 0.49, 0.91, ink, 0.16)
            slab(x, y - 1.95, -4 + 1.27 * j, 1.26, 0.18, 0.13, pilot)
        for k in range(2):
            u = x + 0.14 * i
            v = 1 + k * (h - 2) * 0.5
            loft(
                [
                    [
                        (u + cos(pi * j / 2) * r, y - 1.84 + sin(pi * j / 2) * r, z)
                        for j in range(4)
                    ]
                    for z, r in [(v, 0.07), (v + h * 0.25, 1.45), (v + h * 0.47, 0.07)]
                ],
                glass,
            )
        for z in [0, h + 0.84]:
            slab(x, y, z, 3.11, 4, 0.46, bronze, 0.67, 0.09)
            slab(x, y, z + 0.33, 2.81, 3.78, 0.16, pilot, 0.56)
    return store("LightVault")


parts = [
    oscillator(),
    hand(),
    induction(),
    cryogen(),
    switch(),
    organ(),
    press(),
    anvil(),
    optic(),
    singularity(),
    vault(),
]
export("Silicon", parts, 24, 126, 2)

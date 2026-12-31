"""Generate the casting line and liquid cooling loop. See DEVELOPMENT.md for the build command."""

import sys
from math import cos, pi, sin, tau
from pathlib import Path

from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).parent))
import hardware_kit as kit
from hardware_kit import lathe, loft, pipe, slab, store

navy, shadow, steel, silver = "17233d", "111127", "455574", "b3becb"
orange, gold = "f98226", "ffbe33"
bronze, fire = "aa4d32", "fff704"


def beam(a, b, w, d, color):
    axis = Vector(b) - Vector(a)
    up = axis.normalized()
    cross = Vector((0, 1, 0)).cross(up).normalized()
    back = up.cross(cross).normalized()
    loft(
        [
            [
                Vector(p) + x * w * 0.5 * cross + y * d * 0.5 * back
                for x, y in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            ]
            for p in (a, b)
        ],
        color,
    )


def caster():
    # The origin sits on the glowing die. The metal falls onto it from the lip.
    slab(0, 0, -8, 6.8, 6.8, 14, navy, 0.6)
    for i in range(8):
        slab(
            0,
            0,
            -1.7 - i * 1.52,
            7.36,
            7.36,
            0.32,
            bronze if i % 3 == 0 else steel,
            0.6,
        )
    slab(0, 0, -0.85, 8.36, 8.36, 0.8, steel, 0.49, 0.11)
    slab(0, 0, -0.28, 7.6, 7.6, 0.47, shadow, 0.5)
    slab(0, 0, -0.10, 5.75, 5.75, 0.28, fire, 0.24)
    for side in (-1, 1):
        for i in range(-4, 5):
            slab(4 * side, i * 0.74, -0.45, 1.3, 0.43, 0.48, gold)
            slab(i * 0.74, 4 * side, -0.45, 0.43, 1.3, 0.48, gold)
        for i in (-1, 1):
            slab(side * 3.23, i * 3.23, 0, 1.62, 1.62, 1.17, bronze, 0.33, 0.13)
            lathe(side * 3.23, i * 3.23, [(0.58, 0.44), (0.75, 0.44)], steel, 8)
    # Shoulder, crank, hydraulic pistons, service loops and wrist.
    lathe(10, 0, [(-18, 3.8), (-1, 3.8), (0.3, 3.24)], navy)
    for i, c in enumerate((orange, steel, shadow, gold)):
        lathe(10, 0, [(-1.5 + i * 0.63, 3.86), (-1.03 + i * 0.63, 3.86)], c)
    a, b, c = (10, 0, 1.5), (13.7, 0, 10.45), (5, 0, 13.2)
    for s, t, w in [(a, b, 2.7), (b, c, 1.86)]:
        beam(s, t, w, 2.55, orange)
        for sign in (-1, 1):
            beam(
                (s[0], sign * 1.29, s[2]),
                (t[0], sign * 1.29, t[2]),
                w * 0.58,
                0.17,
                gold,
            )
    pipe([(10, -1.52, 3), (10, -1.52, 6.7)], 0.41, navy)
    pipe([(10, -1.52, 6.5), (11.3, -1.52, 10)], 0.24, silver)
    pipe(
        [
            (11, 0, 1),
            (14.6, 0, 4),
            (16.1, 0, 10),
            (15.6, 0, 12.4),
            (14, 0, 13.2),
            (6, 0, 14.4),
            (5, 0, 13),
        ],
        0.23,
        shadow,
    )
    for x, _, z in (a, b, c):
        pipe([(x, -1.62, z), (x, 1.62, z)], 1.84, navy, 20)
        for sign in (-1, 1):
            for depth, r, col in [
                (1.74, 1.53, orange),
                (1.85, 1.04, steel),
                (1.99, 0.64, gold),
            ]:
                pipe([(x, sign * (depth - 0.18), z), (x, sign * depth, z)], r, col, 12)
    # Ladle with an insulated handle and two trunnions. Its rim passes through
    # (0,0,6.2) so the runtime stream stays attached on both sides of the hall.
    tilt = Matrix.Rotation(-0.92, 3, "Y")
    pivot = Vector((0, 0, 6.2)) - tilt @ Vector((-2.64, 0, 1.86))
    first = len(kit.points)
    lathe(0, 0, [(-1.85, 1.91), (-1.53, 2.14), (1.82, 2.61)], bronze, 32)
    for z, r, col in [
        (-1.5, 2.28, shadow),
        (-0.54, 2.41, orange),
        (0.15, 2.54, navy),
        (1.6, 2.73, steel),
    ]:
        lathe(0, 0, [(z, r), (z + 0.21, r)], col, 32)
    lathe(0, 0, [(1.81, 2.6), (1.86, 2.64)], fire, 32)
    for i in range(first, len(kit.points)):
        kit.points[i] = pivot + tilt @ Vector(kit.points[i])
    for sign in (-1, 1):
        pipe(
            [c, (4.9, sign * 2.85, 12.8), (pivot.x, sign * 2.85, pivot.z)], 0.38, orange
        )
        pipe([(pivot.x, sign * 2, pivot.z), (pivot.x, sign * 3.1, pivot.z)], 0.82, navy)
        pipe(
            [(pivot.x, sign * 3.1, pivot.z), (pivot.x, sign * 3.28, pivot.z)],
            0.51,
            gold,
        )
    return store("Caster")


def kiln():
    # Vertical memory furnace with a hot core behind slotted heat shields.
    lathe(0, 0, [(-16, 3.73), (6, 3.73), (6.37, 3.37), (18, 3.37)], navy, 20)
    lathe(0, 0, [(6.4, 3.5), (15, 3.5)], fire, 24)
    for i in range(12):
        a = i * pi / 6
        pipe(
            [(3.55 * cos(a), 3.55 * sin(a), 6), (3.55 * cos(a), 3.55 * sin(a), 15.1)],
            0.65,
            bronze,
            8,
        )
    for i in range(10):
        z = -14 + 2.18 * i
        lathe(0, 0, [(z, 3.81), (z + 0.34, 4.14)], steel, 16)
    for z, col in [
        (4.8, bronze),
        (5.4, orange),
        (6.1, steel),
        (14.5, steel),
        (15.4, bronze),
        (16.8, orange),
        (17.65, steel),
    ]:
        lathe(0, 0, [(z, 4.21), (z + 0.52, 4.21)], col, 24)
    lathe(0, 0, [(18, 3.52), (18.2, 3.52)], fire, 24)
    return store("Kiln")


# The runtime distinguishes the glass paints by their green channel. Encode
# distance along the hardline in red so the current follows every elbow.
nickel, titanium, graphite, gasket = "748797", "3e5061", "192332", "080e1a"
copper, edge, led, status = "b56840", "bbcdd2", "28eeff", "ff8815"
liquid, vessel = "0094ff", "004aff"


def tube(route, r, color=liquid, bend=1.6):
    # Put a true quarter circle in each orthogonal bend.
    pts = list(map(Vector, route))
    rings = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        u, v = (a - b).normalized(), (c - b).normalized()
        center = b + (u + v) * bend
        for i in range(9):
            angle = i * pi / 16
            rings.append(center - bend * (u * sin(angle) + v * cos(angle)))
    rings.append(pts[-1])
    start = len(kit.colors)
    pipe(rings, r, color, 20 if color == liquid else 10)
    if color == liquid:
        length = 0
        for i, p in enumerate(rings):
            if i:
                length += (p - rings[i - 1]).length
            for j in range(20):
                kit.colors[start + 4 * (20 * i + j)] = length / 100


def coupling(p, axis, r):
    # Recessed seals between the compression nut and the knurled collar.
    def ring(a, b, size, col, n=24):
        pipe(
            [Vector(p) + Vector(axis) * a * r, Vector(p) + Vector(axis) * b * r],
            size * r,
            col,
            n,
        )

    for a, b, size, col in [
        (-0.54, -0.34, 1.58, gasket),
        (-0.35, -0.2, 1.62, nickel),
        (-0.2, 0.43, 1.55, graphite),
        (0.43, 0.56, 1.47, copper),
        (0.55, 0.79, 1.19, gasket),
        (0.74, 0.87, 1.24, led),
        (0.87, 0.98, 1.2, titanium),
        (0.98, 1.06, 1.11, edge),
    ]:
        ring(a, b, size, col, 10 if col == graphite else 16)


def flange(x, y, z, r, profile):
    # Annular sections along the socket axis. The backs stay hollow.
    k = 40
    loft(
        [
            [
                (
                    x + r * scale * cos(a * tau / k),
                    y - depth,
                    z + r * scale * sin(a * tau / k),
                )
                for a in range(k)
            ]
            for depth, scale in profile
        ],
        graphite,
    )
    # loft closes both ends, so use just the radial faces here.
    del kit.faces[-2:]


def loop():
    # Acrylic reservoir with tension rods, sight gauge and an isolated pump motor.
    x = -6.55
    lathe(x, 0, [(-18, 3.8), (-1.3, 3.8), (-0.2, 4.35)], graphite, 32)
    start = len(kit.colors)
    lathe(x, 0, [(0.25, 4.04), (14.6, 4.04)], vessel, 48)
    # Interpolate fill height independently of instance scale and elevation.
    for i in range(48):
        kit.colors[start + 4 * (48 + i)] = 1
    for side in (-1, 1):
        for off, w, h, col in [
            (-0.32, 4.16, 0.22, gasket),
            (-0.13, 4.27, 0.13, led),
            (0, 4.48, 0.24, nickel),
            (0.24, 4.56, 0.84, graphite),
            (1.08, 4.45, 0.14, copper),
            (1.22, 4.29, 0.43, gasket),
            (1.65, 4.07, 0.28, titanium),
            (1.94, 3.99, 0.74, graphite),
            (2.68, 3.56, 0.11, led),
            (2.79, 3.36, 0.71, titanium),
            (3.5, 2.77, 0.5, gasket),
        ]:
            z = 7.5 + side * (6.61 + off)
            lathe(x, 0, sorted([(z, w), (z + h * side, w)]), col, 32)
    for i in range(8):
        a = (i + 0.5) * tau / 8
        u, v = x + 4.14 * cos(a), 4.14 * sin(a)
        lathe(u, v, [(0.75, 0.13), (14.4, 0.13)], nickel, 8)
        for z in [1.01, 13.83]:
            lathe(u, v, [(z - 0.24, 0.26), (z + 0.18, 0.26)], gasket, 8)
        for z in [-0.3, 15.26]:
            lathe(u, v, [(z - 0.13, 0.19), (z + 0.13, 0.19)], edge, 6)
    slab(x, -4.05, 7.5, 0.87, 0.24, 13.2, graphite, 0.08)
    for i in range(21):
        slab(
            x - 0.1,
            -4.19,
            2.4 + i * 0.52,
            0.54 if i % 5 == 0 else 0.26,
            0.08,
            0.063,
            edge if i > 14 else led,
        )
    # Rigid nickel feed and return lines over the reservoir lid.
    for j in [-1, 1]:
        tube(
            [(x + j, 0, 17.4), (x + j, 0, 21.5), (x + j, 7, 21.5), (x + j, 7, -14)],
            0.68,
            titanium,
        )
        coupling((x + j, 0, 18), (0, 0, 1), 0.68)
    # Pump volute, radial fins and machined impeller ring.
    slab(5.76, 1, -1.7, 12.76, 7.3, 31, graphite, 1.38, 0.36)
    for i in range(22):
        slab(0.44 + i * 0.51, -2.8, -7.2, 0.21, 1.6, 11.4, titanium, 0.06)
    for side in [-1, 1]:
        u = 5.76 + side * 5.61
        slab(u, -2.6, 6, 0.83, 1.08, 15.3, gasket, 0.23, 0.09)
        slab(u, -3.18, 6, 0.32, 0.11, 14, titanium, 0.05)
        for j in range(5):
            slab(
                u, -3.28, 12 - j * 0.35, 0.27, 0.11, 0.14, status if j == 0 else nickel
            )
    for j in range(5):
        slab(5.76, 1, 14.4 + j * 0.48, 11.1 - j * 0.63, 6.8, 0.26, titanium, 1)
    x0, z0 = 5.76, 5.55

    def wheel(r, a, b, col, n=40):
        pipe([(x0, -a, z0), (x0, -b, z0)], r, col, n)

    for radius, a, b, col, n in [
        (6.52, 2.45, 3.54, gasket, 12),
        (6.16, 3.52, 3.72, nickel, 12),
        (5.97, 3.71, 4.02, graphite, 12),
        (5.63, 4, 4.14, copper, 40),
        (5.32, 4.12, 4.37, gasket, 48),
        (4.72, 4.35, 4.44, led, 48),
        (4.57, 4.4, 4.58, titanium, 48),
        (4.3, 4.56, 4.75, gasket, 48),
        (3.97, 4.72, 4.83, liquid, 48),
        (3.66, 4.81, 4.94, graphite, 48),
        (2.19, 4.92, 5.19, gasket, 20),
        (1.97, 5.17, 5.27, nickel, 32),
        (1.77, 5.24, 5.39, led, 32),
        (1.65, 5.37, 5.57, graphite, 32),
        (1.19, 5.54, 5.75, titanium, 8),
    ]:
        wheel(radius, a, b, col, n)
    flange(x0, -4.33, z0, 5.22, [(0, 1), (0.26, 0.97), (0.26, 0.92), (0, 0.91)])
    for i in range(12):
        a = tau * i / 12
        b = x0 + cos(a) * 5.52
        c = z0 + sin(a) * 5.52
        pipe([(b, -4.01, c), (b, -4.24, c)], 0.244, nickel, 8)
        pipe([(b, -4.23, c), (b, -4.26, c)], 0.133, gasket, 6)

    # Glass loops are cantilevered in front of the heat exchanger. Straight
    # legs pass through compression fittings and below the coolant line.
    for i, (u, h) in enumerate(
        [(-6.54, 1.4), (-6.54, 13.46), (1.33, 1.84), (10.2, 9.52)]
    ):
        depth = 7.26 if i != 1 else 8.86
        r = 0.86 if i < 2 else 0.75
        if i == 1:
            route = [
                (u, -3.93, h),
                (u, -depth, h),
                (1.33, -depth, h),
                (1.33, -depth, 9.52),
                (1.33, -3.25, 9.52),
            ]
            coupling((1.33, -4.66, 9.52), (0, -1, 0), r)
        elif i == 0:
            route = [(u, -3.96, h), (u, -depth, h), (u, -depth, -16)]
        else:
            route = [(u, -3.25, h), (u, -depth, h), (u, -depth, -16)]
        tube(route, r)
        coupling((u, -4.72, h), (0, -1, 0), r)
        if i != 1:
            coupling((u, -depth, -3.02), (0, 0, 1), r)
    return store("Loop")


def impeller():
    # Curved blades on a separate shaft so the fittings stay stationary.
    # This local origin is the centre of rotation, facing down Blender -Y.
    for i in range(14):
        rows = []
        for j in range(6):
            t = j / 5
            a = i * tau / 14 + 0.48 * t - 0.18 * t * t
            r = 2.07 + t * 1.55
            v = Vector((cos(a), 0, sin(a)))
            u = Vector((sin(a), 0, -cos(a)))
            rows.append(
                [
                    r * v + w * u + Vector((0, y, 0))
                    for w, y in [
                        (-0.14, 0.06),
                        (0.18, -0.11),
                        (0.11, -0.16),
                        (-0.22, 0.04),
                    ]
                ]
            )
        loft(rows, nickel)
    return store("Impeller")


def radiator():
    # Deep parallel fins recessed in a milled, chamfered cooler shroud.
    slab(0, 0, 1, 26, 4.6, 55, gasket, 1)
    for bank in range(3):
        z = -13 + bank * 16
        for j in range(47):
            x = (j - 23) * 0.496
            slab(x, -2.7, z, 0.14, 2.12, 14.6, graphite)
        for side in (-1, 1):
            x = side * 12.23
            slab(x, -2.9, z, 1.42, 2.3, 15.9, graphite, 0.5, 0.16)
            slab(x, -4, z, 0.29, 0.22, 14.86, nickel)
            slab(x, -4.14, z + 4, 0.18, 0.1, 3.2, led)
            for i in range(3):
                slab(
                    x,
                    -4.14,
                    z - 5 + i * 0.63,
                    0.24,
                    0.14,
                    0.29,
                    copper if i else status,
                )
        slab(0, -2.85, z + 7.56, 25.9, 2.73, 0.86, graphite, 0.47, 0.12)
        slab(0, -4.2, z + 7.34, 21, 0.11, 0.088, nickel)
        for y in [4.52, 5.76]:
            tube(
                [(-12, -y, z - 3), (-4, -y, z - 3), (-4, -y, z + 2), (12, -y, z + 2)],
                0.42,
                copper,
                1.12,
            )
    return store("Radiator")


def interceptor(x, y, z):
    # A swept wing, two vertical tail fins and a faceted glass canopy.
    def part(outline, b, t, col):
        loft([[(x + i, y + j, z + k) for i, j in outline] for k in [b, t]], col)

    part(
        [
            (0, -2.62),
            (0.33, -1),
            (0.48, -0.17),
            (1.71, 1.08),
            (1.72, 1.31),
            (0.53, 1.24),
            (0.48, 2.1),
            (-0.48, 2.1),
            (-0.53, 1.24),
            (-1.72, 1.31),
            (-1.71, 1.08),
            (-0.48, -0.17),
            (-0.33, -1),
        ],
        0,
        0.17,
        nickel,
    )
    slab(x, y + 0.27, z + 0.21, 0.6, 3.04, 0.41, edge, 0.24, 0.082)
    slab(x, y - 0.65, z + 0.43, 0.43, 1.23, 0.36, gasket, 0.18, 0.11)
    for sign in (-1, 1):
        cx = x + sign * 0.42
        pipe(
            [(cx, y + 1.66, z + 0.36), (cx + sign * 0.22, y + 2, z + 1.03)],
            0.123,
            titanium,
            5,
        )
        pipe([(cx, y, z + 0.23), (cx, y + 2.01, z + 0.23)], 0.242, graphite, 8)
        pipe([(cx, y + 2, z + 0.23), (cx, y + 2.04, z + 0.23)], 0.15, led, 8)
        slab(x + sign * 1.6, y + 1.16, z + 0.17, 0.18, 0.27, 0.12, status)


def flight_deck():
    # One low silhouette downriver of the NVLink outlet. The runway is
    # asymmetric and flares over a much narrower waterline.
    outline = [
        (-2.51, -24),
        (2.84, -24),
        (5, -18),
        (5, 18),
        (3.8, 22),
        (-3.82, 22),
        (-4.83, 20),
        (-4.83, -17),
    ]
    for scaleA, scaleB, z0, z1, col in [
        (0.61, 0.77, -2, 0.63, gasket),
        (0.77, 0.8, 0.63, 1.03, copper),
        (0.8, 1, 1.03, 4.52, graphite),
        (1, 1.01, 4.52, 4.79, nickel),
        (1.01, 1.01, 4.79, 6.45, gasket),
    ]:
        loft(
            [
                [(a * scale, b * scale, z) for a, b in outline]
                for scale, z in [(scaleA, z0), (scaleB, z1)]
            ],
            col,
        )
    deck = [
        (-3.4, -24.3),
        (3.4, -24.3),
        (4.38, -19),
        (4.38, -11),
        (6.1, -8),
        (6.1, 14.4),
        (4.72, 17.1),
        (4.72, 22.58),
        (-5.38, 22.58),
        (-7, 16),
        (-7, 8),
        (-5.6, 4),
        (-5.6, -4),
        (-7.12, -6),
        (-7.12, -10.9),
        (-3.8, -16.6),
    ]
    for a, b, z0, z1, col in [
        (0.88, 1, 5.51, 6.48, titanium),
        (1, 1, 6.48, 6.81, gasket),
        (1, 1, 6.81, 6.96, nickel),
        (1, 1, 6.96, 7.14, graphite),
    ]:
        loft([[(i * s, j * s, z) for i, j in deck] for s, z in [(a, z0), (b, z1)]], col)
    for i, (u, v) in enumerate(deck):
        a, b = deck[i - 1]
        pipe([(u, v, 6.61), (a, b, 6.61)], 0.062, led, 6)
    for sign in (-1, 1):
        for j in range(9):
            y = j * 4.1 - 15.31
            x = sign * 4.97
            slab(x, y, 5.44, 0.52, 3.5, 1.12, graphite, 0.25, 0.13)
            slab(x + sign * 0.27, y, 5.55, 0.14, 2.94, 0.37, gasket)
            for i in range(-2, 3):
                slab(
                    x + sign * 0.36,
                    y + i * 0.51,
                    5.56,
                    0.12,
                    0.27,
                    0.13,
                    status if j % 3 == 0 else edge,
                )
            slab(x * 0.97, y + 1.89, 4.63, 0.69, 0.34, 2.6, titanium, 0.11)
        # Illuminated catapult guides and a broken centre stripe.
        slab(sign * 2.35 - 0.41, -0.5, 7.147, 0.13, 45.21, 0.021, edge)
        slab(sign * 2.18 - 0.41, -0.5, 7.152, 0.061, 45.21, 0.028, led)
        for j in range(18):
            y = j * 2.46 - 22.72
            slab(sign * 2.61 - 0.41, y, 7.19, 0.25, 0.15, 0.13, status)
        for j in range(6):
            slab(sign * 1.42 - 0.41, -22 + j * 0.38, 7.19, 1.22, 0.19, 0.075, edge)
    for j in range(21):
        slab(-0.41, -21.6 + j * 2.1, 7.19, 0.13, 1.22, 0.04, gold)
    for j in range(4):
        slab(0.55, 11.6 + j * 0.76, 7.18, 7.63, 0.08, 0.04, nickel)
    for x, y in [
        (-4.79, -7.85),
        (-4.13, 3.86),
        (-4.78, 10.45),
        (-4.78, 16.3),
        (3.85, -5.7),
    ]:
        interceptor(x, y, 7.29)
    # Offset island with overhanging glazed head, antennae and radar.
    x = 4.33
    for z, w, d, h, col in [
        (8.8, 2.9, 11.45, 3.66, titanium),
        (10.8, 3.18, 12.06, 0.53, graphite),
        (11.4, 2.83, 9.33, 0.81, nickel),
        (12.47, 2.54, 8.35, 1.68, graphite),
        (13.47, 3.74, 9.78, 0.44, titanium),
        (14.26, 3.72, 9.42, 1.23, gasket),
        (14.84, 3.93, 9.97, 0.28, nickel),
        (15.58, 2.14, 5.88, 1.32, titanium),
    ]:
        slab(x, 6, z, w, d, h, col, 0.48, 0.088)
    for i in range(13):
        slab(
            x - 1.866,
            2.38 + i * 0.6,
            14.23,
            0.057,
            0.47,
            0.42,
            led if i % 4 else status,
        )
    for i in [-1, 0, 1]:
        slab(x + i * 0.79, 1.27, 14.23, 0.62, 0.096, 0.38, led)
    for y, h in [(4, 22.3), (8, 19.5)]:
        lathe(x, y, [(15.66, 0.68), (h - 1.72, 0.31), (h, 0.13)], graphite, 10)
        for i in range(3):
            slab(x, y, h - 1.02 - 0.88 * i, 3.09 + i * 0.65, 0.22, 0.21, nickel)
        slab(x, y, h - 1.53, 3.73, 0.65, 0.82, graphite, 0.24)
        lathe(x, y, [(h, 0.19), (h + 0.29, 0.19)], status, 8)
    for y in [2.26, 10.58]:
        lathe(
            x,
            y,
            [
                (14.74, 0.34),
                (15.52, 0.46),
                (15.75, 0.88),
                (16.4, 0.88),
                (16.85, 0.54),
                (17, 0.22),
            ],
            edge,
            12,
        )
    return store("FlightDeck")


kit.export(
    "Carriers",
    [caster(), kiln(), loop(), impeller(), radiator(), flight_deck()],
    38,
    182,
    4,
)

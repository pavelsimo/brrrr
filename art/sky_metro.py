"""Rubin's suspended metro. Blender Z up, travel along +X, cab centre at zero.

npx --yes --package=gltfpack@1.3.0 -- blender -b --factory-startup --python-exit-code 1 -P art/sky_metro.py
"""

import sys
from math import cos, pi, sin
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
import hardware_kit as kit
from hardware_kit import loft, pipe, root, scene, slab, store

# Full red marks illuminated glass and lamps in the game's vertex paint.
ink, rubber, steel, silver = "142139", "091426", "415270", "a0b6ca"
lagoon, teal, ivory, orange = "07575d", "167d86", "f7dfb0", "f56516"
amber, lamp, pearl = "ff7912", "ffab30", "ffe594"
sides = (-1, 1)


def outline(a, b, r, steps=5):
    """Rounded rectangle, counterclockwise, beginning at the right shoulder."""
    for k, (x, y) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for j in range(steps + 1):
            t = (k + j / steps) * pi / 2
            yield x * (a - r) + r * cos(t), y * (b - r) + r * sin(t)


def hull(profile, color):
    # The windshield narrows into the brow. Each ring specifies the
    # height, half-length, half-width, corner radius and nose offset.
    loft([[(x + dx, y, z) for x, y in outline(a, b, r)] for z, a, b, r, dx in profile], color, True)


def panel(x, y, z, width, height, radius, depth, color):
    loft(
        [
            [(x + u, v, z - w) for u, w in outline(width / 2, height / 2, radius, 3)]
            for v in (y - depth / 2, y + depth / 2)
        ],
        color,
        True,
    )


def disc(x, y, z, radius, length, color):
    pipe([(x, y - length / 2, z), (x, y + length / 2, z)], radius, color, 24)


def skin(rows, colors, flip=False):
    """Sweep a strip of connected quads with a paint ramp along the section."""
    for i, row in enumerate(rows):
        color = colors if isinstance(colors, str) else colors[i]
        offset = len(kit.points)
        for j, p in enumerate(row):
            kit.emit(p, color)
            if i and j:
                a = offset + j
                face = (a - 1 - len(row), a - len(row), a, a - 1)
                kit.smooth.append(len(kit.faces))
                kit.faces.append(face[::-1] if flip else face)


def gasket(x, y, z, width, height, radius, depth, color):
    # Round off the corners of a recessed panel without a flat luminous decal.
    profile = list(outline(width / 2, height / 2, radius))
    for k in range(4):
        corner = profile[6 * k : 6 * k + 6]
        corner += [
            (
                max(u for u, v in corner) if k in [0, 3] else min(u for u, v in corner),
                max(v for u, v in corner) if k < 2 else min(v for u, v in corner),
            )
        ]
        loft([[(x + u, y + t, z + v) for u, v in corner] for t in (depth, -depth)], color)


def gondola(cab):
    # Horizontal sections wrap continuously around the front. Pull the
    # bonnet forward and drop the porcelain chin underneath the headlights.
    def ring(z, a, b, r, extra=0, drop=0):
        nose = extra if cab else 0
        points = []
        for j, (x, y) in enumerate(outline(a + nose / 2, b, r, 10)):
            x += nose / 2
            t = max(0, min(1, (x - 0.1) / 1.45)) if cab else 0
            if j in [11, 33] and drop is not None:
                # Intermediate vertices carry the S-shaped chin up the side.
                x0 = points[-1][0]
                for i in range(1, 13):
                    u = x0 + (x - x0) * i / 13
                    f = max(0, min(1, (u - 0.1) / 1.45)) if cab else 0
                    points.append((u, y, z - drop * f * f * (3 - 2 * f)))
            points.append((x, y, z - (drop or 0) * t * t * (3 - 2 * t)))
        return points + [points[0]]

    def band(profile):
        skin([ring(*p) for c, *p in profile], [c for c, *p in profile])

    # Double return at the belt line makes a real panel seam. The underside
    # gets warm reflected light from the street, then a cool edge at the sill.
    band(
        [
            ("b78261", -1.91, 1.52, 0.5, 0.36),
            ("ce9d75", -1.89, 2.1, 0.82, 0.65, 0.44),
            ("d49e71", -1.86, 2.34, 1.02, 0.65, 0.44, 0.04),
            ("dbab83", -1.8, 2.42, 1.14, 0.76, 0.56, 0.08),
            ("ecc49a", -1.68, 2.71, 1.47, 0.88, 0.62, 0.16),
            (ivory, -1.47, 2.89, 1.71, 0.96, 0.67, 0.23),
            (ivory, -1.21, 3.01, 1.84, 0.98, 0.73, 0.34),
            ("f8dfaf", -0.91, 3.08, 1.9, 1, 0.77, 0.42),
            ("c9906b", -0.87, 3.06, 1.88, 1, 0.77, 0.42),
            (ink, -0.85, 3.05, 1.87, 1, 0.77, 0.42),
        ]
    )
    # Seal the keel with a flush inspection cover and twin recessed light guides.
    slab(0, 0, -1.89, 3.33, 1.14, 0.07, "996949", 0.45, 0.014)
    slab(0, 0, -1.932, 3.26, 1.08, 0.044, "dfa578", 0.43, 0.012)
    for s in sides:
        slab(0, s * 0.26, -1.961, 2.1, 0.15, 0.035, "ac6232", 0.075)
        slab(0, s * 0.26, -1.982, 1.94, 0.08, 0.023, lamp, 0.036)
    band(
        [
            ("071824", -0.86, 3.07, 1.89, 1, 0.76, 0.42),
            ("0b3946", -0.81, 3.1, 1.92, 1, 0.79, 0.42),
            (lagoon, -0.62, 3.12, 1.94, 1, 0.83, 0.37),
            ("0b5157", -0.39, 3.13, 1.945, 1, 0.82, 0.13),
            ("0d5963", -0.26, 3.13, 1.94, 1, 0.81),
            ("082032", -0.19, 3.1, 1.91, 1, 0.78),
            (ink, -0.19, 3.01, 1.76, 1, 0.76),
        ]
    )
    band(
        [
            (ink, 1.25, 2.925, 1.61, 0.85, 0.31),
            ("0b314b", 1.25, 2.99, 1.69, 0.9, 0.34),
            (lagoon, 1.31, 2.985, 1.7, 0.91, 0.31),
            ("17687b", 1.51, 2.88, 1.6, 0.92, 0.27),
            ("329099", 1.61, 2.8, 1.52, 0.96, 0.24),
        ]
    )
    band([(ivory, 1.6, 2.82, 1.54, 0.96, 0.24), (ivory, 1.68, 2.73, 1.45, 0.95, 0.21)])
    hull(
        [
            (1.67, 2.8, 1.455, 0.95, 0.08 if cab else 0),
            (1.8, 2.52, 1.25, 0.9, 0.06 if cab else 0),
            (1.87, 2.24, 0.92, 0.82, 0),
        ],
        lagoon,
    )

    # The gangway ends are solid. Open the cab all the way around the
    # front corners, using swept pillars along the sloped windscreen.
    def rim(t):
        return ring(
            -0.23 + 1.52 * t,
            3.11 - 0.125 * t,
            1.925 - 0.24 * t + 0.052 * sin(t * pi),
            1 - 0.1 * t,
            0.8 - 0.46 * t + 0.065 * sin(t * pi),
            None,
        )

    steps = [i / 8 for i in range(9)]
    windows = [rim(t) for t in steps]
    skin([row[11:33] for row in windows], lagoon)
    if not cab:
        skin([row[33:44] + row[:11] for row in windows], lagoon)
    for s in sides:
        # Gently curved waist, inset rubber reveal and cabin end pillars.
        for x in [-2.2, 0.03, 1.28] if cab else [-2.2, -1.03, 1.03, 2.2]:
            pipe(
                [
                    (x - 0.09 * t * (x / 2.2), s * abs(row[10][1]), row[10][2])
                    for t, row in zip(steps, windows)
                ],
                0.076 if abs(x) < 2 else 0.13,
                ink if abs(x) < 2 else lagoon,
                10,
            )
        # Continuous black ceramic frit follows the curved glass.
        if not cab:
            gasket(0, 1.82 * s, 0.52, 4.31, 1.52, 0.27, 0.1, ink)
        for t in (0.03, 0.972):
            row = rim(t)
            path = row[10:12] if s == 1 else row[32:34]
            pipe(path, 0.061, ink, 8)
        if cab:
            for index in (4, 8):
                pipe([row[index] if s == 1 else row[43 - index] for row in windows], 0.067, ink, 10)
        # Recessed amber running light and the joint around its removable cover.
        for x in (-1.47, 0.24 if cab else 1.47):
            pipe(
                [
                    (x, s * y, z)
                    for y, z in [
                        (1.908, -0.91),
                        (1.85, -1.21),
                        (1.72, -1.47),
                        (1.473, -1.68),
                        (1.14, -1.8),
                        (0.82, -1.89),
                        (0.46, -1.914),
                    ]
                ],
                0.014,
                "795646",
                6,
            )
        lamp_x = -0.62 if cab else 0
        for d, length, h, color in [
            (0, 1.64, 0.245, "ae6033"),
            (0.026, 1.53, 0.19, amber),
            (0.048, 1.35, 0.114, pearl),
        ]:
            # Follow the belly's tangent so the light reads at a grazing angle.
            loft(
                [
                    [
                        (lamp_x + u, s * (1.83 + 0.49 * v) + y, -1.3 + v)
                        for u, v in outline(length / 2, h / 2, h * 0.49)
                    ]
                    for y in (s * d + 0.052, s * d - 0.052)
                ],
                color,
                True,
            )
        if cab:
            # Three tapered racing bars flowing into a thin coach line.
            for j in range(3):
                x = 0.89 + j * 0.425
                skin(
                    [
                        [(x + u + shift, s * y, z) for u in (-0.126, 0.126)]
                        for shift, y, z in [(0.42, 1.942, -1.06), (0.06, 1.963, -0.57), (0, 1.963, -0.514)]
                    ],
                    orange,
                    s > 0,
                )
            skin([[(x, s * 1.957, z) for x in [-2.42, 1.75]] for z in [-0.56, -0.49]], orange, s > 0)
            # Turned bezels and convex lens, with a bright core.
            for x1, x2, r, color in [
                (3.68, 3.91, 0.49, ink),
                (3.86, 3.95, 0.421, "c66d28"),
                (3.93, 3.98, 0.36, amber),
                (3.95, 4, 0.31, pearl),
            ]:
                pipe([(x1, s * 0.94, -0.765), (x2, s * 0.94, -0.765)], r, color, 32)
    # Real interior, with indirect light rising up a curved central bulkhead.
    # Seat backs, ceiling fixtures and grab rails sit behind the glazing.
    loft([[(x, y, z) for x, y in outline(2.95, 1.72, 0.93)] for z in [-0.43, -0.235]], "883c1b")
    hull(
        [
            (1.231, 3.054 if cab else 2.91, 1.63, 0.87, 0.151 if cab else 0),
            (1.36, 2.9, 1.56, 0.81, 0.1 if cab else 0),
        ],
        "c55a15",
    )
    slab(0, 0, 1.23, 4.6, 2.92, 0.065, "ff8722", 0.42)
    for s in sides:
        skin(
            [
                [(-2.87, s * y, z), (2.44 if cab else 2.87, s * y, z)]
                for z, y in [(-0.4, 0.14), (0.37, 0.13), (0.98, 0.14), (1.26, 0.42)]
            ],
            ["fe6913", "ff8620", "ffb337", "cd4b12"],
            s > 0,
        )
        slab(0, 0.48 * s, 0.97, 5.42, 0.2, 0.1, pearl, 0.042)
        slab(0, 1.34 * s, 1.144, 4.82, 0.105, 0.074, lamp, 0.045)
        for i in range(4 if cab else 6):
            x = -1.96 + i * 0.78
            loft(
                [
                    [(x + u - 0.16 * h, s * 1.18 + v, h) for u, v in outline(w, d, 0.076, 3)]
                    for h, w, d in [
                        (-0.29, 0.108, 0.48),
                        (0.16, 0.122, 0.49),
                        (0.32, 0.112, 0.44),
                        (0.37, 0.08, 0.39),
                    ]
                ],
                "b85220",
                True,
            )
            pipe(
                [
                    (x - 0.16 * z, s * y, z)
                    for z, y in [(-0.22, 1.674), (0.2, 1.674), (0.36, 1.55), (0.38, 1.04)]
                ],
                0.027,
                "ff962b",
                6,
            )
    if cab:
        slab(1.7, 0, 0.46, 0.17, 3.28, 1.63, "ff8017", 0.06)
        for s in sides:
            pipe([(1.76, 1.58 * s, -0.17), (1.76, 1.56 * s, 1.23)], 0.077, "b84d10", 10)
            pipe(
                [(2.56, 1.53 * s, -0.08), (3.1, 1.43 * s, -0.08), (3.54, 0.9 * s, -0.08), (3.54, 0, -0.08)],
                0.091,
                lamp,
                10,
            )
        slab(1.84, 0, 0.92, 0.12, 3.23, 0.115, pearl, 0.043)
        slab(2.06, 0, 0.11, 0.24, 2.09, 1.04, "c15519", 0.11)
        for t in (0.027, 0.975):
            row = rim(t)
            pipe(row[33:44] + row[:11], 0.058, ink, 8)
        slab(2.97, 0, -0.14, 1.03, 2.79, 0.25, "fe731c", 0.39)
        slab(3.43, 0, 0, 0.14, 2.49, 0.058, pearl)
        for x, w in [(2.9, 1.32), (2.8, 1.04)]:
            slab(x, 0, 0.045, 0.17, w, 0.095, "b7420f", 0.033)
    # A bent, forged steel fork around the beam. The foot lands on the
    # upper window frame, clear of the passengers' sightline.
    slab(0, 0, 1.91, 3.72, 1.83, 0.23, ink, 0.31, 0.07)
    for s in sides:
        slab(0, s * 0.85, 1.97, 3.47, 0.25, 0.16, orange, 0.12, 0.04)
        for yoff, widen, color in [(-0.09, 0.07, ink), (0, 0, "806d68")]:
            loft(
                [
                    [(x, s * (y + yoff) + v, z) for x, v in outline(w + widen, 0.142, 0.083, 3)]
                    for z, y, w in [
                        (0.88, 1.976, 0.367),
                        (0.98, 1.98, 0.52),
                        (1.11, 1.963, 0.57),
                        (1.98, 1.86, 0.58),
                        (2.08, 1.797, 0.58),
                        (2.52, 1.19, 0.55),
                        (2.64, 1.11, 0.55),
                        (4.14, 1.11, 0.53),
                    ]
                ],
                color,
            )
        for y, z, r, length, color in [
            (2.115, 1.346, 0.343, 0.094, ink),
            (2.17, 1.346, 0.285, 0.09, orange),
            (2.224, 1.346, 0.228, 0.021, "f88633"),
        ]:
            disc(0, s * y, z, r, length, color)
        panel(0, s * 1.259, 2.966, 0.76, 0.32, 0.07, 0.06, ink)
        panel(0, s * 1.296, 2.951, 0.596, 0.149, 0.04, 0.04, rubber)
        panel(0, s * 1.15, 3.951, 1.84, 0.368, 0.08, 0.39, silver)
        panel(0, s * 1.31, 4.21, 2.29, 0.48, 0.235, 0.21, ink)
        panel(0, s * 1.4, 4.21, 2.18, 0.369, 0.179, 0.128, orange)
    body = store("Cab" if cab else "Coach")
    for i in (10, 32):
        skin([row[i : i + 2] for row in windows], "f49a39")
    if cab:
        skin([row[33:44] + row[:11] for row in windows], "f49a39")
    glass = store("Windshield" if cab else "Glass")
    return body, glass


cab, windshield = gondola(True)
coach, glass = gondola(False)
# Recessed flex coupling with bronze sealing rings.
for x, r, color in [
    (-0.34, 1.42, ink),
    (-0.215, 1.37, steel),
    (-0.108, 1.28, rubber),
    (0, 1.34, orange),
    (0.108, 1.28, rubber),
    (0.215, 1.37, steel),
    (0.34, 1.42, ink),
]:
    loft(
        [
            [(x + t, y, z) for y, z in outline(r + dr, r + dr, 0.62)]
            for t, dr in [(-0.093, -0.098), (-0.064, 0), (0.063, 0), (0.093, -0.098)]
        ],
        color,
        True,
    )
joint = store("Bellows")

for s in sides:
    # Rolled sidewall with concentric tyre, rim, bearing and orange pin.
    for y, r, length, color in [
        (0.485, 0.719, 0.57, rubber),
        (0.784, 0.64, 0.088, silver),
        (0.826, 0.579, 0.074, orange),
        (0.864, 0.458, 0.081, ink),
        (1.143, 0.376, 0.58, steel),
        (1.448, 0.314, 0.124, rubber),
        (1.519, 0.226, 0.086, silver),
        (1.585, 0.15, 0.058, orange),
    ]:
        disc(0, s * y, 0, r, length, color)
    for angle in range(0, 360, 120):
        t = pi * angle / 180
        disc(0.527 * cos(t), s * 0.876, 0.527 * sin(t), 0.041, 0.047, ivory)
wheel = store("Roller")

# The beam carries twin running surfaces and recessed amber markers.
slab(0, 0, 3.03, 142, 1.26, 0.8, orange, 0.06, 0.06)
slab(0, 0, 3.46, 142, 1.6, 0.12, orange)
slab(0, 0, 2.67, 142, 1.48, 0.14, "d04612")
for i in range(-9, 10):
    panel(2.55 * i, 0, 3.04, 1.38, 0.248, 0.12, 1.289, "ba420e")
    panel(2.55 * i, 0, 3.04, 1.28, 0.164, 0.08, 1.312, lamp)
    slab(2.55 * i + 1.275, 0, 3.08, 0.043, 1.27, 0.55, "ac390f")
    slab(2.55 * i, 0, 2.59, 0.81, 0.3, 0.06, amber)
for s in sides:
    # Lit tunnel collars open onto a dark enclosed bore. Extend side walls
    # a full train length so the far end stays hidden from oblique cameras.
    slab(s * 47, 0, -2.91, 50, 8, 1.04, steel, 0.22, 0.12)
    slab(s * 47, 0, 6.46, 50, 8, 1.86, ink, 0.17, 0.13)
    slab(s * 71, 0, 1.5, 1, 8, 9.2, rubber)
    slab(s * 26, 0, -27.4, 7.7, 7.7, 48, ink, 0.58)
    slab(s * 26, 0, 8, 7.7, 7.7, 1.34, steel, 0.49, 0.17)
    for j in sides:
        slab(s * 47, j * 3.48, 1.5, 50, 1.06, 8.6, ink)
        for k in range(4):
            u = s * (29.35 + k * 4.4)
            slab(u, j * 4.05, 1.46, 0.4, 0.39, 8.36, steel)
            slab(u, j * 4.26, 1.46, 0.11, 0.09, 7.36, teal)
            for h in [-1, 1]:
                slab(u + s * 2.15, j * 4.08, 1.46 + h * 2.62, 3.8, 0.12, 0.17, steel)
        slab(s * 22.38, j * 3.49, 1.5, 1.07, 1.48, 9.24, steel, 0.23, 0.12)
        slab(s * 21.81, j * 3.49, 1.5, 0.16, 0.24, 8.5, orange)
        # Dark fluted piers with copper shoulders and illuminated vents.
        slab(s * 22.08, j * 3.15, -16.3, 0.21, 0.35, 25, teal)
        slab(s * 23, j * 3.84, -16.3, 0.29, 0.14, 25, steel)
        slab(s * 26, j * 3.96, -8.63, 4.93, 0.49, 8.53, steel, 0.21)
        slab(s * 26, j * 4.24, -8.63, 4.38, 0.14, 7.89, ink)
        for k in range(8):
            slab(s * 26, j * 4.35, -11.9 + k * 0.91, 3.59, 0.15, 0.28, orange if k % 4 == 0 else steel)
        for k in range(3):
            slab(s * 22.08, j * 1.59, -8.6 - k * 10, 0.35, 1.95, 8.3, steel)
            slab(s * 21.87, j * 1.59, -8.6 - k * 10, 0.13, 0.18, 7.58, teal)
        slab(s * 21.95, j * 1.56, -3.09, 0.37, 2.38, 0.17, orange)
        slab(s * 22.42, j * 4.04, 1.5, 0.17, 0.16, 8.3, lamp)
        for k in range(5):
            slab(s * 25.55, j * 4.04, -1.3 + k * 1.44, 3.6, 0.2, 0.23, teal)
        # Pinned stay brackets at each end of the suspension truss.
        for u, z in [(21.83, 7.52), (16.8, 7.52), (15.3, 7.52), (13.4, 5.56)]:
            disc(s * u, j * 1.56, z, 0.339, 0.56, "bc4912")
            disc(s * u, j * 1.86, z, 0.185, 0.091, silver)
        # Cantilevers clear the moving wheels and the forks on both faces.
        pipe(
            [(s * 22, j * 1.56, 7.52), (s * 15.3, j * 1.56, 7.52), (s * 13.4, j * 1.56, 5.56)],
            0.23,
            orange,
            8,
        )
        pipe([(s * 21.8, j * 1.56, 5.38), (s * 16.8, j * 1.56, 7.52)], 0.18, orange, 8)
    slab(s * 13.4, 0, 5.56, 0.71, 3.6, 0.56, "b84110", 0.12)
    slab(s * 13.4, 0, 5.84, 0.41, 2.71, 0.13, orange, 0.064)
    slab(s * 13.4, 0, 4.5, 0.41, 0.29, 1.98, silver)
    # Rounded tunnel lips with nested rings shrinking into the bore.
    for i in range(4):
        x = s * (21.87 + i * 1.79)
        frame = list(outline(2.68, 3.85, 1.43))
        for dx, r, color in [(0.23, 0.36, steel), (0, 0.14, lamp if not i else amber)]:
            pipe([(x + s * dx, y, z + 1.55) for y, z in frame + [frame[0]]], r, color, 8)
span = store("Viaduct")

with TemporaryDirectory() as temp:
    src = str(Path(temp) / "metro.glb")
    bpy.ops.export_scene.gltf(
        filepath=src, export_vertex_color="ACTIVE", export_texcoords=False, export_animations=False
    )
    run(
        [
            "gltfpack",
            "-i",
            src,
            "-o",
            str(root / "public" / "sky-metro.glb"),
            "-cc",
            "-ce",
            "ext",
            "-kn",
            "-vp",
            "16",
        ],
        check=True,
    )


# Keep the glazing transparent in the editable Blender presentation too.
tint = bpy.data.materials.new("Amber glass")
tint.diffuse_color = (1, 0.52, 0.15, 0.19)
shader = tint.node_tree.nodes.get("Principled BSDF")
shader.inputs["Base Color"].default_value = tint.diffuse_color
shader.inputs["Alpha"].default_value = 0.19
shader.inputs["Roughness"].default_value = 0.12
for pane in [windshield, glass]:
    pane.data.materials[0] = tint


# Assemble linked copies after export so edits propagate along the whole train.
def place(part, x, height=0, reverse=False):
    obj = part.copy()
    scene.collection.objects.link(obj)
    obj.location = (x, 0, height)
    if reverse:
        obj.rotation_euler.z = pi
    return obj


for i in range(-2, 3):
    x = i * 6.96
    place(cab if abs(i) == 2 else coach, x, reverse=i == -2)
    place(windshield if abs(i) == 2 else glass, x, reverse=i == -2)
    if i < 2:
        place(joint, x + 3.48)
    for s in sides:
        place(wheel, x + s * 0.91, 4.24)
for part in [cab, coach, joint, wheel, glass, windshield]:
    bpy.data.objects.remove(part, do_unlink=True)

scene.world = bpy.data.worlds.new("Rubin dusk")
scene.world.color = (0.12, 0.15, 0.28)
for pos, hue, energy in [((6, -9, 12), (1, 0.78, 0.61), 5200), ((0, 6, 9), (0.36, 0.77, 1), 5800)]:
    bpy.ops.object.light_add(type="AREA", location=pos)
    light = bpy.context.object
    light.data.color, light.data.energy, light.data.size = hue, energy, 13
    light.rotation_euler = (-Vector(pos)).to_track_quat("-Z", "Y").to_euler()
bpy.ops.object.camera_add(location=(24, -32, -4))
scene.camera = bpy.context.object
scene.camera.rotation_euler = (
    (Vector((4, 0, 1.3)) - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
)
scene.camera.data.lens = 35
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.overlay.show_overlays = False
        view.shading.color_type = "VERTEX"
        view.region_3d.view_distance = 26
        view.region_3d.view_location = (5, 0, 1)
        view.region_3d.view_rotation = Vector((-0.57, 1, 0.12)).to_track_quat("-Z", "Y")
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root / "art" / "Sky-Metro.blend"), compress=True)

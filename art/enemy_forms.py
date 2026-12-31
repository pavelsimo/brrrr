"""Form tools for the city cast. Profiles, folds, curved leaf springs and eye inlays."""

from math import copysign, cos, sin, tau

from enemy_kit import Z, box, disc, gold, ink, light, loft, plate, sides, steel, tube
from mathutils import Vector

obsidian = "Visor_0B081C"
cherry = "Enamel_9F162A"
cobalt = "Enamel_182456"
wine = "Enamel_57103C"
plum = "Enamel_421279"
orchid = "Enamel_B44AFE"
shellwhite = "Enamel_DCE6FC"
crimson = "Enamel_FB3121"
ember = "Glow_FF8C0D"
lemon = "Glow_FFFFEB"
aqua = "Crystal_52F4CB"
azure = "Crystal_3C8CF3"
amethyst = "Crystal_8A52D6"
sorbet = "Crystal_FF64B1"
coal = "Graphite_202332"
brass = "Gilt_FFD271"
bronze = "Gilt_B64F1C"
sand = "Enamel_F2C597"


def fairing(c, sections, exponent=0.68, n=20, vertical=False, smooth=True):
    """Loft superellipses along Z. Section = (depth, height, half-width, half-height).
    With vertical=True the first two coordinates exchange roles.
    """

    def power(x):
        return copysign(abs(x) ** exponent, x)

    circle = [(power(cos(i * tau / n)), power(sin(i * tau / n))) for i in range(n)]
    loft(
        [
            [
                (u * w, a, b - v * h) if vertical else (u * w, b + v * h, a)
                for u, v in circle
            ]
            for a, b, w, h in sections
        ],
        c,
        smooth,
    )


def blade(c, path, widths, thickness, normal=Z, *, smooth=False):
    """A tapered strip with creased edges and a ridge along its length."""
    pts = list(map(Vector, path))
    rows = []
    for i, p in enumerate(pts):
        tangent = (pts[min(len(pts) - 1, i + 1)] - pts[max(i - 1, 0)]).normalized()
        across = Vector(normal).cross(tangent).normalized()
        up = tangent.cross(across)
        w = widths[i]
        h = thickness[i] if isinstance(thickness, list) else thickness
        rows.append(
            [
                p + w * x * across + h * y * up
                for x, y in [
                    (1, 0),
                    (0.72, 0.72),
                    (0, 1),
                    (-0.72, 0.72),
                    (-1, 0),
                    (-0.7, -0.85),
                    (0.7, -0.85),
                ]
            ]
        )
    loft(rows, c, smooth)


def facet(c, path, peak, depth=0.08):
    """Create a convex folded enamel face, with a physical back and a raised apex."""
    if (
        sum(a * v - b * u for (a, b, _), (u, v, _) in zip(path, path[1:] + path[:1]))
        < 0
    ):
        path = list(reversed(path))
    h = Vector(peak)
    loft(
        [
            [(x, y, z - depth) for x, y, z in path],
            path,
            [h.lerp(Vector(p), 0.015) for p in path],
        ],
        c,
    )


def mirror(c, s, outline, z, d=0.1, bevel=0.04):
    plate(c, [(s * x, y) for x, y in outline], z, d, bevel)


def bearing(x, y, z, r, metal=steel, core=gold, axis=Z):
    for k, d, c in [(1, 0, ink), (0.83, 0.23, metal), (0.47, 0.38, core)]:
        pos = Vector((x, y, z)) + Vector(axis) * d * r
        disc(
            c, *pos, r * k, r * 0.41 if k == 1 else r * 0.22, axis, 12 if k > 0.5 else 8
        )


def contacts(x, y, z, n, pitch, width, h, paint=gold):
    for i in range(n):
        box(paint, x + (i - (n - 1) / 2) * pitch, y, z, width, h, 0.03, 0.008)


def spiral(c, x, y, z, r, start, turns, width, shrink=0.75, n=28):
    tube(
        c,
        [
            (
                x + r * (1 - shrink * i / n) * cos(start + turns * tau * i / n),
                y + r * (1 - shrink * i / n) * sin(start + turns * tau * i / n),
                z + 0.08 * i / n,
            )
            for i in range(n + 1)
        ],
        width,
        8,
    )


def pinstripe(c, path, width=0.023):
    tube(c, path, width, 6)


# Eyelids are independent of their mount. Assemble them into a beak, windscreen,
# helmet, bell or any other carved recess, without a standard faceplate.
eyes = {
    "glare": [
        (-0.53, 0.03),
        (0.53, 0.43),
        (0.44, -0.06),
        (0.3, -0.31),
        (0.08, -0.42),
        (-0.21, -0.35),
    ],
    "wedge": [(-0.53, -0.01), (0.55, 0.53), (0.17, -0.41), (-0.04, -0.48)],
    "drowsy": [
        (-0.55, 0.14),
        (0.52, 0.22),
        (0.49, -0.13),
        (0.23, -0.33),
        (-0.11, -0.36),
        (-0.36, -0.23),
    ],
    "glee": [
        (-0.49, -0.04),
        (-0.23, 0.41),
        (0.07, 0.53),
        (0.39, 0.39),
        (0.49, 0.15),
        (0.47, -0.15),
        (0.26, -0.46),
        (-0.19, -0.45),
    ],
    "dash": [
        (-0.54, -0.22),
        (0.25, 0.42),
        (0.53, 0.39),
        (0.4, -0.01),
        (-0.28, -0.43),
        (-0.49, -0.43),
    ],
    "needle": [
        (-0.64, -0.22),
        (0.64, 0.51),
        (0.24, -0.26),
        (-0.03, -0.43),
        (-0.29, -0.47),
    ],
    "vexed": [
        (-0.54, 0.34),
        (0.51, 0.08),
        (0.44, -0.29),
        (0.24, -0.43),
        (-0.13, -0.46),
        (-0.39, -0.21),
    ],
    "gem": [(-0.58, -0.06), (0.02, 0.4), (0.52, 0.26), (0.17, -0.43), (-0.23, -0.43)],
    "block": [
        (-0.5, 0.1),
        (0.4, 0.42),
        (0.54, 0.31),
        (0.41, -0.35),
        (0.26, -0.44),
        (-0.37, -0.37),
    ],
}


def glance(x, y, z, w, h, paint=light, mood="glare", *, pupil=False, shift=0):
    """A single glowing eye. Sign of x determines which corner faces the nose."""
    s = 1 if x > 0 else -1
    ring = eyes[mood]
    plate(paint, [(x + i * w * s, y + j * h) for i, j in ring], z, 0.032, 0.008)
    if pupil:
        disc(
            ink,
            x - w * s * 0.055 + shift,
            y - 0.044 * h,
            z + 0.024,
            min(w, h) * 0.208,
            0.024,
            Z,
            12,
        )
        disc(
            lemon,
            x - w * s * 0.055 + shift - 0.03,
            y + 0.026 * h,
            z + 0.04,
            min(w, h) * 0.076,
            0.016,
            Z,
            8,
        )


def gaze(y, z, spacing, w, h, paint=light, mood="glare", *, pupil=False, tilt=0):
    for s in sides:
        glance(s * spacing, y + s * tilt, z, w, h, paint, mood, pupil=pupil)


def inset(c, outline, z, band=0.087, depth=0.24):
    """Chamfered rim set into an existing shell, with flush dark glass."""
    x = sum(x for x, _ in outline) / len(outline)
    y = sum(y for _, y in outline) / len(outline)
    plate(c, outline, z - depth / 2 - 0.022, depth, 0.024)
    plate(
        obsidian,
        [
            (x + (u - x) * (1 - band), y + (v - y) * (1 - 1.42 * band))
            for u, v in outline
        ],
        z - 0.055,
        0.11,
        0.015,
    )

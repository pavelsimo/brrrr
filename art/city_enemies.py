"""Rebuild with blender -b --python-exit-code 1 -P art/city_enemies.py

Requires gltfpack 1.3 on PATH.
"""

import sys
from math import cos, pi, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from enemy_forms import (
    amethyst,
    aqua,
    azure,
    bearing,
    blade,
    brass,
    bronze,
    cherry,
    coal,
    cobalt,
    contacts,
    crimson,
    ember,
    facet,
    fairing,
    gaze,
    glance,
    inset,
    lemon,
    mirror,
    obsidian,
    orchid,
    pinstripe,
    plum,
    sand,
    shellwhite,
    sorbet,
    spiral,
    wine,
)
from enemy_kit import (
    X,
    Y,
    Z,
    arc,
    ball,
    beam,
    blue,
    box,
    chip,
    city,
    cu,
    disc,
    export,
    fire,
    gold,
    green,
    hot,
    ice,
    ink,
    iris,
    iron,
    lathe,
    light,
    lime,
    mint,
    pink,
    plate,
    purple,
    red,
    role,
    rose,
    save,
    sides,
    spring,
    steel,
    teal,
    tube,
    uv,
    wheel,
    white,
    yellow,
)

# Shell, secondary paint, metal and eye light. City order follows Adventure.
colors = {
    "tesla": (red, teal, cu, light),
    "hopper": (teal, red, gold, light),
    "volta": (green, pink, cu, mint),
    "ampere": ("Enamel_AF3922", iron, steel, fire),
    "kepler": ("Enamel_284599", ice, steel, mint),
    "rubin": ("Enamel_282058", pink, steel, hot),
    "fermi": ("Enamel_302472", white, gold, mint),
    "maxwell": ("Enamel_154266", red, steel, light),
    "pascal": (yellow, blue, steel, light),
    "turing": ("Enamel_F97864", "Enamel_21BEB7", gold, light),
    "blackwell": (iron, white, gold, light),
    "ada": (iris, rose, gold, beam),
}


def shard(c, x, y, z, w, h, lean=0):
    lathe(
        c,
        (x, y, z),
        [
            (-h * 0.45, w * 0.35),
            (-h * 0.12, w),
            (h * 0.15, w * 0.88),
            (h * 0.55, 0.008),
        ],
        (lean, 1, 0),
        6,
        False,
    )


def bolt(x, y, z, r=0.06):
    disc(iron, x, y, z, r, 0.045, Z, 8)
    disc(steel, x, y, z + 0.025, r * 0.57, 0.024, Z, 6)


def crate(c, x, y, z, w, h, d):
    box(c, x, y, z, w, h, d, 0.06)
    for s in sides:
        box(iron, x, y + s * h * 0.44, z, w + 0.02, 0.05, d + 0.06, 0.01)
        for k in range(1, 4):
            box(c, x + s * w * k * 0.119, y, z + d * 0.5, 0.047, h * 0.79, 0.058, 0.01)
        bolt(x + s * w * 0.41, y + h * 0.32, z + d * 0.5, 0.045)


def drop(name):
    role("dropout", 0)
    if name == "tesla":
        # The red hood is the brow. A square die reads from overhead.
        fairing(
            cherry,
            [
                (0.394, 0, 0.49, 0.5),
                (0.437, 0, 0.699, 0.67),
                (0.58, 0.035, 0.814, 0.78),
                (0.88, 0.02, 0.862, 0.81),
            ],
            vertical=True,
        )
        fairing(
            red,
            [
                (0.785, 0.043, 0.875, 0.84),
                (0.939, 0.048, 0.908, 0.862),
                (1.142, 0.018, 0.79, 0.721),
                (1.245, 0, 0.61, 0.596),
                (1.27, 0, 0.456, 0.46),
            ],
            vertical=True,
        )
        disc(ink, 0, 0.44, 0, 0.625, 0.102)
        disc(gold, 0, 0.491, 0, 0.702, 0.05)
        inset(
            cherry,
            [
                (-0.799, 1.076),
                (-0.6, 0.549),
                (-0.32, 0.483),
                (0.32, 0.483),
                (0.6, 0.549),
                (0.799, 1.076),
                (0, 0.927),
            ],
            0.9,
            0.042,
            0.46,
        )
        for s in sides:
            # Etched copper across the lid continues onto the hinged suspension.
            for j in range(3):
                x = 0.12 + j * 0.132
                pinstripe(
                    cu,
                    [
                        (s * x, 1.28, 0.327),
                        (s * x, 1.265, 0.488),
                        (s * x * 1.221, 1.17, 0.678),
                        (s * x * 1.317, 1.032 + 0.053 * j, 0.886 - 0.046 * j),
                    ],
                    0.034,
                )
            for i in sides:
                pinstripe(
                    cu,
                    [
                        (s * 0.375, 1.279, i * 0.192),
                        (s * 0.598, 1.241, i * 0.192),
                        (s * 0.767, 1.132, i * 0.17),
                        (s * 0.899, 0.942, i * 0.09),
                    ],
                    0.042,
                )
            facet(
                red,
                [
                    (0, 0.876, 0.995),
                    (s * 0.744, 1.081, 0.865),
                    (s * 0.57, 1.185, 0.514),
                    (0, 1.171, 0.663),
                ],
                (s * 0.25, 1.121, 0.818),
                0.12,
            )
            disc(teal, s * 0.815, 0.773, 0.002, 0.193, 0.18, X)
            disc(brass, s * 0.911, 0.771, 0.002, 0.108, 0.073, X)
            for j in range(3):
                box(
                    ink,
                    s * (0.285 + 0.114 * j),
                    0.607,
                    -0.622 + 0.081 * j,
                    0.068,
                    0.181,
                    0.21,
                    0.017,
                )
        gaze(0.767, 0.927, 0.314, 0.412, 0.303, light, "glare", pupil=True)
        chip(0, 1.281, 0, 0.782)
        save("shell")
        # Six linked copies in the Blender scene. Stacked busbars flex at the
        # turquoise ceramic knee, 46 cm from the body and 63 cm from the shoe.
        ball(teal, 0, 0, 0, 0.154, n=12)
        blade(
            cu,
            [(0, 0, 0), (0.143, 0.113, 0), (0.338, 0.119, 0), (0.461, 0, 0)],
            [0.083, 0.091, 0.092, 0.079],
            0.133,
            smooth=True,
        )
        pinstripe(
            brass,
            [(0, 0.093, 0), (0.128, 0.206, 0), (0.35, 0.211, 0), (0.467, 0.078, 0)],
            0.017,
        )
        disc(steel, 0.46, 0, 0, 0.127, 0.258, Z, 12)
        for s in sides:
            bearing(0.46, 0, s * 0.139, 0.122, teal, brass, (0, 0, s))
        save("arm")
        for s in sides:
            blade(
                cu,
                [
                    (0, 0, s * 0.057),
                    (0.154, 0.085, s * 0.057),
                    (0.33, 0.096, s * 0.057),
                    (0.481, -0.005, s * 0.057),
                    (0.62, 0, s * 0.057),
                ],
                [0.068, 0.068, 0.069, 0.062, 0.047],
                0.063,
                smooth=True,
            )
        box(cherry, 0.296, 0.092, 0, 0.069, 0.158, 0.246, 0.024)
        disc(teal, 0.558, 0, 0, 0.107, 0.079, X, 10)
        save("shin")
        ball(iron, 0, 0, 0, 0.108, n=12)
        box(ink, 0.052, -0.079, 0, 0.354, 0.08, 0.28, 0.029)
        for i in range(-1, 2):
            box(gold, 0.073, -0.03, 0.089 * i, 0.314, 0.096, 0.082, 0.022)
        save("foot")
        return
    if name == "hopper":
        # Ticket punch. The eyes are the two bulbs, one flickering and half shut.
        fairing(
            red,
            [
                (-0.774, 0.688, 0.469, 0.245),
                (-0.506, 0.795, 0.834, 0.369),
                (0.205, 0.85, 0.857, 0.428),
                (0.64, 0.83, 0.648, 0.302),
            ],
            0.66,
        )
        box(white, 0, 0.634, 0.061, 1.666, 0.165, 1.183, 0.076)
        for s in sides:
            x = s * 0.48
            disc(cherry, x, 1.207, 0.21, 0.326, 0.56, Z)
            disc(brass, x, 1.207, 0.506, 0.312, 0.095, Z)
            disc(ink, x, 1.207, 0.567, 0.263, 0.078, Z)
            glance(
                x,
                1.216,
                0.621,
                0.355,
                0.388 if s > 0 else 0.282,
                light,
                "glee" if s > 0 else "drowsy",
                pupil=True,
                shift=-0.038,
            )
            bearing(s * 0.767, 0.779, -0.074, 0.301, gold, teal, (s, 0, 0))
            pinstripe(
                gold,
                [
                    (s * 0.813, 0.786, -0.08),
                    (s * 0.813, 0.774, 0.312),
                    (s * 0.68, 0.757, 0.605),
                    (s * 0.511, 0.741, 0.686),
                ],
            )
        inset(
            gold,
            [(-0.612, 0.953), (0.612, 0.953), (0.546, 0.586), (-0.546, 0.586)],
            0.728,
            0.107,
        )
        box(ink, 0, 0.752, 0.742, 0.907, 0.116, 0.087, 0.033)
        facet(
            white,
            [
                (-0.278, 0.757, 0.77),
                (0.28, 0.757, 0.77),
                (0.423, 0.493, 1.303),
                (-0.103, 0.463, 1.353),
            ],
            (0.065, 0.781, 1.051),
            0.021,
        )
        for s in sides:
            pinstripe(
                red,
                [
                    (0.115 + s * 0.23, 0.523, 1.28),
                    (0.078 + s * 0.228, 0.76, 1.055),
                    (0.018 + s * 0.23, 0.775, 0.829),
                ],
                0.017,
            )
        for i in range(4):
            box(ink, 0.118 + 0.066 * i, 0.606, 1.237, 0.023, 0.024, 0.098, 0.005)
    elif name == "volta":
        # Broad red tree frog, hooded eyes and an arched grin.
        ball(white, 0, 0.707, 0, 0.748, 0.392, 0.633)
        ball(red, 0, 0.907, -0.071, 0.828, 0.413, 0.691)
        chip(0, 1.313, -0.012, 0.56, green)
        for s in sides:
            x = s * 0.49
            ball(red, x, 1.087, 0.256, 0.373, 0.39, 0.357)
            disc(cu, x, 1.078, 0.527, 0.323, 0.227, Z)
            disc(ink, x, 1.076, 0.646, 0.277, 0.067, Z)
            glance(x, 1.068, 0.694, 0.364, 0.396, mint, "glare", pupil=True)
            blade(
                green,
                [
                    (s * 0.551, 0.72, -0.182),
                    (s * 0.89, 0.676, -0.446),
                    (s * 1.042, 0.432, -0.477),
                ],
                [0.118, 0.207, 0.087],
                0.205,
                smooth=True,
            )
            pinstripe(
                cu,
                [
                    (s * 0.081, 0.584, 0.589),
                    (s * 0.223, 0.631, 0.572),
                    (s * 0.352, 0.615, 0.512),
                    (s * 0.498, 0.567, 0.415),
                ],
                0.025,
            )
            ball(red, s * 0.715, 0.784, 0.504, 0.126, 0.066, 0.087, n=12)
        arc(ink, 0, 1.462, 0.667, 0.731, 0.046, pi * 1.27, pi * 1.73, 15)
        ball(red, 0, 0.847, 0.596, 0.307, 0.136, 0.154)
    elif name == "ampere":
        # Top-heavy forge hammer with an incandescent bellows underneath.
        box(A, 0, 0.899, -0.213, 1.376, 0.706, 1.004, 0.148)
        box(coal, 0, 1.146, 0.212, 2.127, 0.415, 1.04, 0.086)
        box(iron, 0, 1.235, 0.291, 2.15, 0.269, 0.957, 0.059)
        for i in range(-4, 5):
            box(yellow, i * 0.208, 1.032, 0.779, 0.087, 0.209, 0.046, 0.006, -0.572)
        # A smith's anvil has a long tapered horn opposite a blunt heel.
        blade(
            iron,
            [(0.888, 1.172, 0.24), (1.197, 1.243, 0.24), (1.491, 1.399, 0.24)],
            [0.194, 0.129, 0.019],
            0.27,
        )
        box(A, -1.087, 1.082, 0.267, 0.312, 0.606, 0.993, 0.081)
        box(coal, 0, 1.355, -0.514, 1.273, 0.229, 0.386, 0.034)
        for i in range(-1, 2):
            pinstripe(
                fire,
                [
                    (i * 0.236, 1.483, -0.557),
                    (i * 0.236, 1.464, -0.368),
                    (i * 0.215, 1.376, -0.25),
                    (i * 0.215, 1.376, 0.73),
                ],
                0.055,
            )
        box(ink, 0, 0.768, 0.395, 1.266, 0.404, 0.506, 0.072)
        gaze(0.755, 0.669, 0.292, 0.373, 0.263, ember, "block")
        for s in sides:
            bearing(s * 0.827, 0.967, -0.268, 0.252, iron, fire, (s, 0, 0))
    elif name == "kepler":
        # A speed skater with a puffed chest, stainless runners and swept plumes.
        ball(A, 0, 0.791, -0.032, 0.657, 0.601, 0.627)
        ball(white, 0, 0.678, 0.186, 0.586, 0.431, 0.505)
        chip(0, 1.357, -0.064, 0.706)
        for s in sides:
            mirror(
                ink,
                s,
                [
                    (0.029, 0.882),
                    (0.242, 0.751),
                    (0.457, 0.782),
                    (0.547, 0.998),
                    (0.483, 1.196),
                    (0.089, 1.18),
                ],
                0.527,
                0.254,
            )
            glance(s * 0.281, 0.982, 0.675, 0.369, 0.31, mint, "glare", pupil=True)
            blade(
                A,
                [
                    (s * 0.477, 0.957, 0),
                    (s * 0.791, 0.762, 0.084),
                    (s * 1.009, 0.61, 0.141),
                    (s * 1.217, 0.518, 0.232),
                ],
                [0.123, 0.191, 0.129, 0.012],
                [0.139, 0.165, 0.096, 0.019],
                smooth=True,
            )
            for j in range(3):
                blade(
                    yellow if j != 1 else gold,
                    [
                        (s * 0.217, 1.032, 0.642),
                        (s * 0.542, 1.268 - 0.074 * j, 0.556),
                        (s * (0.886 + 0.112 * j), 1.481 - 0.177 * j, 0.299),
                    ],
                    [0.026, 0.061, 0.006],
                    0.034,
                    smooth=True,
                )
        facet(
            yellow,
            [
                (-0.196, 0.811, 0.686),
                (0, 0.915, 0.669),
                (0.196, 0.811, 0.686),
                (0, 0.683, 0.731),
            ],
            (0, 0.747, 0.989),
        )
    elif name == "rubin":
        # Low cab, jutting checkered roof, headlight sneer and six red spider legs.
        lathe(
            mint,
            (0, 0, 0),
            [(0.281, 0.331), (0.329, 0.596), (0.37, 0.658), (0.436, 0.661)],
        )
        disc(iron, 0, 0.472, 0, 0.68, 0.095)
        fairing(
            A,
            [
                (0.445, 0.044, 0.579, 0.517),
                (0.562, 0.044, 0.717, 0.623),
                (1.057, 0.039, 0.86, 0.687),
                (1.141, 0.03, 0.796, 0.609),
            ],
            0.42,
            vertical=True,
        )
        inset(
            steel,
            [(-0.789, 1.067), (0.786, 1.067), (0.611, 0.663), (-0.631, 0.663)],
            0.749,
            0.072,
            0.301,
        )
        gaze(0.864, 0.772, 0.367, 0.46, 0.246, light, "dash", tilt=0.032)
        box(pink, 0, 1.072, 0.013, 1.872, 0.129, 1.459, 0.056)
        box(A, 0, 1.139, 0.013, 1.825, 0.112, 1.445, 0.056)
        box(yellow, 0, 1.29, 0.033, 0.946, 0.279, 0.427, 0.051)
        for i in range(6):
            box(
                ink,
                (i - 2.5) * 0.136,
                1.309 - 0.096 * (i % 2),
                0.251,
                0.125,
                0.11,
                0.019,
                0,
            )
        contacts(0, 0.578, 0.685, 10, 0.096, 0.055, 0.098, mint)
    elif name == "fermi":
        # Snare drum under tension. The face is a gap in its lacing.
        disc(A, 0, 0.89, 0, 0.786, 0.756)
        for y in (0.511, 1.241):
            disc(gold, 0, y, 0, 0.856, 0.129)
        disc(white, 0, 1.313, 0, 0.762, 0.053)
        for i in range(2, 11):
            a = tau * i / 12
            x, z = 0.811 * sin(a), 0.811 * cos(a)
            disc(gold, x, 0.885, z, 0.044, 0.852, n=8)
            for y in (0.584, 1.167):
                disc(brass, x, y, z, 0.083, 0.162, n=8)
        inset(
            brass,
            [
                (-0.651, 1.127),
                (0.64, 1.133),
                (0.529, 0.804),
                (0.187, 0.633),
                (-0.217, 0.633),
                (-0.529, 0.764),
            ],
            0.836,
            0.082,
            0.456,
        )
        gaze(0.906, 0.866, 0.277, 0.391, 0.321, mint, "drowsy", tilt=-0.042)
        for s in sides:
            tube(
                gold,
                [
                    (s * 0.432, 0.643, -0.015),
                    (s * 0.947, 0.612, -0.03),
                    (s * 1.13, 1.095, -0.26),
                ],
                0.062,
            )
            ball(red, s * 1.148, 1.18, -0.265, 0.153, n=12)
    elif name == "maxwell":
        # Single pogo buoy with a rubber tyre, a striped buoyancy tank and tow eye.
        lathe(
            red,
            (0, 0, 0),
            [(0.474, 0.587), (0.674, 0.807), (0.93, 0.647), (1.037, 0.444)],
        )
        disc(ink, 0, 0.529, 0, 0.854, 0.214)
        for i in range(12):
            a = tau * i / 12
            disc(iron, 0.764 * cos(a), 0.527, 0.764 * sin(a), 0.126, 0.243, n=10)
        disc(white, 0, 0.774, 0, 0.767, 0.127)
        disc(ink, 0, 1.058, 0, 0.552, 0.396)
        box(ink, 0, 1.059, 0.389, 0.94, 0.356, 0.361, 0.114)
        gaze(1.05, 0.585, 0.254, 0.32, 0.249, light, "wedge")
        disc(red, 0, 1.264, 0, 0.677, 0.139)
        disc(steel, 0, 1.341, 0, 0.257, 0.087)
        arc(gold, 0, 1.421, 0, 0.12, 0.044, n=12)
        for s in sides:
            disc(gold, s * 0.729, 0.811, 0, 0.107, 0.063, X, 10)
            mirror(
                red,
                s,
                [(0.114, 0.706), (0.376, 0.86), (0.548, 0.86), (0.306, 0.706)],
                0.704,
                0.043,
            )
    elif name == "blackwell":
        # The split die bridges the entire gap between two bright landing struts.
        fairing(
            coal,
            [
                (0.461, 0, 0.506, 0.464),
                (0.682, 0, 0.869, 0.715),
                (1.011, 0, 0.762, 0.657),
                (1.139, 0, 0.529, 0.49),
            ],
            0.59,
            8,
            True,
            False,
        )
        for s in sides:
            mirror(
                white,
                s,
                [
                    (0.279, 1.118),
                    (0.884, 1.084),
                    (0.999, 0.834),
                    (0.697, 0.605),
                    (0.584, 0.962),
                ],
                0.437,
                0.487,
            )
            chip(0.482 * s, 1.162, 0, 0.794, obsidian)
        for i in range(-2, 3):
            pinstripe(
                cu,
                [
                    (-0.236, 1.242, 0.156 * i),
                    (-0.073, 1.193, 0.156 * i),
                    (0.073, 1.193, 0.156 * i),
                    (0.236, 1.242, 0.156 * i),
                ],
                0.041,
            )
        inset(
            gold,
            [
                (-0.689, 1.017),
                (0.676, 1.017),
                (0.565, 0.679),
                (0.33, 0.554),
                (-0.33, 0.554),
                (-0.565, 0.679),
            ],
            0.763,
            0.071,
        )
        gaze(0.786, 0.781, 0.311, 0.416, 0.29, light, "gem")
    else:
        # Rabbit. The low, swept ears read long from the chase view without
        # adding height above the stomp plane.
        ball(rose, 0, 0.791, -0.127, 0.674, 0.538, 0.663, 9, True)
        ball(white, 0, 0.583, 0.163, 0.534, 0.28, 0.546, 8, True)
        inset(
            gold,
            [
                (-0.587, 1.167),
                (0, 1.061),
                (0.587, 1.167),
                (0.511, 0.784),
                (0, 0.566),
                (-0.511, 0.784),
            ],
            0.688,
            0.044,
        )
        gaze(0.88, 0.716, 0.299, 0.387, 0.284, beam, "gem", pupil=True)
        facet(
            sorbet,
            [(-0.111, 0.722, 0.731), (0.111, 0.722, 0.731), (0, 0.592, 0.747)],
            (0, 0.679, 0.888),
        )
        for s in sides:
            facet(
                iris,
                [
                    (s * 0.188, 1.059, -0.023),
                    (s * 0.468, 1.311, -0.518),
                    (s * 1.069, 1.549, -1.082),
                    (s * 0.906, 1.203, -0.38),
                    (s * 0.449, 0.988, 0.156),
                ],
                (s * 0.68, 1.366, -0.18),
            )
            blade(
                rose,
                [
                    (s * 0.373, 1.13, 0.052),
                    (s * 0.666, 1.341, -0.119),
                    (s * 1.022, 1.505, -0.961),
                ],
                [0.031, 0.127, 0.006],
                0.045,
            )
            ball(iris, s * 0.728, 0.643, -0.223, 0.313, 0.381, 0.372, 7, True)
            pinstripe(
                gold,
                [
                    (s * 0.51, 0.733, 0.613),
                    (s * 0.777, 0.724, 0.678),
                    (s * 0.953, 0.835, 0.631),
                ],
                0.017,
            )
        chip(0, 1.264, 0.122, 0.511)
    save("shell")
    if name == "maxwell":
        spring(0, 0.133, 0, 0.256, 0.413, gold)
        disc(ink, 0, 0.094, 0, 0.501, 0.177)
        disc(red, 0, 0.169, 0, 0.433, 0.061)
    for s in sides:
        if name == "hopper":
            tube(
                steel,
                [
                    (s * 0.531, 0.753, -0.197),
                    (s * 0.929, 0.552, -0.204),
                    (s * 0.621, 0.339, -0.024),
                    (s * 0.884, 0.195, 0.122),
                ],
                0.072,
            )
            bearing(s * 0.924, 0.556, -0.196, 0.123, gold, iron, Z)
            ball(red, s * 0.829, 0.182, 0.208, 0.361, 0.158, 0.521)
            box(white, s * 0.829, 0.071, 0.203, 0.643, 0.118, 0.872)
        elif name == "rubin":
            for j in (-1, 0, 1):
                x = 1.177 - 0.17 * abs(j)
                z = j * 0.472
                p = [
                    (s * 0.625, 0.657, z),
                    (s * x, 0.901, z * 1.272),
                    (s * (x + 0.171), 0.305, z * 1.591),
                    (s * (x + 0.107), 0.035, z * 1.775),
                ]
                blade(crimson, p, [0.092, 0.147, 0.107, 0.029], 0.097)
                for q in p[1:3]:
                    bearing(*q, 0.113, steel, pink)
                pinstripe(brass, [p[-2], p[-1]], 0.041)
        elif name == "volta":
            spring(s * 0.826, 0.155, -0.186, 0.207, 0.434)
            for i in (-1, 0, 1):
                p = (s * (0.791 + i * 0.253), 0.119, 0.574 - 0.114 * abs(i))
                tube(
                    green,
                    [(s * 0.825, 0.19, -0.129), (s * 0.803, 0.137, 0.171), p],
                    0.066,
                )
                ball(red, *p, 0.117, n=12)
        elif name == "blackwell":
            for z in (-0.478, 0.289):
                tube(
                    steel,
                    [(s * 0.674, 0.678, z), (s * 1.029, 0.094, z)],
                    [0.087, 0.057],
                )
                for i in range(4):
                    disc(
                        gold,
                        s * (0.896 - i * 0.043),
                        0.312 + 0.071 * i,
                        z,
                        0.134,
                        0.042,
                        (-s, 1.64, 0),
                        10,
                    )
                disc(white, s * 1.029, 0.103, z, 0.26, 0.152)
                disc(iron, s * 1.029, 0.038, z, 0.286, 0.043)
        elif name == "ampere":
            if s == 1:
                for i in range(3):
                    box(
                        ember if i % 2 else A,
                        0,
                        0.372 + 0.086 * i,
                        0,
                        1.226 - i * 0.122,
                        0.095,
                        0.861,
                        0.031,
                    )
            spring(s * 0.744, 0.147, 0, 0.184, 0.396, steel)
            disc(iron, s * 0.759, 0.119, 0, 0.302, 0.179)
            disc(yellow, s * 0.759, 0.061, 0, 0.303, 0.065)
        elif name == "fermi":
            spring(s * 0.555, 0.149, 0, 0.171, 0.389, gold)
            disc(red, s * 0.572, 0.156, 0, 0.286, 0.283)
            disc(cherry, s * 0.572, 0.06, 0, 0.299, 0.064)
        elif name == "kepler":
            spring(s * 0.46, 0.155, 0, 0.144, 0.364, steel)
            box(yellow, s * 0.471, 0.189, 0.127, 0.346, 0.191, 1.084)
            blade(
                steel,
                [
                    (s * 0.471, 0.231, -0.641),
                    (s * 0.471, 0.079, -0.529),
                    (s * 0.471, 0.079, 0.634),
                    (s * 0.471, 0.206, 0.789),
                ],
                [0.045, 0.067, 0.067, 0.046],
                0.068,
                X,
            )
        elif name == "ada":
            spring(s * 0.665, 0.099, -0.003, 0.152, 0.482, gold)
            for z in (-0.307, 0.338):
                box(white, s * 0.666, 0.136, z, 0.378, 0.222, 0.653, 0.075)
                contacts(s * 0.666, 0.12, z + 0.326, 3, 0.076, 0.044, 0.087)
    save("legs")


def inlet(y, z, r, metal, *, n=24, depth=0.423):
    # A hollow trumpet. The rotor fits *inside* the lip with space to spin.
    lathe(
        metal,
        (0, y, z),
        [
            (-depth, r * 0.56),
            (-depth * 0.53, r * 0.645),
            (-0.113, r * 0.861),
            (-0.031, r),
            (0.049, r),
            (0.073, r * 0.949),
            (0.063, r * 0.886),
            (-0.022, r * 0.854),
        ],
        Z,
        n,
        n > 12,
    )
    disc(obsidian, 0, y, z - 0.018, r * 0.857, 0.067, Z, n)
    arc(uv, 0, y, z + 0.035, r * 0.846, 0.023, n=n)


def collector(name):
    role("collector", 1)
    if name == "tesla":
        # The induction motor wears the horseshoe magnet around its mouth.
        y, z, r = 0.741, 0.956, 0.571
        lathe(
            teal,
            (0, 0, -0.071),
            [
                (0.168, 0.369),
                (0.364, 0.707),
                (1.142, 0.839),
                (1.469, 0.701),
                (1.585, 0.504),
            ],
            n=24,
        )
        disc(iron, 0, 1.539, -0.044, 0.666, 0.093)
        disc(cu, 0, 1.602, -0.044, 0.571, 0.071)
        chip(0, 1.66, -0.044, 0.658)
        for s in sides:
            x = s * 0.963
            tube(iron, [(s * 0.55, 0.815, 0), (x, 0.858, 0)], 0.149)
            disc(iron, x, 0.835, -0.026, 0.255, 1.137)
            for i in range(5):
                disc(cu, x, 0.549 + 0.151 * i, -0.026, 0.303, 0.108, n=14)
            disc(ink, x, 0.341, -0.026, 0.324, 0.188)
            disc(uv, x, 0.223, -0.026, 0.254, 0.072)
            disc(white, x, 1.327, -0.026, 0.324, 0.224)
            disc(gold, x, 1.452, -0.026, 0.176, 0.074)
            tube(
                cu,
                [
                    (0.501 * s, 1.419, -0.079),
                    (0.693 * s, 1.621, -0.135),
                    (x, 1.603, -0.042),
                    (x, 1.455, -0.026),
                ],
                0.047,
            )
            ball(uv, x, 0.239, -0.026, 0.143, 0.131, 0.143, n=12)
        inset(
            teal,
            [
                (-0.692, 1.603),
                (0, 1.668),
                (0.692, 1.603),
                (0.582, 1.199),
                (0, 1.131),
                (-0.582, 1.199),
            ],
            0.894,
            0.068,
            0.456,
        )
        gaze(1.473, 0.921, 0.355, 0.389, 0.286, light, "drowsy", tilt=-0.021)
        arc(red, 0, y, 0.815, 0.591, 0.096, 0.072 * pi, 0.929 * pi, 16)
        for s in sides:
            box(steel, s * 0.611, 0.727, 0.814, 0.273, 0.377, 0.283)
            contacts(s * 0.611, 0.723, 0.959, 3, 0.061, 0.039, 0.174)
        inlet(y, z, r, cu)
    elif name == "hopper":
        # Art Deco luggage tug. Porcelain roof shades a curved black windscreen.
        y, z, r = 0.698, 1.167, 0.508
        box(teal, 0, 0.392, -0.051, 1.808, 0.477, 1.812, 0.197)
        box(white, 0, 1.248, 0.021, 1.423, 0.74, 1.061, 0.177)
        box(ink, 0, 1.329, 0.584, 1.312, 0.552, 0.466, 0.158)
        fairing(
            white,
            [
                (-0.551, 1.587, 0.587, 0.06),
                (-0.325, 1.606, 0.779, 0.107),
                (0.519, 1.607, 0.811, 0.136),
                (0.813, 1.613, 0.787, 0.066),
            ],
            0.59,
        )
        disc(gold, 0, 1.754, 0.293, 0.177, 0.14)
        ball(ember, 0, 1.836, 0.292, 0.133, 0.122, 0.133, n=12)
        gaze(1.397, 0.834, 0.369, 0.401, 0.296, light, "glare", pupil=True)
        disc(teal, 0, 0.707, 0.478, 0.573, 0.864, Z)
        box(iron, 0, 0.223, 0.879, 1.927, 0.228, 0.186)
        for j in range(3):
            box(
                [red, teal, white][j],
                0,
                0.786 + 0.271 * j,
                -0.81,
                1.292,
                0.238,
                0.608,
                0.071,
                0.089 * (-1) ** j,
            )
            box(brass, 0, 0.789 + 0.271 * j, -1.126, 0.31, 0.069, 0.055)
        for s in sides:
            for a in (-0.708, 0.521):
                wheel(s * 0.791, 0.31, a, 0.31, teal)
            disc(gold, s * 0.715, 0.814, 0.812, 0.189, 0.174, Z)
            disc(light, s * 0.715, 0.814, 0.921, 0.135, 0.071, Z)
            for i in range(3):
                box(
                    white,
                    s * (0.42 + 0.163 * i),
                    0.256,
                    0.981,
                    0.075,
                    0.159,
                    0.033,
                    0.004,
                    -0.549,
                )
            box(teal, s * 0.688, 1.166, -0.083, 0.095, 0.588, 0.779)
            box(ink, s * 0.733, 1.259, -0.116, 0.074, 0.329, 0.461)
            box(gold, s * 0.773, 1.157, -0.111, 0.036, 0.034, 0.467)
            pinstripe(
                brass,
                [
                    (s * 0.763, 0.658, 0.743),
                    (s * 0.763, 0.798, 0.157),
                    (s * 0.76, 0.942, 0.041),
                    (s * 0.76, 0.944, -0.637),
                ],
                0.037,
            )
            pinstripe(
                gold,
                [
                    (s * 0.619, 0.613, -0.557),
                    (s * 0.61, 1.527, -0.557),
                    (s * 0.606, 1.522, -1.15),
                    (s * 0.606, 0.61, -1.136),
                ],
                0.039,
            )
        tube(
            gold,
            [(0.619, 1.116, -0.239), (0.92, 1.322, -0.297), (0.925, 1.835, -0.316)],
            0.049,
        )
        mirror(
            red,
            1,
            [
                (0.86, 1.852),
                (1.482, 1.774),
                (1.237, 1.636),
                (1.394, 1.511),
                (0.86, 1.561),
            ],
            -0.274,
            0.062,
        )
        ball(gold, 0.917, 1.9, -0.316, 0.099, n=10)
        inlet(y, z, r, gold)
    elif name == "volta":
        # Inverted pitcher: the immense violet throat blooms above the eyes.
        y, z, r = 1.261, 0.71, 0.612
        ball(purple, 0, 0.682, -0.251, 0.897, 0.579, 0.747)
        inset(
            brass,
            [
                (-0.686, 0.824),
                (0, 0.755),
                (0.686, 0.824),
                (0.526, 0.296),
                (0, 0.238),
                (-0.526, 0.317),
            ],
            0.854,
            0.079,
            0.586,
        )
        gaze(0.532, 0.874, 0.371, 0.416, 0.298, mint, "glare")
        for s in sides:
            for d in (-1, 0, 1):
                tube(
                    cu,
                    [
                        (s * 0.44, 0.521, d * 0.244 - 0.119),
                        (s * 0.874, 0.256, d * 0.426 - 0.12),
                        (s * 0.98, 0.039, d * 0.533 - 0.086),
                    ],
                    [0.124, 0.106, 0.028],
                )
            blade(
                green,
                [
                    (s * 0.149, 0.783, -0.442),
                    (s * 0.798, 1.193, -0.469),
                    (s * 1.243, 1.294, -0.371),
                ],
                [0.058, 0.216, 0.014],
                0.095,
                smooth=True,
            )
            spiral(gold, s * 0.982, 0.793, 0.011, 0.293, pi * 1.51, 1.106 * s, 0.043)
        for i in range(10):
            a = i * tau / 10
            b = a + 0.159
            blade(
                pink if i % 2 else crimson,
                [
                    (0.403 * cos(a), y + 0.336 * sin(a), -0.069),
                    (0.642 * cos(b), y + 0.521 * sin(b), 0.442),
                    (0.863 * cos(b), y + 0.674 * sin(b), 0.741),
                ],
                [0.127, 0.211, 0.203],
                [0.147, 0.182, 0.053],
                smooth=True,
            )
            pinstripe(
                brass,
                [
                    (0.719 * cos(b), y + 0.577 * sin(b), 0.677),
                    (0.863 * cos(b), y + 0.682 * sin(b), 0.786),
                ],
                0.023,
            )
        inlet(y, z, r, wine)
    elif name == "ampere":
        # Mobile slag pot with a warning-striped lip and molten rivulets.
        y, z, r = 0.728, 1.009, 0.631
        lathe(
            A,
            (0, 0, -0.048),
            [(0.194, 0.539), (0.492, 0.853), (1.453, 0.899), (1.588, 0.992)],
        )
        disc(coal, 0, 1.54, -0.048, 1.014, 0.162)
        disc(fire, 0, 1.615, -0.048, 0.901, 0.047)
        box(iron, 0, 1.651, -0.733, 1.072, 0.312, 0.438, 0.067)
        for i in range(-1, 2):
            pinstripe(
                ember,
                [
                    (i * 0.232, 1.83, -0.692),
                    (i * 0.232, 1.83, -0.469),
                    (i * 0.232, 1.673, -0.237),
                    (i * 0.232, 1.638, 0.142),
                ],
                0.057,
            )
        for s in sides:
            for d in sides:
                wheel(s * 0.831, 0.333, d * 0.411, 0.326, A)
            bearing(s * 0.946, 0.924, 0.038, 0.291, steel, fire, (s, 0, 0))
            mirror(
                ink,
                s,
                [(0.05, 1.541), (0.745, 1.563), (0.682, 1.207), (0.277, 1.156)],
                0.747,
                0.406,
            )
            glance(s * 0.443, 1.388, 0.965, 0.361, 0.271, ember, "block")
        # A bent tap spout on one side, a vent riser on the other.
        tube(
            iron,
            [(-0.782, 0.818, -0.071), (-1.106, 1.103, 0.026), (-1.242, 1.697, -0.033)],
            [0.177, 0.23, 0.197],
            10,
        )
        for i in range(3):
            disc(
                A,
                -1.136 - 0.041 * i,
                1.212 + 0.187 * i,
                0,
                0.255,
                0.128,
                (-0.182, 1, 0),
                10,
            )
        disc(yellow, -1.263, 1.735, -0.035, 0.243, 0.16, (-0.182, 1, 0), 10)
        disc(ink, -1.282, 1.841, -0.035, 0.272, 0.103, (-0.182, 1, 0), 10)
        disc(fire, -1.301, 1.904, -0.035, 0.198, 0.064, (-0.182, 1, 0), 10)
        blade(
            A,
            [(0.72, 1.341, -0.093), (1.2, 1.424, -0.072), (1.447, 1.182, 0.087)],
            [0.174, 0.161, 0.106],
            0.186,
        )
        tube(
            ember,
            [
                (0.787, 1.62, -0.056),
                (1.202, 1.576, -0.018),
                (1.483, 1.248, 0.092),
                (1.47, 1.011, 0.108),
            ],
            [0.074, 0.095, 0.073, 0.018],
        )
        ball(ember, 1.458, 0.932, 0.11, 0.087, 0.124, 0.084, n=10)
        inlet(y, z, r, coal, n=12)
        for i in range(12):
            a = i * tau / 12
            box(
                yellow,
                0.597 * cos(a),
                y + 0.596 * sin(a),
                z + 0.073,
                0.077,
                0.139,
                0.034,
                0.014,
                a + 0.51,
            )
    elif name == "kepler":
        # Walrus. Broad muzzle, whiskers and two immense curved blue ivory tusks.
        y, z, r = 0.726, 1.121, 0.465
        ball(A, 0, 0.742, -0.139, 0.917, 0.71, 0.889)
        box(ice, 0, 1.376, -0.485, 1.388, 0.557, 0.816, 0.19)
        tube(
            iron,
            [
                (-0.304, 1.565, -0.47),
                (-0.229, 1.819, -0.47),
                (0.231, 1.819, -0.47),
                (0.289, 1.574, -0.47),
            ],
            0.068,
        )
        for s in sides:
            ball(steel, s * 0.867, 0.219, 0.08, 0.352, 0.199, 0.679)
            for j in range(3):
                pinstripe(
                    iron,
                    [
                        (s * (0.712 + j * 0.132), 0.3, 0.678),
                        (s * (0.762 + j * 0.132), 0.141, 0.732),
                    ],
                    0.029,
                )
            ball(shellwhite, s * 0.474, 0.762, 0.499, 0.448, 0.394, 0.387)
            disc(steel, s * 0.624, 0.701, 0.821, 0.203, 0.241, Z)
            blade(
                ice,
                [
                    (s * 0.594, 0.712, 0.839),
                    (s * 0.724, 0.492, 1.174),
                    (s * 0.758, 0.223, 1.267),
                    (s * 0.723, 0.068, 1.263),
                ],
                [0.167, 0.119, 0.068, 0.009],
                [0.176, 0.14, 0.079, 0.011],
            )
            for i in range(3):
                pinstripe(
                    steel,
                    [
                        (s * 0.594, 0.995 - 0.091 * i, 0.858),
                        (s * 1.052, 0.953 - 0.117 * i, 0.859),
                        (s * 1.226, 1.013 - 0.159 * i, 0.917),
                    ],
                    0.027,
                )
            disc(cobalt, s * 0.316, 1.2, 0.441, 0.358, 0.52, Z)
            disc(ink, s * 0.319, 1.216, 0.706, 0.249, 0.106, Z)
            glance(s * 0.325, 1.228, 0.781, 0.344, 0.289, mint, "drowsy", pupil=True)
            box(yellow, s * 0.694, 1.397, -0.474, 0.062, 0.254, 0.731, 0.052)
        inlet(y, z, r, steel)
    elif name == "rubin":
        # A street sweeper turned manta ray, flying on its own neon wake.
        y, z, r = 0.782, 0.944, 0.643
        fairing(
            plum,
            [
                (-1.322, 0.771, 0.104, 0.096),
                (-0.748, 0.818, 0.646, 0.411),
                (-0.103, 0.827, 0.91, 0.457),
                (0.447, 0.759, 0.758, 0.477),
                (0.689, 0.814, 0.57, 0.324),
            ],
            0.83,
        )
        ball(amethyst, 0, 1.239, -0.367, 0.691, 0.413, 0.567)
        blade(
            pink,
            [(0, 0.751, -0.819), (0, 0.855, -1.265), (0, 0.636, -1.838)],
            [0.096, 0.074, 0.009],
            0.044,
            Y,
        )
        for s in sides:
            p = [
                (s * 0.427, 0.701, 0.021),
                (s * 0.974, 0.691, -0.083),
                (s * 1.508, 0.893, -0.284),
                (s * 1.669, 1.248, -0.589),
            ]
            blade(
                A,
                p,
                [0.631, 0.659, 0.389, 0.012],
                [0.306, 0.228, 0.115, 0.013],
                Y,
                smooth=True,
            )
            pinstripe(
                beam,
                [
                    (s * 0.548, 0.619, 0.599),
                    (s * 1.029, 0.641, 0.534),
                    (s * 1.551, 0.867, 0.078),
                    (s * 1.677, 1.237, -0.547),
                ],
                0.039,
            )
            for j in range(3):
                box(
                    mint,
                    s * (0.817 + 0.133 * j),
                    0.771,
                    0.502 - 0.062 * j,
                    0.07,
                    0.092,
                    0.057,
                    0.021,
                )
            mirror(
                obsidian,
                s,
                [(0.129, 1.422), (0.862, 1.62), (0.776, 1.232), (0.252, 1.166)],
                0.472,
                0.463,
            )
            glance(s * 0.493, 1.383, 0.723, 0.417, 0.289, beam, "dash")
        inlet(y, z, r, purple)
    elif name == "fermi":
        # Wrap a sousaphone around a horizontal glass resonator. The flared
        # brass bell sits high on the coils, like a face peering down at 07.
        y, z, r = 1.277, 0.766, 0.622
        arc(gold, 0, 0.907, -0.213, 0.738, 0.173, n=32)
        arc(cu, 0, 0.908, -0.22, 0.477, 0.094)
        disc(aqua, 0, 0.559, 0.183, 0.263, 1.334, X)
        for s in sides:
            disc(gold, s * 0.537, 0.547, 0.173, 0.319, 0.188, X)
            box(white, s * 0.622, 0.126, 0, 0.581, 0.246, 0.629)
            for i in range(3):
                box(ink, s * 0.622 + (i - 1) * 0.142, 0.208, 0.189, 0.062, 0.13, 0.257)
            tube(
                gold,
                [
                    (s * 0.481, 0.175, 0.064),
                    (s * 0.874, 0.34, 0.141),
                    (s * 1.029, 0.735, 0.081),
                    (s * 0.981, 1.086, 0.034),
                    (s * 0.636, 1.251, 0.052),
                ],
                0.114,
            )
            for i in range(2):
                x = s * (0.796 + i * 0.173)
                disc(gold, x, 1.293 - 0.141 * i, 0.072, 0.062, 0.588, n=12)
                disc(white, x, 1.609 - 0.141 * i, 0.072, 0.129, 0.078, n=12)
        inset(
            A,
            [
                (-0.578, 0.796),
                (0.578, 0.796),
                (0.522, 0.364),
                (0.196, 0.245),
                (-0.196, 0.245),
                (-0.524, 0.364),
            ],
            0.847,
            0.086,
            0.565,
        )
        gaze(0.497, 0.869, 0.289, 0.339, 0.251, mint, "vexed")
        inlet(y, z, r, gold, depth=0.834)
        arc(brass, 0, y, z + 0.048, 0.62, 0.045, n=28)
    elif name == "maxwell":
        # Layered hull, portholes, tyre fenders, wheelhouse, smoke stack and foghorn.
        y, z, r = 0.726, 1.306, 0.598
        fairing(
            A,
            [
                (0.151, -0.032, 0.57, 0.745),
                (0.303, -0.047, 0.821, 0.897),
                (0.817, -0.079, 0.948, 1.046),
                (0.978, -0.088, 0.831, 0.994),
            ],
            0.57,
            vertical=True,
        )
        box(red, 0, 0.654, -0.061, 1.856, 0.119, 1.897)
        box(white, 0, 1.267, 0.192, 1.358, 0.702, 0.884, 0.121)
        box(ink, 0, 1.31, 0.559, 1.197, 0.451, 0.306, 0.077)
        gaze(1.357, 0.728, 0.306, 0.38, 0.275, light, "glare")
        box(red, 0, 1.606, 0.187, 1.514, 0.116, 1.06, 0.048)
        disc(iron, -0.291, 1.616, -0.559, 0.216, 0.539)
        disc(red, -0.291, 1.783, -0.559, 0.234, 0.143)
        disc(ink, -0.291, 1.91, -0.558, 0.251, 0.106)
        box(aqua, 0, 1.08, -0.682, 1.561, 0.699, 0.729, 0.19)
        lathe(
            brass,
            (0.383, 1.732, 0.212),
            [(-0.21, 0.046), (0.141, 0.071), (0.367, 0.151)],
            Z,
            14,
        )
        disc(ink, 0.383, 1.732, 0.584, 0.114, 0.032, Z)
        for s in sides:
            for z0 in (-0.61, 0.456):
                wheel(s * 0.69, 0.284, z0, 0.282, A)
                tube(gold, [(s * 0.787, 1.048, z0), (s * 0.987, 0.75, z0)], 0.039)
                tube(
                    coal,
                    [
                        (
                            s * 0.959,
                            0.597 + 0.24 * cos(i * tau / 18),
                            z0 + 0.239 * sin(i * tau / 18),
                        )
                        for i in range(19)
                    ],
                    0.071,
                    7,
                )
            arc(white, s * 0.748, 1.009, 0.694, 0.204, 0.063, n=16)
            for j in range(4):
                arc(
                    crimson,
                    s * 0.748,
                    1.009,
                    0.694,
                    0.205,
                    0.068,
                    j * pi / 2,
                    j * pi / 2 + 0.563,
                    4,
                )
        inlet(y, z, r, plum)
        arc(orchid, 0, y, z + 0.054, 0.574, 0.035, n=24)
    elif name == "turing":
        # Interleaved rigid folds corkscrew directly into a spinning paper iris.
        y, z, r = 0.884, 0.635, 0.547
        for i in range(10):
            a = i * tau / 10
            pts = [
                (u * cos(a) - v * sin(a), 0.969 + u * sin(a) + v * cos(a), d)
                for u, v, d in [
                    (0.181, -0.39, 0.509),
                    (0.728, -0.651, 0.132),
                    (0.979, 0.008, -0.021),
                    (0.747, 0.477, 0.328),
                    (0.419, 0.322, 0.597),
                ]
            ]
            facet(
                [A, B, white, iris, white][i % 5],
                pts,
                (0.619 * cos(a), 0.993 + 0.676 * sin(a), 0.659),
                0.43,
            )
            pinstripe(gold, pts[1:4], 0.021)
        inset(
            A,
            [
                (-0.489, 1.746),
                (0.036, 1.858),
                (0.563, 1.628),
                (0.216, 1.334),
                (-0.154, 1.406),
            ],
            0.697,
            0.057,
        )
        glance(-0.125, 1.621, 0.716, 0.376, 0.237, light, "dash")
        glance(0.255, 1.547, 0.716, 0.188, 0.196, light, "wedge")
        inlet(y, z, r, cobalt, n=10)
    elif name == "blackwell":
        y, z, r = 0.872, 0.931, 0.771
        ball(coal, 0, 0.927, -0.124, 0.856, 0.872, 0.753, 10, True)
        disc(white, 0, 0.798, 0.169, 0.851, 0.381, Z)
        for s in sides:
            blade(
                gold,
                [
                    (s * 0.516, 0.866, -0.14),
                    (s * 1.044, 1.079, -0.181),
                    (s * 1.536, 1.294, -0.275),
                ],
                [0.259, 0.412, 0.398],
                0.066,
                Y,
            )
            for j in range(3):
                x = 0.939 + 0.231 * j
                for d in sides:
                    box(
                        cobalt,
                        s * x,
                        1.149 + 0.095 * j,
                        -0.216 + d * 0.192,
                        0.19,
                        0.076,
                        0.326,
                        0.012,
                        s * 0.388,
                    )
            disc(gold, s * 0.849, 0.968, -0.21, 0.159, 0.189, X)
        # A single tracking aperture crowns the event horizon.
        disc(white, 0, 1.636, 0.21, 0.376, 0.616, Z)
        disc(gold, 0, 1.636, 0.548, 0.342, 0.102, Z)
        disc(ink, 0, 1.636, 0.615, 0.291, 0.073, Z)
        disc(ember, 0, 1.675, 0.661, 0.206, 0.051, Z)
        disc(obsidian, 0.061, 1.72, 0.696, 0.118, 0.043, Z, 8)
        disc(lemon, 0.024, 1.748, 0.729, 0.051, 0.035, Z, 9)
        for s in sides:
            blade(
                white,
                [
                    (s * 0.237, 1.56, 0.166),
                    (s * 0.598, 1.683, -0.023),
                    (s * 0.787, 1.872, -0.369),
                ],
                [0.076, 0.12, 0.021],
                0.094,
            )
        inlet(y, z, r, iron)
        for i in range(8):
            a = tau * i / 8
            box(
                gold,
                0.717 * cos(a),
                y + 0.717 * sin(a),
                z + 0.078,
                0.108,
                0.167,
                0.043,
                0.013,
                a,
            )
    else:
        y, z, r = 0.604, 1.002, 0.569
        lathe(
            iris,
            (0, 0, 0),
            [(0.171, 1.01), (0.797, 0.736), (1.404, 0.674), (1.662, 0.185)],
            n=9,
            polished=False,
        )
        for h, rad in [(0.195, 1.016), (1.409, 0.722)]:
            disc(gold, 0, h, 0, rad, 0.097, n=9)
        for i in range(9):
            a = tau * i / 9
            pinstripe(
                brass,
                [
                    (1.016 * cos(a), 0.198, 1.016 * sin(a)),
                    (0.751 * cos(a), 0.864, 0.751 * sin(a)),
                    (0.678 * cos(a), 1.406, 0.678 * sin(a)),
                ],
                0.026,
            )
        shard(rose, 0, 1.623, 0, 0.244, 0.608)
        for s in sides:
            shard(rose, s * 0.832, 0.651, 0.423, 0.177, 0.797, 0.467 * s)
            shard(ice, s * 0.489, 1.554, 0, 0.121, 0.511, 0.478 * s)
        inset(
            gold,
            [
                (-0.622, 1.214),
                (-0.306, 1.471),
                (0.136, 1.539),
                (0.52, 1.423),
                (0.638, 1.147),
                (0, 0.969),
            ],
            0.787,
            0.062,
        )
        gaze(1.289, 0.809, 0.284, 0.329, 0.259, beam, "gem")
        inlet(y, z, r, rose, n=10)
    save("shell")

    # Curved rotor blades have a dark root, purple enamel and a luminous edge.
    # A loose spiral and empty core distinguish the actual singularities.
    count, twist, hub = {
        "tesla": (6, 0.384, 0.243),
        "hopper": (11, 0.525, 0.209),
        "volta": (7, -0.837, 0.067),
        "ampere": (4, 0.294, 0.311),
        "kepler": (9, -0.51, 0.196),
        "rubin": (13, 0.911, 0.084),
        "fermi": (8, 0.792, 0.092),
        "maxwell": (12, 0.315, 0.142),
        "turing": (5, 1.159, 0.083),
        "blackwell": (3, 2.526, 0.244),
        "ada": (6, -1.544, 0.157),
    }[name]
    for i in range(count):
        a = i * tau / count
        n = 8 if abs(twist) > 1.1 else 4

        def curve(j, offset=0, n=n, a=a):
            t = j / n
            k = r * (hub + (0.797 - hub) * t)
            angle = a + twist * t + offset * tau / count
            return (k * cos(angle), k * sin(angle), 0.017 + 0.032 * (1 - t))

        path = [curve(j) for j in range(n + 1)]
        if name in ("turing", "blackwell", "ada"):
            tube(
                uv if i % 2 else purple,
                path,
                [0.029 - 0.017 * j / n for j in range(n + 1)],
                6,
            )
            tube(
                orchid,
                [curve(j, 0.382) for j in range(n + 1)],
                [0.062 - 0.049 * j / n for j in range(n + 1)],
                7,
            )
        else:
            plate(
                purple if i % 2 else plum,
                [(u, v) for u, v, _ in path]
                + [curve(j, 0.717)[:2] for j in reversed(range(n + 1))],
                0.001,
                0.041,
                0.013,
            )
            tube(uv if i % 2 else orchid, path, 0.019, 6)
    if name == "blackwell":
        arc(beam, 0, 0, 0.052, r * hub, 0.028, n=19)
        disc(obsidian, 0, 0, 0.054, r * hub * 0.916, 0.063, Z, 18)
    else:
        disc(uv, 0, 0, 0.045, r * hub * 1.135, 0.069, Z, 16)
        ball(
            beam if name not in ("turing", "ada") else obsidian,
            0,
            0,
            0.082,
            r * hub * 0.796,
            r * hub * 0.796,
            r * hub * 0.441,
            n=12,
        )
    save("fan", (0, y, z + 0.052))


def plow(y, z, w, h, body=red):
    # Bent sheet steel wraps back into the chassis, giving the leading edge
    # a real point even when the runner passes directly above it.
    for s in sides:
        facet(
            body,
            [
                (0, y - h * 0.51, z + 0.194),
                (s * w, y + h * 0.041, z - 0.107),
                (s * w * 0.954, y + h * 0.53, z - 0.11),
                (0, y - h * 0.018, z + 0.211),
            ],
            (s * w * 0.438, y + h * 0.039, z + 0.137),
            0.132,
        )
        pinstripe(
            hot,
            [
                (0, y - h * 0.432, z + 0.219),
                (s * w * 0.44, y - h * 0.186, z + 0.129),
                (s * w * 0.99, y + h * 0.106, z - 0.081),
            ],
            0.032,
        )


def interrupt(name):
    role("interrupt", 2)
    if name == "tesla":
        # Copper transformer bull. Horns sweep OUT, away from the headlight eyes.
        fairing(
            red,
            [
                (-1.081, 0.759, 0.518, 0.413),
                (-0.888, 0.783, 0.802, 0.514),
                (0.077, 0.824, 0.814, 0.572),
                (0.566, 0.841, 0.74, 0.446),
                (0.859, 0.796, 0.584, 0.325),
            ],
            0.61,
        )
        fairing(
            iron,
            [
                (-0.962, 0.484, 0.694, 0.269),
                (0.076, 0.47, 0.77, 0.232),
                (0.791, 0.559, 0.678, 0.284),
            ],
            0.51,
        )
        box(white, 0, 1.317, -0.213, 0.503, 0.133, 1.137, 0.052)
        chip(0, 1.392, -0.266, 0.573)
        inset(
            cherry,
            [
                (-0.684, 1.212),
                (0, 1.018),
                (0.684, 1.212),
                (0.558, 0.668),
                (0.316, 0.584),
                (-0.316, 0.584),
                (-0.558, 0.668),
            ],
            0.904,
            0.065,
            0.388,
        )
        gaze(0.9, 0.927, 0.318, 0.424, 0.354, light, "glare", pupil=True)
        for s in sides:
            for j in range(4):
                box(
                    cu, s * 0.741, 1.028, -0.713 + 0.192 * j, 0.241, 0.414, 0.104, 0.029
                )
            disc(teal, s * 0.746, 0.867, 0.246, 0.278, 0.303, X)
            tube(
                cu,
                [
                    (s * 0.766, 0.862, 0.235),
                    (s * 1.038, 0.886, 0.273),
                    (s * 1.254, 1.02, 0.424),
                    (s * 1.345, 1.351, 0.571),
                ],
                [0.188, 0.192, 0.141, 0.084],
            )
            tube(
                gold,
                [
                    (s * 1.337, 1.309, 0.547),
                    (s * 1.357, 1.469, 0.621),
                    (s * 1.304, 1.622, 0.752),
                ],
                [0.102, 0.069, 0.009],
            )
            disc(iron, s * 0.449, 0.752, -1.014, 0.228, 0.247, Z)
            disc(fire, s * 0.449, 0.752, -1.154, 0.152, 0.052, Z)
        save("body")
        fairing(
            cu,
            [
                (0.19, 0.537, 0.398, 0.171),
                (0.812, 0.518, 0.403, 0.153),
                (1.064, 0.516, 0.516, 0.184),
            ],
            0.69,
            12,
        )
        box(cherry, 0, 0.585, 1.033, 0.896, 0.422, 0.317, 0.112)
        for s in sides:
            disc(ink, s * 0.177, 0.649, 1.196, 0.094, 0.035, Z, 10)
            disc(ember, s * 0.177, 0.647, 1.212, 0.049, 0.03, Z, 8)
        arc(gold, 0, 0.503, 1.264, 0.186, 0.043, 0.6 * pi, 2.4 * pi, 19)
        plow(0.397, 1.079, 0.911, 0.564)
    elif name == "hopper":
        # The snout and the full swept roofline are one porcelain train fairing.
        fairing(
            white,
            [
                (-1.209, 0.85, 0.564, 0.539),
                (-0.883, 0.881, 0.791, 0.684),
                (-0.278, 0.927, 0.838, 0.672),
                (0.361, 0.841, 0.775, 0.595),
                (0.81, 0.758, 0.633, 0.449),
                (1.002, 0.747, 0.335, 0.325),
            ],
        )
        blade(
            red,
            [
                (0, 1.433, -1.163),
                (0, 1.579, -0.887),
                (0, 1.606, -0.291),
                (0, 1.475, 0.341),
                (0, 1.236, 0.827),
                (0, 0.922, 1.173),
            ],
            [0.217, 0.223, 0.207, 0.185, 0.146, 0.008],
            0.045,
            Y,
            smooth=True,
        )
        for s in sides:
            mirror(
                ink,
                s,
                [
                    (0.016, 0.86),
                    (0.597, 1.175),
                    (0.622, 0.933),
                    (0.452, 0.644),
                    (0.19, 0.616),
                ],
                0.871,
                0.348,
            )
            glance(s * 0.366, 0.862, 1.063, 0.348, 0.243, light, "dash")
            blade(
                red,
                [
                    (s * 0.801, 0.582, -1.118),
                    (s * 0.848, 0.574, -0.451),
                    (s * 0.813, 0.573, 0.201),
                    (s * 0.624, 0.61, 0.786),
                ],
                [0.109, 0.089, 0.111, 0.063],
                0.048,
                X,
            )
            for i in range(3):
                box(
                    cobalt,
                    s * (0.791 + 0.016 * i),
                    0.981,
                    -0.831 + i * 0.307,
                    0.074,
                    0.332,
                    0.238,
                )
                box(
                    ember,
                    s * (0.826 + 0.016 * i),
                    0.944,
                    -0.831 + i * 0.307,
                    0.025,
                    0.17,
                    0.177,
                    0.019,
                )
            disc(iron, s * 0.584, 0.312, -0.844, 0.302, 0.277, X)
            disc(red, s * 0.74, 0.313, -0.836, 0.202, 0.089, X)
        # Open pantograph above the streamlined roof. Keep the sky visible
        # through both halves of the pickup when the train pitches forward.
        box(iron, 0, 1.574, -0.25, 0.647, 0.137, 0.345)
        for s in sides:
            tube(
                gold,
                [(0, 1.594, -0.25), (s * 0.556, 1.893, -0.25), (0, 2.201, -0.25)],
                0.063,
                8,
            )
            bearing(s * 0.556, 1.893, -0.25, 0.094, red, steel)
        box(iron, 0, 2.211, -0.25, 1.173, 0.105, 0.249)
        box(light, 0, 2.245, -0.114, 0.886, 0.046, 0.027, 0.009)
        save("body")
        box(iron, 0, 0.444, 0.712, 1.006, 0.297, 0.723)
        for s in sides:
            for j in range(4):
                x = 0.198 * j
                blade(
                    cherry,
                    [
                        (s * x, 0.202, 1.385 - 0.282 * x),
                        (s * x * 0.735, 0.677, 1.181 - 0.297 * x),
                    ],
                    [0.071, 0.063],
                    0.067,
                )
            pinstripe(
                red,
                [
                    (0, 0.215, 1.471),
                    (s * 0.88, 0.24, 1.036),
                    (s * 0.515, 0.69, 0.919),
                    (0, 0.701, 1.189),
                ],
                0.102,
            )
            tube(
                gold,
                [
                    (s * 0.451, 0.618, 1.056),
                    (s * 0.722, 0.695, 1.214),
                    (s * 0.781, 1.108, 1.243),
                ],
                [0.144, 0.112, 0.008],
            )
        # A low horizontal signal strip on the slatted cowcatcher.
        box(crimson, 0, 0.243, 1.317, 1.737, 0.186, 0.254, 0.067)
        box(hot, 0, 0.238, 1.452, 1.642, 0.066, 0.043, 0.018)
        contacts(0, 0.622, 1.212, 5, 0.164, 0.081, 0.168, red)
    elif name == "volta":
        # Rhino beetle. An exposed coil abdomen, split wing cases and six feet.
        ball(ink, 0, 0.766, -0.234, 0.756, 0.595, 0.963)
        for i in range(6):
            disc(cu, 0, 0.819, -1.066 + 0.165 * i, 0.535 + 0.044 * i, 0.111, Z)
        for s in sides:
            blade(
                green,
                [
                    (s * 0.145, 1.19, -1.169),
                    (s * 0.259, 1.461, -0.726),
                    (s * 0.378, 1.364, -0.16),
                    (s * 0.543, 1.144, 0.291),
                ],
                [0.106, 0.266, 0.365, 0.217],
                [0.119, 0.174, 0.198, 0.112],
                Y,
                smooth=True,
            )
            pinstripe(
                gold,
                [
                    (s * 0.136, 1.488, -0.93),
                    (s * 0.088, 1.589, -0.605),
                    (s * 0.101, 1.49, -0.114),
                    (s * 0.32, 1.311, 0.251),
                ],
                0.034,
            )
            for j in (-1, 0, 1):
                p = [
                    (s * 0.583, 0.782, 0.373 * j),
                    (s * (1.03 - 0.09 * abs(j)), 0.626, 0.665 * j),
                    (s * (1.109 - 0.046 * abs(j)), 0.226, 0.903 * j),
                    (s * (1.014 - 0.047 * abs(j)), 0.037, 0.948 * j),
                ]
                blade(green, p, [0.093, 0.167, 0.117, 0.028], 0.117)
                bearing(*p[1], 0.11, cu, gold)
                tube(gold, p[-2:], [0.104, 0.017], 6)
        ball(green, 0, 0.873, 0.561, 0.798, 0.547, 0.641)
        # The eyes look past a single bifurcated scarab horn.
        for s in sides:
            disc(cu, s * 0.505, 0.931, 0.875, 0.329, 0.474, Z, 16)
            disc(ink, s * 0.505, 0.933, 1.103, 0.291, 0.098, Z, 16)
            glance(s * 0.526, 0.939, 1.176, 0.398, 0.373, mint, "glee", pupil=True)
            blade(
                green,
                [
                    (s * 0.246, 1.103, 0.813),
                    (s * 0.48, 1.31, 0.445),
                    (s * 0.959, 1.488, 0.087),
                ],
                [0.065, 0.169, 0.012],
                0.102,
                smooth=True,
            )
        save("body")
        blade(
            cherry,
            [(0, 0.689, 0.269), (0, 0.691, 1.115), (0, 0.773, 1.443)],
            [0.196, 0.207, 0.185],
            0.136,
            Y,
        )
        blade(
            crimson,
            [(0, 0.754, 1.229), (0, 0.917, 1.529), (0, 1.263, 1.594)],
            [0.167, 0.203, 0.121],
            0.122,
            smooth=True,
        )
        for s in sides:
            blade(
                crimson,
                [
                    (0, 1.18, 1.553),
                    (s * 0.137, 1.364, 1.586),
                    (s * 0.225, 1.786, 1.511),
                ],
                [0.128, 0.104, 0.013],
                [0.122, 0.094, 0.009],
                smooth=True,
            )
            pinstripe(
                hot,
                [
                    (0, 0.874, 1.627),
                    (s * 0.071, 1.211, 1.691),
                    (s * 0.186, 1.516, 1.604),
                ],
                0.031,
            )
            tube(
                gold,
                [(s * 0.431, 0.667, 1.082), (s * 0.46, 0.436, 1.344)],
                [0.113, 0.009],
                7,
            )
    elif name == "ampere":
        # Foundry boar. The side rams and bristling exhaust warm up under the armour.
        fairing(
            A,
            [
                (-1.051, 0.902, 0.58, 0.415),
                (-0.739, 0.899, 0.719, 0.542),
                (0.456, 0.807, 0.662, 0.474),
                (0.891, 0.764, 0.432, 0.318),
            ],
            0.51,
            12,
        )
        for s in sides:
            x = s * 0.808
            disc(coal, x, 0.766, -0.089, 0.321, 1.548, Z)
            disc(fire, x, 0.766, -0.096, 0.338, 0.741, Z)
            for z in (-0.484, 0.329):
                disc(steel, x, 0.766, z, 0.381, 0.139, Z)
            disc(A, x, 0.766, 0.504, 0.349, 0.251, Z)
            disc(ink, x, 0.766, 0.644, 0.226, 0.078, Z)
            disc(iron, s * 0.54, 1.363, -0.781, 0.197, 0.954, (0.32 * s, 1, -0.27))
            disc(yellow, s * 0.661, 1.746, -0.886, 0.232, 0.14, (0.32 * s, 1, -0.27))
            disc(fire, s * 0.692, 1.839, -0.911, 0.157, 0.084, (0.32 * s, 1, -0.27))
            for z in (-0.677, 0.472):
                path = [
                    (s * 0.673, 0.717, z),
                    (s * 1.109, 0.573, z * 1.06),
                    (s * 1.029, 0.146, z * 1.419),
                ]
                blade(A, path, [0.122, 0.18, 0.112], 0.145)
                box(coal, s * 1.026, 0.144, z * 1.459, 0.306, 0.242, 0.337)
            facet(
                crimson,
                [
                    (s * 0.303, 1.214, 0.619),
                    (s * 0.802, 1.559, 0.181),
                    (s * 0.728, 1.094, 0.259),
                ],
                (s * 0.638, 1.304, 0.568),
            )
        inset(
            coal,
            [
                (-0.687, 1.143),
                (0, 1.011),
                (0.687, 1.143),
                (0.548, 0.728),
                (0.129, 0.617),
                (-0.393, 0.657),
                (-0.64, 0.847),
            ],
            0.955,
            0.058,
            0.428,
        )
        gaze(0.903, 0.984, 0.323, 0.407, 0.311, fire, "wedge")
        for i in range(-1, 2):
            pinstripe(
                ember,
                [
                    (i * 0.174, 1.461, -0.606),
                    (i * 0.174, 1.452, -0.176),
                    (i * 0.174, 1.249, 0.502),
                    (i * 0.164, 1.158, 0.851),
                ],
                0.034,
            )
        save("body")
        for s in sides:
            disc(steel, s * 0.799, 0.766, 0.689, 0.158, 0.936, Z)
            tube(
                white,
                [
                    (s * 0.437, 0.516, 0.987),
                    (s * 0.808, 0.567, 1.158),
                    (s * 1.131, 0.755, 1.246),
                    (s * 1.279, 1.11, 1.341),
                    (s * 1.199, 1.547, 1.354),
                ],
                [0.151, 0.158, 0.152, 0.112, 0.017],
            )
        fairing(
            A,
            [
                (0.326, 0.62, 0.317, 0.196),
                (0.916, 0.679, 0.325, 0.215),
                (1.263, 0.617, 0.355, 0.209),
            ],
            0.58,
            8,
            False,
            False,
        )
        for s in sides:
            box(ink, s * 0.137, 0.651, 1.271, 0.112, 0.178, 0.081, 0.034)
        box(red, 0, 0.349, 1.084, 1.743, 0.201, 0.287, 0.067)
        for s in sides:
            tube(
                crimson,
                [
                    (s * 0.654, 0.373, 1.153),
                    (s * 0.889, 0.427, 1.263),
                    (s * 1.126, 0.651, 1.34),
                ],
                [0.159, 0.163, 0.019],
            )
            for j in range(3):
                box(
                    hot,
                    s * (0.337 + j * 0.187),
                    0.354,
                    1.232,
                    0.105,
                    0.15,
                    0.051,
                    0.011,
                    -0.471,
                )
    elif name == "kepler":
        # The tail, flippers and runners give the icebreaker a long low silhouette.
        fairing(
            A,
            [
                (-1.502, 1.04, 0.111, 0.131),
                (-1.009, 0.875, 0.486, 0.453),
                (-0.354, 0.827, 0.717, 0.589),
                (0.47, 0.816, 0.728, 0.594),
                (0.884, 0.799, 0.622, 0.481),
                (1.014, 0.801, 0.381, 0.292),
            ],
            0.81,
        )
        for s in sides:
            blade(
                ice,
                [
                    (0, 1.026, -1.248),
                    (s * 0.379, 1.51, -1.438),
                    (s * 0.884, 1.753, -1.578),
                ],
                [0.084, 0.178, 0.012],
                0.093,
            )
            blade(
                steel,
                [
                    (s * 0.551, 0.823, -0.113),
                    (s * 0.967, 0.656, 0.134),
                    (s * 1.309, 0.557, 0.254),
                ],
                [0.197, 0.293, 0.051],
                0.167,
                smooth=True,
            )
            blade(
                steel,
                [
                    (s * 0.625, 0.312, -1.136),
                    (s * 0.625, 0.094, -0.95),
                    (s * 0.625, 0.094, 0.801),
                    (s * 0.625, 0.283, 1.011),
                ],
                [0.053, 0.091, 0.092, 0.049],
                0.116,
                X,
            )
            box(yellow, s * 0.622, 0.296, 0, 0.181, 0.319, 1.142)
            for j in range(3):
                box(
                    ice,
                    s * 0.667,
                    0.961,
                    -0.686 + 0.326 * j,
                    0.092,
                    0.443,
                    0.307,
                    0.037,
                )
                box(
                    ink,
                    s * 0.721,
                    0.983,
                    -0.681 + 0.326 * j,
                    0.036,
                    0.281,
                    0.195,
                    0.026,
                )
            disc(steel, s * 0.443, 0.931, 0.796, 0.354, 0.438, Z, 16)
            disc(cobalt, s * 0.443, 0.931, 1.048, 0.309, 0.126, Z, 16)
            disc(mint, s * 0.445, 0.941, 1.121, 0.213, 0.044, Z, 16)
            disc(ink, s * 0.402, 0.973, 1.154, 0.121, 0.043, Z, 12)
            disc(lemon, s * 0.437, 1.021, 1.182, 0.056, 0.021, Z, 9)
            mirror(
                A,
                s,
                [(0.121, 1.009), (0.677, 1.17), (0.483, 1.3), (0.192, 1.257)],
                1.051,
                0.193,
            )
        blade(
            steel,
            [(0, 1.38, -0.023), (0, 1.424, 0.284), (0, 1.291, 0.786), (0, 1.05, 1.14)],
            [0.357, 0.455, 0.338, 0.147],
            0.074,
            Y,
        )
        save("body")
        tube(
            ice,
            [(0, 0.805, 0.382), (0, 0.839, 1.247), (0, 0.703, 1.913)],
            [0.137, 0.153, 0.008],
            9,
        )
        tube(
            azure,
            [
                (
                    0.162 * (1 - i / 46) * cos(0.55 * i),
                    0.84 - 0.143 * i / 46 + 0.162 * (1 - i / 46) * sin(0.55 * i),
                    1.115 + 0.0166 * i,
                )
                for i in range(46)
            ],
            [0.045 - 0.00078 * i for i in range(46)],
            6,
        )
        disc(yellow, 0, 0.817, 1.162, 0.19, 0.102, Z)
        # Red spiral stripes ring the ice drill. Twin red ski tips balance it.
        disc(red, 0, 0.828, 1.135, 0.253, 0.18, Z)
        for i in range(4):
            disc(
                crimson if i % 2 else hot,
                0,
                0.833 - 0.028 * i,
                1.294 + 0.156 * i,
                0.156 - i * 0.029,
                0.061,
                (0, -0.191, 1),
                10,
            )
        for s in sides:
            blade(
                crimson,
                [
                    (s * 0.628, 0.287, 0.477),
                    (s * 0.628, 0.291, 1.124),
                    (s * 0.628, 0.477, 1.375),
                ],
                [0.071, 0.092, 0.032],
                0.136,
                X,
            )
    elif name == "rubin":
        # Compressed greyhound. Long strides and aligned light strips behind it.
        fairing(
            A,
            [
                (-1.368, 0.727, 0.257, 0.231),
                (-1.162, 0.703, 0.506, 0.312),
                (-0.558, 0.634, 0.331, 0.257),
                (0.11, 0.715, 0.641, 0.406),
                (0.59, 0.761, 0.602, 0.332),
                (0.996, 0.709, 0.374, 0.265),
            ],
            0.78,
        )
        for s in sides:
            blade(
                steel,
                [
                    (s * 0.264, 0.934, 0.613),
                    (s * 0.556, 1.221, 0.067),
                    (s * 0.867, 1.413, -0.612),
                ],
                [0.106, 0.184, 0.012],
                [0.147, 0.169, 0.017],
                smooth=True,
            )
            blade(
                pink,
                [
                    (s * 0.287, 1.011, 0.623),
                    (s * 0.544, 1.241, 0.224),
                    (s * 0.764, 1.391, -0.274),
                ],
                [0.047, 0.078, 0.013],
                0.036,
            )
            for j in range(3):
                pinstripe(
                    mint,
                    [
                        (s * 0.519, 0.605 + 0.087 * j, 0.289),
                        (s * 0.478, 0.571 + 0.084 * j, -0.483),
                        (s * 0.582, 0.581 + 0.092 * j, -1.386),
                        (s * 0.55, 0.629 + 0.121 * j, -1.731),
                    ],
                    0.026,
                )
            for d in sides:
                p = [
                    (s * 0.473, 0.702, d * 0.649),
                    (s * (0.894 + 0.074 * d), 0.521, d * 0.812),
                    (s * 0.94, 0.177, d * 1.136),
                    (s * 0.943, 0.097, d * 1.381),
                ]
                blade(steel, p, [0.231, 0.149, 0.081, 0.103], 0.131, Y)
                bearing(*p[1], 0.166, coal, hot)
                box(A, s * 0.923, 0.109, d * 1.362, 0.36, 0.19, 0.459)
                contacts(
                    s * 0.93, 0.129, d * 1.362 + 0.228, 4, 0.063, 0.036, 0.083, mint
                )
            blade(
                pink,
                [
                    (s * 0.246, 0.997, 0.849),
                    (s * 0.614, 0.992, 0.268),
                    (s * 0.566, 0.878, -0.413),
                ],
                [0.048, 0.081, 0.025],
                0.057,
                Y,
            )
        inset(
            pink,
            [
                (-0.688, 1.066),
                (0.0, 0.898),
                (0.688, 1.066),
                (0.506, 0.581),
                (0, 0.521),
                (-0.494, 0.598),
            ],
            1.036,
            0.068,
            0.451,
        )
        gaze(0.804, 1.06, 0.319, 0.433, 0.284, hot, "dash")
        save("body")
        fairing(
            A,
            [
                (0.264, 0.556, 0.442, 0.129),
                (0.966, 0.571, 0.377, 0.173),
                (1.29, 0.544, 0.199, 0.158),
            ],
            0.63,
        )
        ball(ink, 0, 0.597, 1.271, 0.204, 0.115, 0.129, n=12)
        for s in sides:
            blade(
                crimson,
                [
                    (0, 0.37, 1.505),
                    (s * 0.468, 0.489, 1.289),
                    (s * 0.936, 0.583, 0.719),
                ],
                [0.136, 0.174, 0.099],
                0.123,
            )
            blade(
                hot,
                [
                    (0, 0.346, 1.639),
                    (s * 0.468, 0.478, 1.437),
                    (s * 0.939, 0.581, 0.839),
                ],
                [0.058, 0.09, 0.028],
                0.033,
            )
    elif name == "fermi":
        # A coiled horn ram, with crooks behind the horns and three trombone slides.
        ball(A, 0, 0.816, -0.347, 0.777, 0.696, 0.902)
        disc(white, 0, 0.84, -0.583, 0.755, 0.161, Z)
        for s in sides:
            path = [
                (
                    s
                    * (
                        0.852
                        + 0.519 * (1 - 0.724 * i / 32) * cos(pi + tau * 1.316 * i / 32)
                    ),
                    1.207
                    - 0.587 * (1 - 0.724 * i / 32) * sin(pi + tau * 1.316 * i / 32),
                    0.246 + 0.307 * i / 32,
                )
                for i in range(33)
            ]
            tube(gold, path, [0.144 - 0.052 * i / 32 for i in range(33)], 10)
            for j in (4, 9, 14, 19):
                a = path[j - 1]
                b = path[j + 1]
                disc(
                    brass,
                    *path[j],
                    0.157,
                    0.079,
                    tuple(v - u for u, v in zip(a, b)),
                    10,
                )
            for d in sides:
                path = [
                    (s * 0.49, 0.812, d * 0.316),
                    (s * 0.844, 0.551, d * 0.536),
                    (s * 0.994, 0.111, d * 0.719),
                ]
                blade(gold, path, [0.198, 0.166, 0.11], 0.166)
                bearing(*path[1], 0.164, white, gold)
                box(white, s * 0.992, 0.127, d * 0.72, 0.374, 0.213, 0.447)
                box(ink, s * 0.992, 0.165, d * 0.721 + 0.156, 0.053, 0.176, 0.162)
        fairing(
            white,
            [
                (-0.056, 0.94, 0.642, 0.617),
                (0.501, 0.971, 0.693, 0.547),
                (0.838, 0.911, 0.545, 0.386),
            ],
            0.62,
        )
        inset(
            gold,
            [
                (-0.619, 1.252),
                (0, 1.092),
                (0.619, 1.252),
                (0.49, 0.733),
                (0, 0.59),
                (-0.442, 0.721),
            ],
            0.957,
            0.056,
            0.337,
        )
        gaze(0.981, 0.982, 0.322, 0.348, 0.324, mint, "vexed", pupil=True, tilt=0.023)
        for s in sides:
            mirror(
                red,
                s,
                [(0, 0.984), (0.713, 1.347), (0.581, 1.429), (0, 1.184)],
                1.003,
                0.161,
            )
        for i in (-1, 0, 1):
            disc(gold, i * 0.347, 0.621, 0.759, 0.176, 0.479, Z)
            disc(ink, i * 0.347, 0.621, 0.995, 0.128, 0.061, Z)
        save("body")
        for i in (-1, 0, 1):
            x = i * 0.347
            z = 1.547 - 0.156 * abs(i)
            tube(
                brass,
                [
                    (x - 0.093, 0.623, 0.314),
                    (x - 0.093, 0.623, z),
                    (x - 0.067, 0.61, z + 0.085),
                    (x + 0.062, 0.61, z + 0.085),
                    (x + 0.093, 0.623, z),
                    (x + 0.093, 0.623, 0.314),
                ],
                0.049,
            )
            disc(cu, x, 0.625, z - 0.147, 0.033, 0.23, X, 8)
            box(crimson, x, 0.621, z + 0.071, 0.227, 0.098, 0.089, 0.028)
            box(hot, x, 0.623, z + 0.114, 0.152, 0.036, 0.027, 0.009)
    elif name == "maxwell":
        # Sailfish. Dorsal sail is visible even from head-on, tilted in the current.
        fairing(
            A,
            [
                (-1.49, 0.914, 0.056, 0.107),
                (-0.803, 0.831, 0.422, 0.469),
                (0.039, 0.78, 0.654, 0.549),
                (0.772, 0.785, 0.618, 0.444),
                (1.009, 0.721, 0.362, 0.244),
            ],
            0.88,
        )
        blade(
            blue,
            [(0, 1.157, 0.324), (-0.111, 1.46, -0.271), (-0.463, 1.894, -0.981)],
            [0.111, 0.412, 0.013],
            0.101,
            X,
        )
        for j in range(5):
            pinstripe(
                gold,
                [
                    (-0.021, 1.187, -0.383 + j * 0.116),
                    (-0.183 + 0.041 * j, 1.607 - 0.074 * j, -0.836 + 0.157 * j),
                ],
                0.025,
            )
        for s in sides:
            blade(
                A,
                [
                    (0, 0.821, -1.301),
                    (s * 0.276, 0.779, -1.594),
                    (s * 0.653, 0.754, -1.806),
                ],
                [0.127, 0.106, 0.011],
                0.052,
                Y,
            )
            disc(steel, s * 0.759, 0.431, -0.117, 0.244, 1.483, Z)
            disc(iron, s * 0.759, 0.431, 0.65, 0.243, 0.153, Z)
            disc(mint, s * 0.759, 0.431, 0.737, 0.164, 0.063, Z)
            blade(
                white,
                [
                    (s * 0.51, 0.822, 0.28),
                    (s * 0.838, 0.754, -0.268),
                    (s * 1.173, 0.716, -0.851),
                ],
                [0.211, 0.159, 0.012],
                0.097,
            )
        inset(
            white,
            [
                (-0.773, 1.183),
                (0.78, 1.018),
                (0.548, 0.699),
                (0.038, 0.582),
                (-0.611, 0.721),
            ],
            1.044,
            0.071,
            0.478,
        )
        glance(-0.359, 0.889, 1.069, 0.431, 0.239, light, "drowsy")
        glance(0.321, 0.832, 1.068, 0.392, 0.261, light, "dash")
        save("body")
        tube(
            steel,
            [(0, 0.666, 0.277), (0, 0.685, 1.043), (0, 0.533, 1.941)],
            [0.143, 0.124, 0.007],
            7,
        )
        pinstripe(gold, [(0, 0.761, 1.13), (0, 0.544, 1.903)], 0.017)
        # The red lower jaw and white notched teeth expose the tapered bill.
        blade(
            crimson,
            [(0, 0.362, 0.294), (0, 0.441, 0.891), (0, 0.318, 1.263)],
            [0.29, 0.548, 0.426],
            0.128,
            Y,
        )
        for s in sides:
            for j in range(3):
                x = 0.076 + 0.147 * j
                mirror(
                    white,
                    s,
                    [(x - 0.068, 0.581), (x + 0.063, 0.583), (x, 0.463)],
                    1.214,
                    0.074,
                )
        tube(hot, [(0, 0.624, 1.378), (0, 0.544, 1.922)], [0.091, 0.009], 7)
    elif name == "pascal":
        # Road roller. A pile driver balanced on an open pair of raking jacks.
        box(yellow, 0, 0.859, -0.279, 1.579, 0.859, 1.675, 0.168)
        box(blue, 0, 0.672, -0.531, 1.782, 0.421, 0.918)
        for s in sides:
            tube(steel, [(s * 0.851, 0.477, 0.316), (s * 0.733, 2.092, -0.471)], 0.114)
            tube(blue, [(s * 0.849, 0.48, 0.316), (s * 0.79, 1.334, -0.101)], 0.189)
            box(iron, s * 0.918, 0.425, -0.467, 0.486, 0.774, 1.31, 0.204)
            for j in range(5):
                box(
                    coal,
                    s * 1.112,
                    0.439,
                    -0.947 + j * 0.238,
                    0.124,
                    0.671,
                    0.157,
                    0.046,
                )
        box(coal, 0, 2.092, -0.471, 2.391, 0.391, 0.636)
        for s in sides:
            box(yellow, s * 1.082, 2.092, -0.471, 0.271, 0.506, 0.658)
        for i in range(-3, 4):
            box(yellow, i * 0.281, 2.092, -0.151, 0.161, 0.299, 0.036, 0.011, -0.467)
        inset(
            coal,
            [
                (-0.611, 1.264),
                (0.611, 1.264),
                (0.493, 0.861),
                (0.219, 0.799),
                (-0.506, 0.861),
            ],
            0.771,
            0.072,
            0.336,
        )
        gaze(1.039, 0.797, 0.296, 0.391, 0.268, light, "block")
        chip(0, 1.304, -0.018, 0.704)
        save("body")
        box(steel, 0, 0.77, 0.596, 1.03, 0.187, 0.844, 0.041)
        plow(0.777, 1.077, 0.823, 0.488)
    elif name == "blackwell":
        # Scorpion spine. The tail reaches over the body at a dangerous angle.
        fairing(
            coal,
            [
                (-1.033, 0.702, 0.293, 0.276),
                (-0.521, 0.674, 0.723, 0.538),
                (0.149, 0.707, 0.762, 0.454),
                (0.657, 0.704, 0.562, 0.331),
            ],
            0.57,
            8,
            False,
            False,
        )
        path = [
            (0, 0.71, -0.516),
            (-0.247, 1.088, -0.997),
            (-0.349, 1.59, -0.875),
            (-0.192, 1.974, -0.463),
            (0.106, 2.066, 0.019),
            (0.251, 1.916, 0.487),
        ]
        tube(cu, path, 0.148)
        for x, y, z in path:
            box(ink, x, y, z, 0.558, 0.293, 0.422, 0.058)
            contacts(x, y, z + 0.218, 4, 0.097, 0.063, 0.166)
        blade(
            gold,
            [path[-1], (0.283, 1.806, 0.719), (0.29, 1.501, 0.899)],
            [0.187, 0.129, 0.003],
            [0.15, 0.095, 0.006],
        )
        for s in sides:
            mirror(
                white,
                s,
                [(0.48, 1.119), (0.871, 0.916), (0.803, 0.674), (0.444, 0.528)],
                0.365,
                0.539,
            )
            for j in (-1, 0, 1):
                p = [
                    (s * 0.45, 0.628, j * 0.271),
                    (s * (0.946 - 0.093 * j), 0.49, j * 0.491),
                    (s * 1.139, 0.041, j * 0.664),
                ]
                blade(iron, p, [0.101, 0.129, 0.014], 0.095)
                bearing(*p[1], 0.096, gold, ink)
        inset(
            gold,
            [
                (-0.595, 1.024),
                (0.581, 1.024),
                (0.523, 0.546),
                (0.259, 0.388),
                (-0.259, 0.388),
                (-0.542, 0.55),
            ],
            0.793,
            0.068,
        )
        gaze(0.762, 0.817, 0.268, 0.368, 0.249, light, "wedge")
        chip(0, 1.104, 0.125, 0.653)
        save("body")
        for s in sides:
            blade(
                iron,
                [
                    (s * 0.409, 0.672, -0.067),
                    (s * 1.091, 0.634, 0.456),
                    (s * 0.948, 0.711, 0.919),
                ],
                [0.182, 0.181, 0.129],
                0.171,
            )
            bearing(s * 1.055, 0.621, 0.698, 0.204, gold, cu)
            for k in sides:
                p = [
                    (s * 0.942, 0.707, 0.704),
                    (s * (0.915 + 0.258 * k), 0.579 + 0.106 * k, 1.022),
                    (s * (0.734 + 0.224 * k), 0.484 + 0.078 * k, 1.379),
                    (s * (0.606 + 0.126 * k), 0.361 + 0.066 * k, 1.53),
                ]
                blade(
                    crimson if k > 0 else red,
                    p,
                    [0.171, 0.199, 0.136, 0.011],
                    [0.16, 0.183, 0.139, 0.016],
                    Y,
                )
                pinstripe(hot, p[1:], 0.036)
            contacts(s * 1.124, 0.759, 1.14, 3, 0.064, 0.043, 0.111)
    elif name == "turing":
        # Folded mantis. The two fans sweep behind its head like a paper kite.
        fairing(
            B,
            [
                (-1.215, 0.937, 0.092, 0.063),
                (-0.676, 0.828, 0.434, 0.31),
                (0.237, 0.897, 0.312, 0.329),
                (0.582, 1.036, 0.504, 0.326),
            ],
            0.93,
            6,
            False,
            False,
        )
        for s in sides:
            for d in sides:
                p = [
                    (s * 0.216, 0.846, 0.291 * d),
                    (s * 0.781, 0.65, 0.518 * d),
                    (s * 0.889, 0.079, 0.93 * d),
                ]
                blade(white, p, [0.129, 0.151, 0.02], 0.089)
                bearing(*p[1], 0.094, gold, A)
                box(B, s * 0.881, 0.084, 0.886 * d, 0.221, 0.142, 0.338, 0.023)
            facet(
                white,
                [
                    (s * 0.148, 0.891, 0.318),
                    (s * 0.43, 1.307, -0.281),
                    (s * 1.202, 1.661, -1.23),
                    (s * 0.923, 0.784, -0.723),
                ],
                (s * 0.777, 1.131, -0.036),
            )
            facet(
                A if s < 0 else B,
                [
                    (s * 0.158, 0.907, 0.318),
                    (s * 1.202, 1.661, -1.23),
                    (s * 0.771, 1.119, 0.01),
                ],
                (s * 0.537, 1.18, 0.031),
            )
            pinstripe(
                gold,
                [
                    (s * 0.261, 1.293, 0.437),
                    (s * 0.761, 1.722, 0.373),
                    (s * 0.94, 1.746, 0.427),
                ],
                0.025,
            )
        inset(
            white,
            [
                (-0.741, 1.431),
                (0, 1.22),
                (0.741, 1.431),
                (0.515, 0.93),
                (0, 0.671),
                (-0.515, 0.93),
            ],
            0.972,
            0.043,
            0.626,
        )
        gaze(1.13, 1.005, 0.326, 0.385, 0.369, light, "wedge")
        facet(
            B,
            [
                (-0.635, 1.414, 0.989),
                (0, 1.532, 0.655),
                (0.635, 1.414, 0.989),
                (0, 1.109, 1.047),
            ],
            (0, 1.41, 0.989),
        )
        save("body")
        for s in sides:
            p = [
                (s * 0.273, 0.779, 0.138),
                (s * 0.887, 0.679, 0.516),
                (s * 1.11, 1.011, 0.777),
            ]
            blade(B, p, [0.125, 0.141, 0.182], 0.127)
            facet(
                red,
                [
                    (s * 1.229, 1.126, 0.744),
                    (s * 0.866, 0.449, 1.222),
                    (s * 0.166, 0.177, 1.568),
                    (s * 0.806, 0.754, 1.129),
                ],
                (s * 0.869, 0.729, 1.342),
            )
            pinstripe(
                hot,
                [
                    (s * 1.229, 1.126, 0.765),
                    (s * 0.866, 0.449, 1.245),
                    (s * 0.166, 0.177, 1.599),
                ],
                0.032,
            )
            bearing(*p[-1], 0.146, gold, white)
    else:
        # Crystal unicorn. Low lunge, split hooves and faceted swept mane.
        ball(iris, 0, 0.762, -0.302, 0.679, 0.533, 0.932, 8, True)
        for s in sides:
            shard(rose, s * 0.422, 1.291, 0.278, 0.172, 0.71, s * 0.362)
            for j in range(3):
                blade(
                    [sorbet, iris, ice][j],
                    [
                        (0, 1.231, 0.376),
                        (s * 0.317, 1.539 - j * 0.118, -0.323),
                        (s * (0.573 + j * 0.17), 1.395 - j * 0.216, -1.282),
                    ],
                    [0.136, 0.251, 0.008],
                    [0.126, 0.161, 0.009],
                    Y,
                )
            for d in sides:
                p = [
                    (s * 0.421, 0.741, d * 0.476),
                    (s * 0.807, 0.53, d * 0.58),
                    (s * 0.869, 0.133, d * 0.993),
                ]
                blade(white, p, [0.186, 0.153, 0.114], 0.164)
                bearing(*p[1], 0.154, gold, iris)
                box(rose, s * 0.869, 0.117, d * 0.999, 0.331, 0.21, 0.401, 0.036)
                contacts(s * 0.874, 0.1, d * 0.999 + 0.204, 3, 0.073, 0.043, 0.097)
        facet(
            white,
            [
                (-0.663, 1.247, 0.565),
                (0, 1.592, 0.376),
                (0.663, 1.247, 0.565),
                (0.42, 0.694, 0.801),
                (0, 0.467, 0.927),
                (-0.42, 0.694, 0.801),
            ],
            (0, 1.139, 0.919),
            0.23,
        )
        inset(
            brass,
            [
                (-0.598, 1.221),
                (0, 1.015),
                (0.598, 1.221),
                (0.494, 0.759),
                (0, 0.55),
                (-0.5, 0.74),
            ],
            0.931,
            0.053,
        )
        gaze(0.915, 0.949, 0.329, 0.378, 0.251, beam, "dash")
        save("body")
        blade(
            rose,
            [(0, 1.175, 0.179), (0, 1.117, 0.757), (0, 1.07, 1.087)],
            [0.291, 0.28, 0.16],
            0.14,
            Y,
        )
        blade(
            hot,
            [(0, 1.074, 0.869), (0, 1.437, 1.268), (-0.11, 2.038, 1.513)],
            [0.196, 0.131, 0.004],
            [0.179, 0.106, 0.003],
            X,
        )
        for j in range(3):
            disc(
                gold,
                0,
                1.164 + j * 0.087,
                0.96 + j * 0.113,
                0.202 - j * 0.028,
                0.059,
                (0, 0.38, 1),
                8,
            )
        facet(
            crimson,
            [
                (-0.222, 0.76, 1.038),
                (0, 0.532, 1.186),
                (0.222, 0.76, 1.038),
                (0, 0.898, 1.111),
            ],
            (0, 0.715, 1.291),
        )
    # The striker is drawn in rest space. The runtime extends it towards +Z,
    # leaving the telescoping ends inside the belly even at full extension.
    save("ram", (0, 0.65, 0.8), rebase=True)
    if name == "pascal":
        disc(steel, 0, 0, 0, 0.389, 1.452, X)
        for s in sides:
            disc(iron, s * 0.741, 0, 0, 0.406, 0.133, X)
            disc(yellow, s * 0.79, 0, 0, 0.237, 0.134, X)
        for i in range(6):
            a = tau * i / 6
            tube(
                coal,
                [
                    (-0.686, 0.39 * cos(a), 0.39 * sin(a)),
                    (0.686, 0.39 * cos(a), 0.39 * sin(a)),
                ],
                0.019,
                6,
            )
    else:
        for s in sides:
            if name in ("tesla", "hopper"):
                wheel(s * 0.842, 0, 0, 0.337, teal if name == "tesla" else red)
                for j in range(3):
                    a = tau * j / 3
                    disc(
                        light,
                        s * 1.067,
                        0.14 * cos(a),
                        0.14 * sin(a),
                        0.035,
                        0.023,
                        X,
                        6,
                    )
            else:
                disc(iron, s * 0.697, 0, 0, 0.251, 0.26, X, 12)
                disc(M, s * 0.838, 0, 0, 0.191, 0.058, X, 12)
                disc(E, s * 0.871, 0, 0, 0.084, 0.033, X, 8)
    save(
        "wheels",
        (0, 0.391 if name == "pascal" else 0.337, 0.61 if name == "pascal" else 0),
    )


def divergence(name):
    role("divergence", 3)
    if name == "hopper":
        # A railway semaphore. The signal lens doubles as an inquisitive eye.
        lathe(
            teal,
            (0, 0, 0),
            [
                (0.026, 0.573),
                (0.115, 0.638),
                (0.273, 0.459),
                (0.404, 0.381),
                (0.423, 0.289),
            ],
            n=12,
        )
        disc(white, 0, 0.066, 0, 0.619, 0.091, n=12)
        lathe(
            white,
            (0, 0, 0),
            [(0.364, 0.217), (0.758, 0.169), (1.24, 0.226), (1.294, 0.317)],
            n=12,
        )
        disc(gold, 0, 1.129, 0, 0.263, 0.083)
        for i in range(-2, 3):
            a = i * pi / 6
            box(
                red,
                0.491 * sin(a),
                0.197,
                0.489 * cos(a),
                0.108,
                0.163,
                0.104,
                0.016,
                -0.454,
            )
        for s in sides:
            tube(
                gold,
                [(s * 0.388, 0.276, 0), (s * 0.249, 0.478, 0), (s * 0.173, 0.919, 0)],
                0.038,
            )
        box(red, 0.442, 1.774, 0.011, 1.296, 0.322, 0.172, 0.137, 0.716)
        box(white, 0.683, 1.976, 0.105, 0.24, 0.31, 0.033, 0.016, 0.716)
        disc(red, 0.884, 2.156, 0.009, 0.156, 0.156, Z, 12)
        disc(coal, 0, 1.408, 0, 0.462, 0.488, Z)
        bearing(0, 1.396, 0.262, 0.438, brass, ink)
        disc(mint, -0.011, 1.395, 0.432, 0.294, 0.063, Z)
        disc(ink, -0.085, 1.381, 0.478, 0.139, 0.058, Z, 14)
        disc(lemon, -0.032, 1.44, 0.515, 0.053, 0.033, Z, 8)
        mirror(
            teal,
            1,
            [(-0.513, 1.694), (0.531, 1.5), (0.401, 1.714), (-0.249, 1.876)],
            0.302,
            0.438,
        )
    elif name == "kepler":
        # Vertical ice pitons. The lower point and exposed cleats bite the deck.
        blade(
            azure,
            [(0, 0.017, 0.089), (0, 0.718, 0.044), (0, 1.341, 0)],
            [0.017, 0.413, 0.373],
            [0.017, 0.389, 0.286],
        )
        for i in range(-2, 3):
            p = [
                (i * 0.143, 0.713, 0.081),
                (i * 0.227, 1.325, -0.061),
                (i * 0.384, 2.029 - 0.143 * abs(i), -0.185),
            ]
            blade(
                [ice, azure, shellwhite, ice, azure][i + 2],
                p,
                [0.147, 0.203, 0.009],
                [0.158, 0.204, 0.008],
            )
            pinstripe(
                white,
                [
                    (i * 0.227, 1.325, 0.136),
                    (i * 0.381, 2.001 - 0.139 * abs(i), -0.157),
                ],
                0.018,
            )
        facet(
            steel,
            [
                (-0.662, 1.224, 0.106),
                (0, 1.686, 0.174),
                (0.662, 1.224, 0.106),
                (0, 0.623, 0.356),
            ],
            (0, 1.251, 0.585),
            0.239,
        )
        inset(
            A,
            [
                (-0.577, 1.361),
                (0, 1.147),
                (0.577, 1.361),
                (0.341, 0.871),
                (0, 0.756),
                (-0.341, 0.871),
            ],
            0.561,
            0.065,
            0.331,
        )
        gaze(1.088, 0.585, 0.251, 0.302, 0.294, mint, "gem")
        for s in sides:
            pinstripe(
                yellow,
                [
                    (s * 0.593, 1.221, 0.342),
                    (s * 0.461, 0.931, 0.466),
                    (s * 0.18, 0.589, 0.476),
                ],
                0.042,
            )
            blade(
                ice,
                [
                    (s * 0.472, 1.131, 0.193),
                    (s * 0.511, 0.878, 0.193),
                    (s * 0.191, 0.304, 0.14),
                ],
                [0.108, 0.117, 0.012],
                0.091,
            )
        contacts(0, 1.413, 0.519, 5, 0.078, 0.049, 0.137)
    elif name == "fermi":
        # A tuning fork takes an exaggerated pianist's bow on ivory key shoes.
        for s in sides:
            x = s * 0.48
            box(white, x, 0.145, 0.041, 0.496, 0.248, 0.779, 0.043, s * 0.054)
            box(ink, x, 0.288, 0.086, 0.129, 0.114, 0.497, 0.019)
            blade(
                gold,
                [
                    (x, 0.246, -0.022),
                    (s * 0.296, 0.546, -0.141),
                    (s * 0.151, 0.972, -0.056),
                ],
                [0.141, 0.119, 0.149],
                0.119,
            )
            disc(cherry, x, 0.285, 0, 0.236, 0.123, (s * 0.221, 1, 0), 12)
            box(gold, s * 0.433, 1.608, -0.036, 0.291, 1.136, 0.439, 0.052, -s * 0.098)
            box(white, s * 0.433, 1.636, 0.187, 0.178, 1.034, 0.048, 0.025, -s * 0.098)
            box(brass, s * 0.433, 1.636, 0.213, 0.047, 0.89, 0.029, 0.017, -s * 0.098)
        arc(gold, 0, 1.253, -0.03, 0.389, 0.166, pi, 2 * pi, 16)
        inset(
            brass,
            [
                (-0.489, 1.344),
                (0, 1.127),
                (0.497, 1.314),
                (0.41, 0.961),
                (0, 0.76),
                (-0.411, 0.954),
            ],
            0.283,
            0.072,
            0.417,
        )
        glance(-0.229, 1.061, 0.308, 0.316, 0.257, mint, "drowsy")
        glance(0.211, 1.082, 0.309, 0.253, 0.313, mint, "glee", pupil=True)
        for i in range(3):
            box(gold, -0.603, 1.824 + 0.079 * i, -0.028, 0.051, 0.035, 0.317, 0.011)
    elif name == "maxwell":
        # A capstan with a tow rope wrapped twice around its waist.
        lathe(
            A,
            (0, 0, 0),
            [
                (0.033, 0.698),
                (0.134, 0.735),
                (0.228, 0.711),
                (0.32, 0.557),
                (0.482, 0.441),
                (0.946, 0.428),
                (1.279, 0.483),
                (1.354, 0.732),
                (1.518, 0.728),
                (1.639, 0.389),
            ],
        )
        disc(iron, 0, 0.106, 0, 0.739, 0.151, n=12)
        disc(steel, 0, 1.392, 0, 0.738, 0.084)
        disc(gold, 0, 1.636, 0, 0.24, 0.102)
        arc(steel, 0, 1.724, 0, 0.132, 0.042, n=14)
        for i in range(6):
            a = i * tau / 6
            disc(steel, 0.579 * cos(a), 0.227, 0.579 * sin(a), 0.089, 0.179, n=6)
        for i in range(2):
            path = [
                (0.494 * cos(a), 0.723 + i * 0.139 + 0.047 * a / tau, 0.494 * sin(a))
                for a in [tau * j / 30 for j in range(31)]
            ]
            tube(sand, path, 0.081, 8)
            for j in range(-3, 4):
                a = j * 0.289
                pinstripe(
                    bronze,
                    [
                        (0.556 * sin(a), 0.704 + 0.137 * i, 0.556 * cos(a)),
                        (
                            0.554 * sin(a + 0.143),
                            0.786 + 0.141 * i,
                            0.554 * cos(a + 0.143),
                        ),
                    ],
                    0.012,
                )
        box(ink, 0, 1.149, 0.305, 0.88, 0.396, 0.439, 0.118)
        gaze(1.116, 0.545, 0.233, 0.332, 0.238, light, "drowsy", tilt=0.023)
        arc(white, 0.43, 0.404, 0.367, 0.117, 0.044, n=12)
        arc(sand, 0.524, 0.338, 0.339, 0.089, 0.034, n=10)
        contacts(0, 0.381, 0.531, 6, 0.067, 0.039, 0.127)
    elif name == "turing":
        # Bent knees and a free-standing folded tail keep the two foxes distinct
        # from a paper mask on a box. The runtime mirrors the complete animal.
        fairing(
            A,
            [
                (-0.809, 0.651, 0.133, 0.178),
                (-0.492, 0.703, 0.462, 0.441),
                (0.077, 0.784, 0.396, 0.39),
                (0.312, 0.884, 0.318, 0.316),
            ],
            0.876,
            6,
            False,
            False,
        )
        for s in sides:
            x = 0.356 * s
            for d in sides:
                p = [
                    (s * 0.263, 0.767, d * 0.297 - 0.177),
                    (s * 0.373, 0.451 + 0.053 * d, d * 0.284 - 0.164),
                    (s * 0.477, 0.099, d * 0.464 - 0.064),
                ]
                blade(
                    white if d == 1 else B,
                    p,
                    [0.193, 0.149, 0.061],
                    [0.161, 0.108, 0.089],
                )
                box(
                    white,
                    s * 0.477,
                    0.089,
                    d * 0.464 - 0.052,
                    0.236,
                    0.153,
                    0.348,
                    0.03,
                )
                contacts(s * 0.477, 0.087, d * 0.464 + 0.123, 3, 0.047, 0.027, 0.077)
            ear = [
                (s * 0.069, 1.361, 0.297),
                (s * 0.837, 2.187 - 0.111 * s, -0.033),
                (s * 0.657, 1.137, 0.128),
            ]
            facet(white, ear, (s * 0.465, 1.508, 0.437), 0.167)
            facet(
                A if s < 0 else B,
                [
                    (s * 0.201, 1.467, 0.387),
                    (s * 0.797, 2.117 - 0.103 * s, 0.054),
                    (s * 0.464, 1.431, 0.475),
                ],
                (s * 0.441, 1.579, 0.437),
            )
            pinstripe(gold, [ear[1], ear[2]], 0.024)
        facet(
            white,
            [
                (-0.663, 1.297, 0.347),
                (0, 1.669, 0.422),
                (0.68, 1.306, 0.316),
                (0, 0.819, 0.609),
            ],
            (0, 1.193, 0.667),
            0.299,
        )
        inset(
            ink,
            [
                (-0.561, 1.457),
                (-0.069, 1.263),
                (0.528, 1.471),
                (0.383, 1.121),
                (-0.103, 0.93),
                (-0.496, 1.126),
            ],
            0.658,
            0.035,
        )
        glance(-0.276, 1.239, 0.681, 0.277, 0.228, light, "wedge")
        glance(0.196, 1.238, 0.681, 0.327, 0.233, light, "dash")
        facet(
            white,
            [(-0.274, 1.11, 0.622), (0.099, 1.126, 0.641), (-0.122, 0.912, 0.702)],
            (-0.142, 1.078, 0.879),
        )
        ball(cobalt, -0.151, 1.082, 0.874, 0.061, n=8, facets=True)
        blade(
            A,
            [(0.233, 0.741, -0.527), (0.899, 0.815, -0.693), (1.016, 1.007, -0.626)],
            [0.13, 0.221, 0.208],
            0.155,
        )
        for i in range(6):
            a = -0.132 + i * 0.267
            b = a + 0.29
            p = [
                (0.936, 0.886, -0.649),
                (0.859 + 0.663 * cos(a), 0.877 + 1.062 * sin(a), -0.666),
                (0.859 + 0.663 * cos(b), 0.877 + 1.062 * sin(b), -0.737),
            ]
            facet(
                [A, white, iris, B, white, A][i],
                p,
                (0.963 + 0.382 * cos(a + 0.151), 0.89 + 0.723 * sin(a + 0.151), -0.404),
                0.081,
            )
            pinstripe(gold, p[1:], 0.022)
    elif name == "blackwell":
        # An eclipse pair with an uninterrupted diagonal orbit and a single sun.
        ball(coal, 0, 1.09, -0.031, 0.714, 0.677, 0.636, 10, True)
        disc(gold, 0, 1.074, 0.391, 0.502, 0.297, Z)
        disc(obsidian, 0, 1.074, 0.547, 0.463, 0.144, Z)
        disc(ember, 0, 1.104, 0.629, 0.252, 0.037, Z)
        disc(ink, 0.031, 1.149, 0.657, 0.204, 0.039, Z)
        disc(lemon, -0.059, 1.112, 0.687, 0.048, 0.028, Z, 8)
        for s in sides:
            mirror(
                white,
                s,
                [
                    (0.199, 1.532),
                    (0.374, 1.627),
                    (0.671, 1.226),
                    (0.662, 0.746),
                    (0.506, 0.628),
                    (0.488, 1.326),
                ],
                0.134,
                0.383,
            )
        tube(
            gold,
            [
                (0.94 * cos(a), 1.061 + 0.641 * cos(a) - 0.388 * sin(a), 0.749 * sin(a))
                for a in [tau * i / 36 for i in range(37)]
            ],
            0.073,
            8,
        )
        ball(white, -0.835, 0.676, -0.373, 0.131, n=10)
        chip(0, 1.696, -0.067, 0.425)
    else:
        # A triangular cut prism with three distinct optical faces.
        facet(
            iris,
            [(-0.776, 0.039, 0.4), (0.706, 0.039, 0.491), (-0.064, 2.136, 0.023)],
            (-0.042, 0.711, 0.516),
            0.729,
        )
        facet(
            rose,
            [(-0.067, 0.127, 0.533), (0.652, 0.118, 0.531), (-0.033, 1.878, 0.148)],
            (0.258, 0.501, 0.659),
        )
        facet(
            ice,
            [(-0.732, 0.143, 0.457), (-0.092, 0.126, 0.547), (-0.048, 1.927, 0.143)],
            (-0.269, 0.747, 0.611),
        )
        for s in sides:
            pinstripe(gold, [(s * 0.719, 0.103, 0.515), (-0.061, 2.101, 0.061)], 0.041)
            pinstripe(
                brass,
                [
                    (s * 0.621, 0.217, 0.551),
                    (s * 0.309, 0.423, 0.614),
                    (s * 0.233, 0.782, 0.582),
                ],
                0.021,
            )
            contacts(s * 0.427, 0.196, 0.575, 4, 0.058, 0.027, 0.103)
        inset(
            plum,
            [
                (-0.417, 1.327),
                (-0.102, 1.569),
                (0.331, 1.182),
                (0.496, 0.824),
                (-0.474, 0.726),
            ],
            0.573,
            0.049,
            0.487,
        )
        glance(-0.213, 1.126, 0.592, 0.244, 0.268, beam, "gem")
        glance(0.127, 1.034, 0.592, 0.287, 0.243, beam, "needle")
    save("body")
    # The emitter height stays exactly on the tether. The coil's cross section
    # follows the town's hardware, from rope drum to floating triangular prism.
    shape = {
        "hopper": 12,
        "kepler": 6,
        "fermi": 16,
        "maxwell": 12,
        "turing": 4,
        "blackwell": 8,
        "ada": 3,
    }[name]
    rim = {
        "hopper": gold,
        "kepler": ice,
        "fermi": gold,
        "maxwell": sand,
        "turing": white,
        "blackwell": coal,
        "ada": rose,
    }[name]
    for h in sides:
        disc(rim, 0, h * 0.108, 0, 0.257, 0.069, n=shape)
    disc(ink, 0, 0, 0, 0.226, 0.173, n=shape)
    disc(beam, 0, 0, 0, 0.253, 0.073, n=shape)
    for i in range(shape if shape < 9 else 6):
        a = tau * i / (shape if shape < 9 else 6)
        disc(beam, 0.216 * cos(a), 0, 0.216 * sin(a), 0.041, 0.146, n=7)
    save("coil", (0, 0.55, 0.589 if name == "kepler" else 0.311))


def droplet(x, y, z, r, c=lime):
    ball(c, x, y, z, r, n=10)
    ball(lemon, x - r * 0.293, y + r * 0.471, z + r * 0.811, r * 0.159, n=8)


def leak(name):
    role("leak", 4)
    if name == "tesla":
        # A burst capacitor still dragging its two contact leads.
        disc(teal, 0, 0.204, 0, 0.649, 0.268)
        disc(iron, 0, 0.299, 0, 0.687, 0.104)
        for s in sides:
            blade(
                cu,
                [
                    (s * 0.401, 0.288, 0.046),
                    (s * 0.781, 0.192, 0.058),
                    (s * 0.939, 0.084, 0.269),
                ],
                [0.113, 0.098, 0.064],
                0.131,
            )
            box(gold, s * 0.934, 0.073, 0.267, 0.391, 0.122, 0.476)
        save("base")
        lathe(
            teal,
            (0, 0, 0),
            [(0.271, 0.519), (0.465, 0.675), (0.738, 0.668), (0.924, 0.723)],
            n=16,
        )
        disc(cu, 0, 0.849, 0, 0.752, 0.117)
        disc(ink, 0, 0.932, 0, 0.738, 0.071)
        ball(lime, 0, 1.173, -0.053, 0.731, 0.609, 0.661)
        droplet(-0.522, 1.415, 0.116, 0.337)
        droplet(0.533, 1.329, 0.219, 0.281)
        droplet(0.136, 1.71, -0.014, 0.196)
        for s in sides:
            disc(cu, s * 0.284, 1.506, -0.042, 0.114, 0.537, (s * 0.194, 1, 0), 10)
            disc(gold, s * 0.347, 1.747, -0.042, 0.161, 0.129, (s * 0.194, 1, 0), 10)
            tube(
                lime,
                [
                    (s * 0.531, 1.08, 0.389),
                    (s * 0.633, 0.794, 0.456),
                    (s * 0.587, 0.531, 0.529),
                ],
                [0.124, 0.069, 0.061],
                8,
            )
            droplet(s * 0.576, 0.473, 0.528, 0.095)
        # The charge gauge looks back from inside its brass surround.
        bearing(0, 0.61, 0.613, 0.372, cu, ink)
        disc(ink, 0, 0.619, 0.742, 0.266, 0.083, Z, 16)
        arc(ember, 0, 0.618, 0.798, 0.209, 0.029, 0.06 * pi, 0.953 * pi, 12)
        disc(light, 0, 0.602, 0.794, 0.117, 0.042, Z, 14)
        disc(ink, -0.027, 0.641, 0.829, 0.056, 0.031, Z, 10)
        blade(crimson, [(0, 0.55, 0.849), (0.213, 0.742, 0.849)], [0.028, 0.009], 0.016)
    elif name == "hopper":
        # The trolley squints out beneath an unstable heap. Its wheels remain
        # planted while the heavy suitcases and tag list past one another.
        box(A, 0, 0.304, 0, 1.574, 0.334, 1.204, 0.147)
        for s in sides:
            for z in (-0.387, 0.383):
                wheel(s * 0.685, 0.223, z, 0.221, red)
            disc(gold, s * 0.714, 0.403, 0.554, 0.136, 0.173, Z, 14)
            disc(light, s * 0.714, 0.399, 0.647, 0.096, 0.071, Z, 12)
        inset(
            iron,
            [(-0.609, 0.567), (0.624, 0.512), (0.524, 0.227), (-0.483, 0.17)],
            0.703,
            0.074,
            0.273,
        )
        glance(-0.287, 0.389, 0.728, 0.346, 0.237, light, "drowsy")
        glance(0.316, 0.36, 0.723, 0.344, 0.263, light, "vexed", pupil=True)
        save("base")
        for i in range(3):
            y = 0.709 + i * 0.38
            x = [-0.088, 0.144, -0.141][i]
            a = [0.047, -0.146, 0.212][i]
            w = [1.637, 1.477, 1.264][i]
            box(lime, x, y, 0, w, 0.449, 1.074, 0.119, a)
            box(
                aqua if i == 1 else gold, x, y, 0.537, w * 0.947, 0.042, 0.034, 0.013, a
            )
            box(coal, x + 0.087, y + 0.087 * a, 0.594, 0.42, 0.153, 0.102, 0.049, a)
            box(brass, x + 0.087, y + 0.087 * a, 0.649, 0.231, 0.063, 0.029, 0.014, a)
            for s in sides:
                box(
                    bronze,
                    x + s * w * 0.301,
                    y + s * w * 0.301 * sin(a),
                    0.542,
                    0.104,
                    0.209,
                    0.09,
                    0.028,
                    a,
                )
                ball(
                    lime,
                    x + s * w * 0.399,
                    y + 0.151 + s * w * 0.396 * sin(a),
                    -0.041,
                    0.196,
                    0.134,
                    0.346,
                    n=10,
                )
        tube(
            bronze,
            [
                (-0.393, 0.416, 0.587),
                (-0.437, 0.992, 0.667),
                (-0.526, 1.615, 0.566),
                (-0.529, 1.664, -0.549),
            ],
            0.082,
            7,
        )
        box(gold, -0.434, 0.962, 0.744, 0.264, 0.321, 0.091, 0.053, 0.133)
        box(coal, -0.434, 0.962, 0.795, 0.132, 0.193, 0.026, 0.015, 0.133)
        blade(
            sand, [(0.657, 1.293, 0.251), (0.967, 0.964, 0.461)], [0.081, 0.167], 0.046
        )
        pinstripe(crimson, [(0.823, 1.02, 0.459), (1.014, 0.907, 0.522)], 0.031)
    elif name == "volta":
        # A segmented grub. Three pairs of little winding feet, antennae and
        # four wafer-backed lobes curling up over the rolling front segment.
        for s in sides:
            for i in range(4):
                z = 0.641 - i * 0.474
                tube(
                    green,
                    [
                        (s * 0.38, 0.526, z),
                        (s * 0.762, 0.258, z),
                        (s * 0.833, 0.121, z + 0.069),
                    ],
                    [0.138, 0.119, 0.052],
                    8,
                )
                ball(cu, s * 0.837, 0.136, z + 0.124, 0.149, 0.124, 0.188, n=10)
        save("base")
        for i in range(4):
            y = 0.674 + 0.116 * i
            z = 0.474 - 0.491 * i
            x = 0.24 * sin(i * 1.387)
            r = 0.621 + 0.05 * i
            ball(lime, x, y, z, r, r * 0.951, 0.573, n=14)
            disc(cu, x, y, z - 0.195, r * 0.917, 0.118, Z, 16)
            for s in sides:
                box(
                    gold,
                    x + s * r * 0.82,
                    y + 0.079,
                    z - 0.067,
                    0.123,
                    0.192,
                    0.27,
                    0.029,
                    0.251 * s,
                )
        ball(red, 0, 0.821, 0.836, 0.658, 0.558, 0.474)
        for s in sides:
            tube(
                cu,
                [
                    (s * 0.244, 1.249, 0.761),
                    (s * 0.418, 1.621, 0.563),
                    (s * 0.807, 1.754, 0.627),
                ],
                [0.073, 0.048, 0.038],
            )
            blade(
                green,
                [
                    (s * 0.51, 1.647, 0.597),
                    (s * 0.814, 1.756, 0.643),
                    (s * 0.979, 1.882, 0.711),
                ],
                [0.069, 0.132, 0.011],
                0.087,
            )
            disc(brass, s * 0.482, 0.804, 1.026, 0.174, 0.339, Z)
        inset(
            brass,
            [
                (-0.611, 1.051),
                (0, 0.892),
                (0.623, 1.056),
                (0.581, 0.73),
                (0.259, 0.507),
                (-0.293, 0.502),
                (-0.572, 0.714),
            ],
            1.303,
            0.076,
            0.326,
        )
        gaze(0.803, 1.33, 0.293, 0.386, 0.283, mint, "glare", pupil=True)
        for i in range(-1, 2):
            ball(lime, 0.188 * i, 0.549, 1.329, 0.139, 0.108, 0.122, n=10)
        tube(
            lime,
            [(-0.103, 0.566, 1.358), (-0.076, 0.371, 1.396), (-0.127, 0.213, 1.402)],
            [0.081, 0.045, 0.059],
        )
        droplet(-0.137, 0.201, 1.41, 0.089)
    elif name == "kepler":
        # Pufferfish. Compressing the deck skates swells its armoured bladder.
        for s in sides:
            box(steel, s * 0.434, 0.081, 0, 0.374, 0.156, 0.926, 0.073)
            box(yellow, s * 0.434, 0.212, -0.023, 0.182, 0.266, 0.676)
        save("base")
        ball(lime, 0, 0.875, -0.09, 0.917, 0.828, 0.836, n=18)
        for i in range(10):
            a = tau * i / 10 + 0.057
            tube(
                ice,
                [
                    (0.644 * cos(a), 0.871 + 0.62 * sin(a), 0.068),
                    (1.134 * cos(a), 0.862 + 0.893 * sin(a), 0.097),
                ],
                [0.164, 0.007],
                7,
            )
        for s in sides:
            blade(
                A,
                [
                    (s * 0.611, 0.727, 0.071),
                    (s * 0.897, 0.584, 0.187),
                    (s * 1.273, 0.431, 0.323),
                ],
                [0.121, 0.194, 0.019],
                0.091,
                smooth=True,
            )
            disc(steel, s * 0.361, 1.064, 0.539, 0.369, 0.393, Z, 16)
            disc(cobalt, s * 0.361, 1.065, 0.763, 0.297, 0.091, Z, 16)
            disc(mint, s * 0.361, 1.068, 0.829, 0.225, 0.057, Z, 16)
            disc(ink, s * 0.294, 1.032, 0.865, 0.127, 0.039, Z, 14)
            disc(lemon, s * 0.286, 1.097, 0.891, 0.049, 0.022, Z, 8)
            shard(ice, s * 0.586, 1.339, 0.241, 0.151, 0.473, s * 0.696)
        disc(steel, 0, 0.696, 0.826, 0.271, 0.348, Z, 16)
        disc(yellow, 0, 0.698, 1.01, 0.248, 0.096, Z, 16)
        disc(ink, 0, 0.696, 1.064, 0.157, 0.052, Z, 14)
        droplet(0.668, 1.536, 0.113, 0.154, ice)
        droplet(0.869, 1.754, 0.133, 0.105, ice)
        droplet(0.927, 1.959, 0.158, 0.061, ice)
    elif name == "maxwell":
        # Left and right claws have different jobs. The large one carries the
        # load, the small one defends the shell's opening.
        for s in sides:
            for z in (-0.57, -0.16, 0.259):
                p = [
                    (s * 0.416, 0.448, z),
                    (s * 0.896, 0.495, z),
                    (s * 1.133, 0.075, z + 0.113),
                ]
                blade(crimson, p, [0.093, 0.138, 0.022], 0.143)
                bearing(*p[1], 0.097, iron, brass)
            size = 0.302 if s == 1 else 0.199
            tube(
                red,
                [
                    (s * 0.423, 0.416, 0.112),
                    (s * 0.941, 0.313, 0.604),
                    (s * 1.067, 0.517, 0.746),
                ],
                0.117,
            )
            ball(red, s * 1.08, 0.489, 0.72, size, size * 0.899, size * 0.91, n=12)
            for d in sides:
                x = s * 1.082
                blade(
                    crimson,
                    [
                        (x + d * size * 0.455, 0.418, 0.796),
                        (x + d * size * 0.837, 0.611, 0.901),
                        (x + d * size * 0.397, 0.778 + 0.144 * s, 0.987),
                    ],
                    [size * 0.43, size * 0.447, 0.008],
                    size * 0.34,
                )
        save("base")
        crate(teal, 0, 1.038, -0.172, 1.454, 0.864, 1.251)
        for s in sides:
            box(white, s * 0.45, 1.077, 0.516, 0.184, 0.619, 0.048, 0.014, -0.531)
            pinstripe(
                gold,
                [
                    (s * 0.747, 0.617, -0.591),
                    (s * 0.738, 1.499, -0.604),
                    (s * 0.74, 1.507, 0.26),
                    (s * 0.742, 0.622, 0.258),
                ],
                0.041,
            )
            for j in range(3):
                arc(
                    sand,
                    s * (0.527 + 0.07 * j),
                    0.847 + 0.109 * j,
                    0.527,
                    0.064,
                    0.023,
                    n=10,
                )
        for x, y, z, r in [
            (-0.541, 1.431, -0.09, 0.265),
            (0.387, 1.537, -0.176, 0.372),
            (-0.152, 1.508, 0.141, 0.278),
            (-0.593, 1.318, 0.452, 0.201),
            (0.289, 1.227, 0.449, 0.201),
            (0.029, 1.144, 0.446, 0.14),
            (-0.234, 1.834, -0.077, 0.116),
        ]:
            droplet(x, y, z, r)
        ball(A, 0, 0.487, 0.367, 0.641, 0.336, 0.486)
        for s in sides:
            tube(red, [(s * 0.189, 0.421, 0.587), (s * 0.321, 0.728, 0.731)], 0.083)
            disc(red, s * 0.336, 0.715, 0.719, 0.241, 0.237, Z, 14)
            disc(ink, s * 0.336, 0.714, 0.864, 0.192, 0.127, Z, 12)
            glance(
                s * 0.343,
                0.718,
                0.948,
                0.28,
                0.229,
                light,
                "vexed" if s == 1 else "glee",
                pupil=True,
            )
        arc(white, 0, 0.571, 0.831, 0.204, 0.031, 1.14 * pi, 1.846 * pi, 12)
    elif name == "pascal":
        # A hydraulic scissor jack pushes a stack of die plates up two rods.
        box(yellow, 0, 0.232, 0, 1.399, 0.324, 0.927)
        for s in sides:
            box(coal, s * 0.709, 0.199, 0, 0.414, 0.393, 1.316, 0.177)
            for j in range(5):
                box(
                    iron,
                    s * 0.901,
                    0.202,
                    -0.461 + j * 0.23,
                    0.094,
                    0.344,
                    0.168,
                    0.034,
                )
            contacts(s * 0.701, 0.181, 0.659, 3, 0.093, 0.051, 0.23)
            box(yellow, 0, 0.493, -0.079 * s, 1.189, 0.137, 0.134, 0.046, s * 0.313)
            bearing(s * 0.481, 0.371, 0.183, 0.111, blue, steel)
        inset(
            blue,
            [(-0.547, 0.398), (0.55, 0.398), (0.422, 0.064), (-0.389, 0.064)],
            0.607,
            0.084,
            0.362,
        )
        gaze(0.238, 0.63, 0.243, 0.342, 0.231, light, "dash")
        save("base")
        box(iron, 0, 0.661, 0, 1.451, 0.16, 1.115)
        for s in sides:
            disc(steel, s * 0.65, 1.172, 0.028, 0.079, 1.496, n=12)
            disc(iron, s * 0.645, 1.904, 0.024, 0.113, 0.094, n=10)
            box(yellow, s * 0.639, 0.672, 0.49, 0.429, 0.173, 0.221)
            for i in range(2):
                box(
                    ink,
                    s * 0.634 + 0.164 * i - 0.089,
                    0.675,
                    0.611,
                    0.08,
                    0.134,
                    0.041,
                    0.013,
                    -0.367,
                )
        for i in range(4):
            y = 0.823 + 0.295 * i
            angle = (-1) ** i * 0.053
            box(lime, 0, y, 0, 1.879 - 0.181 * i, 0.151, 1.184, 0.045, angle)
            for j in range(-3, 4):
                box(
                    gold,
                    0.167 * j,
                    y + j * 0.167 * sin(angle),
                    0.589,
                    0.071,
                    0.104,
                    0.049,
                    0.009,
                    angle,
                )
            box(teal, 0, y + 0.078, 0, 1.043, 0.056, 0.794, 0.028, angle)
        chip(0, 1.872, 0, 0.649)
    elif name == "blackwell":
        # The planet has split its containment belt; gold latch ends gape
        # around the crack and beads of plasma escape into inclined orbits.
        disc(iron, 0, 0.174, 0, 0.395, 0.126, n=14)
        disc(ember, 0, 0.209, 0, 0.307, 0.116, n=12)
        save("base")
        ball(lime, 0, 0.932, 0, 0.847, 0.831, 0.794, n=20)
        # The winding metal strap has a real break below the eyes.
        for s in sides:
            p = [
                (
                    s * 0.921 * sin(a),
                    0.907 + 0.328 * s * sin(a) - 0.326 * cos(a),
                    0.862 * cos(a),
                )
                for a in [0.193 + i * 0.183 for i in range(17)]
            ]
            blade(steel, p, [0.125] * len(p), 0.054)
            pinstripe(iron, [(x, y - 0.11, z) for x, y, z in p], 0.023)
            for i in (0, 5, 11):
                x, y, z = p[i]
                box(gold, x, y, z, 0.137, 0.232, 0.149, 0.032, 0.347)
        for s in sides:
            box(
                gold,
                s * 0.232,
                0.636 + s * 0.083,
                0.878,
                0.211,
                0.238,
                0.137,
                0.033,
                0.351,
            )
            contacts(s * 0.234, 0.638 + s * 0.083, 0.953, 3, 0.05, 0.024, 0.127, coal)
            pinstripe(
                coal,
                [
                    (s * 0.198, 0.717, 0.811),
                    (s * 0.101, 0.582, 0.749),
                    (s * 0.196, 0.471, 0.691),
                    (s * 0.096, 0.227, 0.385),
                ],
                0.024,
            )
        inset(
            ink,
            [
                (-0.501, 1.311),
                (-0.171, 1.369),
                (0.071, 1.261),
                (0.479, 1.459),
                (0.408, 1.072),
                (0.089, 0.92),
                (-0.392, 0.914),
            ],
            0.806,
            0.052,
        )
        gaze(1.153, 0.826, 0.228, 0.339, 0.228, light, "needle", tilt=0.067)
        for x, y, z, r in [
            (-0.917, 1.309, 0.047, 0.16),
            (-1.123, 0.763, 0.218, 0.088),
            (0.963, 0.597, 0.161, 0.142),
            (0.804, 1.635, 0.211, 0.179),
            (0.561, 1.843, 0.098, 0.067),
            (-0.447, 0.134, 0.42, 0.118),
        ]:
            droplet(x, y, z, r)
    else:
        # A geode bulging through the ribs of a broken gold cage.
        lathe(
            gold,
            (0, 0, 0),
            [(0.051, 0.659), (0.159, 0.738), (0.251, 0.63)],
            n=8,
            polished=False,
        )
        for s in sides:
            shard(rose, s * 0.578, 0.315, 0.274, 0.261, 0.481, s * 0.463)
        save("base")
        ball(lime, 0, 0.901, 0, 0.841, 0.854, 0.791, 9, True)
        for i in range(9):
            a = i * tau / 9
            p = (0.689 * cos(a), 0.915 + 0.637 * sin(a), 0.141)
            tube(
                brass,
                [
                    (0.668 * cos(a), 0.204, 0.593 * sin(a)),
                    (0.866 * cos(a), 0.84, 0.814 * sin(a)),
                    (0.668 * cos(a), 1.456, 0.59 * sin(a)),
                ],
                0.036,
                6,
            )
            blade(
                [rose, iris, aqua][i % 3],
                [
                    p,
                    (0.847 * cos(a), 0.941 + 0.819 * sin(a), 0.364),
                    (1.093 * cos(a), 0.943 + 1.131 * sin(a), 0.474),
                ],
                [0.137, 0.213, 0.008],
                [0.144, 0.154, 0.007],
            )
        for i in range(6):
            a = i * tau / 6
            facet(
                aqua,
                [
                    (0.638 * cos(a), 0.87 + 0.652 * sin(a), 0.432),
                    (0.786 * cos(a + 0.359), 0.893 + 0.815 * sin(a + 0.359), 0.409),
                    (0.599 * cos(a + 0.923), 0.936 + 0.569 * sin(a + 0.923), 0.451),
                ],
                (0.528 * cos(a + 0.421), 0.928 + 0.57 * sin(a + 0.421), 0.739),
            )
        inset(
            plum,
            [
                (-0.617, 1.077),
                (-0.14, 1.248),
                (0.561, 0.948),
                (0.286, 0.659),
                (-0.101, 0.531),
                (-0.479, 0.697),
            ],
            0.861,
            0.059,
            0.322,
        )
        glance(-0.29, 0.926, 0.883, 0.308, 0.342, beam, "gem")
        glance(0.182, 0.839, 0.884, 0.324, 0.211, beam, "wedge")
        pinstripe(
            gold,
            [(-0.113, 1.167, 0.812), (-0.249, 1.396, 0.721), (-0.127, 1.602, 0.513)],
            0.033,
        )
        shard(rose, -0.166, 1.517, 0.342, 0.197, 0.534)
    save("dome")


def conflict(name):
    role("conflict", 5)
    if name == "ampere":
        # A foundry crab under a ring of liquid steel.
        lathe(
            A,
            (0, 0, -0.093),
            [(0.311, 0.604), (0.621, 0.893), (1.338, 0.919), (1.883, 0.837)],
            n=12,
        )
        disc(iron, 0, 1.923, -0.091, 0.967, 0.246, n=14)
        disc(fire, 0, 2.053, -0.091, 0.845, 0.053, n=14)
        for i in range(-1, 2):
            pinstripe(
                ember,
                [
                    (i * 0.214, 2.223, -0.721),
                    (i * 0.214, 2.226, -0.339),
                    (i * 0.214, 2.086, 0.096),
                ],
                0.057,
            )
        box(coal, 0, 2.138, -0.719, 0.994, 0.257, 0.398)
        # Each pour curls back into the crucible in a different arc.
        for s in sides:
            h = 2.487 + 0.132 * s
            tube(
                fire,
                [(s * 0.59, 2.064, 0.169), (s * 0.684, h, 0.085),
                 (s * 0.943, h + 0.097, 0.072), (s * 1.143, h - 0.102, 0.178)],
                [0.203, 0.133, 0.082, 0.032],
                9,
            )
            ball(ember, s * 1.211, h - 0.281, 0.189, 0.082, 0.108, 0.084, n=8)
        box(ink, 0, 1.682, 0.658, 1.474, 0.461, 0.436, 0.132)
        gaze(1.717, 0.892, 0.36, 0.481, 0.254, ember, "dash")
        for s in sides:
            for d in sides:
                p = [
                    (s * 0.666, 0.98, d * 0.206),
                    (s * 1.099, 0.658, d * 0.328),
                    (s * 1.229, 0.136, d * 0.429),
                ]
                blade(iron, p, [0.178, 0.23, 0.087], 0.23)
                bearing(*p[1], 0.196, A, steel)
                box(A, s * 1.239, 0.136, d * 0.435, 0.458, 0.27, 0.374)
            p = [
                (s * 0.763, 1.578, -0.194),
                (s * 1.396, 1.383, 0.042),
                (s * 1.531, 0.878, 0.369),
            ]
            blade(A, p, [0.167, 0.271, 0.168], 0.217)
            bearing(*p[1], 0.229, steel, coal)
            for k in sides:
                blade(
                    A,
                    [
                        (s * 1.521, 0.877, 0.37),
                        (s * (1.498 + k * 0.22), 0.614, 0.607),
                        (s * (1.49 + k * 0.11), 0.226, 0.919),
                    ],
                    [0.124, 0.142, 0.017],
                    0.091,
                )
            box(iron, s * 1.113, 1.012, 0.227, 0.221, 0.923, 0.459)
            pinstripe(
                ember,
                [
                    (s * 0.933, 1.288, 0.199),
                    (s * 1.068, 0.829, 0.213),
                    (s * 1.175, 0.673, 0.369),
                ],
                0.056,
            )
        inset(
            iron,
            [
                (-0.533, 1.308),
                (0.566, 1.308),
                (0.492, 0.661),
                (0.221, 0.423),
                (-0.311, 0.421),
                (-0.53, 0.653),
            ],
            0.846,
            0.074,
        )
        for i in range(3):
            box(
                fire,
                0,
                0.678 + i * 0.207,
                0.872,
                0.571 + 0.135 * i,
                0.098,
                0.058,
                0.032,
            )
    elif name == "kepler":
        # Hunched glacier tortoise. A chrome brow sits proud of the fractured ice.
        ball(A, 0, 1.082, -0.212, 1.101, 0.817, 0.94, n=14)
        for i in (-1, 0, 1):
            box(
                ice,
                0.451 * i,
                1.816 - 0.134 * abs(i),
                -0.303,
                0.409,
                0.221,
                0.693,
                0.071,
                -0.214 * i,
            )
        for s in sides:
            for d in sides:
                blade(
                    steel,
                    [
                        (s * 0.756, 0.996, d * 0.43),
                        (s * 1.167, 0.443, d * 0.587),
                        (s * 1.25, 0.211, d * 0.694),
                    ],
                    [0.237, 0.261, 0.227],
                    0.27,
                )
                box(steel, s * 1.247, 0.182, d * 0.687, 0.517, 0.356, 0.644, 0.081)
                box(yellow, s * 1.254, 0.344, d * 0.684, 0.546, 0.116, 0.579)
                for k in (-1, 0, 1):
                    box(
                        white,
                        s * 1.25 + 0.146 * k,
                        0.151,
                        d * 0.697 + 0.283,
                        0.115,
                        0.147,
                        0.207,
                    )
            tube(
                yellow,
                [
                    (s * 0.588, 0.894, -0.077),
                    (s * 0.941, 1.378, 0.121),
                    (s * 1.193, 1.397, 0.527),
                ],
                0.111,
            )
            disc(steel, s * 0.492, 1.568, 0.29, 0.356, 0.513, Z)
        fairing(
            steel,
            [
                (-0.027, 1.353, 0.496, 0.519),
                (0.381, 1.588, 0.766, 0.518),
                (0.579, 1.644, 0.752, 0.447),
                (0.656, 1.565, 0.603, 0.381),
            ],
            0.582,
            8,
            False,
            False,
        )
        inset(
            iron,
            [
                (-0.708, 1.951),
                (0, 1.782),
                (0.71, 1.951),
                (0.621, 1.531),
                (0, 1.407),
                (-0.629, 1.513),
            ],
            0.714,
            0.091,
            0.284,
        )
        gaze(1.718, 0.737, 0.341, 0.401, 0.271, mint, "glare", pupil=True)
        facet(
            white,
            [
                (-0.426, 1.435, 0.648),
                (0, 1.584, 0.713),
                (0.447, 1.436, 0.647),
                (0, 1.184, 0.632),
            ],
            (0, 1.397, 0.727),
        )
        disc(steel, 0, 0.813, 0.417, 0.416, 0.337, Z)
        disc(azure, 0, 0.814, 0.601, 0.327, 0.134, Z)
        disc(mint, 0, 0.816, 0.692, 0.193, 0.067, Z)
    elif name == "maxwell":
        # A crab with springy stalks and raised pincers gripping the door handles.
        ball(red, 0, 1.086, -0.091, 1.131, 0.702, 0.878, n=14)
        for s in sides:
            for j in (-1, 0, 1):
                p = [
                    (s * 0.626, 0.964, j * 0.336),
                    (s * (1.221 + 0.178 * (j == 0)), 0.624, j * 0.489),
                    (s * (1.478 + 0.156 * (j == 0)), 0.077, j * 0.63),
                ]
                blade(red, p, [0.176, 0.181, 0.024], 0.186)
                bearing(*p[1], 0.143, white, iron)
            tube(iron, [(s * 0.266, 1.249, 0.137), (s * 0.549, 1.866, 0.137)], 0.093)
            ball(red, s * 0.536, 1.881, 0.125, 0.297, n=14)
            disc(ink, s * 0.536, 1.893, 0.371, 0.244, 0.153, Z)
            glance(
                s * 0.541,
                1.891,
                0.46,
                0.322,
                0.333,
                light,
                "glee" if s < 0 else "vexed",
                pupil=True,
            )
            tube(
                gold,
                [
                    (s * 0.144, 1.626, 0.285),
                    (s * 0.166, 1.959, 0.163),
                    (s * 0.271, 2.171, 0.087),
                ],
                0.033,
            )
            ball(white, s * 0.277, 2.18, 0.081, 0.063, n=10)
            p = [
                (s * 0.913, 0.907, -0.147),
                (s * 1.427, 1.325, -0.091),
                (s * 1.428, 1.356, 0.519),
            ]
            blade(crimson, p, [0.178, 0.239, 0.181], 0.208)
            ball(red, s * 1.393, 1.318, 0.641, 0.286, 0.357, 0.348, n=12)
            for k in sides:
                blade(
                    red,
                    [
                        (s * 1.427, 1.329, 0.773),
                        (s * 1.241, 1.317 + k * 0.215, 0.948),
                        (s * 1.074, 1.256 + k * 0.124, 1.024),
                    ],
                    [0.158, 0.12, 0.011],
                    0.103,
                )
        arc(white, 0, 1.298, 0.693, 0.332, 0.087, n=16)
        for i in range(4):
            arc(red, 0, 1.297, 0.697, 0.336, 0.091, i * pi / 2, i * pi / 2 + 0.63, n=5)
        disc(iron, 0, 1.265, 0.666, 0.263, 0.137, Z)
        disc(fire, 0, 1.264, 0.749, 0.183, 0.042, Z)
    elif name == "pascal":
        # Lift bulldog. Its jaws and cylinders are clear when the doors retract.
        box(blue, 0, 1.079, -0.139, 1.734, 1.658, 1.13, 0.221)
        box(yellow, 0, 1.398, 0.138, 1.504, 1.084, 1.026, 0.196)
        box(iron, 0, 1.849, 0.417, 1.689, 0.168, 0.663)
        box(yellow, 0, 1.959, 0.001, 1.393, 0.241, 0.972)
        chip(0, 2.074, 0, 0.621)
        inset(
            coal,
            [
                (-0.697, 1.807),
                (0.676, 1.811),
                (0.516, 1.409),
                (0.112, 1.342),
                (-0.479, 1.421),
            ],
            0.743,
            0.074,
        )
        gaze(1.637, 0.766, 0.33, 0.396, 0.285, light, "block")
        for s in sides:
            box(iron, s * 0.973, 0.239, -0.012, 0.593, 0.478, 1.189, 0.071)
            box(yellow, s * 1.139, 0.621, 0.097, 0.491, 0.612, 0.652, 0.096)
            disc(steel, s * 1.25, 1.234, 0.383, 0.169, 1.562)
            for y in (0.402, 1.873):
                box(yellow, s * 1.245, y, 0.391, 0.438, 0.307, 0.43, 0.058)
            box(blue, s * 1.262, 0.84, 0.384, 0.412, 0.292, 0.489)
            bearing(s * 1.249, 0.861, 0.634, 0.122, steel, gold)
            blade(
                steel,
                [
                    (s * 0.404, 1.307, 0.543),
                    (s * 0.549, 1.121, 0.613),
                    (s * 0.498, 0.633, 0.677),
                ],
                [0.167, 0.181, 0.127],
                0.097,
            )
        box(iron, 0, 0.971, 0.633, 0.755, 0.541, 0.204)
        contacts(0, 0.961, 0.743, 5, 0.134, 0.067, 0.316, hot)
    elif name == "turing":
        # An armadillo hunched underneath a stepped ceramic carapace.
        for j in range(4):
            z = -0.958 + 0.37 * j
            y = 1.742 + 0.149 * sin(0.94 * j)
            facet(
                [B, white, iris, white][j],
                [
                    (-1.106, 0.84, z),
                    (-0.619, y - 0.26, z),
                    (0, y, z),
                    (0.621, y - 0.26, z),
                    (1.098, 0.829, z),
                ],
                (0, 1.387, z + 0.33),
                0.366,
            )
        for s in sides:
            for d in sides:
                p = [
                    (s * 0.649, 1.084, d * 0.317),
                    (s * 1.155, 0.73, d * 0.36),
                    (s * 1.357, 0.146, d * 0.501),
                ]
                blade(white if d > 0 else B, p, [0.179, 0.241, 0.094], 0.154)
                box(white, s * 1.36, 0.109, d * 0.53, 0.402, 0.206, 0.461, 0.043)
                contacts(s * 1.359, 0.126, d * 0.53 + 0.228, 3, 0.087, 0.063, 0.109)
            facet(
                A if s < 0 else B,
                [
                    (0, 1.906, 0.483),
                    (s * 0.992, 1.543, 0.121),
                    (s * 0.617, 1.291, 0.529),
                    (0, 1.432, 0.646),
                ],
                (s * 0.376, 1.702, 0.753),
                0.142,
            )
        inset(
            cobalt,
            [
                (-0.671, 1.844),
                (0, 1.68),
                (0.661, 1.845),
                (0.471, 1.433),
                (0, 1.245),
                (-0.431, 1.396),
            ],
            0.756,
            0.047,
        )
        gaze(1.608, 0.778, 0.283, 0.343, 0.285, light, "wedge")
        facet(
            white,
            [
                (-0.554, 1.826, 0.787),
                (0, 2.019, 0.499),
                (0.568, 1.838, 0.783),
                (0, 1.586, 0.824),
            ],
            (0, 1.827, 0.939),
        )
        facet(
            A,
            [
                (-0.514, 0.936, 0.531),
                (0, 1.309, 0.617),
                (0.476, 0.913, 0.548),
                (0, 0.369, 0.538),
            ],
            (0, 0.948, 0.769),
        )
        shard(brass, 0, 0.858, 0.69, 0.206, 0.53)
    elif name == "blackwell":
        # A single pupil suspended between two silicon towers. Four needles
        # of reflected light on the aperture oppose the horizontal copper bus.
        ball(coal, 0, 1.171, -0.108, 0.848, 0.864, 0.656, 9, True)
        for s in sides:
            blade(
                white,
                [
                    (s * 0.451, 1.673, 0.014),
                    (s * 0.643, 1.103, 0.236),
                    (s * 0.591, 0.309, 0.204),
                ],
                [0.146, 0.179, 0.104],
                0.163,
            )
            box(iron, s * 0.676, 0.217, 0.151, 0.563, 0.383, 0.779)
            box(white, s * 0.676, 0.239, 0.446, 0.519, 0.369, 0.429)
            contacts(s * 0.676, 0.197, 0.673, 4, 0.098, 0.059, 0.148)
            box(ink, s * 0.935, 1.128, -0.155, 0.529, 1.792, 0.884, 0.143)
            disc(brass, s * 0.933, 1.009, 0.199, 0.212, 0.738, Z)
        # A solar aperture rises over the bridge. Its dark crescent remains
        # visible behind the top of the eye, even during the forward bash.
        disc(ink, 0, 1.931, 0.277, 0.461, 0.529, Z)
        disc(gold, 0, 1.931, 0.551, 0.419, 0.101, Z)
        disc(obsidian, 0, 1.936, 0.626, 0.393, 0.101, Z)
        disc(ember, 0, 1.936, 0.697, 0.307, 0.067, Z, 24)
        disc(fire, 0, 1.961, 0.743, 0.243, 0.059, Z, 22)
        disc(ink, 0.031, 2.004, 0.771, 0.166, 0.037, Z, 18)
        disc(lemon, -0.037, 1.99, 0.796, 0.047, 0.021, Z, 10)
        for s in sides:
            mirror(
                white,
                s,
                [(0.073, 2.136), (0.598, 2.436), (0.557, 2.19), (0.188, 2.023)],
                0.573,
                0.316,
            )
        contacts(0, 1.136, 0.536, 5, 0.163, 0.103, 0.524, iron)
        chip(0, 1.938, -0.102, 0.512)
    else:
        # A palace guard holding a pair of tall windows. The crown and shoulder
        # gems remain visible over the high outer corners as the doors swing.
        ball(amethyst, 0, 1.063, -0.012, 0.897, 0.838, 0.793, 8, True)
        for s in sides:
            shard(rose, s * 0.91, 1.573, -0.166, 0.364, 0.866, s * 0.452)
            shard(iris, s * 1.144, 1.309, -0.237, 0.256, 0.72, s * 0.376)
            blade(
                white,
                [
                    (s * 0.549, 1.174, -0.223),
                    (s * 0.939, 0.67, -0.199),
                    (s * 1.14, 0.176, 0.039),
                ],
                [0.183, 0.247, 0.111],
                0.221,
            )
            box(iris, s * 1.148, 0.163, 0.039, 0.517, 0.264, 0.678, 0.076)
            contacts(s * 1.148, 0.148, 0.394, 4, 0.083, 0.061, 0.14)
            bearing(s * 0.946, 1.139, 0.172, 0.252, brass, rose)
        facet(
            iris,
            [
                (-0.73, 1.572, 0.386),
                (0, 2.06, 0.332),
                (0.729, 1.556, 0.392),
                (0, 1.176, 0.459),
            ],
            (0, 1.634, 0.68),
            0.397,
        )
        inset(
            brass,
            [
                (-0.666, 1.802),
                (0, 1.687),
                (0.649, 1.819),
                (0.521, 1.397),
                (0, 1.209),
                (-0.499, 1.416),
            ],
            0.712,
            0.063,
        )
        gaze(1.566, 0.736, 0.319, 0.364, 0.253, beam, "needle")
        for i in (-1, 0, 1):
            shard(
                rose,
                0.323 * i,
                2.023 - 0.081 * abs(i),
                0.123,
                0.178,
                0.654 - 0.113 * abs(i),
                0.391 * i,
            )
        pinstripe(
            brass,
            [
                (-0.583, 1.816, 0.508),
                (-0.338, 1.975, 0.403),
                (0, 1.808, 0.605),
                (0.334, 1.978, 0.404),
                (0.572, 1.817, 0.504),
            ],
            0.051,
        )
        shard(aqua, 0, 0.947, 0.695, 0.287, 0.719)
    save("body")
    for s in sides:
        x = -s * 0.603
        if name == "ampere":
            # Angled casting mould with three rivulets meeting at the parting line.
            mirror(
                iron,
                -s,
                [
                    (0, -0.496),
                    (0.204, -0.706),
                    (1.184, -0.706),
                    (1.184, 0.716),
                    (0.192, 0.716),
                    (0, 0.604),
                ],
                0,
                0.338,
            )
            box(A, x + s * 0.238, 0.153, 0.151, 0.542, 0.979, 0.109, 0.066)
            for j in range(3):
                u = x - s * (0.183 + 0.13 * j)
                pinstripe(
                    fire,
                    [
                        (u, -0.691, 0.208),
                        (u, 0.129, 0.208),
                        (u + s * 0.216, 0.421, 0.208),
                        (u + s * 0.216, 0.696, 0.208),
                    ],
                    0.049,
                )
            for j in range(3):
                box(
                    yellow,
                    x + s * (0.067 + 0.173 * j),
                    -0.492,
                    0.208,
                    0.113,
                    0.246,
                    0.046,
                    0.017,
                    -0.511,
                )
            for j in sides:
                bolt(x + s * 0.392, 0.536 * j, 0.229, 0.074)
        elif name == "kepler":
            # Sapphire cached chips in a clear, broken glacier edge.
            path = [
                (0.014, -0.482),
                (0.301, -0.637),
                (0.652, -0.519),
                (1.156, -0.592),
                (1.208, 0.518),
                (0.806, 0.516),
                (0.496, 0.673),
                (0.122, 0.784),
            ]
            mirror(ice, -s, path, 0, 0.316)
            for j in range(3):
                h = -0.304 + j * 0.341
                box(azure, x, h, 0.173, 0.731, 0.321, 0.071, 0.044, -0.111 * s)
                box(cobalt, x, h, 0.219, 0.564, 0.237, 0.066, 0.037, -0.111 * s)
                contacts(x, h - 0.087, 0.255, 5, 0.084, 0.051, 0.056)
            for j in range(4):
                u = x + s * (j - 1.5) * 0.251
                blade(
                    ice,
                    [
                        (u, -0.397, 0.061),
                        (u, -0.516, 0.114),
                        (u, -0.608 - 0.119 * (j % 2), 0.177),
                    ],
                    [0.136, 0.129, 0.01],
                    0.093,
                )
            pinstripe(
                white,
                [
                    (s * -0.13, 0.636, 0.19),
                    (-s * 0.327, 0.207, 0.19),
                    (-s * 0.164, -0.226, 0.19),
                    (-s * 0.293, -0.449, 0.191),
                ],
                0.025,
            )
            box(hot, -s * 1.154, -0.009, 0.163, 0.052, 1.101, 0.054, 0.013)
        elif name == "maxwell":
            crate(crimson if s < 0 else teal, x, 0, 0, 1.19, 1.431, 0.274)
            box(white, x, 0.023, 0.174, 1.036, 0.14, 0.037, 0.023, -0.54)
            box(steel, x - s * 0.391, 0, 0.209, 0.081, 1.388, 0.117)
            for j in (-1, 1):
                box(iron, x - s * 0.369, 0.517 * j, 0.244, 0.276, 0.104, 0.119, 0.021)
                bolt(x - s * 0.316, 0.517 * j, 0.306, 0.046)
            contacts(x + s * 0.064, -0.583, 0.166, 5, 0.111, 0.072, 0.118)
            for j in range(3):
                arc(
                    sand,
                    x + s * (0.469 - 0.101 * j),
                    -0.361 + 0.085 * (j % 2),
                    0.19,
                    0.079 - j * 0.012,
                    0.025,
                    n=9,
                )
        elif name == "pascal":
            mirror(
                yellow,
                -s,
                [
                    (0.043, -0.726),
                    (1.182, -0.726),
                    (1.182, 0.638),
                    (0.876, 0.734),
                    (0.117, 0.664),
                ],
                0,
                0.337,
            )
            for j in range(-2, 3):
                box(
                    coal,
                    x - s * 0.346,
                    0.224 * j,
                    0.186,
                    0.48,
                    0.134,
                    0.057,
                    0.013,
                    s * 0.441,
                )
            box(iron, x + s * 0.244, 0, 0.186, 0.213, 0.591, 0.11, 0.041)
            box(steel, x + s * 0.244, 0, 0.231, 0.085, 0.422, 0.071, 0.021)
            box(blue, x + s * 0.444, -0.456, 0.227, 0.334, 0.152, 0.113)
            box(blue, x + s * 0.444, 0.456, 0.227, 0.334, 0.152, 0.113)
        elif name == "turing":
            # Radial accordion pleats close across the centre line.
            for j in range(7):
                a = j * pi / 14
                b = (j + 1) * pi / 14
                u = -s * 1.198
                p = [
                    (u, -0.717, 0.118),
                    (
                        u + s * 1.236 * cos(a),
                        -0.717 + 1.412 * sin(a),
                        0.101 + 0.052 * (j % 2),
                    ),
                    (
                        u + s * 1.236 * cos(b),
                        -0.717 + 1.412 * sin(b),
                        0.101 + 0.052 * ((j + 1) % 2),
                    ),
                ]
                facet(
                    ([A, B][int(s > 0)] if j % 2 == 0 else white),
                    p,
                    (
                        u + s * 0.717 * cos(a + 0.105),
                        -0.717 + 0.864 * sin(a + 0.105),
                        0.247,
                    ),
                    0.094,
                )
                pinstripe(gold, p[1:], 0.029)
            for j in (-1, 1):
                box(
                    gold,
                    -s * 1.106,
                    -0.226 + 0.227 * j,
                    0.161,
                    0.147,
                    0.179,
                    0.098,
                    0.014,
                )
        elif name == "blackwell":
            # The black die *is* the shield. Across its inner edge, a latticed
            # copper bridge leaves the eye visible through a narrow opening.
            mirror(
                ink,
                -s,
                [
                    (0.022, -0.581),
                    (0.539, -0.681),
                    (0.719, -0.533),
                    (0.587, 1.231),
                    (0.22, 1.438),
                    (0.036, 1.327),
                ],
                0,
                0.397,
            )
            for j in range(7):
                box(
                    brass,
                    x + s * 0.096,
                    -0.404 + 0.244 * j,
                    0.193,
                    0.154,
                    0.143,
                    0.072,
                    0.017,
                )
            for j in (-0.351, -0.188, -0.025, 0.526, 0.685, 0.844):
                path = [
                    (-s * 0.556, j, 0.097),
                    (-s * 0.759, j - 0.128, 0.106),
                    (-s * 1.204, j - 0.128, 0.097),
                ]
                tube(cu, path, 0.065, 8)
                pinstripe(ember, [(a, b, c + 0.062) for a, b, c in path], 0.021)
            box(coal, x - s * 0.229, 0.193, 0.017, 0.711, 0.603, 0.146, 0.069)
        else:
            # Faceted panes, actual raised gold leading and a luminous central gem.
            outline = [
                (0.063, -0.44),
                (0.156, 0.989),
                (0.287, 1.052),
                (1.176, 0.429),
                (1.176, -0.693),
                (0.429, -0.731),
            ]
            mirror(plum, -s, outline, 0, 0.173)
            pts = [(-s * u, v, 0.141) for u, v in outline]
            for j, p in enumerate(pts):
                q = pts[(j + 1) % len(pts)]
                apex = (x, -0.013, 0.228)
                facet(
                    [iris, sorbet, rose, ice, amethyst, aqua][j],
                    [p, q, apex],
                    ((p[0] + q[0] + x) / 3, (p[1] + q[1]) / 3, 0.247),
                )
                pinstripe(gold, [p, apex], 0.026)
            tube(gold, pts + [pts[0]], 0.046, 7)
            shard(rose, x, 0.012, 0.27, 0.143, 0.446)
        disc(M, 0, 0, 0, 0.117, 1.311)
        save("shieldL" if s < 0 else "shieldR", (s * 1.21, 0.788, 0.739))


def carriage(name):
    # The body rides on a telescoping column. Feet stamp independently, so each
    # leg must span one local metre along X before it is fitted by the animator.
    if name == "volta":
        lathe(
            green,
            (0, 0, 0),
            [
                (0.086, 0.452),
                (0.197, 0.497),
                (0.473, 0.334),
                (0.793, 0.221),
                (1.134, 0.275),
            ],
            n=12,
        )
        spring(0, 0.177, 0, 0.343, 0.759)
        for s in sides:
            blade(
                green,
                [
                    (0, 0.517, 0.059),
                    (s * 0.879, 0.912, 0.125),
                    (s * 1.387, 0.773, 0.314),
                ],
                [0.083, 0.279, 0.019],
                0.099,
                smooth=True,
            )
            pinstripe(
                brass,
                [
                    (0, 0.512, 0.151),
                    (s * 0.879, 0.916, 0.227),
                    (s * 1.347, 0.782, 0.342),
                ],
            )
    elif name == "fermi":
        disc(A, 0, 0.496, 0, 0.456, 0.728)
        for i in range(5):
            disc(gold if i % 2 else cherry, 0, 0.215 + 0.147 * i, 0, 0.511, 0.071, n=16)
        lathe(gold, (0, 0, 0), [(0.704, 0.448), (0.921, 0.163), (1.256, 0.38)])
    elif name in ("turing", "ada"):
        lathe(
            white if name == "turing" else iris,
            (0, 0, 0),
            [
                (0.049, 0.683),
                (0.116, 0.716),
                (0.518, 0.261),
                (0.618, 0.18),
                (1.201, 0.323),
            ],
            n=4 if name == "turing" else 7,
            polished=False,
        )
        for h, r in [(0.109, 0.751), (0.619, 0.259), (1.016, 0.303)]:
            disc(gold, 0, h, 0, r, 0.059, n=8)
    elif name == "pascal":
        box(blue, 0, 0.538, 0, 0.792, 0.744, 0.663)
        for s in sides:
            box(yellow, s * 0.308, 0.757, 0, 0.161, 0.94, 0.384, 0.063)
            box(steel, s * 0.308, 0.984, 0, 0.084, 0.603, 0.174)
    elif name == "maxwell":
        lathe(
            A,
            (0, 0, 0),
            [
                (0.145, 0.505),
                (0.223, 0.56),
                (0.51, 0.481),
                (0.557, 0.421),
                (0.931, 0.337),
                (1.161, 0.354),
            ],
            n=12,
        )
        disc(steel, 0, 0.273, 0, 0.616, 0.163, n=14)
        contacts(0, 0.499, 0.462, 6, 0.086, 0.051, 0.137)
    else:
        disc(coal, 0, 0.517, 0, 0.368, 0.813)
        disc(A, 0, 0.442, 0, 0.497, 0.419)
        disc(M, 0, 0.941, 0, 0.276, 0.665)
        if name == "tesla":
            for j in range(4):
                disc(cu, 0, 0.324 + 0.132 * j, 0, 0.547, 0.084, n=16)
        elif name == "rubin":
            disc(mint, 0, 0.622, 0, 0.517, 0.081)
            disc(pink, 0, 0.244, 0, 0.481, 0.072)
        elif name == "ampere":
            disc(fire, 0, 0.462, 0, 0.53, 0.147)
            disc(steel, 0, 0.697, 0, 0.48, 0.125)
        elif name == "kepler":
            for s in sides:
                shard(ice, s * 0.387, 0.671, -0.067, 0.181, 0.719, s * 0.412)
        elif name == "hopper":
            box(iron, 0, 0.663, 0, 0.89, 0.451, 0.883)
            contacts(0, 0.658, 0.452, 6, 0.107, 0.074, 0.201, brass)
    save("mount")
    if name in ("ada", "turing"):
        blade(
            white if name == "turing" else iris,
            [(0, 0, 0), (0.441, 0.088, 0), (1, 0, 0)],
            [0.091, 0.15, 0.062],
            0.111,
        )
        pinstripe(brass, [(0, 0.089, 0), (0.434, 0.236, 0), (1, 0.067, 0)])
    elif name == "volta":
        blade(
            green,
            [(0, 0, 0), (0.415, 0.065, 0), (1, 0, 0)],
            [0.129, 0.216, 0.087],
            0.17,
            smooth=True,
        )
        for j in range(3):
            disc(cu, 0.641 + 0.097 * j, 0.031, 0, 0.167 - 0.018 * j, 0.055, X, 10)
    elif name == "pascal":
        # Long twin hydraulic jacks with a squared-off travelling carriage.
        for s in sides:
            tube(steel, [(0, 0.069, s * 0.091), (1, 0, s * 0.089)], 0.071, 8)
        box(yellow, 0.333, 0.016, 0, 0.677, 0.386, 0.421, 0.063)
        for i in range(3):
            box(coal, 0.194 + 0.142 * i, 0.013, 0, 0.078, 0.361, 0.443, 0.011, -0.457)
    elif name == "ampere":
        tube(steel, [(0, 0, 0), (1, 0, 0)], 0.097)
        box(A, 0.378, 0, 0, 0.676, 0.272, 0.261, 0.053)
        for i in range(3):
            box(coal, 0.244 + 0.134 * i, 0, 0, 0.063, 0.272, 0.28, 0.009, -0.482)
    elif name == "hopper":
        # Red connecting rods driven by the wheel-shaped railway shoes.
        blade(
            teal,
            [(0, 0.013, 0), (0.392, -0.096, 0), (1, 0, 0)],
            [0.087, 0.17, 0.113],
            0.138,
        )
        for s in sides:
            tube(red, [(0.053, 0.042, s * 0.116), (0.964, 0.041, s * 0.116)], 0.039, 6)
    elif name == "rubin":
        # High folded knees clear the low luminous maglev shoes.
        blade(A, [(0, 0, 0), (0.68, 0.291, 0), (1, 0, 0)], [0.088, 0.159, 0.082], 0.093)
        for s in sides:
            pinstripe(
                pink,
                [
                    (0.031, 0.07, s * 0.073),
                    (0.67, 0.386, s * 0.078),
                    (0.965, 0.022, s * 0.083),
                ],
                0.037,
            )
        disc(steel, 0.658, 0.283, 0, 0.087, 0.234, Z, 10)
    elif name == "kepler":
        # Heavy sloped fenders sit directly over the runners.
        blade(
            white,
            [(0, 0.032, 0), (0.693, 0.133, 0), (1, 0, 0)],
            [0.123, 0.207, 0.142],
            0.219,
        )
        box(yellow, 0.849, 0.076, 0, 0.149, 0.243, 0.459, 0.037, -0.384)
    elif name == "fermi":
        # Spiral supports uncoil as the organ plants its feet.
        tube(
            gold,
            [
                (0, 0, 0),
                (0.182, 0.238, 0),
                (0.506, 0.302, 0),
                (0.789, 0.268, 0),
                (0.977, 0, 0),
            ],
            0.084,
        )
        tube(
            brass,
            [
                (0, 0.029, 0),
                (0.251, -0.121, 0),
                (0.561, -0.158, 0),
                (0.891, -0.066, 0),
                (1, 0, 0),
            ],
            0.061,
        )
        disc(cherry, 0.981, 0, 0, 0.144, 0.239, Z, 12)
    elif name == "maxwell":
        blade(
            A, [(0, 0, 0), (0.433, 0.111, 0), (1, 0, 0)], [0.181, 0.194, 0.099], 0.167
        )
        disc(yellow, 0.381, 0.099, 0, 0.098, 0.371, Z, 10)
    else:
        tube(M, [(0, 0, 0), (0.48, 0.095, 0), (1, 0, 0)], 0.09)
        disc(A, 0.485, 0.094, 0, 0.141, 0.267, Z, 12)
        disc(M, 0.485, 0.094, 0, 0.096, 0.288, Z, 12)
    save("leg", (0.22, 0.484, 0.133))
    if name in ("tesla", "ampere"):
        lathe(
            coal,
            (0, 0, 0),
            [(0.016, 0.342), (0.102, 0.357), (0.154, 0.271), (0.324, 0.188)],
        )
        disc(A, 0, 0.207, 0, 0.272, 0.111)
        disc(M, 0, 0.361, 0, 0.182, 0.123, n=12)
        if name == "ampere":
            disc(fire, 0, 0.133, 0, 0.318, 0.049)
    elif name == "hopper":
        # Steam wheels, with whitewalls and an off-axis brass crank.
        disc(iron, 0, 0.288, 0, 0.291, 0.389, Z, 16)
        disc(red, 0, 0.289, 0, 0.258, 0.427, Z, 14)
        disc(white, 0, 0.288, 0, 0.189, 0.449, Z, 14)
        disc(brass, 0, 0.288, 0, 0.108, 0.476, Z, 10)
        box(red, -0.184, 0.236, 0, 0.428, 0.079, 0.477, 0.026, 0.26)
    elif name == "fermi":
        for i in (-1, 0, 1):
            box(white, 0.081, 0.099, 0.197 * i, 0.739, 0.17, 0.183, 0.041)
        for s in sides:
            box(ink, 0.014, 0.194, s * 0.109, 0.492, 0.125, 0.103, 0.026)
        disc(gold, 0, 0.31, 0, 0.172, 0.208, n=12)
        disc(cherry, 0, 0.397, 0, 0.187, 0.072, n=12)
    elif name == "kepler":
        blade(
            steel,
            [
                (-0.394, 0.108, 0),
                (-0.277, 0.081, 0),
                (0.467, 0.081, 0),
                (0.672, 0.272, 0),
            ],
            [0.033, 0.061, 0.071, 0.032],
            0.174,
            X,
        )
        blade(
            ice,
            [(-0.241, 0.263, 0), (0.046, 0.307, 0), (0.512, 0.228, 0)],
            [0.038, 0.171, 0.037],
            0.188,
            X,
        )
        box(yellow, 0.053, 0.18, 0, 0.163, 0.182, 0.363, 0.04)
    elif name in ("ada", "turing"):
        facet(
            rose if name == "ada" else white,
            [
                (-0.165, 0.025, 0.173),
                (0.352, 0.022, 0.148),
                (0.071, 0.451, 0.086),
                (-0.272, 0.328, 0.085),
            ],
            (0.011, 0.214, 0.243),
            0.401,
        )
        contacts(0.098, 0.108, 0.186, 3, 0.071, 0.047, 0.111)
    elif name == "volta":
        ball(green, 0, 0.227, 0, 0.231, 0.219, 0.246, n=12)
        for j in (-1, 0, 1):
            tube(
                cu,
                [(0, 0.326, 0), (0.147, 0.184, j * 0.142), (0.309, 0.036, j * 0.216)],
                [0.071, 0.082, 0.043],
                7,
            )
            ball(red, 0.313, 0.068, 0.207 * j, 0.068, n=8)
    elif name == "rubin":
        ball(mint, 0.083, 0.086, 0, 0.37, 0.075, 0.261, n=12)
        fairing(
            A,
            [
                (0.139, 0.083, 0.413, 0.303),
                (0.231, 0.083, 0.395, 0.316),
                (0.366, 0.041, 0.219, 0.182),
            ],
            0.68,
            12,
            True,
        )
        box(pink, 0.274, 0.249, 0, 0.314, 0.117, 0.37, 0.056)
    elif name == "pascal":
        # A broad rubber stabiliser per leg. The blue ankle locks into the jack.
        box(iron, 0.041, 0.092, 0, 0.701, 0.174, 0.602, 0.062)
        box(blue, 0, 0.267, 0, 0.543, 0.197, 0.438, 0.046)
        disc(yellow, 0, 0.368, 0, 0.169, 0.516, Z, 12)
        disc(iron, 0, 0.368, 0, 0.109, 0.559, Z, 10)
    else:
        for i in (-1, 0, 1):
            blade(
                yellow,
                [
                    (-0.139, 0.36, 0),
                    (0.089, 0.206, i * 0.083),
                    (0.442, 0.062, i * 0.211),
                ],
                [0.084, 0.111, 0.048],
                0.091,
                smooth=True,
            )
        disc(steel, 0, 0.297, 0, 0.157, 0.307, Z, 12)
    save("boot", (1.138, 0, 0.364))


def gun(name):
    role("scoreboard", 6)
    carriage(name)
    if name == "tesla":
        # Twin poles of a huge horseshoe magnet. A coil gun is suspended between.
        arc(red, 0, -0.083, -0.169, 0.829, 0.214, pi, 2 * pi, 18)
        for s in sides:
            box(red, s * 0.823, 0.182, -0.104, 0.44, 0.536, 0.622, 0.095)
            box(white, s * 0.823, 0.47, -0.104, 0.433, 0.246, 0.619, 0.057)
            contacts(s * 0.821, 0.477, 0.219, 3, 0.108, 0.069, 0.154, cu)
            disc(teal, s * 0.547, -0.037, -0.045, 0.217, 0.491, X)
        disc(iron, 0, 0, -0.281, 0.587, 0.648, Z)
        chip(0, 0.559, -0.318, 0.458)
        r = 0.513
    elif name == "hopper":
        # Offset railway signal with gold-rimmed lamps and an enamel pennant.
        box(teal, 0.084, 0.034, -0.221, 1.309, 1.279, 0.928, 0.242)
        box(coal, -0.741, 0.074, 0.016, 0.659, 1.371, 0.558, 0.204)
        for y, c in [(-0.268, red), (0.404, yellow)]:
            disc(gold, -0.754, y, 0.292, 0.307, 0.214, Z)
            disc(ink, -0.754, y, 0.411, 0.259, 0.091, Z)
            disc(c, -0.754, y, 0.471, 0.208, 0.082, Z)
            arc(iron, -0.754, y, 0.467, 0.278, 0.047, 0, pi, 12)
        disc(brass, 0.724, 0.512, -0.217, 0.052, 0.926, n=10)
        mirror(
            red,
            1,
            [
                (0.711, 0.614),
                (0.741, 0.973),
                (1.357, 0.868),
                (1.136, 0.707),
                (1.244, 0.624),
            ],
            -0.194,
            0.084,
        )
        ball(gold, 0.731, 1.007, -0.22, 0.087, n=10)
        r = 0.537
    elif name == "volta":
        # The pollen cannon shoots out between two bright peeking eyes.
        ball(green, 0, 0, -0.116, 0.712, 0.664, 0.664)
        for s in sides:
            disc(cu, s * 0.341, 0.401, 0.214, 0.273, 0.402, Z)
            disc(ink, s * 0.341, 0.401, 0.42, 0.222, 0.086, Z)
            glance(s * 0.354, 0.432, 0.482, 0.313, 0.287, mint, "glare", pupil=True)
            blade(
                green,
                [(0, -0.32, 0), (s * 0.667, -0.527, 0.053), (s * 1.051, -0.367, 0.184)],
                [0.061, 0.193, 0.018],
                0.101,
                smooth=True,
            )
        r = 0.341
    elif name == "ampere":
        # Casting ladle with tusk-like pour chutes, wheel valve and molten seam.
        lathe(
            A,
            (0, 0, -0.167),
            [(-0.703, 0.438), (-0.519, 0.727), (0.232, 0.804), (0.446, 0.934)],
            n=12,
        )
        disc(iron, 0, 0.426, -0.167, 0.949, 0.161, n=12)
        disc(fire, 0, 0.516, -0.167, 0.852, 0.034, n=12)
        for s in sides:
            disc(steel, s * 0.839, -0.159, -0.148, 0.327, 0.36, X)
            blade(
                coal,
                [
                    (s * 0.822, -0.311, -0.163),
                    (s * 1.166, -0.163, -0.028),
                    (s * 1.261, 0.317, 0.114),
                ],
                [0.162, 0.166, 0.139],
                0.213,
            )
            box(yellow, s * 1.246, 0.342, 0.109, 0.364, 0.189, 0.512, 0.054)
            pinstripe(
                ember,
                [
                    (s * 0.678, 0.477, 0.008),
                    (s * 0.972, 0.512, 0.064),
                    (s * 1.186, 0.49, 0.092),
                ],
                0.057,
            )
        arc(crimson, -1.207, -0.099, 0.267, 0.296, 0.051, n=16)
        for i in range(4):
            a = i * tau / 4
            tube(
                red,
                [
                    (-1.207, -0.099, 0.272),
                    (-1.207 + 0.289 * cos(a), -0.099 + 0.289 * sin(a), 0.272),
                ],
                0.036,
                6,
            )
        r = 0.568
    elif name == "kepler":
        # A snow thrower, with open slatted cheeks and a blue armoured auger.
        fairing(
            white,
            [
                (-0.684, 0, 0.456, 0.482),
                (-0.231, 0.012, 0.831, 0.625),
                (0.239, 0.026, 0.833, 0.592),
                (0.544, 0.027, 0.633, 0.52),
            ],
            0.618,
            12,
        )
        for s in sides:
            shard(ice, s * 0.851, 0.086, -0.013, 0.216, 0.924, s * 0.53)
            blade(
                A,
                [
                    (s * 0.589, -0.472, 0.093),
                    (s * 0.878, -0.476, 0.218),
                    (s * 1.061, -0.224, 0.487),
                ],
                [0.097, 0.181, 0.043],
                0.133,
            )
            for i in range(3):
                box(
                    yellow,
                    s * 0.738,
                    -0.266 + 0.171 * i,
                    0.324,
                    0.193,
                    0.067,
                    0.117,
                    0.022,
                )
        r = 0.58
    elif name == "rubin":
        # Wide rectangular camera shade, two horn feathers and aperture shutters.
        fairing(
            A,
            [
                (-0.935, 0.018, 0.683, 0.499),
                (-0.614, 0.025, 0.818, 0.609),
                (0.194, 0.02, 0.938, 0.629),
                (0.489, 0.029, 1.089, 0.594),
            ],
            0.379,
            16,
        )
        inset(
            steel,
            [(-1.088, 0.523), (-0.844, -0.535), (0.864, -0.535), (1.094, 0.522)],
            0.56,
            0.058,
            0.246,
        )
        for s in sides:
            blade(
                pink,
                [
                    (s * 0.344, 0.324, 0.408),
                    (s * 0.723, 0.524, 0.536),
                    (s * 1.084, 0.928, 0.469),
                ],
                [0.058, 0.151, 0.009],
                0.087,
            )
            pinstripe(
                hot,
                [
                    (s * 0.448, 0.382, 0.507),
                    (s * 0.794, 0.618, 0.624),
                    (s * 1.024, 0.874, 0.514),
                ],
                0.025,
            )
            for j in range(3):
                box(
                    mint,
                    s * 0.748,
                    -0.289 + 0.103 * j,
                    0.581,
                    0.171,
                    0.048,
                    0.041,
                    0.018,
                    -s * 0.134,
                )
        r = 0.575
    elif name == "fermi":
        # Indigo pipe-organ bellows. Huge outward brass scrolls flank the bore.
        box(A, 0, -0.037, -0.247, 1.784, 1.116, 1.018, 0.143)
        for y in (-0.537, 0.429):
            box(brass, 0, y, -0.211, 1.908, 0.127, 1.143, 0.052)
        for s in sides:
            spiral(
                gold,
                s * 0.956,
                0.097,
                0.022,
                0.483,
                -pi * 0.529,
                s * 1.035,
                0.112,
                0.691,
                24,
            )
            disc(cherry, s * 0.674, -0.011, 0.252, 0.183, 0.126, Z)
            for j in range(3):
                box(
                    white,
                    s * (0.634 + j * 0.106),
                    -0.304,
                    0.364,
                    0.082,
                    0.194,
                    0.134,
                    0.013,
                )
        r = 0.576
    elif name == "maxwell":
        # A pelican with a long packet cannon for a bill and a hinged neck.
        blade(
            steel,
            [(0, -0.586, -0.485), (0, -0.16, -0.666), (0, 0.393, -0.228)],
            [0.181, 0.244, 0.202],
            0.289,
            Y,
        )
        ball(white, 0, 0.399, -0.091, 0.679, 0.53, 0.673)
        for s in sides:
            facet(
                red,
                [
                    (s * 0.081, 0.786, 0.077),
                    (s * 0.94, 0.941, -0.422),
                    (s * 0.533, 0.517, 0.049),
                ],
                (s * 0.542, 0.838, 0.224),
            )
            mirror(
                A,
                s,
                [
                    (0.026, 0.536),
                    (0.549, 0.856),
                    (0.569, 0.442),
                    (0.443, 0.217),
                    (0.071, 0.226),
                ],
                0.426,
                0.313,
            )
            glance(s * 0.331, 0.529, 0.606, 0.368, 0.354, light, "glare", pupil=True)
            bearing(s * 0.703, 0.096, 0.032, 0.221, yellow, A, (s, 0, 0))
            for j in range(3):
                blade(
                    white if j < 2 else teal,
                    [
                        (s * 0.431, -0.148, -0.194),
                        (s * (0.776 + 0.143 * j), -0.119, -0.097),
                        (s * (0.818 + 0.195 * j), -0.822 + 0.156 * j, 0.056),
                    ],
                    [0.104, 0.181, 0.022],
                    0.117,
                )
        r = 0.333
    elif name == "pascal":
        # Surveyor's theodolite in a square pivoting yoke. The sight peeks over.
        box(blue, 0, 0.023, -0.219, 1.378, 1.142, 1.214, 0.157)
        box(yellow, 0, 0.489, -0.058, 1.263, 0.752, 0.817, 0.159)
        inset(
            yellow,
            [
                (-0.597, 0.774),
                (-0.401, 0.936),
                (0.439, 0.936),
                (0.609, 0.754),
                (0.497, 0.49),
                (-0.487, 0.479),
            ],
            0.427,
            0.107,
        )
        gaze(0.712, 0.454, 0.264, 0.337, 0.276, light, "block")
        for s in sides:
            box(yellow, s * 0.778, -0.028, -0.149, 0.298, 1.226, 0.619, 0.086)
            disc(iron, s * 0.888, 0.078, -0.149, 0.29, 0.198, X)
            disc(steel, s * 1.014, 0.078, -0.149, 0.217, 0.181, X)
            box(iron, s * 0.744, -0.494, 0.178, 0.409, 0.184, 0.073)
        disc(steel, 1.083, 0.641, -0.456, 0.047, 1.178, n=10)
        disc(ember, 1.083, 1.247, -0.456, 0.078, 0.147, n=12)
        r = 0.484
    elif name == "turing":
        # Folded chameleon with two independently shaded eye towers and curled tail.
        ball(B, 0, -0.04, -0.089, 0.721, 0.652, 0.801, 7, True)
        for s in sides:
            facet(
                white,
                [
                    (0, 0.367, 0.622),
                    (s * 0.326, 0.918, 0.139),
                    (s * 0.743, 0.453, 0.082),
                    (s * 0.624, 0.171, 0.342),
                ],
                (s * 0.446, 0.491, 0.594),
                0.149,
            )
            disc(A, s * 0.381, 0.463, 0.534, 0.223, 0.201, Z, 8)
            disc(ink, s * 0.381, 0.474, 0.647, 0.182, 0.059, Z, 8)
            disc(light, s * 0.361, 0.5, 0.69, 0.108, 0.042, Z, 8)
            disc(ink, s * 0.338, 0.521, 0.719, 0.061, 0.028, Z, 8)
        spiral(A, 1.087, 0.159, -0.448, 0.532, pi * 1.166, 1.451, 0.119, 0.861, 14)
        r = 0.428
    else:
        # A hovering diamond in a two-axis gilded gimbal.
        ball(rose, 0, 0.024, -0.241, 0.766, 0.771, 0.762, 8, True)
        arc(gold, 0, 0, 0, 0.934, 0.057, n=28)
        for s in sides:
            bearing(s * 0.921, 0, 0.037, 0.151, brass, amethyst)
            shard(rose, 0, s * 0.939, 0.026, 0.172, 0.434)
            blade(
                brass,
                [(s * 0.944, 0, 0.06), (s * 0.829, -0.663, 0.041), (0, -0.871, -0.042)],
                [0.073, 0.046, 0.039],
                0.041,
            )
        r = 0.482
    save("hull", (0, 1.34, 0.122))

    # The muzzle is local zero. Each optic spins separately as the weapon locks.
    # A common amber opening sits inside a different external mechanism.
    if name == "tesla":
        disc(iron, 0, 0, -0.704, 0.331, 1.387, Z)
        for j in range(6):
            disc(cu, 0, 0, -0.324 - 0.133 * j, 0.436, 0.089, Z, 16)
        for s in sides:
            box(teal, s * 0.451, 0, -0.338, 0.186, 0.399, 0.669)
            box(white, s * 0.456, 0, -0.078, 0.192, 0.359, 0.176)
    elif name == "hopper":
        lathe(
            coal,
            (0, 0, 0),
            [
                (-1.387, 0.376),
                (-0.724, 0.408),
                (-0.428, 0.539),
                (-0.23, 0.589),
                (-0.071, 0.581),
            ],
            Z,
        )
        for s in sides:
            disc(gold, 0, 0, -0.281 + 0.137 * s, 0.583, 0.073, Z)
        arc(teal, 0, 0.032, -0.017, 0.571, 0.091, 0.069 * pi, 0.926 * pi, n=16)
    elif name == "volta":
        disc(green, 0, 0, -0.652, 0.192, 1.276, Z, 14)
        for i in range(5):
            disc(
                gold if i % 2 else cu,
                0,
                0,
                -0.211 - i * 0.172,
                0.301 - 0.016 * i,
                0.114,
                Z,
                14,
            )
        for i in range(6):
            a = tau * i / 6
            ball(
                yellow, 0.305 * cos(a), 0.305 * sin(a), -0.08, 0.103, 0.101, 0.144, n=10
            )
    elif name == "ampere":
        fairing(
            coal,
            [
                (-1.379, 0, 0.373, 0.373),
                (-0.547, 0, 0.642, 0.473),
                (-0.071, 0, 0.668, 0.637),
            ],
            0.437,
            8,
            False,
            False,
        )
        for s in sides:
            box(steel, s * 0.586, 0, -0.267, 0.186, 1.038, 0.386, 0.034)
            for j in range(3):
                box(
                    ember,
                    s * 0.587,
                    -0.247 + 0.248 * j,
                    -0.063,
                    0.128,
                    0.116,
                    0.048,
                    0.017,
                )
    elif name == "kepler":
        disc(A, 0, 0, -0.661, 0.407, 1.327, Z)
        lathe(
            ice,
            (0, 0, 0),
            [(-0.917, 0.453), (-0.308, 0.649), (-0.083, 0.671)],
            Z,
            8,
            False,
        )
        for i in range(6):
            a = i * pi / 3
            shard(ice, 0.477 * cos(a), 0.51 * sin(a), -0.131, 0.125, 0.423, cos(a))
    elif name == "rubin":
        disc(coal, 0, 0, -0.723, 0.394, 1.421, Z)
        fairing(
            A,
            [
                (-0.733, 0, 0.739, 0.493),
                (-0.307, 0, 0.936, 0.531),
                (-0.051, 0, 0.95, 0.552),
            ],
            0.481,
            12,
        )
        for i in range(8):
            a = tau * i / 8
            blade(
                steel if i % 2 else iron,
                [
                    (0.339 * cos(a), 0.339 * sin(a), 0.01),
                    (0.568 * cos(a + 0.319), 0.559 * sin(a + 0.319), 0.015),
                    (0.729 * cos(a + 0.469), 0.473 * sin(a + 0.469), -0.038),
                ],
                [0.046, 0.151, 0.033],
                0.027,
            )
    elif name == "fermi":
        lathe(
            gold,
            (0, 0, 0),
            [
                (-1.392, 0.224),
                (-0.744, 0.269),
                (-0.461, 0.317),
                (-0.272, 0.404),
                (-0.113, 0.579),
                (-0.074, 0.607),
            ],
            Z,
            24,
        )
        arc(brass, 0, 0, -0.047, 0.586, 0.058)
        for i in range(3):
            disc(cherry, 0, 0, -0.559 - i * 0.113, 0.312, 0.037, Z)
    elif name == "maxwell":
        fairing(
            yellow,
            [
                (-1.371, 0.065, 0.411, 0.399),
                (-0.776, 0, 0.539, 0.381),
                (-0.195, 0, 0.413, 0.303),
                (-0.031, 0, 0.34, 0.294),
            ],
            0.493,
            10,
            False,
            False,
        )
        box(iron, 0, -0.151, -0.671, 0.949, 0.057, 1.197)
        for s in sides:
            pinstripe(
                steel,
                [
                    (s * 0.326, -0.26, -0.227),
                    (s * 0.347, -0.393, -0.611),
                    (s * 0.348, -0.312, -1.079),
                ],
                0.041,
            )
    elif name == "pascal":
        disc(yellow, 0, 0, -0.691, 0.457, 1.396, Z, 14)
        for i in range(3):
            disc(
                blue if i == 1 else steel, 0, 0, -0.161 - 0.137 * i, 0.497, 0.093, Z, 16
            )
        for s in sides:
            box(iron, s * 0.463, 0.044, -0.312, 0.097, 0.183, 0.484)
    elif name == "turing":
        lathe(
            A,
            (0, 0, 0),
            [(-1.352, 0.183), (-0.832, 0.214), (-0.557, 0.328), (-0.047, 0.514)],
            Z,
            5,
            False,
        )
        for s in sides:
            facet(
                white,
                [(0, 0.311, 0.071), (s * 0.584, 0.312, -0.083), (0, -0.576, -0.033)],
                (s * 0.299, -0.041, 0.096),
            )
    else:
        # Four kite-shaped panes leave a glowing aperture at the centre.
        disc(plum, 0, 0, -0.716, 0.342, 1.408, Z)
        for s in sides:
            for d in sides:
                facet(
                    rose if d < 0 else iris,
                    [(0, d * 0.614, -0.067), (s * 0.795, 0, -0.081), (0, 0, -0.124)],
                    (s * 0.274, d * 0.188, 0.094),
                    0.261,
                )
                pinstripe(gold, [(0, d * 0.643, -0.035), (s * 0.831, 0, -0.067)], 0.037)
    facets = {
        "turing": 5,
        "ada": 8,
        "ampere": 8,
        "kepler": 10,
        "maxwell": 8,
        "tesla": 12,
    }.get(name, 20)
    rim = {
        "hopper": gold,
        "volta": cu,
        "fermi": gold,
        "rubin": coal,
        "ada": brass,
        "pascal": yellow,
        "ampere": iron,
    }.get(name, M)
    for z, k, c in [
        (-0.059, 1, rim),
        (-0.006, 0.897, ink),
        (0.028, 0.788, fire),
        (0.055, 0.614, obsidian),
    ]:
        disc(c, 0, 0, z, k * r, 0.079, Z, facets)
    save("barrel", (0, 1.34, 1))
    disc(fire, 0, 0, 0.094, r * 0.524, 0.06, Z, facets)
    if name == "pascal":
        for i in range(3):
            box(
                light,
                i * 0.036 - 0.04,
                i * 0.036 - 0.04,
                0.135 + 0.012 * i,
                0.208,
                0.208,
                0.012,
                0.009,
            )
            box(
                ember,
                i * 0.036 - 0.04,
                i * 0.036 - 0.04,
                0.141 + 0.012 * i,
                0.134,
                0.134,
                0.011,
                0.003,
            )
    elif name in ("ada", "turing"):
        facet(
            light,
            [
                (-0.167, 0, 0.124),
                (0, 0.166, 0.124),
                (0.166, 0, 0.124),
                (0, -0.166, 0.124),
            ],
            (0, 0, 0.197),
        )
    elif name == "rubin":
        spiral(light, 0, 0, 0.124, 0.24, 0, 1.413, 0.027)
    elif name == "fermi":
        for i in range(3):
            box(
                light, (i - 1) * 0.083, 0, 0.144, 0.054, 0.184 + 0.049 * i, 0.037, 0.016
            )
    else:
        disc(light, 0, 0, 0.136, r * 0.313, 0.039, Z, 6 if name == "kepler" else 12)
    save("optic", (0, 1.34, 1))
    for on in (False, True):
        lamp = light if on else ink
        edge = ember if on else M
        if name == "tesla":
            # Ceramic insulators and copper terminals.
            disc(steel, 0, 0.545, 0, 0.064, 1.02, n=10)
            for i in range(4):
                disc(teal, 0, 0.238 + i * 0.154, 0, 0.152, 0.096, n=12)
            disc(cu, 0, 0.86, 0, 0.112, 0.24, n=10)
            ball(lamp, 0, 1.036, 0, 0.165, n=12)
            disc(edge, 0, 0.991, 0, 0.182, 0.081, n=12)
        elif name == "hopper":
            box(iron, 0, 0.421, 0, 0.122, 0.831, 0.146)
            disc(gold, 0, 0.824, 0, 0.261, 0.221, Z, 16)
            disc(fire if on else teal, 0, 0.824, 0.119, 0.209, 0.081, Z, 16)
            disc(lamp, 0, 0.824, 0.174, 0.149, 0.046, Z, 14)
            arc(iron, 0, 0.824, 0.121, 0.254, 0.037, 0, pi, 10)
        elif name == "volta":
            # Softly curled petals carry the matrix tiles up to the pollen cap.
            blade(
                pink if not on else crimson,
                [
                    (0, 0, 0),
                    (0, 0.389, 0.036),
                    (0, 0.809, 0.153),
                    (0, 1.081, 0.102),
                    (0, 1.273, 0.013),
                ],
                [0.082, 0.302, 0.44, 0.351, 0.127],
                [0.072, 0.081, 0.102, 0.069, 0.041],
                smooth=True,
            )
            for i in range(3):
                for j in range(3):
                    box(
                        fire if on else cu,
                        0.19 * (i - 1),
                        0.491 + 0.196 * j,
                        0.149 + 0.059 * j - 0.032 * abs(i - 1),
                        0.171,
                        0.171,
                        0.059,
                        0.023,
                    )
            box(lamp, 0, 1.084, 0.172, 0.363, 0.11, 0.08, 0.027)
        elif name == "ampere":
            box(coal, 0, 0.598, 0, 0.303, 1.139, 0.311, 0.043)
            box(fire if on else A, 0, 0.699, 0.156, 0.184, 0.793, 0.069, 0.019)
            for i in range(3):
                box(iron, 0, 0.364 + i * 0.168, 0.178, 0.336, 0.061, 0.084, 0.008)
            box(edge, 0, 1.093, 0, 0.327, 0.169, 0.341, 0.041)
            box(lamp, 0, 1.086, 0.176, 0.214, 0.085, 0.043)
        elif name == "kepler":
            blade(
                ice,
                [(0, 0, 0), (0, 0.421, 0.003), (0, 0.781, 0.013), (0, 1.233, 0.041)],
                [0.065, 0.169, 0.321, 0.008],
                [0.071, 0.121, 0.16, 0.01],
            )
            for s in sides:
                blade(
                    steel,
                    [
                        (0, 0.427, 0.019),
                        (s * 0.219, 0.663, 0.031),
                        (s * 0.452, 0.802, 0.028),
                    ],
                    [0.064, 0.099, 0.009],
                    0.057,
                )
            shard(lamp, 0, 0.819, 0.136, 0.107, 0.581)
        elif name == "rubin":
            # Broad camera shutters outline a continuous city bus of data lights.
            plate(
                A,
                [
                    (-0.076, 0),
                    (0.074, 0),
                    (0.232, 0.853),
                    (0.163, 1.079),
                    (-0.183, 1.079),
                    (-0.239, 0.831),
                ],
                0,
                0.237,
            )
            for i in range(4):
                box(
                    hot if on else B,
                    0,
                    0.402 + 0.139 * i,
                    0.119,
                    0.24 + 0.034 * i,
                    0.077,
                    0.051,
                    0.021,
                )
            box(lamp, 0, 0.982, 0.133, 0.324, 0.119, 0.061, 0.022)
        elif name == "fermi":
            lathe(
                gold,
                (0, 0, 0),
                [
                    (0.014, 0.103),
                    (0.191, 0.153),
                    (0.271, 0.129),
                    (0.876, 0.128),
                    (1.101, 0.17),
                    (1.181, 0.17),
                ],
                n=12,
            )
            disc(brass, 0, 1.139, 0, 0.187, 0.089, n=12)
            box(lamp, 0, 0.914, 0.127, 0.148, 0.246, 0.077, 0.021)
            disc(lamp, 0, 1.181, 0, 0.137, 0.032, n=12)
            disc(cherry, 0, 0.538, 0, 0.143, 0.112, n=12)
        elif name == "maxwell":
            # Semaphore crane feathers ending in rectangular navigation lights.
            blade(
                white,
                [
                    (0, 0, 0),
                    (-0.046, 0.466, 0.014),
                    (0, 0.723, 0.049),
                    (0.099, 1.104, 0.007),
                ],
                [0.081, 0.197, 0.212, 0.04],
                0.091,
                smooth=True,
            )
            box(red, 0, 0.789, 0.114, 0.302, 0.174, 0.083, 0.045)
            box(lamp, 0, 0.785, 0.161, 0.221, 0.111, 0.044, 0.026)
        elif name == "pascal":
            box(blue, 0, 0.552, 0, 0.237, 1.014, 0.157, 0.027)
            box(steel, 0, 0.853, 0, 0.14, 0.561, 0.244)
            for i in range(3):
                box(
                    yellow,
                    0,
                    0.276 + 0.166 * i,
                    0.091,
                    0.196,
                    0.079,
                    0.063,
                    0.008,
                    -0.374,
                )
            disc(edge, 0, 1.038, 0, 0.163, 0.136, n=10)
            disc(lamp, 0, 1.16, 0, 0.137, 0.153, n=10)
        elif name == "turing":
            facet(
                B,
                [
                    (-0.113, 0, 0),
                    (0.092, 0.027, 0.03),
                    (0.356, 0.667, -0.065),
                    (-0.089, 1.103, 0.055),
                    (-0.341, 0.494, -0.039),
                ],
                (0.035, 0.692, 0.179),
            )
            facet(
                A,
                [(0.061, 0.182, 0.127), (0.357, 0.667, -0.063), (-0.083, 1.101, 0.058)],
                (0.137, 0.738, 0.193),
                0.046,
            )
            mirror(
                lamp,
                1,
                [(-0.126, 0.529), (0.083, 0.828), (-0.137, 0.981)],
                0.174,
                0.056,
            )
        else:
            facet(
                rose if on else iris,
                [
                    (0, 0.014, 0),
                    (0.293, 0.559, 0.034),
                    (0.104, 1.236, 0.051),
                    (-0.251, 0.706, 0.014),
                ],
                (0.052, 0.639, 0.158),
            )
            pinstripe(
                gold,
                [
                    (0, 0.013, 0.046),
                    (-0.251, 0.706, 0.039),
                    (0.107, 1.237, 0.072),
                    (0.292, 0.559, 0.063),
                    (0, 0.013, 0.046),
                ],
            )
            shard(lamp, 0, 0.747, 0.161, 0.133, 0.533)
        save("lit" if on else "lamp", (0.57, 1.536, 0), -0.84)


def flyer(name):
    """The wing pivot is local +X. Both faces are visible on the downstroke.
    The runtime animates eye slits at Z=.614, and can flatten them for a blink.
    """
    role("miss", 7)
    if name == "tesla":
        # Darter. Copper rails and a double contact tail.
        fairing(
            red,
            [
                (-0.894, 0.035, 0.111, 0.123),
                (-0.39, 0.018, 0.429, 0.378),
                (0.077, 0.021, 0.582, 0.472),
                (0.439, 0, 0.444, 0.353),
            ],
            0.758,
            14,
        )
        chip(0, 0.438, 0.015, 0.447)
        for s in sides:
            blade(
                cu,
                [
                    (s * 0.186, 0.023, -0.266),
                    (s * 0.307, -0.023, -0.711),
                    (s * 0.358, 0.071, -1.017),
                ],
                [0.113, 0.092, 0.032],
                0.052,
            )
            bearing(s * 0.473, 0.033, 0.269, 0.182, teal, cu)
            pinstripe(
                cu,
                [
                    (s * 0.177, 0.444, 0.14),
                    (s * 0.207, 0.421, 0.258),
                    (s * 0.333, 0.249, 0.407),
                ],
            )
        inset(
            cherry,
            [
                (-0.533, 0.31),
                (0, 0.167),
                (0.533, 0.31),
                (0.474, -0.169),
                (0.198, -0.329),
                (-0.247, -0.293),
                (-0.474, -0.157),
            ],
            0.592,
            0.065,
            0.247,
        )
        save("body", (0, 1.15, 0))
        for k in (-1, 1):
            blade(
                teal if k < 0 else cu,
                [
                    (0, 0, 0),
                    (0.388, 0.116 * k, 0.066 * k),
                    (0.902 + 0.102 * k, 0.14 + 0.221 * k, 0.11 * k),
                ],
                [0.101, 0.129, 0.051],
                0.063,
            )
            blade(
                brass,
                [
                    (0.207, 0.109 * k, 0.066 * k),
                    (0.66, 0.213 * k, 0.089 * k),
                    (0.886 + 0.102 * k, 0.14 + 0.221 * k, 0.11 * k),
                ],
                [0.011, 0.033, 0.012],
                0.083,
            )
    elif name == "hopper":
        # A whistle with an open throat, bell mouth and a puffing chimney.
        fairing(
            crimson,
            [
                (-0.937, 0.029, 0.141, 0.182),
                (-0.458, 0.038, 0.354, 0.258),
                (-0.059, 0.028, 0.526, 0.49),
                (0.385, -0.019, 0.473, 0.353),
            ],
            0.683,
            14,
        )
        lathe(
            gold,
            (0, 0.288, -0.15),
            [(0, 0.172), (0.241, 0.125), (0.451, 0.224), (0.49, 0.224)],
            n=12,
        )
        disc(ink, 0, 0.773, -0.15, 0.177, 0.024, n=12)
        disc(gold, 0, -0.309, 0.379, 0.191, 0.524, Z, 12)
        disc(ember, 0, -0.309, 0.656, 0.134, 0.05, Z, 12)
        inset(
            red,
            [
                (-0.534, 0.219),
                (0.502, 0.268),
                (0.453, -0.183),
                (0.078, -0.23),
                (-0.481, -0.188),
            ],
            0.593,
            0.054,
        )
        for s in sides:
            bearing(s * 0.497, 0.034, 0.058, 0.204, gold, A, (s, 0, 0))
        save("body", (0, 1.15, 0))
        blade(
            white,
            [
                (0, 0, 0),
                (0.291, 0.106, 0.011),
                (0.681, 0.167, 0.019),
                (0.941, 0.447, 0.041),
            ],
            [0.093, 0.168, 0.126, 0.012],
            0.062,
            smooth=True,
        )
        for s in sides:
            pinstripe(
                teal,
                [
                    (0.105, -0.039, s * 0.057),
                    (0.473, 0.061, s * 0.056),
                    (0.734, 0.171, s * 0.047),
                ],
                0.031,
            )
    elif name == "volta":
        # Hovering sunbird. A copper beak, split rudder and four tiled vanes.
        ball(green, 0, -0.093, -0.206, 0.381, 0.373, 0.642, n=14)
        ball(red, 0, 0.073, 0.132, 0.476, 0.442, 0.409, n=14)
        for s in sides:
            blade(
                teal,
                [
                    (0, -0.097, -0.558),
                    (s * 0.151, 0.086, -0.807),
                    (s * 0.362, 0.29, -1.086),
                ],
                [0.087, 0.156, 0.013],
                0.051,
                Y,
            )
            bearing(s * 0.416, 0.035, 0.074, 0.127, cu, gold, (s, 0, 0))
        inset(
            gold,
            [
                (-0.539, 0.266),
                (0, 0.098),
                (0.539, 0.284),
                (0.452, -0.155),
                (0, -0.307),
                (-0.488, -0.196),
            ],
            0.59,
            0.05,
            0.271,
        )
        blade(
            cu,
            [(0, -0.212, 0.43), (0, -0.289, 0.731), (0, -0.552, 1.25)],
            [0.132, 0.077, 0.006],
            [0.109, 0.061, 0.006],
            Y,
        )
        save("body", (0, 1.15, 0))
        for d in sides:
            path = [
                (0.032, 0.01),
                (0.217, 0.024 * d),
                (0.51, 0.084 * d),
                (0.89 + 0.219 * d, 0.319 * d),
                (0.678 + 0.139 * d, 0.491 * d),
                (0.355, 0.386 * d),
            ]
            plate(cu, path, 0, 0.112)
            plate(
                aqua,
                [(0.452 + (x - 0.452) * 0.901, y * 0.824 + 0.019 * d) for x, y in path],
                0,
                0.126,
            )
            for s in sides:
                for i in range(3):
                    pinstripe(
                        gold,
                        [
                            (0.352 + i * 0.143, d * (0.044 + 0.065 * i), s * 0.073),
                            (0.381 + i * 0.143, d * (0.37 + 0.024 * i), s * 0.073),
                        ],
                        0.018,
                    )
                pinstripe(
                    gold,
                    [
                        (0.212, d * 0.163, s * 0.071),
                        (0.828 + 0.103 * d, d * 0.353, s * 0.071),
                    ],
                    0.017,
                )
    elif name == "ampere":
        # Molten droplet under a square foundry helmet.
        ball(fire, 0, -0.191, 0, 0.469, 0.403, 0.496, n=14)
        ball(ember, 0, -0.311, 0.123, 0.307, 0.278, 0.374, n=12)
        lathe(
            coal,
            (0, 0, 0),
            [(0.076, 0.576), (0.157, 0.589), (0.354, 0.534), (0.509, 0.339)],
            n=12,
        )
        for i in range(-1, 2):
            box(yellow, i * 0.234, 0.246, 0.479, 0.106, 0.22, 0.094, 0.012, -0.494)
        tube(
            fire,
            [
                (0, -0.234, -0.263),
                (0, -0.204, -0.631),
                (0, 0.121, -0.998),
                (0, 0.355, -1.261),
            ],
            [0.209, 0.151, 0.078, 0.009],
            9,
        )
        inset(
            A,
            [
                (-0.521, 0.176),
                (0.531, 0.176),
                (0.43, -0.151),
                (0.039, -0.242),
                (-0.399, -0.18),
            ],
            0.592,
            0.049,
        )
        save("body", (0, 1.15, 0))
        plate(
            coal,
            [
                (0, -0.106),
                (0.448, -0.142),
                (0.861, 0.376),
                (0.252, 0.376),
                (0.022, 0.174),
            ],
            0,
            0.17,
        )
        for i in range(3):
            box(
                ember if i == 1 else fire,
                0.346 + i * 0.071,
                0.011 + i * 0.134,
                0,
                0.323,
                0.082,
                0.186,
                0.018,
            )
    elif name == "kepler":
        # A blade-like ice fish. The heat sink is a real dorsal fin, with gaps.
        fairing(
            ice,
            [
                (-0.992, -0.033, 0.052, 0.084),
                (-0.609, -0.039, 0.245, 0.199),
                (-0.034, -0.026, 0.411, 0.409),
                (0.392, -0.044, 0.454, 0.311),
            ],
            0.85,
            10,
        )
        blade(
            steel,
            [
                (0, 0.137, -0.677),
                (0, 0.381, -0.135),
                (0, 0.396, 0.173),
                (0, 0.176, 0.586),
            ],
            [0.121, 0.354, 0.451, 0.497],
            0.102,
            Y,
        )
        for i in range(4):
            blade(
                steel,
                [
                    (0, 0.335 - i * 0.039, 0.071 - 0.194 * i),
                    (0, 0.623 - 0.021 * i, -0.023 - 0.183 * i),
                    (0, 0.827 - 0.043 * i, -0.235 - 0.197 * i),
                ],
                [0.104, 0.097, 0.012],
                0.054,
                X,
            )
        for s in sides:
            blade(
                ice,
                [(0, -0.02, -0.734), (0, s * 0.207, -0.976), (0, s * 0.377, -1.317)],
                [0.081, 0.146, 0.008],
                0.084,
                X,
            )
            for i in range(3):
                box(
                    ink,
                    s * (0.407 - 0.048 * i),
                    0.003,
                    0.036 - i * 0.173,
                    0.077,
                    0.329,
                    0.127,
                    0.039,
                )
        inset(
            A,
            [
                (-0.568, 0.284),
                (0.536, 0.227),
                (0.429, -0.154),
                (0.231, -0.336),
                (-0.184, -0.327),
                (-0.513, -0.146),
            ],
            0.593,
            0.073,
            0.228,
        )
        save("body", (0, 1.15, 0))
        facet(
            azure,
            [
                (0, -0.13, -0.116),
                (0.947, -0.277, -0.131),
                (0.635, 0.149, -0.081),
                (0.068, 0.107, -0.066),
            ],
            (0.473, 0.023, 0.174),
        )
        for s in sides:
            for j in range(3):
                tube(
                    steel,
                    [
                        (0, 0.033 * j, 0),
                        (0.944 - 0.167 * j, -0.267 + 0.204 * j, 0.087 * s),
                    ],
                    [0.069, 0.016],
                    6,
                )
    elif name == "rubin":
        # Neon courier. A high ducktail spoiler keeps its rear profile visible.
        fairing(
            A,
            [
                (-0.823, 0.079, 0.477, 0.12),
                (-0.363, 0.022, 0.623, 0.318),
                (0.219, 0.002, 0.57, 0.327),
                (0.471, -0.005, 0.451, 0.179),
            ],
            0.443,
            12,
        )
        box(pink, 0, 0.399, -0.486, 1.298, 0.122, 0.321, 0.042)
        for s in sides:
            box(steel, s * 0.37, 0.281, -0.479, 0.061, 0.273, 0.142)
            for j in range(2):
                pinstripe(
                    mint,
                    [
                        (s * 0.411, 0.124 * j - 0.134, 0.364),
                        (s * 0.63, 0.108 * j - 0.133, -0.288),
                        (s * 0.531, 0.095 * j - 0.101, -0.888),
                    ],
                    0.029,
                )
        inset(
            pink,
            [(-0.59, 0.186), (0.592, 0.193), (0.391, -0.223), (-0.41, -0.223)],
            0.594,
            0.065,
            0.304,
        )
        save("body", (0, 1.15, 0))
        for j in range(3):
            path = [
                (0.026, -0.074, 0.042 * j),
                (0.496, 0.062 * j - 0.057, 0.051 * j),
                (0.826 + 0.131 * j, 0.219 * j - 0.136, 0.101 * j),
            ]
            blade([mint, pink, A][j], path, [0.078, 0.121, 0.046], 0.068)
    elif name == "fermi":
        # The organ pipe is a crest. Each articulated wing is a chord of keys.
        ball(A, 0, -0.086, -0.157, 0.525, 0.392, 0.603, n=14)
        ball(gold, 0, 0.069, 0.113, 0.511, 0.359, 0.37, n=14)
        box(gold, 0, 0.463, -0.175, 0.404, 0.58, 0.366, 0.066)
        box(ink, 0, 0.632, 0.013, 0.254, 0.142, 0.037, 0.023)
        inset(
            gold,
            [
                (-0.523, 0.205),
                (0, 0.116),
                (0.503, 0.256),
                (0.468, -0.144),
                (0, -0.306),
                (-0.458, -0.151),
            ],
            0.598,
            0.06,
            0.287,
        )
        contacts(0, -0.33, 0.342, 5, 0.071, 0.047, 0.094)
        for s in sides:
            blade(
                cherry,
                [
                    (s * 0.344, 0.032, 0.118),
                    (s * 0.613, 0.241, 0.124),
                    (s * 0.708, 0.374, 0.071),
                ],
                [0.103, 0.089, 0.009],
                0.058,
            )
        save("body", (0, 1.15, 0))
        for j in range(3):
            box(
                white,
                0.436,
                0.132 * j - 0.05,
                0,
                0.737 + 0.116 * j,
                0.131,
                0.296,
                0.024,
                0.232 * j,
            )
            box(ink, 0.281, 0.125 * j + 0.019, 0, 0.346, 0.061, 0.321, 0.016, 0.232 * j)
        disc(gold, 0.032, 0, 0, 0.168, 0.273, Z, 12)
    elif name == "maxwell":
        # A lookout's buoy cap and kinked gull wings.
        ball(white, 0, -0.039, -0.123, 0.505, 0.487, 0.568, n=14)
        disc(red, 0, 0.273, -0.013, 0.522, 0.173, n=14)
        disc(iron, 0, 0.397, -0.003, 0.124, 0.152, n=12)
        disc(ember, 0, 0.529, -0.004, 0.126, 0.169, n=12)
        inset(
            A,
            [(-0.511, 0.239), (0.552, 0.206), (0.473, -0.238), (-0.471, -0.215)],
            0.594,
            0.062,
            0.28,
        )
        facet(
            yellow,
            [
                (-0.135, -0.174, 0.582),
                (0.135, -0.174, 0.582),
                (0.092, -0.302, 0.48),
                (-0.118, -0.322, 0.487),
            ],
            (0, -0.271, 0.961),
        )
        save("body", (0, 1.15, 0))
        for j in range(2):
            blade(
                white if j == 0 else teal,
                [
                    (0, 0, 0.01),
                    (0.344, 0.234 - j * 0.126, -0.051),
                    (0.756, 0.28 - j * 0.149, -0.123),
                    (1.159 - j * 0.13, 0.036 - j * 0.151, -0.194),
                ],
                [0.061, 0.144, 0.105, 0.019],
                0.074,
                smooth=True,
            )
        blade(
            A,
            [(0.749, 0.264, -0.143), (0.976, 0.192, -0.169), (1.167, 0.036, -0.192)],
            [0.102, 0.085, 0.014],
            0.086,
        )
    elif name == "pascal":
        fairing(
            yellow,
            [
                (-0.628, 0, 0.343, 0.193),
                (-0.303, 0.003, 0.577, 0.362),
                (0.287, 0, 0.551, 0.311),
                (0.526, -0.025, 0.336, 0.207),
            ],
            0.627,
            8,
            False,
            False,
        )
        chip(0, 0.337, -0.091, 0.521)
        arc(iron, 0, -0.586, 0.019, 0.212, 0.077, pi * 0.49, 1.97 * pi)
        arc(yellow, 0, -0.587, 0.019, 0.213, 0.082, pi * 0.974, 1.94 * pi)
        box(iron, 0, -0.316, 0, 0.173, 0.241, 0.159)
        for i in range(-2, 3):
            box(ink, 0.169 * i, 0.249, 0.394, 0.071, 0.164, 0.174, 0.017, -0.462)
        inset(
            coal,
            [(-0.557, 0.139), (0.582, 0.154), (0.437, -0.193), (-0.414, -0.21)],
            0.589,
            0.033,
        )
        save("body", (0, 1.15, 0))
        for s in sides:
            tube(iron, [(0, 0, 0), (0.451, 0.046, s * 0.362)], 0.087)
            disc(yellow, 0.49, 0.016, s * 0.366, 0.201, 0.234, n=10)
            disc(coal, 0.49, 0.134, s * 0.366, 0.134, 0.086, n=10)
            box(steel, 0.488, 0.182, s * 0.366, 0.836, 0.034, 0.097, 0.013)
            disc(ember, 0.488, 0.214, s * 0.366, 0.088, 0.051, n=10)
    elif name == "turing":
        # Origami swallow, a dark V under transparent folded circuit boards.
        facet(
            white,
            [
                (-0.583, 0.188, 0.359),
                (0, 0.41, -0.687),
                (0.551, 0.199, 0.351),
                (0, -0.412, 0.465),
            ],
            (0, 0.283, 0.519),
            0.372,
        )
        for s in sides:
            facet(
                A if s < 0 else B,
                [
                    (0, 0.01, -0.313),
                    (s * 0.188, 0.112, -0.237),
                    (s * 0.471, 0.186, -1.153),
                ],
                (s * 0.092, 0.211, -0.375),
                0.049,
            )
        inset(B, [(-0.534, 0.235), (0.583, 0.22), (0.015, -0.386)], 0.596, 0.043, 0.194)
        facet(
            white,
            [
                (-0.545, 0.238, 0.597),
                (0, 0.485, -0.109),
                (0.523, 0.251, 0.596),
                (0, 0.108, 0.606),
            ],
            (0, 0.315, 0.444),
            0.059,
        )
        save("body", (0, 1.15, 0))
        facet(
            B,
            [
                (0, -0.099, -0.044),
                (0.411, -0.141, -0.017),
                (1.244, 0.577, -0.23),
                (0.319, 0.281, 0.082),
            ],
            (0.527, 0.217, 0.132),
        )
        facet(
            white,
            [
                (0, -0.101, 0.005),
                (0.535, 0.22, 0.137),
                (1.244, 0.577, -0.23),
                (0.308, 0.354, -0.046),
            ],
            (0.451, 0.359, 0.172),
        )
        pinstripe(brass, [(0.301, 0.349, -0.041), (1.244, 0.577, -0.223)], 0.028)
    elif name == "blackwell":
        # Hot meteor. The wings stretch into copper plasma ribbons.
        ball(coal, 0, 0.041, -0.027, 0.641, 0.551, 0.656, 8, True)
        chip(0, 0.523, 0, 0.407)
        inset(
            gold,
            [
                (-0.512, 0.279),
                (0.552, 0.222),
                (0.448, -0.184),
                (0.039, -0.354),
                (-0.421, -0.217),
            ],
            0.595,
            0.053,
            0.271,
        )
        for s in sides:
            mirror(
                white,
                s,
                [(0.382, 0.37), (0.644, 0.185), (0.563, -0.174), (0.408, -0.242)],
                0.218,
                0.352,
            )
        save("body", (0, 1.15, 0))
        for j in range(3):
            blade(
                [fire, ember, light][j],
                [
                    (0, -0.076 + 0.067 * j, 0),
                    (0.316, 0.066 * j, -0.107),
                    (0.631 + 0.139 * j, 0.196 * j - 0.018, -0.469 - 0.093 * j),
                ],
                [0.084, 0.091, 0.012],
                0.048,
            )
    else:
        # Dark spindle between four coloured glass wings.
        ball(amethyst, 0, -0.02, -0.073, 0.483, 0.531, 0.57, 8, True)
        shard(rose, 0, 0.314, -0.162, 0.313, 0.702)
        inset(
            brass,
            [
                (-0.49, 0.231),
                (0, 0.15),
                (0.53, 0.274),
                (0.39, -0.17),
                (0, -0.378),
                (-0.387, -0.196),
            ],
            0.593,
            0.056,
            0.254,
        )
        for s in sides:
            shard(rose, s * 0.189, -0.389, -0.229, 0.136, 0.533, -s * 0.238)
        save("body", (0, 1.15, 0))
        for s in sides:
            k = 1 if s == 1 else 0.691
            path = [
                (0.014, 0, 0),
                (0.446, 0.461 * s, -0.104),
                (1.263 * k, 0.612 * s, -0.177),
                (0.949 * k, 0.089 * s, -0.065),
                (0.431, 0.011, -0.014),
            ]
            facet(rose if s == 1 else iris, path, (0.576 * k, 0.232 * s, 0.153), 0.116)
            pinstripe(gold, path + [path[0]], 0.023)
            for j, col in enumerate((aqua, amethyst, sorbet)):
                pinstripe(
                    col,
                    [
                        (0.296, 0.078 * s, 0.06),
                        (0.558 * k, (0.159 + 0.03 * j) * s, 0.154),
                        (0.926 * k, (0.338 + 0.041 * j) * s, -0.016),
                    ],
                    0.023,
                )
    save("wing", (0.464, 1.15, 0), 0.337)


# Includes arena summons and glider interceptors absent from the approach roster.
for index, name in enumerate(colors):
    city(name, index)
    A, B, M, E = colors[name]
    if name not in ("pascal", "turing"):
        drop(name)
    if name != "pascal":
        collector(name)
    interrupt(name)
    if name in ("hopper", "kepler", "fermi", "maxwell", "turing", "blackwell", "ada"):
        divergence(name)
    if name in (
        "tesla",
        "hopper",
        "volta",
        "kepler",
        "maxwell",
        "pascal",
        "blackwell",
        "ada",
    ):
        leak(name)
    if name in ("ampere", "kepler", "maxwell", "pascal", "turing", "blackwell", "ada"):
        conflict(name)
    if name != "blackwell":
        gun(name)
    flyer(name)
export()

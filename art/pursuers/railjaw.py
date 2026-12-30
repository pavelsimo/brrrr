"""Maxwell • Railjaw. Dimensions in the front elevation space of build.py."""

accent = hot
tint = (1, 0.19, 0.043)
lens = 43


def shot(t):
    return (
        22.6 + 2.5 * cos(t * 0.94) + 3.3 * bump(t, 3.54, 0.8),
        72 - 121 * ramp(t, -0.5, 6.7),
        5.2 + 2.5 * cos(t * 1.1),
        4.03 + 0.18 * sin(t * 1.4) + 0.42 * bump(t, 3.54, 0.48),
        0.15 + 0.66 * sin(0.73 * t),
    )


orange = mat("Vermilion enamel", "ff4809", 0.34, 0.28, 0.16)
throat = mat("Black ceramic", "100916", 0.12, 0.68)
armor = mat("Blued titanium", "2e4262", 0.68, 0.32)
edge = mat("Cold rolled edge", "7594b3", 0.76, 0.25)
red = mat("Induction", "ff1603", 0.17, 0.3, 2.6)
enamel = mat("Tungsten carbide", "fff5df", 0.34, 0.24, 0.28)


# The first snap is inside the look-back. The second follows the mine volley.
def gape(t):
    return pulse(t, 0.7, 0.94, 0.3) + pulse(t, 3.03, 3.35, 0.33)


def strike(t):
    return bump(t, 1.19, 0.215) + bump(t, 3.62, 0.24)


def swim(t):
    beat = pi * t
    open_jaw = gape(t)
    bite = strike(t)
    return (
        (
            0.46 * sin(beat),
            3.56 + 0.21 * sin(beat) + 0.42 * open_jaw,
            0.22 * cos(beat) + 2.1 * bite + 1.21 * open_jaw,
        ),
        (
            2.6 * cos(2 * beat) - 4 * open_jaw + 5 * bite,
            7 * sin(beat + 0.4),
            8 * sin(beat + 0.75) * (1 - 0.77 * open_jaw),
        ),
    )


body = Part("Railjaw").animate(swim)
jaw = Part("Mandible", (0, -0.44, 1.46), body).animate(
    lambda t: (O, (15 + 3 * sin(t * tau) + 25 * gape(t) - 13 * strike(t), 0, 0))
)


def hull(part, material, stations, power=1):
    """Rounded cross sections. Powers below one square up the jaw rails."""

    def curve(x):
        return (1 if x >= 0 else -1) * abs(x) ** power

    angles = [tau * i / 32 for i in range(32)]
    part.loft(
        material,
        [[(w * curve(cos(a)), y + h * curve(sin(a)), z) for a in angles] for z, y, w, h in stations],
    )


# Underframe and overlapping back plates. Leave the throat behind the hinge.
hull(
    body,
    carbon,
    [
        (-4.65, 0.08, 0.85, 0.81),
        (-3.35, 0.08, 1.32, 1.29),
        (-1.6, 0.03, 1.86, 1.76),
        (0, 0, 2.12, 1.96),
        (1.12, 0, 2.11, 1.87),
        (1.66, 0, 1.86, 1.55),
        (1.78, 0, 1.42, 1.27),
    ],
    0.85,
)
hull(
    body,
    armor,
    [
        (-4.26, 0.11, 1.05, 0.98),
        (-3.86, 0.13, 1.27, 1.23),
        (-2.44, 0.15, 1.77, 1.62),
        (-2.24, 0.15, 1.73, 1.58),
    ],
)
hull(
    body,
    armor,
    [
        (-2.54, 0.08, 1.68, 1.54),
        (-2.1, 0.12, 1.92, 1.76),
        (-0.72, 0.18, 2.11, 1.95),
        (0.46, 0.2, 2.14, 1.95),
        (1.33, 0.04, 2.03, 1.77),
    ],
)
hull(
    body,
    edge,
    [
        (-2.61, -0.47, 1.31, 0.84),
        (-0.67, -0.86, 1.81, 1.22),
        (0.87, -0.84, 1.93, 1.22),
        (1.57, -0.66, 1.67, 1.21),
    ],
)
hull(
    body,
    throat,
    [
        (1.26, 0.67, 2.14, 1.02),
        (2.86, 0.58, 2.14, 0.66),
        (3.93, 0.47, 1.88, 0.49),
        (4.72, 0.39, 1.29, 0.35),
        (5.16, 0.36, 0.5, 0.24),
        (5.23, 0.36, 0.15, 0.16),
    ],
    0.64,
)
hull(
    body,
    armor,
    [
        (-0.88, 1.05, 1.63, 0.97),
        (0.47, 1.07, 2.12, 1.23),
        (1.52, 1.09, 2.17, 1.12),
        (2.88, 1.11, 1.94, 0.81),
        (4.19, 0.87, 1.46, 0.55),
        (4.89, 0.67, 0.94, 0.35),
        (5.34, 0.49, 0.38, 0.21),
        (5.41, 0.47, 0.14, 0.13),
    ],
    0.81,
)
hull(
    jaw,
    armor,
    [
        (0.8, -1.14, 1.73, 0.76),
        (1.8, -1.37, 1.99, 0.66),
        (2.9, -1.13, 1.91, 0.61),
        (4.05, -1.05, 1.52, 0.44),
        (4.74, -0.96, 0.87, 0.33),
        (4.98, -0.88, 0.28, 0.22),
    ],
    0.74,
)
hull(
    jaw,
    throat,
    [
        (1.68, -0.94, 1.87, 0.31),
        (2.62, -0.76, 1.94, 0.23),
        (3.94, -0.67, 1.5, 0.17),
        (4.7, -0.7, 0.92, 0.16),
        (4.88, -0.73, 0.37, 0.11),
    ],
    0.64,
)


# The furnace is inset into the back of the mouth, behind the tooth rows.
body.rod(throat, (0, -0.59, 1.56), (0, -0.59, 1.96), 1.04, 40)
for radius, thickness, material, z in [
    (0.99, 0.086, armor, 1.87),
    (0.82, 0.05, red, 1.96),
    (0.57, 0.077, hot, 2),
    (0.49, 0.044, sun, 2.02),
    (0.39, 0.06, carbon, 2.05),
]:
    body.ring(material, (0, -0.59, z), radius, thickness)
for i in range(12):
    a = tau * i / 12
    body.plate(
        steel,
        [
            (r * cos(a + b), -0.59 + r * sin(a + b))
            for r, b in [(0.61, 0), (0.96, 0.17), (0.96, 0.39), (0.63, 0.46)]
        ],
        2.055,
        0.12,
        0.012,
    )


def dentition(part, upper):
    # An elliptical gum line with a separate inward-facing cutting edge on each tooth.
    k = -1 if upper else 1
    w, d = (2.015, 3.17) if upper else (1.82, 2.88)

    def gum(a):
        return V((w * sin(a), (0.1 if upper else -0.63) + 0.11 * (1 - cos(a)), 1.91 + d * cos(a)))

    path = [gum(pi * i / 48) for i in range(-23, 24)]
    part.tube(carbon, [(p, 0.185) for p in path])
    part.tube(edge, [(V((p.x * 1.065, p.y - k * 0.095, p.z + 0.12)), 0.081) for p in path])
    part.tube(armor, [(V((p.x * 1.035, p.y, p.z + 0.09)), 0.152) for p in path], 8)
    for i in range(-9, 10 if upper else 9):
        index = i if upper else i + 0.5
        a = index * 0.154
        c = gum(a)
        tangent = V((w * cos(a), 0, -d * sin(a)))
        half = tangent * 0.078
        normal = V((d * sin(a), 0, w * cos(a))).normalized()
        length = (0.79 if upper else 0.66) - 0.024 * abs(index)
        if abs(index) in (3, 6, 2.5, 5.5):
            length += 0.26
        elif i % 2 and upper:
            length -= 0.095

        def section(depth, size, hook):
            center = c + V((0, k * depth * length, -hook)) - normal * (hook * 0.23)
            return [
                center + half * u * size + normal * v * size
                for u, v in [(-1, 0), (-0.13, 0.155), (0.13, 0.155), (1, 0), (0, -0.094)]
            ]

        part.loft(
            enamel,
            [
                section(0, 0.91, 0),
                section(0.19, 1, 0.016),
                section(0.72, 0.36, 0.095),
                section(1, 0.015, 0.19),
            ],
            False,
        )


dentition(body, True)
dentition(jaw, False)


def flank(s):
    p = mirror(s)

    def ribbon(part, material, points, thickness, back=1):
        """Sweep a chamfered strip along the cheek, turning its face out towards the flank."""
        rows = []
        for i, (x, y, z, h) in enumerate(points):
            tangent = V(points[min(i + 1, len(points) - 1)][:3]) - V(points[max(i - 1, 0)][:3])
            outward = V((-tangent.z, 0, tangent.x)).normalized()
            rows.append(
                [
                    p(x + outward.x * u * thickness, y + v * h, z + outward.z * u * thickness)
                    for u, v in [
                        (0, 1),
                        (0.76, 0.88),
                        (1, 0.51),
                        (1, -0.61),
                        (0.71, -0.9),
                        (0, -1),
                        (-back, -0.68),
                        (-back, 0.76),
                    ]
                ]
            )
        part.loft(material, rows, False)

    # A two-piece shield over the cranium, with a central seam and exhausts.
    def shield(material, outer, inset):
        body.loft(
            material,
            [
                [
                    p(x * u + 0.016, y - rise - inset * v, z)
                    for u, rise, v in [
                        (0, 0, 1),
                        (0.1, 0, 0),
                        (0.64, 0.09, 0),
                        (0.93, 0.22, 0),
                        (1, 0.28, 1),
                        (0.72, 0.27, 1.35),
                        (0, 0, 2),
                    ]
                ]
                for z, x, y in outer
            ],
            False,
        )

    shield(
        armor,
        [
            (5.68, 0.21, 0.69),
            (5.45, 0.54, 0.88),
            (4.87, 0.98, 1.19),
            (3.81, 1.53, 1.75),
            (2.61, 1.85, 2.12),
            (1.32, 1.85, 2.38),
            (0.25, 1.52, 2.45),
            (-0.67, 1.28, 2.21),
        ],
        0.12,
    )
    nose = [
        (0, 0.435, 5.72, 0.148),
        (0.34, 0.44, 5.65, 0.128),
        (0.77, 0.44, 5.32, 0.18),
        (0.95, 0.51, 4.93, 0.01),
    ]
    ribbon(body, armor, nose, 0.075, 7)
    ribbon(
        body,
        ink,
        [
            (0.21, 0.44, 5.763, 0.01),
            (0.39, 0.455, 5.699, 0.062),
            (0.64, 0.52, 5.5, 0.055),
            (0.74, 0.55, 5.36, 0.012),
        ],
        0.026,
    )
    # Strakes follow the crown from nose to dorsal root.
    body.tube(
        carbon,
        [
            (p(x, y, z), r)
            for x, y, z, r in [
                (0.24, 0.757, 5.49, 0.018),
                (0.45, 1.135, 4.87, 0.051),
                (0.69, 1.696, 3.81, 0.066),
                (0.87, 2.065, 2.61, 0.086),
                (0.84, 2.332, 1.32, 0.094),
                (0.66, 2.39, 0.21, 0.021),
            ]
        ],
        8,
        False,
    )
    for i in range(4):
        z = 2.73 + i * 0.35
        y = 2.08 - i * 0.109
        x = 1.03 - i * 0.064
        body.plate(
            ink,
            [
                (s * x, z, -0.091),
                (s * (x + 0.5), z - 0.28, -0.136),
                (s * (x + 0.45), z - 0.08, -0.174),
                (s * x, z + 0.148, -0.121),
            ],
            y + 0.08,
            0.13,
            0.022,
            1,
        )
    # Continuous black sockets wrap around the snout. A bright slit stays visible from either camera.
    socket = [
        (0.56, 0.61, 5.08, 0.06),
        (1.07, 0.65, 4.87, 0.35),
        (1.61, 0.84, 4.42, 0.53),
        (2, 1.05, 3.8, 0.58),
        (2.24, 1.16, 2.88, 0.51),
        (2.22, 1.02, 1.63, 0.2),
    ]
    ribbon(body, ink, socket, 0.15, 3)
    ribbon(
        body,
        carbon,
        [
            (0.39, 0.57, 5.26, 0.091),
            (1.24, 0.78, 4.68, 0.34),
            (1.82, 0.97, 4.02, 0.46),
            (2.08, 1.13, 3.43, 0.54),
            (2.24, 1.37, 2.4, 0.5),
            (2.16, 1.52, 1.24, 0.32),
        ],
        0.11,
        4,
    )
    eye = [
        (0.70, 0.51, 5.12, 0.018),
        (1.15, 0.62, 4.97, 0.135),
        (1.68, 0.8, 4.5, 0.205),
        (2.14, 1.06, 3.91, 0.175),
        (2.386, 1.33, 2.96, 0.018),
    ]
    ribbon(body, red, eye, 0.098)
    ribbon(body, sun, [(x + 0.021, y + 0.023, z + 0.03, h * 0.62) for x, y, z, h in eye], 0.08)
    ribbon(body, white, [(x + 0.052, y + 0.044, z + 0.056, h * 0.25) for x, y, z, h in eye], 0.065)
    ribbon(
        body,
        orange,
        [
            (0.31, 0.613, 5.46, 0.075),
            (1.11, 0.88, 4.99, 0.126),
            (1.65, 1.22, 4.58, 0.19),
            (2.09, 1.54, 3.84, 0.24),
            (2.37, 1.79, 2.62, 0.27),
            (2.45, 1.95, 1.54, 0.14),
            (2.26, 2.06, 0.63, 0.01),
        ],
        0.155,
        3.8,
    )
    ribbon(
        body,
        armor,
        [
            (0.69, 0.31, 5.19, 0.032),
            (1.46, 0.34, 4.74, 0.14),
            (2.02, 0.47, 4.03, 0.22),
            (2.31, 0.72, 3.04, 0.29),
            (2.42, 1.16, 1.76, 0.32),
            (2.46, 1.62, 0.36, 0.018),
        ],
        0.16,
        3,
    )
    ribbon(
        jaw,
        edge,
        [
            (0, -0.97, 4.94, 0.14),
            (0.94, -1.05, 4.72, 0.21),
            (1.58, -1.04, 4.02, 0.24),
            (1.96, -1.16, 2.87, 0.36),
            (2.08, -1.28, 1.78, 0.4),
            (1.92, -1.53, 0.61, 0.028),
        ],
        0.13,
    )
    ribbon(
        jaw,
        carbon,
        [
            (0.18, -0.96, 5.084, 0.027),
            (0.91, -1.06, 4.875, 0.064),
            (1.61, -1.09, 4.18, 0.078),
            (2.107, -1.17, 2.94, 0.107),
            (2.225, -1.25, 1.87, 0.014),
        ],
        0.035,
        3,
    )
    for i in range(3):
        jaw.plate(
            orange,
            [
                (-1.04, 2.08 + i * 0.2),
                (-1.025, 2.2 + i * 0.2),
                (-1.35, 2.42 + i * 0.2),
                (-1.374, 2.3 + i * 0.2),
            ],
            s * (2.149 - i * 0.022) + 0.11,
            0.22,
            0.014,
            0,
        )

    for i in range(3):
        body.oval(edge, p(2.415 + 0.044 * i, 0.82 + i * 0.127, 3.04 - 0.31 * i), 0.047, n=10)

    # Recessed rotating magnetic couplings at the hinge.
    hub = Part("Induction clutch", p(2, -0.36, 1.54), body).animate(
        lambda t, s=s: (O, (s * (120 * t + 28 * gape(t)), 0, 0))
    )
    for m, x, r in [
        (carbon, 2.23, 0.94),
        (armor, 2.38, 0.86),
        (ink, 2.43, 0.69),
        (hot, 2.46, 0.49),
        (steel, 2.52, 0.35),
        (carbon, 2.55, 0.22),
    ]:
        hub.rod(m, p(x - 0.25, -0.36, 1.54), p(x, -0.36, 1.54), r, 32)
    hub.ring(sun, p(2.49, -0.36, 1.54), 0.407, 0.026, 0)
    hub.ring(edge, p(2.38, -0.36, 1.54), 0.77, 0.042, 0)
    for i in range(6):
        a = i * tau / 6
        hub.plate(
            orange,
            [
                (-0.36 + r * cos(a + b), 1.54 + r * sin(a + b))
                for r, b in [(0.4, 0), (0.66, 0.19), (0.66, 0.62), (0.41, 0.49)]
            ],
            2.48 * s + 0.04,
            0.08,
            0.01,
            0,
        )

    # Swept gill covers with a hot leading edge.
    for i in range(4):
        z = 0.94 - 0.82 * i
        x = [2.16, 2.14, 2.06, 1.89][i]

        def gill(material, offset, width, start, end):
            body.plate(
                material,
                [
                    (y, z + dz, s * (x + dx))
                    for y, dz, dx in [
                        (start, offset, -0.54),
                        (0.61, offset - 0.48, 0.085),
                        (-0.81, offset - 0.22, 0),
                        (end, offset - 0.19 - width * 0.5, -0.26),
                        (-0.66, offset - width, 0.19),
                        (0.61, offset - 0.5 - width, 0.24),
                    ]
                ],
                0.07 if s == 1 else 0.26,
                0.33,
                0.027,
                0,
            )

        gill(hot, 0.04, 0.21, 1.56, -1.12)
        gill(armor, -0.14, 0.62, 1.83, -1.43)

    # Tapered hydrofoils descend from the shoulders and sweep back to knife tips.
    fin = Part("Hydroplane", p(1.59, -0.74, 0.26), body).animate(
        lambda t, s=s: (O, (0, s * (6 * sin(t * tau) - 5 - 8 * gape(t)), 0))
    )

    def wing(material, sections):
        fin.loft(
            material,
            [
                [
                    p(x, y + h * v, z + d * u)
                    for u, v in [
                        (1, 0),
                        (0.81, 0.66),
                        (0.44, 1),
                        (-0.84, 0.32),
                        (-1, 0),
                        (-0.5, -0.43),
                        (0.54, -0.81),
                    ]
                ]
                for x, y, z, d, h in sections
            ],
            False,
        )

    wing(
        armor,
        [
            (1.36, -0.76, -0.54, 1.71, 0.48),
            (2.57, -0.99, -0.62, 1.51, 0.41),
            (4.11, -1.46, -1.43, 1.14, 0.23),
            (5.4, -1.89, -2.61, 0.66, 0.14),
            (6.6, -2.21, -4.21, 0.027, 0.025),
        ],
    )
    wing(
        orange,
        [
            (1.91, -0.9, 0.57, 0.62, 0.36),
            (2.66, -1.01, 0.5, 0.49, 0.36),
            (4.12, -1.46, -0.56, 0.38, 0.21),
            (5.41, -1.89, -2.05, 0.2, 0.134),
            (6.61, -2.21, -4.21, 0.025, 0.018),
        ],
    )
    fin.tube(
        sun,
        [
            (p(x, y, z), r)
            for x, y, z, r in [
                (2.51, -0.98, 1.04, 0.055),
                (4.12, -1.45, -0.18, 0.062),
                (5.41, -1.89, -1.85, 0.04),
                (6.61, -2.21, -4.21, 0.006),
            ]
        ],
    )
    # Inlaid bands wrap the leading edge.
    for i in range(2):
        x = 4.12 + i * 0.32
        wing(
            edge if i == 0 else enamel,
            [
                (x, -1.46 - i * 0.11, -1.43 - i * 0.3, 1.235 - i * 0.113, 0.291 - i * 0.023),
                (x + 0.14, -1.5 - i * 0.11, -1.56 - i * 0.3, 1.179 - i * 0.113, 0.28 - i * 0.023),
            ],
        )
    for i in range(2):
        fin.blade(
            steel,
            p(2.34 + i * 0.53, -1.05 - i * 0.15, -1.26),
            p(3.43 + i * 0.57, -1.33 - i * 0.16, -2.19),
            p(4.21 + i * 0.65, -1.62 - i * 0.21, -3.65 - i * 0.42),
            0.125,
            0.66,
        )


for side in (-1, 1):
    flank(side)


# A foil section gives the dorsal and both lobes a sharp trailing edge in silhouette.
def foil(part, material, sections):
    part.loft(
        material,
        [
            [
                (w * x, y, z + d * u)
                for x, u in [
                    (0, 1),
                    (0.69, 0.84),
                    (1, 0.5),
                    (0.42, -0.75),
                    (0, -1),
                    (-0.42, -0.75),
                    (-1, 0.5),
                    (-0.69, 0.84),
                ]
            ]
            for y, z, d, w in sections
        ],
        False,
    )


foil(
    body,
    armor,
    [
        (1.23, -1.1, 2.34, 0.53),
        (2.34, -1.21, 1.57, 0.44),
        (3.5, -1.76, 0.99, 0.28),
        (4.64, -2.58, 0.54, 0.17),
        (5.53, -3.65, 0.033, 0.028),
    ],
)
foil(
    body,
    orange,
    [
        (1.99, 0.24, 0.66, 0.48),
        (2.41, -0.03, 0.51, 0.41),
        (3.5, -1.03, 0.38, 0.3),
        (4.64, -2.19, 0.27, 0.19),
        (5.55, -3.69, 0.024, 0.021),
    ],
)
foil(
    body,
    hot,
    [
        (2.26, 0.61, 0.11, 0.15),
        (3.5, -0.71, 0.088, 0.092),
        (4.64, -1.97, 0.071, 0.07),
        (5.55, -3.69, 0.014, 0.014),
    ],
)
# Three dark ribs on the dorsal stabilizer.
for i in range(3):
    y = 2.49 + 0.36 * i
    z = -2.41 - i * 0.06
    w = 0.377 - i * 0.044
    for s in (-1, 1):
        body.plate(
            carbon,
            [
                (y, z, s * (w - 0.177)),
                (y + 0.16, z - 0.062, s * (w - 0.186)),
                (y + 0.38, z + 0.85, s * (w - 0.064)),
                (y + 0.22, z + 1.07, s * (w - 0.023)),
            ],
            0.035 if s > 0 else 0.112,
            0.147,
            0.012,
            0,
        )
tail = Part("Caudal joint", (0, 0, -3.48), body).animate(lambda t: (O, (0, 0, 19 * sin(pi * t - 1.6))))
hull(tail, carbon, [(-7.74, 0.11, 0.38, 0.55), (-6.19, 0.07, 0.67, 0.66), (-3.39, 0.06, 1.22, 1.21)])
for i in range(3):
    z = -4.18 - i * 0.96
    r = 1.18 - i * 0.23
    hull(
        tail,
        armor,
        [(z - 0.92, 0.05, r - 0.26, r - 0.24), (z - 0.26, 0.06, r, r), (z, 0.06, r - 0.08, r - 0.04)],
    )
    tail.ring(hot if i == 1 else orange, (0, 0.06, z - 0.08), r - 0.017, 0.064)
foil(tail, armor, [(0.64, -5.66, 0.67, 0.18), (1.55, -6.67, 0.03, 0.025)])
fluke = Part("Tail fin", (0, 0, -7.01), tail).animate(lambda t: (O, (0, 0, 27 * sin(pi * t - 2.7))))
for s in [-1, 1]:
    h = 3.74 if s == 1 else -2.58
    z = -10.09 if s == 1 else -9.45
    foil(
        fluke,
        armor,
        [
            (0, -7.66, 0.93, 0.38),
            (h * 0.28, -7.84, 0.82, 0.3),
            (h * 0.65, z + 1.15, 0.59, 0.18),
            (h, z, 0.023, 0.018),
        ],
    )
    foil(
        fluke,
        orange,
        [
            (0, -7.16, 0.37, 0.33),
            (h * 0.28, -7.3, 0.39, 0.29),
            (h * 0.65, z + 1.58, 0.28, 0.2),
            (h, z, 0.03, 0.02),
        ],
    )


# The concept shot fires two charges. Gameplay uses the animated Mandible joint.
for s in (-1, 1):

    def mine_path(t, s=s):
        dt = t - 3.14 - 0.115 * s
        u = ramp(dt, 0, 0.87)
        return (
            (
                s * 3.83 * ramp(dt, 0.05, 0.58),
                2.52 + 1.26 * sin(pi * u) - 1.76 * u,
                4.35 + 4.64 * (1 - (1 - u) ** 3) + 2.3 * sin(pi * u) - 13 * max(0, dt - 0.87),
            ),
            (0, 0, dt * 222),
            0.001 + 0.83 * pulse(dt, 0.163, 1.03, 0.095),
        )

    mine = Part("Magnetic mine", coll=fx).animate(mine_path)
    mine.oval(carbon, O, 0.76)
    for k in (0, 1, 2):
        mine.ring(sun, O, 0.754, 0.06, k)
    for i in range(6):
        a = tau * i / 6
        mine.rod(orange, (0.65 * cos(a), 0, 0.65 * sin(a)), (1.06 * cos(a), 0, 1.06 * sin(a)), 0.157)
    mine.hub((0, 0, 0.63), 0.4, hot)

    def burst(t, s=s):
        dt = t - 4.18 - 0.115 * s
        r = 0.001 + pulse(dt, 0.07, 0.29, 0.097) * (0.7 + 2.7 * ramp(dt, 0, 0.4))
        return ((s * 3.83, 0.21, 6.78 - 13 * dt), O, r)

    blast = Part("Magnetic pulse", coll=fx).animate(burst)
    blast.ring(hot, O, 1, 0.047, 1)
    blast.ring(sun, (0, 0.07, 0), 0.8, 0.042, 1)
    for i in range(14):
        a = tau * i / 14
        blast.rod(
            white,
            (0.24 * sin(a), 0.2, 0.24 * cos(a)),
            (0.75 * sin(a), random.uniform(0.32, 0.89), 0.75 * cos(a)),
            0.021,
        )

accent = violet
tint = (0.62, 0.12, 1)
lens = 36


def shot(t):
    return (
        23 - 2 * sin(t * 1.35) + 4 * bump(t, 3.8, 0.66),
        39 - 79 * ramp(t, -1, 6.9),
        4.94 + 2.35 * sin(t * 1.12),
        5.1 + 0.31 * sin(t * 2.7),
        0.6,
    )


plum = mat("Abyss", "2e1151", 0.58, 0.22)
grape = mat("Amethyst", "641cb1", 0.53, 0.22, 0.11)
lilac = mat("Lilac rim", "bc7bff", 0.39, 0.24, 0.25)
dark = mat("Event horizon", "000000", 0, 1)
dark.node_tree.nodes.get("Principled BSDF").inputs["Specular IOR Level"].default_value = 0


def cast(t):
    return bump(t, 3.47, 0.34)


def charge(t):
    return bump(t, 2.95, 0.49)


body = Part("Nullkraken").animate(
    lambda t: (
        (
            0.51 * sin(2 * t),
            5.19 + 0.38 * sin(t * 2.7) + 0.62 * charge(t),
            0.51 * sin(3 * t) + 0.85 * cast(t),
        ),
        (4 * sin(2 * t) - 7 * charge(t) + 11 * cast(t), 3 * sin(2 * t), 11 * cos(t * 2)),
    )
)
head = Part("Mantle", O, body)
head.oval(carbon, (0, 0.57, -0.49), (2.34, 2.73, 2.14), n=44)
head.oval(plum, (0, 0.97, -0.48), (2.39, 2.55, 2.19), n=40)
head.oval(ink, (0, -0.63, 0.65), (2.16, 1.31, 1.47), n=40)
head.oval(steel, (0, -1.34, 0.4), (1.5, 0.9, 1.28))
head.oval(plum, (0, -1.43, 1.64), (0.83, 0.81, 0.56))
head.blade(steel, (0, -1.16, 2.04), (0.13, -2.16, 2.71), (0, -2.65, 2.89), 0.46, 0.42, lilac)
for s in (-1, 1):
    p = mirror(s)
    head.oval(grape, p(1.43, 0.95, 0.18), (0.96, 2.21, 1.44), -0.29 * s, 32)
    head.oval(carbon, p(1.07, -0.63, 1.45), (1.24, 0.81, 0.53), 0.45 * s)
    head.oval(ink, p(1.09, -0.61, 1.62), (1.15, 0.62, 0.47), 0.45 * s)
    head.oval(rose, p(1.08, -0.63, 1.91), (0.85, 0.34, 0.23), 0.45 * s)
    head.oval(white, p(1.09, -0.64, 2.13), (0.092, 0.259, 0.055))
    head.blade(plum, p(0.08, -0.53, 2.19), p(1.8, 0.19, 2.28), p(2.94, 1.04, -0.26), 0.45, 0.42, violet)
    head.blade(grape, p(1.56, -1.36, 1.47), p(2.52, -0.65, 2.12), p(2.82, 0.31, 0.29), 0.34, 0.33, lilac)
    head.blade(plum, p(0.25, 2.57, 0.96), p(1.67, 3.59, 0.78), p(2.52, 4.14, -1.88), 0.51, 0.49, violet)
    head.hub(p(2.21, -0.57, 0.31), 0.56, violet)
    for i in range(3):
        head.oval(lilac, p(0.27 + i * 0.32, 2.76 - 0.23 * i, 1.04 + 0.12 * i), 0.093, n=14)
core = (0, 1.33, 1.74)
head.hub((0, 1.33, 1.19), 1.49, violet, steel)
head.ring(lilac, core, 1.11, 0.07)


def orbit(g, c, r, light):
    g.oval(dark, c, r, n=40)
    g.ring(light, c, r * 1.037, 0.066 * r)
    g.ring(white, c, r * 1.011, 0.023 * r)
    for j in range(3):
        disk = Part("Accretion", c, g).animate(
            lambda t, j=j: (O, (7 * sin(4 * t + j * 0.5) + j * 3, 17 * cos(t * 2) + j * 5, 0))
        )
        disk.ring([violet, rose, light][j], c, r * (1.28 + 0.22 * j), r * (0.043 - 0.008 * j), 1, 64)
        for k in range(5):
            a = tau * k / 5 + j
            disk.oval(white, V(c) + V((r * 1.51 * cos(a), 0.02, r * 1.51 * sin(a))), r * 0.036, n=8)


orbit(head, core, 0.88, violet)
# Four distinct curling spines per side. The rotations travel down
# the parent chain with increasing amplitude towards each tip.
paths = [
    [
        (1.4, -0.78, -1.2),
        (2.7, 0.06, -1.78),
        (3.48, 1.47, -2.29),
        (3.66, 2.98, -2.08),
        (4.24, 3.83, -1.36),
        (5.24, 4.01, -0.8),
        (5.98, 3.36, 0.1),
        (5.89, 2.53, 0.71),
        (5.26, 2.16, 0.85),
        (4.86, 2.61, 1.04),
    ],
    [
        (1.31, -0.98, 0),
        (2.86, -0.84, 0.5),
        (4.32, -0.06, 0.81),
        (5.8, 0.52, 0.71),
        (7.04, 0.28, 0.19),
        (7.83, -0.65, 0.27),
        (7.65, -1.51, 0.94),
        (6.86, -1.86, 1.53),
        (6.27, -1.42, 1.99),
        (6.61, -0.87, 2.53),
    ],
    [
        (0.93, -1.15, -0.63),
        (2.17, -2.03, -0.87),
        (3.42, -2.8, -1.29),
        (4.85, -3.11, -0.66),
        (5.79, -2.98, 0.44),
        (6.12, -2.56, 1.61),
        (5.76, -1.76, 2.49),
        (5.14, -1.52, 2.86),
        (4.41, -1.96, 2.64),
        (4.45, -2.51, 2.31),
    ],
    [
        (0.41, -1.28, 0.6),
        (0.88, -2.58, 1.06),
        (1.75, -3.18, 1.99),
        (2.79, -3.12, 3.05),
        (3.42, -2.31, 3.88),
        (3.53, -1.29, 4.54),
        (3.15, -0.75, 5.04),
        (2.47, -0.79, 5.34),
        (2.18, -1.29, 5.29),
        (2.42, -1.85, 5.05),
    ],
]
for s in (-1, 1):
    for i, coords in enumerate(paths):
        path = [V(mirror(s)(*p)) for p in coords]
        g = body
        for j, (a, b) in enumerate(zip(path, path[1:])):
            r = 0.66 - 0.059 * j

            def curl(t, s=s, i=i, j=j):
                a = t * 3.58 - j * 0.74 + i * 1.97 + s * 0.64
                d = 2.1 + 0.56 * j
                return (
                    O,
                    (
                        d * cos(a),
                        s * d * sin(a) + s * (charge(t) - cast(t)) * (3 if i < 2 else -1),
                        s * (d * sin(a + 0.7) + 2.4 * cast(t)),
                    ),
                )

            g = Part(f"Arm {s * (i + 1):+d} • {j + 1}", a, g).animate(curl)
            g.oval(carbon, a, r * 0.941, n=16)
            g.rod(grape if j % 3 == 0 else plum, a, b, r)
            g.rod(violet, mix(a, b, 0.17), mix(a, b, 0.235), r * 1.016)
            g.rod(steel, mix(a, b, 0.09), mix(a, b, 0.16), r)
            center = mix(a, b, 0.54) + V((0, 0, r * 0.878))
            g.oval(carbon, center, (r * 0.53, r * 0.53, r * 0.24), n=14)
            g.ring(lilac, center + V((0, 0, r * 0.16)), r * 0.39, 0.068 * r, n=16)
            g.oval(rose, center + V((0, 0, r * 0.23)), r * 0.152, n=10)
        g.tube(lilac, [(path[-1], 0.186), (path[-1] + (path[-1] - path[-2]) * 0.81, 0.003)], 8, False)


def ball(t):
    u = ramp(t, 3.14, 4.44)
    return (1.84 * u, 5.92 - 3.63 * u, 2.84 + 7.82 * u)


def pitch(t):
    return 0.002 + 1.31 * pulse(t, 3.46, 4.27, 0.39)


hole = Part("Gravity well", coll=fx).animate(lambda t: (ball(t), (0, 0, 9 * sin(2 * t)), pitch(t)))
orbit(hole, O, 1, violet)
for i in range(32):
    phase = random.random() * tau
    radius = random.uniform(4.5, 8.08)
    size = random.uniform(0.053, 0.21)

    def orbit_chip(t, a=phase, r=radius, i=i):
        q = a + t * (1.47 + 0.29 * sin(i)) + ramp(t, 3.37, 4.62) * 5
        u = ramp(t, 3.11 + i * 0.009, 4.6)
        c = mix((0, 4.07, 0), ball(t), u)
        p = c + V((r * cos(q), 2.16 * sin(q + i) + 1.4 * sin(q), r * 0.74 * sin(q))) * (1 - u)
        return (tuple(p), (q * 81, q * 66, q * 33), 0.001 + 1 - ramp(t, 4.21, 4.59))

    chip = Part("Captured debris", coll=fx).animate(orbit_chip)
    chip.box(steel if i % 3 else grape, O, (size, size * 0.6, size * 1.58), 0.028)
    chip.box(violet, (0, 0, size), (size * 1.04, size * 0.65, 0.017))

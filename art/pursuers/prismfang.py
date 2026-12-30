accent = sun
tint = (1, 0.38, 0.28)
lens = 36


def shot(t):
    return (
        33 + 2 * cos(t * 1.67) + 2.5 * bump(t, 6, 0.68),
        -32 + 62 * ramp(t, -1, 6.6),
        7.6 + 3.9 * cos(t * 1.25),
        6.78 + 0.34 * sin(t * 4.73),
        1.01,
    )


pearl = mat("Pearlescent enamel", "cfe6ff", 0.37, 0.23)
azure = mat("Aquamarine", "0292de", 0.45, 0.18, 0.28)
ruby = mat("Ruby", "e60a52", 0.49, 0.18, 0.28)
amber = mat("Topaz", "fd750c", 0.41, 0.2, 0.29)
opals = [
    mat("Dichroic " + str(i), c, 0.44, 0.17, 0.25)
    for i, c in enumerate(("48ebff", "4588ff", "9670ff", "f052c1", "fe8a95", "ffc069"))
]


def beat(t):
    return t * 4.73


def brace(t):
    return pulse(t, 3.18, 4.27, 0.63)


body = Part("Prismfang").animate(
    lambda t: (
        (0.42 * sin(t * 2), 5.45 + 0.4 * sin(beat(t)), 0.52 * sin(t * 2.7) + 0.62 * brace(t)),
        (3 * cos(beat(t)), 3 * sin(t * 2.3), 5 * sin(t * 2.7)),
    )
)
body.oval(carbon, (0, 0, -1.7), (2.38, 1.94, 3.48), n=32)
body.oval(pearl, (0, 0.24, -1.22), (2.36, 1.92, 2.95), n=32)
for i in range(5):
    body.oval(gold if i % 2 else ivory, (0, -0.8 - 0.17 * i, 0.32 - 0.57 * i), (1.85 - 0.15 * i, 1.15, 0.85))
body.hub((0, -0.46, 1.06), 1.12, cyan, gold)
tail = body
for i in range(9):
    c = (0, -0.24 - 0.19 * i, -3.47 - 1.11 * i)
    tail = Part("Spine " + str(i), c, tail).animate(
        lambda t, i=i: (O, (1.6 * sin(3 * t - 0.5 * i), 0, 8 * sin(3 * t - 0.65 * i)))
    )
    w = 1.36 - 0.132 * i
    tail.oval(pearl, c, (w, w, 1.32))
    tail.ring(gold, c, w, 0.087)
    tail.blade(
        opals[i % 6],
        c,
        (0.35, w * 1.4 - 0.2 * i, c[2] - 0.56),
        (0, w * 1.5 - 0.2 * i, c[2] - 1.74),
        w * 0.27,
        0.54,
    )
for s in [-1, 1]:
    p = mirror(s)
    root = p(1.37, 0.1, -1.36)
    wing = Part("Wing spar", root, body).animate(
        lambda t, s=s: (
            O,
            (6 * sin(beat(t)), s * (-14 * cos(beat(t)) - 6 * brace(t)), s * 8 * cos(beat(t) - 0.52)),
        )
    )
    wing.blade(gold, root, p(4.05, 4.62, -2.16), p(7.23, 4.3, -1.08), 0.73, 0.63, ivory)
    wing.blade(pearl, root, p(3.69, 3.74, -1.55), p(6.7, 4.08, -1.41), 0.52, 0.62, sun)
    wrist = Part("Wing fan", p(6.32, 4.06, -1.51), wing).animate(
        lambda t, s=s: (O, (0, -s * 10 * cos(beat(t) - 0.9), s * 11 * sin(beat(t))))
    )
    tips = [
        (12.88, 5.48),
        (12.47, 3),
        (11.81, 1.02),
        (10.51, -0.85),
        (8.84, -2.4),
        (6.35, -3.22),
        (4.31, -3.12),
    ]
    for i, (x, y) in enumerate(tips):
        a = p(6.45 - i * 0.29, 4.32 - i * 0.39, -1.9 - i * 0.12)
        b = p(6.95 - i * 0.34, 1.95 - i * 0.35, -2.52)
        c = p(x, y, -4.24 - i * 0.32)
        d = p(6.52 + 0.48 * i, 2.97 - i * 0.23, -1.62)
        # Jewel panels folded on a central rib and lined with gold.
        prev = tips[max(i - 1, 0)]
        if i:
            top = p(*prev, -4.24 - (i - 1) * 0.32)
            middle = mix(top, c, 0.56) + V((-s * 0.89, 0.64, -0.42))
            wrist.mesh(
                opals[(i - 1 if s == 1 else 6 - i) % 6],
                [a, top, middle, c, b],
                [(0, 1, 2), (0, 2, 4), (2, 3, 4), (0, 4, 3), (0, 3, 1), (1, 3, 2)],
            )
        bend = p((6.28 + x) / 2 + 0.77, (4.1 + y) / 2 + 1.01, -2.46)
        wrist.blade(gold if i else ivory, a, bend, c, 0.186 if i else 0.45, 0.25, sun)
        wrist.blade(opals[(i + 2) % 6], a, mix(bend, c, 0.14), mix(a, c, 0.79), 0.39, 0.33, ivory)
    wrist.blade(gold, p(5.3, 3.6, -1.93), p(6.69, 5.14, -1.63), p(7.11, 6.3, -1.89), 0.37, 0.38, sun)
    wrist.hub(p(6.21, 4.04, -1.34), 0.6, rose if s < 0 else cyan, gold)
    leg = Part("Foreclaw", p(1.4, -0.54, -0.48), body).animate(
        lambda t, s=s: (O, (9 * cos(beat(t) + s * 0.61) - 12 * brace(t), s * 5 * sin(beat(t)), 0))
    )
    leg.rod(steel, p(1.4, -0.32, -0.48), p(2.28, -1.82, -0.67), 0.58)
    leg.oval(gold, p(2.28, -1.82, -0.67), 0.61)
    leg.rod(ivory, p(2.28, -1.82, -0.67), p(2.55, -2.09, 1.43), 0.57)
    leg.oval(carbon, p(2.55, -2.09, 1.45), (0.72, 0.49, 0.59))
    for k in range(3):
        x = 2.05 + k * 0.49
        leg.blade(gold, p(x, -2, 1.69), p(x, -2.26, 2.61), p(x - 0.1, -3, 2.93), 0.196, 0.29, ivory)
for s, gems, beam in [(-1, ruby, rose), (0, amber, sun), (1, azure, cyan)]:
    delay = (s + 1) * 0.28

    def roar(t, delay=delay):
        return pulse(t, 3.06 + delay, 4.04 + delay, 0.24)

    def flare(t, delay=delay):
        return pulse(t, 3.19 + delay, 4.01 + delay, 0.081)

    x = s * 4.06
    y = 3.01 - 2 * abs(s)
    z = 2.4 - 0.52 * abs(s)

    def pt(i, j, k, x=x, y=y, z=z):
        return (x + i, y + j, z + k)

    path = [
        (s * 0.74, 0.52, -0.96),
        (s * 2, 0.91, 0.01),
        pt(-s * 0.57, -0.82, -1.54),
        pt(0, -0.22, -0.62),
        pt(0, 0, 0.1),
    ]
    neck = body
    for i, (a, b) in enumerate(zip(path, path[1:])):
        neck = Part(f"Neck {s:+d} • {i}", a, neck).animate(
            lambda t, i=i, s=s: (
                O,
                (
                    1.53 * sin(t * 3 + s * 2 - i * 0.31),
                    2.13 * cos(t * 2 + s * 2 - 0.5 * i),
                    2.5 * sin(t * 3 + i * 0.3 + s),
                ),
            )
        )
        neck.oval(steel, a, 0.87)
        neck.rod(ivory, a, b, 1.02 - i * 0.058)
        neck.rod(gold, mix(a, b, 0.72), mix(a, b, 0.86), 1.028 - i * 0.058)
        neck.rod(beam, mix(a, b, 0.88), mix(a, b, 0.94), 0.955 - i * 0.058)
    head = Part(f"Crown {s:+d}", pt(0, 0, 0), neck).animate(
        lambda t, s=s, roar=roar: (
            O,
            (
                3 + 4 * sin(3 * t + s * 2.1) + 4 * roar(t),
                7 * sin(t * 3 + s * 2),
                12 * s + 9 * cos(t * 3 + s) - 14 * s * roar(t),
            ),
        )
    )
    head.oval(steel, pt(0, 0, 0.13), (1.38, 1.14, 1.39))
    head.oval(ivory, pt(0, 0.52, 0.33), (1.32, 1, 1.44))
    head.oval(carbon, pt(0, 0.06, 1.04), (1.34, 0.73, 1.04))
    head.oval(ivory, pt(0, 0.05, 1.83), (0.78, 0.59, 1.17))
    head.oval(gold, pt(0, -0.12, 2.41), (0.83, 0.45, 0.69))
    head.oval(ink, pt(0, -0.35, 1.91), (0.86, 0.29, 1.14))
    jaw = Part("Fangs", pt(0, -0.48, 0.63), head).animate(
        lambda t, roar=roar, s=s: (O, (7 + 4 * sin(5 * t + s * 2) + 28 * roar(t), 0, 0))
    )
    jaw.oval(gold, pt(0, -0.6, 1.74), (0.89, 0.38, 1.34))
    jaw.oval(ink, pt(0, -0.44, 1.78), (0.88, 0.29, 1.25))
    jaw.blade(ivory, pt(0, -0.76, 1.03), pt(0, -1.4, 1.62), pt(0, -1.41, 2.71), 0.37, 0.34, beam)
    head.blade(gold, pt(0, 0.29, 2.78), pt(0, 1.16, 1.34), pt(0, 2.11, -0.48), 0.31, 0.33, beam)
    head.plate(
        gems,
        [(x, y + 0.42), (x + 0.36, y + 1.06), (x, y + 1.84), (x - 0.36, y + 1.06)],
        z + 1.71,
        0.59,
        0.071,
    )
    for k in [-1, 1]:

        def m(a, b, c):
            return pt(k * a, b, c)

        head.blade(gold, m(0.69, 0.66, -0.13), m(1.51, 1.63, -1.37), m(1.49, 2.67, -2.63), 0.39, 0.47, beam)
        head.blade(gems, m(0.95, 0.39, 0.01), m(1.95, 0.79, -0.56), m(2.19, 1.25, -2.19), 0.41, 0.53, ivory)
        head.blade(ivory, m(0.86, -0.33, 1.1), m(1.51, -0.9, 0.45), m(1.92, -0.82, -1.58), 0.43, 0.57, gold)
        head.oval(ink, m(0.87, 0.41, 1.4), (0.634, 0.467, 0.58), k * 0.49)
        head.oval(beam, m(0.91, 0.42, 1.78), (0.52, 0.195, 0.28), k * 0.53)
        head.oval(white, m(0.91, 0.41, 2.01), (0.052, 0.154, 0.059))
        head.blade(ivory, m(0.21, 0.41, 2.33), m(0.98, 0.89, 2.12), m(1.93, 1.36, 0.06), 0.245, 0.27, gold)
        head.oval(ink, m(0.38, 0.084, 2.93), (0.118, 0.086, 0.093), k * 0.39)
        for i in range(4):
            a = 0.68 if i else 0.45
            head.tube(
                ivory,
                [
                    (m(a, -0.4, 2.82 - i * 0.39), 0.166),
                    (m(a, -0.54, 2.84 - i * 0.39), 0.127),
                    (m(a - 0.09, -0.78 - 0.32 * (i == 1), 2.69 - i * 0.39), 0.013),
                ],
                7,
                False,
            )
    # A rotating bipyramid splits each beam into three diverging rays.
    port = pt(0, -0.91, 2.42)
    charge = Part("Throat", port, head, fx).animate(lambda t, roar=roar: (O, O, 0.002 + 0.56 * roar(t)))
    charge.oval(beam, port, 1)
    charge.ring(white, port, 1.11, 0.042)
    c = pt(0, -1.21, 5.3)
    prism = Part("Splitter", c, head, fx).animate(lambda t, roar=roar: (O, (0, 0, t * 186), 0.002 + roar(t)))
    prism.tube(
        gems, [(V(c) + V((0, h, 0)), r) for h, r in [(-0.93, 0.009), (0, 0.62), (0.94, 0.009)]], 5, False
    )
    prism.ring(beam, c, 0.67, 0.041, 1)
    laser = Part("Refraction", port, head, fx).animate(lambda t, flare=flare: (O, O, 0.001 + flare(t)))
    laser.rod(beam, port, c, 0.173)
    for k in [-1, 0, 1]:
        tip = pt(2.83 * k, -3.31 - 1.34 * abs(k), 21.1)
        laser.rod(beam, c, tip, 0.091 if k else 0.156)

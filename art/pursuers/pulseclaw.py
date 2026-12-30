accent = cyan
tint = (0.06, 0.7, 1)
lens = 37


def shot(t):
    return (
        22 + 2.7 * cos(t * 1.36),
        -57 + 94 * ramp(t, -1, 6.42),
        7.12 + 3.13 * cos(t * 1.17),
        3.52 - 0.07 * bump(t, 3.8, 0.53),
        0.38,
    )


blue = mat("Cobalt ceramic", "0a32bf", 0.32, 0.24, 0.14)
aqua = mat("Anodized blue", "048cff", 0.42, 0.25, 0.24)


def fire(t):
    return bump(t, 3.52, 0.38)


def brace(t):
    return pulse(t, 3.04, 3.8, 0.44)


def stride(t):
    return 0.1 * cos(10 * pi * t) - 0.36 * brace(t)


def chase(t):
    return 0.43 * sin(3 * t)


body = Part("Pulseclaw").animate(
    lambda t: ((chase(t), 2.02 + stride(t), 0), (1.66 * sin(t * 9), 2.4 * sin(t * 5), 0))
)
body.oval(carbon, (0, 0, -0.52), (1.72, 1.14, 3.02))
for i in range(5):
    k = 1 - i * 0.11
    body.oval(blue, (0, 0.26, -0.47 - i * 0.68), (1.84 * k, 1.1 * k, 0.96))
    body.ring(aqua, (0, 0.26, -0.71 - i * 0.68), (1.83 * k, 1.08 * k), 0.054)
head = Part("Visor", (0, 0.2, 1.2), body).animate(lambda t: (O, (6 * sin(3 * t), 0, 5 * sin(4 * t))))
head.oval(blue, (0, 0.18, 1.35), (1.91, 1.31, 1.62))
head.oval(ink, (0, 0.14, 2.14), (1.64, 0.95, 1.02))
head.oval(steel, (0, -0.5, 2.18), (1.35, 0.67, 0.87))
for i in range(5):
    head.rod(carbon, ((i - 2) * 0.18, -0.9, 2.96), ((i - 2) * 0.21, -0.37, 3.05), 0.074)
for s in [-1, 1]:
    p = mirror(s)
    for i in range(3):
        head.oval(
            cyan if not i else sun,
            p(0.49 + 0.39 * i, 0.03 + 0.19 * i, 3.062 - 0.17 * i),
            (0.284 - 0.044 * i, 0.158 - 0.027 * i, 0.147),
            0.43 * s,
        )
    head.blade(blue, p(0, 0.27, 3.14), p(1, 0.82, 3.26), p(2.07, 1.29, 1.4), 0.27, 0.24, aqua)
    head.blade(silver, p(1.13, -0.31, 2.49), p(1.29, -1.16, 3.08), p(0.48, -1.36, 3.6), 0.229, 0.234, cyan)
    head.blade(blue, p(1.39, -0.2, 1.9), p(1.93, -0.35, 2.9), p(1.41, -1.07, 3.42), 0.37, 0.35, aqua)
    # Pincers open on separate pivots, then clap shut.
    arm = Part("Pedipalp", p(1.36, -0.09, 0.39), body).animate(
        lambda t, s=s: (
            O,
            (
                5 * sin(5 * t + s) - 7 - 10 * brace(t),
                s * 5 * sin(4 * t + s),
                s * (9 * sin(4 * t + s) - 13 * brace(t)),
            ),
        )
    )
    a, b, c = p(1.23, 0, 0.39), p(3.43, -0.23, 1.15), p(4.01, 0.04, 3.1)
    arm.rod(steel, a, b, 0.42)
    arm.rod(blue, b, c, 0.48)
    arm.oval(carbon, b, 0.56)
    arm.ring(cyan, b, 0.561, 0.044, 0)
    claw = Part("Crusher", c, arm).animate(lambda t, s=s: (O, (0, -s * 12, -s * (19 + 8 * sin(4 * t)))))
    claw.oval(blue, c, (1.02, 0.92, 1.13))
    claw.ring(aqua, c, (1, 0.91), 0.082)
    claw.blade(blue, p(4.25, 0.25, 3.19), p(5.35, 1.85, 4.31), p(3.41, 1.23, 6.04), 0.62, 0.65, cyan)
    claw.tube(
        silver, [(p(4.34, 1.26, 4.67), 0.39), (p(3.95, 1.23, 5.51), 0.235), (p(3.28, 0.85, 6.23), 0.009)]
    )
    claw.hub(p(4.25, 0.02, 3.98), 0.65, cyan)
    finger = Part("Opposing tine", p(4, -0.17, 3.26), claw).animate(
        lambda t, s=s: (O, (5 + 8 * sin(t * 7 + s) + 11 * brace(t) - 26 * fire(t), 0, 0))
    )
    finger.blade(aqua, p(4, -0.39, 3.28), p(4.68, -1.27, 4.95), p(3.29, -0.18, 6.03), 0.45, 0.49, cyan)
    for j in range(3):
        finger.tube(
            silver,
            [
                (p(4.2 - j * 0.19, -0.75 + 0.11 * j, 4.37 + j * 0.46), 0.22),
                (p(4.16 - 0.2 * j, -0.22 + 0.1 * j, 4.49 + j * 0.46), 0.01),
            ],
            6,
            False,
        )
    # A two-link inverse kinematics solution keeps the toes on the moving deck.
    for i in range(4):
        hip = p(1.26 - 0.14 * i, -0.19, 1.09 - i * 1.04)

        def walk(t, i=i, s=s, hip=hip):
            a = xyz(hip) + xyz((chase(t), 2.02 + stride(t), 0))
            phase = (t * 2.5 + 0.5 * (i % 2) + 0.25 * (s + 1)) % 1
            q = phase * 2
            v = 1 - 2 * q if q < 1 else -1 + 2 * ramp(q, 1, 2)
            foot = xyz(
                (
                    chase(t) + s * (4.68 - 0.24 * abs(i - 1)),
                    0.04 + 0.9 * max(0, -sin(phase * tau)),
                    1.43 - i * 1.55 + 1.5 * v,
                )
            )
            d = foot - a
            pole = V((s * 0.44, 0.2 * (i - 1), 1))
            bend = (pole - pole.project(d)).normalized()
            l = 3.12
            along = (2.76**2 - l * l + d.length_squared) / (2 * d.length)
            knee = a + d.normalized() * along + bend * sqrt(max(0.001, 2.76**2 - along**2))
            return a, knee, foot

        for j in range(2):
            leg = Part(("Femur", "Tibia")[j] + f" {s} • {i + 1}")
            l = (2.76, 3.12)[j]
            leg.oval(steel, O, 0.39)
            leg.rod(carbon, O, (0, l * 0.96, 0), 0.19)
            leg.tube(
                blue,
                [((0, l * u, 0), r) for u, r in [(0.09, 0.23), (0.22, 0.42), (0.55, 0.28), (0.84, 0.19)]],
                8,
                False,
            )
            for u in [0.22, 0.29]:
                leg.ring(cyan if u == 0.22 else steel, (0, l * u, 0), 0.406, 0.039, 1)
            if j:
                leg.tube(silver, [((0, l * 0.71, 0), 0.209), ((0, l * 0.9, 0), 0.163), ((0, l, 0), 0.009)])
            obj = leg.obj
            obj.rotation_mode = "QUATERNION"
            prev = None
            for f in range(1, 146):
                pos = walk((f - 1) / 24)
                obj.location = pos[j]
                q = (pos[j + 1] - pos[j]).to_track_quat("Z", "Y")
                if prev and prev.dot(q) < 0:
                    q.negate()
                prev = q.copy()
                obj.rotation_quaternion = q
                for key in ("location", "rotation_quaternion"):
                    obj.keyframe_insert(data_path=key, frame=f)
# Swept, segmented tail with an articulated resonator at the tip.
path = [
    (0, 0.05, -2.62),
    (0, 0.62, -3.85),
    (0, 1.81, -4.73),
    (0, 3.18, -4.46),
    (0, 4.41, -3.37),
    (0, 5.01, -1.97),
    (0, 5.09, -0.46),
    (0, 4.56, 0.86),
]
tail = body
for i, (a, b) in enumerate(zip(path, path[1:])):
    tail = Part("Metasoma " + str(i + 1), a, tail).animate(
        lambda t, i=i: (
            O,
            (1.5 * sin(4 * t - i * 0.44) + 2.69 * fire(t) - 1.2 * brace(t), 2.25 * sin(2 * t - i * 0.3), 0),
        )
    )
    tail.oval(carbon, a, 0.47)
    tail.rod(blue, mix(a, b, 0.12), mix(a, b, 0.84), 0.61)
    tail.rod(cyan, mix(a, b, 0.76), mix(a, b, 0.87), 0.56)
    tail.rod(steel, mix(a, b, 0.87), mix(a, b, 0.96), 0.52)
cannon = Part("Resonator", path[-1], tail)
cannon.oval(blue, (0, 4.56, 1.01), (1.04, 1.04, 1.49))
cannon.hub((0, 4.56, 2.12), 0.96, cyan, silver)
for s in [-1, 1]:
    cannon.blade(
        aqua, (s * 0.75, 4.79, 0.8), (s * 1.31, 4.36, 1.79), (s * 0.82, 3.85, 2.83), 0.23, 0.26, cyan
    )
for i in range(4):

    def wave(t, i=i):
        dt = t - 3.23 - 0.13 * i
        return ((0, -dt * 1.35, dt * 16), O, 0.002 + (1 + dt * 4) * pulse(dt, 0.065, 0.63, 0.091))

    ring = Part("Compression front", (0, 4.56, 2.56), cannon, fx).animate(wave)
    ring.ring(cyan, (0, 4.56, 2.56), 1, 0.022)
    ring.ring(white, (0, 4.56, 2.56), 0.944, 0.008)
charge = Part("Transducer", (0, 4.56, 2.62), cannon, fx).animate(
    lambda t: (O, O, 0.01 + 0.63 * pulse(t, 3.24, 3.75, 0.34))
)
charge.oval(white, (0, 4.56, 2.62), 1)

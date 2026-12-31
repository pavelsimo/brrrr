"""Mirage's entrance. Run from the repo root with Blender 5.3."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "opening"))
from stage import (
    O,
    U,
    amber,
    arc,
    art,
    azure,
    b,
    ball,
    box,
    brass,
    buddy,
    carbon,
    change,
    cos,
    disc,
    group,
    hero,
    ice,
    key,
    light,
    material,
    obj,
    pi,
    pose,
    red,
    rng,
    s,
    shot,
    sin,
    steel,
    sun,
    tau,
)

s.name = "Ada   /   The last signal"
s.world.color = (0.004, 0.006, 0.029)
s.view_settings.exposure = -1.23
glow = s.compositing_node_group.nodes["Glare"].inputs
glow["Threshold"].default_value = 0.68
glow["Strength"].default_value = 0.96
glow["Size"].default_value = 0.8
s.render.motion_blur_shutter = 0.31
s.frame_start, s.frame_end = 1, 300
s.render.filepath = "//../../test-results/vault/frames/####"

# Reuse the actual rotary lock and cell layout. Separate its lamps from the
# vertex paint so the two races and the prisoners can answer independently.
room = group("01   /   Dead reflection")
with b.data.libraries.load(str(art / "Mirage.blend")) as (src, dst):
    dst.objects = [
        name
        for name in src.objects
        if name.split(".")[0] in ("Vault", "Inner", "Outer", "Cell", "Bars")
        or name.startswith("ada")
    ]
for part in dst.objects:
    room.objects.link(part)
    part.animation_data_clear()

ruby = material("Lock", red, 1)
rim = material("Perimeter", (1, 0.055, 0.121), 0.7)
bars = material("Containment", red, 3.8)
warm = material("Status", (1, 0.16, 0.06), 2)
for name in ["Vault", "Inner", "Outer", "Cell", "Bars"]:
    mesh = O[name].data
    mesh.materials.clear()
    for m in [carbon, steel, brass, bars if name in ("Bars", "Cell") else ruby, rim]:
        mesh.materials.append(m)
    ink = mesh.color_attributes["Color"].data
    for face in mesh.polygons:
        r, g, blue, _ = ink[face.loop_start].color
        if r > 0.9:
            face.material_index = 4 if g > 0.01 else 3
        elif r > 0.1:
            face.material_index = 2
        elif blue > 0.01:
            face.material_index = 1
for t, strength in [
    (0, 0.05),
    (6.82, 0.05),
    (7.21, 5),
    (7.65, 1.1),
    (8.58, 3.1),
    (9.17, 1.4),
    (12.5, 2),
]:
    change(ruby, t, strength)
    change(rim, t, strength * 1.65)
for t, strength in [
    (0, 2.7),
    (2.65, 3),
    (3.4, 1.3),
    (4.42, 1.5),
    (4.78, 0.07),
    (7.62, 0.1),
    (8.39, 5),
    (9.2, 1.85),
]:
    change(bars, t, strength)
for name, speed in [("Inner", 1.0), ("Outer", -0.65)]:
    for t, angle in [
        (0, 0),
        (6.72, 0.13),
        (7.47, 1.23),
        (8.2, 1.4),
        (9.3, 2.7),
        (12.6, 3.55),
    ]:
        pose(O[name], t, r=(0, speed * angle, 0))

# A polished disk catches the reflection of the lock and the passing wave.
deck = material("Obsidian", (0.024, 0.025, 0.059), 0.14, 0.68, 0.23)
disc(deck, (0, 0, -0.25), (19, 19, 0.5))
for radius in (4.6, 9.7, 11.6, 12, 14.2, 18):
    arc(brass, (0, 0, 0), radius, 0.054)
    arc(rim, (0, 0, 0), radius + 0.1, 0.019)
for i in range(-6, 7):
    for axis in (0, pi / 2):
        box(
            steel,
            (i * 2.7 * cos(axis), i * 2.7 * sin(axis), 0),
            (0.025, 32, 0.01),
            rot=(0, 0, axis),
        )
for side in [-1, 1]:
    for x, w, m in [(3.94, 0.21, brass), (4.14, 0.062, ruby), (4.28, 0.032, rim)]:
        box(m, (side * x, 0, 0), (w, 33, 0.024))
    for j in range(63):
        box(
            warm if j % 4 == 0 else steel,
            (side * 3.64, j * 0.5 - 16, 0),
            (0.18, 0.25, 0.018),
        )
# The lift shaft behind the two pilots.
for i in range(-12, 13):
    p = (i * 1.48, -19 - abs(i) * 0.27, 4)
    box(steel, p, (1.38, 2, 24), bevel=0.075)
    box(carbon, (p[0], p[1] + 1, 4), (1.19, 0.2, 22))
    box(azure if i % 4 == 2 else warm, (p[0] - 0.56, p[1] + 1.13, 4), (0.024, 0.12, 22))
    for j in range(9):
        box(brass, (p[0], p[1] + 1.14, j * 1.6), (0.97, 0.12, 0.29))
        box(
            rng.choice([warm, steel, azure]),
            (p[0] + 0.34, p[1] + 1.22, j * 1.6),
            (0.16, 0.09, 0.059),
        )

group("02   /   Send a ping")
for part in buddy.children:
    if part.name.startswith("Pearl"):
        part.data = part.data.copy()
        part.data.materials[0] = material(
            "08 • blue enamel", (0.03, 0.41, 0.88), 0.12, 0.36
        )
for pilot, side in [(hero, -1), (buddy, 1)]:
    k = 1 if pilot == hero else 1.18
    for t, x, y, z, tilt, turn in [
        (0, 1.6, -8.7, 0.84, 0.23, -0.25),
        (0.56, 1.27, -8, 1.58, 0.03, 0.05),
        (1.11, 1.13, -7.91, 1.34, -0.1, 0.42),
        (1.6, 1.11, -7.76, 1.4, -0.12, 0.12),
        (2.21, 1.09, -7.69, 1.56, -0.27, -0.09),
        (4.8, 1.25, -7.6, 1.44, -0.2, 0.16),
        (6.8, 1.34, -7.5, 1.27, -0.13, 0.21),
        (7.65, 1.47, -7.47, 1.51, -0.29, 0.17),
        (8.49, 1.81, -7.9, 1.19, -0.34, -0.12),
        (9.7, 1.6, -7.97, 1.64, -0.18, 0.18),
    ]:
        pose(
            pilot,
            t + (0.14 if side == 1 else 0),
            (side * x, y - (0.4 if side == 1 else 0), z + (0.22 if side == 1 else 0)),
            (tilt, side * 0.12 * sin(5 * t), pi + side * turn),
            k,
        )
for p, col, power in [
    ((-3, -4, 5), (1, 0.73, 0.44), 610),
    ((3, -5, 2.1), ice, 390),
    ((0, -11, 5), (0.32, 0.51, 1), 1000),
]:
    d = light(p, col, power, 3.8, (0, -8, 1))
    for t, energy in [
        (0, power),
        (2.33, power),
        (4, 0.11 * power),
        (8.25, 0.19 * power),
    ]:
        key(d, "energy", t, energy)
ping = obj("07   /   Locator")
ball(amber, (0, 0, 0), 0.088, ping)
arc(amber, (0, 0, 0), 0.25, 0.016, ping, vertical=True)
beacon = light((0, 0, 0), sun, 0, 0.32, parent=ping)
for t, p, k, energy in [
    (1.15, (-1, -7, 1.4), 0, 0),
    (1.46, (-0.4, -6.8, 1.45), 0.84, 13),
    (1.79, (0, -6.73, 1.62), 0.62, 9),
    (2.22, (0, -3.3, 2.1), 1.28, 81),
    (2.48, (-9.02, 8.48, 5.48), 0.85, 40),
    (2.81, (-10.13, 10.36, 5.65), 0, 0),
]:
    pose(ping, t, p, (0, t * 4, 0), k)
    key(beacon, "energy", t, energy)
for i in range(2):
    wave = arc(amber, (0, -6.8, 1.56), 1, 0.009, vertical=True)
    pose(wave, 1.81 + i * 0.095, k=0)
    pose(wave, 2.43 + i * 0.095, k=4.2)
    key(wave.data, "bevel_depth", 2.27, 0.009)
    key(wave.data, "bevel_depth", 2.45, 0)

group("03   /   Twenty-eight answers")
# Rebuild the prisoners with the opening film's higher detail Threads.
# Each signal runs diagonally outwards from the first receiver.
for cell in [p for p in room.objects if p.name.startswith("Cell")]:
    x, y, z = cell.location
    side = 1 if x > 0 else -1
    t = 2.76 + abs(z - 5.65) * 0.064 + (abs(x) - 10.57) * 0.125
    bot = obj("Receiver", p=(x, y, z))
    eyes = material("Reply", ice, 0)
    for part in buddy.children:
        cp = part.copy()
        cp.parent = bot
        bot.users_collection[0].objects.link(cp)
        if cp.name.startswith("Pearl"):
            cp.data = cp.data.copy()
            cp.data.materials[0] = b.data.materials["Porcelain"]
        if cp.name.startswith(("LED", "Hover", "Signal", "Band")):
            cp.data = cp.data.copy()
            cp.data.materials[0] = eyes
        if cp.name.startswith("LED"):
            for at, h in [
                (t - 0.1, 0.08),
                (t + 0.12, 1),
                (4.57, 1),
                (4.74, 0.13),
                (8.33, 0.13),
                (8.55, 1),
            ]:
                pose(cp, at, k=(1, 1, h))
    for at, h in [
        (t - 0.05, 0.03),
        (t + 0.06, 13),
        (t + 0.42, 5),
        (4.55, 4),
        (4.69, 0),
        (8.2, 0),
        (8.71, 3),
    ]:
        change(eyes, at, h)
    for at, dz, pitch, roll, turn in [
        (t - 0.25, -0.2, 0.36, -0.08, 0),
        (t + 0.21, 0.15, -0.12, 0.09, 0.06),
        (t + 0.6, 0.04, 0.02, -0.05, 0.26),
        (4.55, 0.16, -0.06, 0, 0.21),
        (4.91, -0.21, 0.43, -0.15, -0.09),
        (8.9, 0, 0.1, 0, 0.04),
    ]:
        pose(bot, at, (x, y, z + dz), (pitch, side * roll, -side * (0.32 + turn)), 1.46)
    pulse = arc(eyes, (x - 0.37 * side, y - 1.11, z), 1, 0.012, vertical=True)
    pulse.rotation_euler.z = -side * 0.32
    pose(pulse, t, k=0)
    pose(pulse, t + 0.46, k=1.27)
    key(pulse.data, "bevel_depth", t + 0.12, 0.018)
    key(pulse.data, "bevel_depth", t + 0.46, 0)
for side in (-1, 1):
    for p, col, power in [
        ((side * 9, 5, 9), ice, 970),
        ((side * 15, 11, 9), red, 1780),
    ]:
        d = light(p, col, power, 5, (side * 11, 10, 5.8))
        for t, k in [
            (0, 0.4),
            (2.65, 0.52),
            (3.48, 1),
            (4.55, 1),
            (4.78, 0.01),
            (7.81, 0.02),
            (8.51, 0.83),
        ]:
            key(d, "energy", t, power * k)

group("04   /   The Warden")
boss, head = O["ada"], O["adaHead"]
for t, y, z, pitch, bank, turn in [
    (0, 10.4, 5.1, 0.6, 0.07, -0.24),
    (4.72, 10.4, 5.1, 0.32, 0.05, -0.24),
    (5.54, 10.31, 5.37, 0.15, 0.02, -0.15),
    (5.83, 10.19, 5.52, 0, 0, -0.09),
    (6.84, 10.25, 5.66, 0.05, -0.015, 0.06),
    (7.55, 9.78, 6.45, 0.21, 0.1, 0.12),
    (8.08, 9.65, 7, 0.07, 0.04, -0.01),
    (8.44, 8.35, 5.69, 0.38, 0, 0),
    (9.18, 8.42, 6.16, 0.29, -0.062, -0.08),
    (9.96, 8.22, 5.79, 0.24, 0.051, -0.39),
    (10.62, 7.53, 5.47, 0.11, 0.063, -0.19),
    (11.89, 7.18, 5.15, 0.2, 0, -0.03),
    (12.52, 6.5, 4.87, 0.3, -0.07, 0.12),
]:
    pose(boss, t, (0, y, z), k=1.28)
    pose(head, t, r=(pitch, bank, turn))
for side, wing in [(-1, O["adaLeft"]), (1, O["adaRight"])]:
    for t, x, y, z, pitch, bank, turn in [
        (0, 1.42, 1, -0.6, 0.31, 0.97, 1.13),
        (6.85, 1.47, 1.13, -0.38, 0.17, 0.95, 1.15),
        (7.59, 1.62, 0.89, 0, 0.27, 0.46, 0.78),
        (8.06, 2.1, 0.61, 0.58, 0.05, -0.43, 0.62),
        (8.43, 3.04, 0.27, 0.49, -0.29, -0.34, -0.16),
        (8.87, 2.54, 0.36, 0.18, 0.16, 0.01, 0.04),
        (9.88, 2.12, 0.27, -0.21, 0.22, 0.28, 0.13),
        (10.6, 2.44, 0.6, 0.18, -0.17, -0.14, 0.06),
        (11.83, 2.27, 0.32, 0.11, 0.12, 0.03, -0.09),
        (12.55, 2.61, -0.87, -0.35, 0.28, 0.29, -0.48),
    ]:
        pose(wing, t, (side * x, y, z), (pitch, side * bank, side * turn))
gaze = material("Bloodstone • eyes", (0.057, 0.001, 0.003), 0)
for part in head.children:
    if "Prism eye" in part.name:
        part.data.materials[0] = gaze
    if "Pupil" in part.name or "Gleam" in part.name:
        for t, x, z in [
            (4.8, -0.16, 0.02),
            (5.45, -0.15, 0.03),
            (5.66, 0.04, -0.065),
            (6.52, 0, 0),
            (8.38, 0, -0.11),
            (11.5, 0, 0),
        ]:
            pose(part, t, (x, 0, z))
for t, k in [
    (0, 0),
    (5.51, 0),
    (5.71, 5.6),
    (6.22, 1.66),
    (7.4, 1.4),
    (8.41, 4.1),
    (9.08, 1.65),
    (11.72, 1.84),
    (12.47, 4.3),
]:
    change(gaze, t, k, red)
    change(b.data.materials["Hot pixel"], t, k * 1.6)
for t, k in [
    (0, 0),
    (6.54, 0),
    (7.3, 1),
    (8.39, 7),
    (9.21, 2.34),
    (11.78, 1.98),
    (12.41, 5),
]:
    change(b.data.materials["ada glow"], t, k)
    change(b.data.materials["Crown glow"], t, k * 1.36)

for p, col, power in [
    ((-6, 1, 12), (1, 0.54, 0.38), 1590),
    ((6, 1, 6), (0.21, 0.15, 1), 1180),
    ((7, 10, 9), ice, 3250),
    ((-4, 12, 8), red, 3800),
    ((0, 0, 3.1), (0.64, 0.06, 0.17), 260),
]:
    d = light(p, col, power, 5, (0, 8, 6))
    for t, front, back in [
        (0, 0, 0),
        (4.79, 0, 0),
        (5.47, 0.054, 0.03),
        (5.79, 0.12, 0.43),
        (6.73, 0.21, 0.28),
        (6.91, 0.014, 0.37),
        (7.92, 0.06, 0.97),
        (8.42, 1.15, 1.41),
        (8.95, 0.82, 0.8),
        (10.58, 0.64, 0.94),
        (12.54, 1.13, 1.05),
    ]:
        key(d, "energy", t, power * (back if p[1] > 5 else front))

group("05   /   The lock turns")
# A second, offset ring catches the silhouette. The broken arcs race
# in opposite directions and discharge into a wave across the deck.
plasma = material("Filament", (1, 0.081, 0.15), 6)
for i, r in enumerate([4.58, 4.86, 6.32]):
    rotor = obj("Latch", p=(0, 12.95 + i * 0.16, 6.62))
    for j in range(12):
        arc(
            plasma if i != 1 else ruby,
            (0, 0, 0),
            r,
            0.036 if i else 0.063,
            rotor,
            j * pi / 6,
            0.47,
            True,
        )
    if i == 2:
        for j in range(96):
            a = tau * j / 96
            box(
                rim if j % 4 else plasma,
                (r * cos(a), 0, r * sin(a)),
                (0.42 if j % 4 else 0.88, 0.08, 0.053),
                rotor,
                rot=(0, -a, 0),
            )
    for t, k, angle in [
        (6.85, 0, 0),
        (7.7, 1.17, 1.3),
        (8.03, 0.87, 1.86),
        (8.57, 1.24, 2.81),
        (9.35, 1.08, 3.16),
        (12.5, 1.15, 4.44),
    ]:
        pose(rotor, t + i * 0.08, r=(0, (-1) ** i * angle, 0), k=k)
for i in range(3):
    wave = arc(plasma if i == 0 else ruby, (0, 6, 0.26 + 0.12 * i), 1, 0.008)
    for t, k in [(8.29, 0), (8.67, 7.8), (9.34, 25), (9.82, 44)]:
        pose(wave, t + i * 0.09, k=k)
for i in range(480):
    x, y, z = U(-17, 17), U(-6, 15), U(0, 14)
    fleck = box(rng.choice([amber, plasma, rim, azure]), (x, y, z), (1, 1, 1))
    w = U(0.006, 0.026)
    pose(fleck, 0, (x, y, z - 2), (x, y, z), w * 0.51)
    pose(fleck, 8.26, (x, y, z), (y, z, x), w)
    pose(fleck, 9.35, (x * 1.37, y - 6, z * 1.26), (z, x, y), w * 1.35)
    pose(fleck, 12.64, (x * 1.46, y - 7, z * 1.26 + 1.25), (x, y, z), w * 0.79)

group("06   /   Cameras")
s.camera = shot(
    "07   /   Is anyone there?",
    35,
    [
        (0, (-2.23, -0.78, 0.59), (0, -8, 1.04), 0.081),
        (1.2, (-0.52, -2.81, 1.64), (-0.06, -7.72, 1.35), 0.019),
        (2.25, (0.26, -3.3, 2.09), (0, -7.21, 1.57), -0.052),
    ],
    2.8,
)
shot(
    "08   /   Every channel",
    34,
    [
        (2.25, (-9.68, 7.72, 5.08), (-10.58, 11.02, 5.58), -0.073),
        (2.9, (-9.15, 7.35, 5.83), (-10.57, 11.17, 5.69), 0.02),
        (3.74, (-7.12, 3, 7.33), (-12.96, 9.61, 6.52), 0.13),
        (4.84, (-5.96, -9.6, 8.92), (-13.95, 9.62, 6.83), 0.09),
    ],
    2.4,
)
shot(
    "Mirage   /   I heard you",
    51,
    [
        (4.833, (-2.39, 4.52, 4.37), (-1.47, 7.82, 4.49), 0.14),
        (5.56, (-1.72, 3.79, 5.14), (-0.68, 7.86, 5.03), 0.07),
        (5.83, (-1.04, 2.57, 5.47), (-0.18, 7.68, 5.37), 0.039),
        (6.834, (0.73, 1.03, 5.12), (0.12, 7.68, 5.48), -0.046),
    ],
    2.1,
)
shot(
    "Lockdown",
    26,
    [
        (6.833, (0, -13.91, 0.56), (0, 6, 3.98), 0),
        (7.89, (-0.15, -11.98, 0.98), (0, 8.71, 5.38), 0.018),
        (8.43, (0, -11.15, 1.93), (0, 8.35, 5.63), 0),
        (8.79, (0.13, -11.6, 2.34), (0, 8.19, 5.75), -0.025),
        (9.83, (0.3, -8.89, 2.52), (0, 8.11, 6.24), 0.013),
    ],
    4,
)
shot(
    "Mirage   /   Warden of Ada",
    32,
    [
        (9.833, (-7.81, -3.76, 3.36), (-1.52, 6.19, 5.93), 0.16),
        (10.71, (-3.85, -5.64, 4.51), (-3.38, 6.77, 5.27), 0.055),
        (11.83, (-1.35, -5.43, 4.18), (-2.96, 6.6, 4.96), 0.003),
        (12.28, (-0.87, -5.07, 4.32), (-2.39, 6.17, 4.78), -0.012),
        (12.55, (-0.72, -1.34, 4.58), (0.25, 4.51, 4.41), -0.07),
    ],
    1.5,
)
# Keep the cut watchable in Blender's solid viewport without a Cycles render.
for m in b.data.materials:
    if m.node_tree and (shader := m.node_tree.nodes.get("Principled BSDF")):
        m.diffuse_color = shader.inputs["Base Color"].default_value
gaze.diffuse_color = (*red, 1)
for area in b.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.region_3d.view_perspective = "CAMERA"
        view.overlay.show_overlays = False
        view.shading.color_type = "MATERIAL"

mix = art.parent / "test-results/vault/mix.wav"
if mix.is_file():
    track = s.sequence_editor_create().strips.new_sound(
        "The Last Signal", str(mix), 1, 1
    )
    track.sound.pack()
    s.sync_mode = "AUDIO_SYNC"
    s.render.use_sequencer = False
s.frame_set(1)
b.context.preferences.filepaths.save_version = 0
b.ops.wm.save_as_mainfile(filepath=str(art / "vault/Arrival.blend"), compress=True)

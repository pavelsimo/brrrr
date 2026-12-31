"""Dress the commuter route with Tesla's Copper Works kit for the trailer."""

from math import sin
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[3]
district = next(c for c in bpy.data.collections if "Silicon sunrise" in c.name)
# Keep the existing dawn, lighting, expressway and commuter animation.
for ob in district.objects:
    if ob.type == "MESH" and ob.active_material.name not in ("Dawn", "Apricot"):
        ob.hide_render = True

with bpy.data.libraries.load(str(root / "art/Copper.blend")) as (src, dst):
    dst.objects = ["HeatSink", "Capacitor", "Relay"]
parts = dict(zip(("HeatSink", "Capacitor", "Relay"), (ob.data for ob in dst.objects)))
paint = parts["HeatSink"].materials[0].node_tree
shader = paint.nodes.get("Principled BSDF")
paint.links.new(shader.inputs["Base Color"].links[0].from_socket, shader.inputs["Emission Color"])
shader.inputs["Roughness"].default_value = 0.34
glow = shader.inputs["Emission Strength"]
for t, strength in [(0, 0.29), (17.95, 0.29), (18.05, 0.01), (18.2, 0.18), (18.44, 0.005)]:
    glow.default_value = strength
    glow.keyframe_insert(data_path="default_value", frame=1 + round(t * 24))


def station(kind, x, y, height, width, yaw):
    ob = bpy.data.objects.new(kind, parts[kind])
    district.objects.link(ob)
    ob.location = (x, y, -13)
    ob.rotation_euler.z = yaw
    ob.scale = (width, width, height)


# Use staggered banks to leave a strip of sky between the moving threads.
for side in (-1, 1):
    for row in range(3):
        for i in range(-1, 10):
            y = i * 10 + 3 * side + row * 4
            x = side * (11.4 + row * 10.5 + 0.68 * sin(i * 1.6))
            wave = sin(1.7 * i + side + row * 3)
            phase = (i + side + 3 * row) % 6
            yaw = -side * (0.67 + 0.27 * wave)
            if phase in (0, 3):
                station("HeatSink", x, y, 0.62 + 0.14 * row + 0.1 * wave, 0.69, yaw)
            elif phase in (1, 4):
                station("Capacitor", x, y, 0.88 + 0.24 * row + 0.19 * wave, 0.79, 0)
                station("Capacitor", x - side * 0.8, y + 4.7, 0.68 + row * 0.15, 0.49, 0)
            elif phase == 2 or row > 0:
                station("Relay", x, y, 0.69 + 0.2 * row + 0.13 * wave, 0.68, yaw)
for i in range(-5, 6):
    if i == 0:
        continue
    station("HeatSink" if i % 2 else "Relay", i * 10, 112, 0.72 + 0.19 * sin(i * 4), 0.9, 0.2)

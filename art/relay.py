"""Build the cut sapphire and its segmented induction collar.

blender --background --factory-startup --python-exit-code 1 --python art/relay.py
"""
from math import cos, sin, tau
from pathlib import Path
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
verts, faces, colors = [], [], []


def face(indices, rgb):
    faces.append(indices)
    colors.append(tuple(int(rgb[k:k + 2], 16) / 255 for k in (0, 2, 4)) + (1,))


def point(r, a, z):
    verts.append((r * cos(a), r * sin(a), z))
    return len(verts) - 1


def jewel(rings, shades, n=8):
    rows = [[point(radius, tau * (k + turn) / n, z) for k in range(n)]
            for z, radius, turn in rings]
    face(rows[0][::-1], shades[0][0])
    for i, (low, high) in enumerate(zip(rows, rows[1:])):
        palette = shades[i]
        for j in range(n):
            a, b = low[j - 1], low[j]
            c, d = high[j], high[j - 1]
            face((a, b, d), palette[j % len(palette)])
            face((b, c, d), palette[(j + 1) % len(palette)])
    face(rows[-1], 'ecffff')


deep = ['2249cf', '142775', '345aee', '17beff']
sea = ['139aff', '2448bb', '7affff', '1267d8']
ice = ['caffff', '6eeeff', '28cfff', 'ebffff']
jewel([(-1.26, .07, 0), (-.46, .67, .5), (-.05, .83, 0),
       (.46, .73, .5), (.89, .41, 0), (1.19, .13, .5)],
      [sea, deep, sea, ice, sea])

# Six beveled gold housings. Open gaps reveal the refracting girdle.
for j in range(6):
    profile = [(.89, -.075), (1.04, -.075), (1.09, -.04),
               (1.09, .04), (1.04, .075), (.89, .075)]
    rows = []
    for k in range(9):
        a = tau * (j + .08 + .105 * k) / 6
        row = [point(r, a, z + .22 * cos(a)) for r, z in profile]
        if rows:
            for i, color in enumerate(['74402b', 'ef9633', 'ffe590',
                                       'ffac33', 'fff3b8', 'a55828']):
                face((rows[-1][i - 1], row[i - 1], row[i], rows[-1][i]), color)
        rows.append(row)
    face(rows[0], 'ef9633')
    face(rows[-1][::-1], 'ef9633')

mesh = bpy.data.meshes.new('Sapphire')
mesh.from_pydata(verts, [], faces)
paint = mesh.color_attributes.new(name='Spectrum', type='BYTE_COLOR', domain='CORNER')
for polygon, rgba in zip(mesh.polygons, colors):
    for i in polygon.loop_indices:
        paint.data[i].color_srgb = rgba
obj = bpy.data.objects.new('Relay', mesh)
bpy.context.scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
out = Path(__file__).resolve().parents[1] / 'public' / 'relay.glb'
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_materials='NONE',
                          export_vertex_color='ACTIVE', export_normals=True)

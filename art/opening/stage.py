"""Shared miniature set, optics and animation tools for the opening film."""

import random
from math import cos, pi, sin, tau
from pathlib import Path

import bmesh
import bpy as b
from mathutils import Quaternion, Vector

art = Path(__file__).resolve().parents[1]
b.ops.wm.open_mainfile(filepath=str(art / "Overdrive.blend"))
s = b.context.scene
s.frame_set(112)
s.animation_data_clear()
s.timeline_markers.clear()
s.render.fps = 24
s.render.frame_map_old = s.render.frame_map_new = 100
s.render.motion_blur_shutter = 0.39
s.render.image_settings.file_format = "JPEG"
s.render.image_settings.quality = 98
s.render.use_persistent_data = True
s.cycles.samples = 8
s.cycles.max_bounces = 4
s.cycles.diffuse_bounces = 1
s.cycles.glossy_bounces = 3
s.cycles.sample_clamp_indirect = 4
s.cycles.use_denoising = True
s.cycles.use_adaptive_sampling = False
s.view_settings.exposure = -0.87
s.world = b.data.worlds.new("Twilight")
s.world.color = (0.035, 0.059, 0.14)
O = b.data.objects
hero = O["07   /   Main thread"]
buddy = O["Lane   /   01"]
keep = {hero, buddy} | {
    o
    for o in s.objects
    if o.parent in (hero, buddy)
    and o.type in ("MESH", "FONT")
    and not o.name.startswith("Accelerating")
}
b.data.batch_remove(ids=[o for o in s.objects if o not in keep])
for o in keep:
    o.animation_data_clear()
    o.hide_render = False
    o.rotation_mode = "XYZ"
    o.scale = (1, 1, 1)
for m in b.data.materials:
    if m.node_tree:
        m.node_tree.animation_data_clear()
rng = random.Random(78)
U = rng.uniform


def group(name):
    global layer
    layer = b.data.collections.new(name)
    s.collection.children.link(layer)
    return layer


def obj(name, data=None, p=(0, 0, 0), parent=None):
    o = O.new(name, data)
    layer.objects.link(o)
    o.parent = parent
    o.location = p
    return o


def key(o, path, t, value):
    setattr(o, path, value)
    o.keyframe_insert(data_path=path, frame=1 + round(t * 24))


def pose(o, t, p=None, r=None, k=None):
    if p is not None:
        key(o, "location", t, p)
    if r is not None:
        key(o, "rotation_euler", t, r)
    if k is not None:
        key(o, "scale", t, (k,) * 3 if isinstance(k, (float, int)) else k)


def shot(name, lens, keys, stop=2.8):
    d = b.data.cameras.new(name)
    c = obj(name, d)
    d.lens = lens
    d.clip_end = 1600
    d.dof.use_dof = True
    d.dof.aperture_fstop = stop
    s.timeline_markers.new(name, frame=round(24 * keys[0][0]) + 1).camera = c
    c.rotation_mode = "QUATERNION"
    for t, p, target, roll in keys:
        v = Vector(target) - Vector(p)
        q = v.to_track_quat("-Z", "Y")
        q = q @ Quaternion((0, 0, 1), roll)
        if c.rotation_quaternion.dot(q) < 0:
            q.negate()
        pose(c, t, p)
        key(c, "rotation_quaternion", t, q)
        key(d.dof, "focus_distance", t, v.length)
    return c


def material(name, col, strength=0, metal=0.5, rough=0.27):
    m = b.data.materials.new(name)
    m.use_nodes = True
    ins = m.node_tree.nodes["Principled BSDF"].inputs
    for field, val in [
        ("Base Color", (*col, 1)),
        ("Emission Color", (*col, 1)),
        ("Emission Strength", strength),
        ("Metallic", metal),
        ("Roughness", rough),
    ]:
        ins[field].default_value = val
    return m


def change(m, t, strength, col=None):
    ins = m.node_tree.nodes["Principled BSDF"].inputs
    key(ins["Emission Strength"], "default_value", t, strength)
    if col:
        key(ins["Emission Color"], "default_value", t, (*col, 1))


def light(p, col, power, width, target=None, parent=None):
    d = b.data.lights.new("Softbox", "AREA" if target else "POINT")
    d.color = col
    d.energy = power
    o = obj("Light", d, p, parent)
    if target:
        d.shape = "DISK"
        d.size = width
        o.rotation_euler = (
            (Vector(target) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
        )
    else:
        d.shadow_soft_size = width
    return d


models = {}


def solid(style, m, p, dim, root=None, bevel=0, rot=None):
    cache = (style, m, dim if bevel else None, bevel)
    if cache not in models:
        bm = bmesh.new()
        if style == "Block":
            bmesh.ops.create_cube(bm, size=1)
        elif style == "Disc":
            bmesh.ops.create_cone(
                bm, cap_ends=True, segments=96, radius1=1, radius2=1, depth=1
            )
        else:
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
        if bevel:
            bmesh.ops.scale(bm, vec=dim, verts=bm.verts)
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=bevel,
                segments=3,
                affect="EDGES",
                clamp_overlap=True,
            )
        mesh = b.data.meshes.new(style)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(m)
        models[cache] = mesh
    o = obj(m.name, models[cache], p, root)
    if not bevel:
        o.scale = dim
    if rot:
        o.rotation_euler = rot
    return o


def box(*args, **kw):
    return solid("Block", *args, **kw)


def disc(*args, **kw):
    return solid("Disc", *args, **kw)


def ball(m, p, r, parent=None):
    return solid("Sphere", m, p, (r,) * 3, parent)


def arc(m, p, r, w, parent=None, start=0, span=tau, vertical=False):
    data = b.data.curves.new("Bus", "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = w
    data.bevel_resolution = 2
    data.materials.append(m)
    path = data.splines.new("POLY")
    n = max(6, round(span * 24))
    path.points.add(n)
    for i, pt in enumerate(path.points):
        a = start + i * span / n
        pt.co = (cos(a) * r, sin(a) * r, 0, 1)
    o = obj("Orbit", data, p, parent)
    if vertical:
        o.rotation_euler.x = pi / 2
    return o


def save(name, end):
    s.frame_end = round(end * 24)
    s.render.filepath = "//../../test-results/opening/" + name + "/####"
    s.frame_set(1)
    b.ops.wm.save_as_mainfile(
        filepath=str(art / "opening" / (name + ".blend")), compress=True
    )


ice = (0.018, 0.66, 1)
sun = (1, 0.32, 0.034)
red = (1, 0.002, 0.058)
plum = (0.43, 0.018, 1)
carbon = material("Carbon", (0.012, 0.024, 0.062), 0.1, 0.66)
steel = material("Nickel", (0.092, 0.16, 0.28), 0.13, 0.77)
brass = material("Copper", (0.66, 0.21, 0.062), 0.085, 0.84)
azure = material("Light rail", ice, 4)
amber = material("Beacon", sun, 6)
snow = material("Daylight", (0.6, 0.9, 1), 4)
pink = material("Signal", red, 6)


def nebula(x, left, right):
    # Backlit dust beyond the wafer. Restrict its light to the camera.
    mist = material("Nebula", (0.01, 0.02, 0.08), 0.67)
    nt = mist.node_tree
    tex = nt.nodes.new("ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = 5
    tex.inputs["Detail"].default_value = 7
    tex.inputs["Roughness"].default_value = 0.69
    haze = nt.nodes.new("ShaderNodeValToRGB")
    haze.color_ramp.elements[0].position = 0.39
    haze.color_ramp.elements[0].color = (0.001, 0.002, 0.013, 1)
    haze.color_ramp.elements[1].position = 0.75
    haze.color_ramp.elements[1].color = (0.29, 0.044, 0.48, 1)
    haze.color_ramp.elements.new(0.57).color = (0.014, 0.042, 0.19, 1)
    nt.links.new(tex.outputs["Fac"], haze.inputs[0])
    nt.links.new(haze.outputs[0], nt.nodes["Principled BSDF"].inputs["Emission Color"])
    dome = ball(mist, (x, 0, 0), 155)
    dome.visible_shadow = False
    dome.visible_diffuse = False
    dome.visible_glossy = False
    for i in range(1250):
        ball(
            rng.choice([snow, azure, pink]),
            (U(left, right), U(35, 68), U(-31, 57)),
            U(0.014, 0.084),
        )

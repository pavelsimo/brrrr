"""Blender 5.3 concept shots. Run blender -b -t 12 --factory-startup --python-exit-code 1 -P art/pursuers/build.py -- Railjaw
Use -a after reopening the saved scene to render the full clip.
"""

import bpy, bmesh, sys, random
from math import sin, cos, pi, tau, exp, radians, sqrt
from mathutils import Vector as V
from pathlib import Path

name = sys.argv[-1]
if name not in ("Railjaw", "Pulseclaw", "Nullkraken", "Prismfang"):
    raise SystemExit("Specify Railjaw, Pulseclaw, Nullkraken or Prismfang after --")
folder = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = name + " • Pursuit"
sc.render.fps = 24
sc.frame_end = 144
sc.render.engine = "CYCLES"
sc.cycles.samples = 12
sc.cycles.max_bounces = 3
sc.cycles.diffuse_bounces = 1
sc.cycles.glossy_bounces = 2
sc.cycles.use_denoising = True
sc.cycles.sample_clamp_indirect = 4
sc.render.use_persistent_data = True
sc.render.resolution_x = 1600
sc.render.resolution_y = 900
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.compression = 12
sc.render.filepath = "//../../output/pursuers/" + name + "/"
sc.world = bpy.data.worlds.new("Nightfall")
sc.world.color = (0.073, 0.103, 0.19)
sc.view_settings.look = "AgX - Medium High Contrast"
random.seed(402)


def collection(n):
    c = bpy.data.collections.new(n)
    sc.collection.children.link(c)
    return c


actor, fx, stage = [collection(n) for n in (name, "Discharge", "Test track")]


def mat(n, hex, metal=0.38, rough=0.27, glow=0):
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    c = tuple((int(hex[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)
    m.diffuse_color = c
    shader = m.node_tree.nodes.get("Principled BSDF").inputs
    for k, v in [
        ("Base Color", c),
        ("Metallic", metal),
        ("Roughness", rough),
        ("Emission Color", c),
        ("Emission Strength", glow),
    ]:
        shader[k].default_value = v
    if glow:
        m.cycles.emission_sampling = "NONE"
    return m


carbon = mat("Carbon", "101427", 0.45, 0.31)
ink = mat("Polarized glass", "06091b", 0.48, 0.16)
steel = mat("Gunmetal", "415576", 0.74)
silver = mat("Brushed alloy", "abc4d8", 0.72)
ivory = mat("Porcelain", "fff4dc", 0.26)
gold = mat("Electrum", "ffac32", 0.62, 0.23)
white = mat("Arc", "fff8dd", 0.06, 0.22, 6)
cyan = mat("Ion", "0cefff", 0.1, 0.22, 3.8)
hot = mat("Furnace", "ff4907", 0.1, 0.23, 4)
sun = mat("Solar", "ffab0c", 0.12, 0.2, 4.2)
violet = mat("Flux", "953aff", 0.08, 0.24, 4)
rose = mat("Plasma", "ff127e", 0.08, 0.23, 4.3)


# Design space is front elevation (horizontal, up, towards camera).
def xyz(p):
    return V((p[0], -p[2], p[1]))


def mix(a, b, u):
    return V(a).lerp(V(b), u)


def bump(t, c, w):
    return exp(-(((t - c) / w) ** 2))


def ramp(t, l, h):
    t = min(1, max(0, (t - l) / (h - l)))
    return t * t * (3 - 2 * t)


def pulse(t, l, h, w=0.08):
    return ramp(t, l - w, l) * ramp(t, h + w, h)


O = (0, 0, 0)
parts = {}
piv = {None: V()}
motion = []


class Part:
    def __init__(self, n, c=O, parent=None, coll=None):
        self.obj = bpy.data.objects.new(n, None)
        self.obj.empty_display_size = 0.13
        self.coll = coll or (parent.coll if parent else actor)
        self.coll.objects.link(self.obj)
        if parent:
            self.obj.parent = parent.obj
        piv[self] = xyz(c)
        self.base = piv[self] - piv[parent]
        self.obj.location = self.base
        self.bm = bmesh.new()
        self.mats = []
        parts[self] = n

    def animate(self, fun):
        motion.append((self, fun))
        return self

    def finish(self):
        bm = self.bm
        if bm.faces:
            data = bpy.data.meshes.new(parts[self])
            for m in self.mats:
                data.materials.append(m)
            bm.to_mesh(data)
            data.update()
            obj = bpy.data.objects.new(parts[self] + " • shell", data)
            self.coll.objects.link(obj)
            obj.parent = self.obj
        bm.free()

    def mesh(self, m, points, faces, smooth=False, bevel=0):
        if m not in self.mats:
            self.mats.append(m)
        idx = self.mats.index(m)
        bm = self.bm
        vs = [bm.verts.new(xyz(p) - piv[self]) for p in points]
        fs = []
        for face in faces:
            f = bm.faces.new([vs[i] for i in face])
            f.material_index = idx
            f.smooth = smooth
            fs.append(f)
        bmesh.ops.recalc_face_normals(bm, faces=fs)
        if bevel:
            bmesh.ops.bevel(
                bm,
                geom=list({e for f in fs for e in f.edges}),
                offset=bevel,
                segments=2,
                affect="EDGES",
                clamp_overlap=True,
                material=idx,
            )

    def loft(self, m, rows, smooth=True):
        n = len(rows[0])
        end = n * (len(rows) - 1)
        faces = [list(reversed(range(n))), list(range(end, end + n))]
        for a in range(0, end, n):
            for i in range(n):
                b = a + (i + 1) % n
                faces.append((a + i, b, b + n, a + i + n))
        self.mesh(m, [p for row in rows for p in row], faces, smooth)

    def oval(self, m, c, r, tilt=0, n=24):
        x, y, z = c
        w, h, d = r if isinstance(r, tuple) else (r, r, r)
        rows = []
        for k in range(n // 2 + 1):
            t = (2 * k / n - 0.5) * 3.125
            row = []
            for j in range(n):
                a = tau * j / n
                u, v = w * cos(t) * cos(a), h * cos(t) * sin(a)
                row.append(
                    (x + u * cos(tilt) - v * sin(tilt), y + v * cos(tilt) + u * sin(tilt), z + d * sin(t))
                )
            rows.append(row)
        self.loft(m, rows)

    def tube(self, m, path, n=12, smooth=True):
        rows = []
        u = V((0, 0, 1))
        for i, (p, r) in enumerate(path):
            tangent = (V(path[min(i + 1, len(path) - 1)][0]) - V(path[max(i - 1, 0)][0])).normalized()
            if abs(tangent.dot(u)) > 0.98:
                u = V((0, 1, 0)) if abs(tangent.y) < 0.8 else V((1, 0, 0))
            v = tangent.cross(u).normalized()
            u = v.cross(tangent)
            a, b = r if isinstance(r, tuple) else (r, r)
            rows.append([V(p) + u * a * cos(tau * j / n) + v * b * sin(tau * j / n) for j in range(n)])
        self.loft(m, rows, smooth)

    def rod(self, m, a, b, r, n=16):
        self.tube(m, [(mix(a, b, u), r * k) for u, k in [(0, 0.79), (0.067, 0.99), (0.91, 1), (1, 0.81)]], n)

    def ring(self, m, c, r, w, axis=2, n=44):
        a, b = r if isinstance(r, tuple) else (r, r)

        def pt(t):
            x = [a * cos(t), b * sin(t)]
            x.insert(axis, 0)
            return V(c) + V(x)

        self.tube(m, [(pt(tau * i / n), w) for i in range(n + 1)], 8)

    def plate(self, m, pts, z, d=0.15, b=0.035, axis=2):
        vs = []
        for k in (0, d):
            for a in pts:
                v = list(a[:2])
                v.insert(axis, z - k + (a[2] if len(a) > 2 else 0))
                vs.append(v)
        n = len(pts)
        self.mesh(
            m,
            vs,
            [list(range(n)), list(reversed(range(n, 2 * n)))]
            + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)],
            bevel=b,
        )

    def box(self, m, c, r, b=0):
        x, y, z = c
        w, h, d = r
        self.plate(m, [(x - w, y - h), (x + w, y - h), (x + w, y + h), (x - w, y + h)], z + d, 2 * d, b)

    def blade(self, m, a, b, c, w, d, light=None):
        a, b, c = map(V, (a, b, c))

        def section(t, s, inset):
            p = mix(mix(a, b, t), mix(b, c, t), t)
            v = mix(b - a, c - b, t)
            h = V((-v.y, v.x, 0)).normalized()
            return [
                p
                + h * x * s * w * (0.125 if inset else 1)
                + V((0, 0, (d + 0.025 * z if inset else d * z) * s))
                for x, z in [
                    (-1, 0),
                    (-0.78, 0.6),
                    (0, 1),
                    (0.8, 0.55),
                    (1, 0),
                    (0.71, -0.67),
                    (0, -1),
                    (-0.8, -0.52),
                ]
            ]

        profile = [(0, 0.56), (0.22, 0.96), (0.42, 1), (0.69, 0.78), (0.88, 0.4), (1, 0.012)]
        self.loft(m, [section(t, s, False) for t, s in profile], False)
        if light:
            self.loft(light, [section(t, s, True) for t, s in profile[1:]], False)

    def hub(self, c, r, glow, metal=steel):
        x, y, z = c
        self.oval(carbon, c, (r, r, r * 0.44))
        self.ring(metal, (x, y, z + 0.23 * r), 0.83 * r, 0.14 * r)
        self.ring(glow, (x, y, z + 0.38 * r), 0.58 * r, 0.067 * r)
        self.oval(ink, (x, y, z + 0.4 * r), (0.47 * r, 0.47 * r, 0.11 * r))
        self.oval(glow, (x, y, z + 0.5 * r), (0.26 * r, 0.26 * r, 0.085 * r))


def mirror(s):
    return lambda x, y, z: (x * s, y, z)


def step(obj, t, loc=O, rot=O, scale=None):
    if loc is not O:
        obj.obj.location = obj.base + xyz(loc)
        obj.obj.keyframe_insert(data_path="location", frame=t)
    if rot is not O:
        obj.obj.rotation_euler = tuple(map(radians, rot))
        obj.obj.keyframe_insert(data_path="rotation_euler", frame=t)
    if scale is not None:
        obj.obj.scale = scale if isinstance(scale, tuple) else (scale,) * 3
        obj.obj.keyframe_insert(data_path="scale", frame=t)


for source in (name.lower(), "studio"):
    path = folder / (source + ".py")
    exec(compile(path.read_text(), str(path), "exec"))

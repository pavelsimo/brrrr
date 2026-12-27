"""Blender 5.3. Build Toxhop in its neutral pose, then light the studio portrait.
PATH=...:$PATH blender -b --factory-startup --python-exit-code 1 -P art/toxhop.py
"""
from math import cos, sin, tau, pi
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import bpy
import bmesh
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
out = Path(__file__).resolve().parent
rig, parts, pivot = {}, {}, {None: Vector()}


def enamel(name, rgb, metal=.32, rough=.24, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    c = tuple((int(rgb[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    m.diffuse_color = c
    bs = m.node_tree.nodes.get('Principled BSDF').inputs
    for key, val in [('Base Color', c), ('Roughness', rough), ('Metallic', metal),
                     ('Emission Color', c), ('Emission Strength', glow)]:
        bs[key].default_value = val
    return m


carbon = enamel('Carbon rubber','10192b',.28,.31)
glass = enamel('Smoked glass','070d1e',.48,.12)
alloy = enamel('Blue gunmetal','385375',.78,.26)
mint = enamel('Malachite pearl','00947d',.37,.21)
jade = enamel('Racing green','00505a',.46)
green = enamel('Tree frog','9dd81a',.21)
yellow = enamel('Pollen yellow','ffcc25',.36)
bone = enamel('Porcelain','f9edce',.19,.26)
orange = enamel('Tangerine','ff620c',.3)
copper = enamel('Machined brass','ef9735',.68)
acid = enamel('Venom','a2ff0d',.09,.2,1.42)
iris = enamel('Amber iris','ff9209',.15,.18,1.55)
spark = enamel('Lens flare','fffcdc',.05,.2,3.2)


# Coordinates in front elevation, with the positive depth axis towards the snout.
def xyz(p):
    return Vector((p[0],p[2],p[1]))


def joint(name, pos, parent=None):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.parent = rig.get(parent)
    obj.empty_display_size = .22
    pivot[name] = xyz(pos)
    obj.location = pivot[name]-pivot[parent]
    rig[name] = obj
    parts[name] = []
    return name


def loft(group, mat, rows):
    n = len(rows[0])
    end = n*(len(rows)-1)
    faces = [list(reversed(range(n))), list(range(end,end+n))]
    for a in range(0,end,n):
        for i in range(n):
            b = a+(i+1)%n
            faces.append((a+i, b, b+n, a+i+n))
    data = bpy.data.meshes.new(mat.name)
    data.from_pydata([xyz(v)-pivot[group] for row in rows for v in row], [], faces)
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    for face in data.polygons:
        face.use_smooth = True
    data.materials.append(mat)
    obj = bpy.data.objects.new(mat.name, data)
    scene.collection.objects.link(obj)
    obj.parent = rig[group]
    parts[group].append(obj)


def oval(g, m, c, r, tilt=0, n=20):
    x,y,z = c
    w,h,d = r
    def point(t,a):
        u,v = w*cos(t)*cos(a), h*cos(t)*sin(a)
        return x+u*cos(tilt)-v*sin(tilt), y+u*sin(tilt)+v*cos(tilt), z+d*sin(t)
    k = max(6,n//2)
    loft(g,m,[[point((j/k-.5)*3.12,tau*i/n) for i in range(n)] for j in range(k+1)])


# Sweep a tapered round profile along a curved limb, pipe or inlay.
def pipe(g, m, path, n=12):
    rows = []
    prev = Vector((0,0,1))
    for i, (p,r) in enumerate(path):
        axis = (Vector(path[min(i+1,len(path)-1)][0])-Vector(path[max(0,i-1)][0])).normalized()
        if abs(axis.dot(prev))>.99:
            prev = Vector((1,0,0))
        v = axis.cross(prev).normalized()
        prev = v.cross(axis)
        rows.append([Vector(p)+r*(prev*cos(tau*j/n)+v*sin(tau*j/n)) for j in range(n)])
    loft(g,m,rows)


def band(g,m,c,r,w,tilt=0,n=36):
    x,y,z = c
    pipe(g,m,[((x+r[0]*cos(a),y+r[1]*sin(a)+tilt*cos(a),z),w)
              for a in [tau*j/n for j in range(n+1)]],8)


def piston(g,m,a,b,r):
    pipe(g,m,[(Vector(a).lerp(Vector(b),t),r*s) for t,s in
              [(0,.72),(.05,.94),(.14,1),(.86,1),(.95,.94),(1,.72)]],16)


body = joint('Toxhop',(0,0,0))
head = joint('Mask',(0,4.1,.3),body)
jaw = joint('Jaw',(0,3.68,1.12),head)
sac = joint('GularSac',(0,2.34,2.24),jaw)
oval(body,carbon,(0,3,-1.0),(4.26,2.61,4.06),n=32)
oval(body,jade,(0,3.57,-1.53),(4.24,2.38,3.94),n=32)
oval(body,mint,(0,4.45,-2),(3.86,1.66,3.5),n=32)
oval(body,bone,(0,2.33,.34),(3.51,1.72,2.31),n=28)
oval(sac,green,(0,2.22,2.28),(2.43,1.6,1.56),n=32)
oval(sac,acid,(0,2.21,2.49),(2.26,1.41,1.48),n=32)
# Pleats on the distensible throat.
for x in [-1.45,-.82,0,.82,1.45]:
    pipe(sac,green,[((x*cos(a),2.21+1.41*sin(a),2.49+1.48*cos(a)*(1-(x/2.26)**2)**.5),.033)
                    for a in [-1.4+i*.17 for i in range(15)]],8)

# Each ring follows the upward curl at the corner of the mouth.
def bill(g, mat, rows):
    loft(g,mat,[[(w*cos(a), y+h*abs(cos(a))**2.5, z+d*sin(a))
                 for a in [i*tau/48 for i in range(48)]] for y,w,z,d,h in rows])


bill(head,mint,[(3.92,4.38,.95,3.05,.45),(4.02,4.52,.98,3.11,.47),
                (4.25,4.61,1,3.13,.45),(4.65,4.55,1,3.1,.34),(5.29,4.1,.73,2.98,.35),
                (5.82,3.25,.48,2.52,.16),(6.08,2.14,.27,1.98,.14),(6.16,.16,.17,.22,0)])
bill(head,green,[(3.85,4.45,.97,3.06,.45),(3.94,4.61,.97,3.18,.46),
                 (4.1,4.65,.98,3.21,.45),(4.3,4.62,.98,3.15,.43),(4.38,4.55,.98,3.09,.42)])
bill(head,carbon,[(3.5,4.22,.88,2.92,.47),(3.64,4.48,.87,3.12,.48),(3.91,4.55,.96,3.1,.47)])
bill(jaw,bone,[(2.7,2.71,.9,2.22,.3),(3.08,3.95,1.07,2.56,.49),
               (3.35,4.4,1,3.05,.5),(3.55,4.58,.99,3.13,.48),(3.68,4.51,.97,3.06,.46)])
oval(jaw,carbon,(0,3.68,2.13),(3.68,.33,1.77),n=32)
oval(jaw,acid,(0,3.81,2.83),(1.48,.22,1.01),n=24)

for s,key in [(-1,'L'),(1,'R')]:
    def p(x,y,z):
        return (x*s,y,z)
    def shell(g,m,c,r,tilt=0,n=20):
        oval(g,m,p(*c),r,tilt*s,n)
    def line(g,m,path,n=12):
        pipe(g,m,[(p(x,y,z),r) for x,y,z,r in path],n)
    # Raised eye turrets, enamel brow ridges and amber horizontal pupils.
    eye = joint('Lens'+key,p(2.55,6.16,2.51),head)
    shell(head,jade,(2.59,5.91,1.1),(2.02,2.18,2.32),.22,32)
    shell(head,mint,(2.67,6.36,1.5),(1.97,2,1.99),.18,32)
    line(head,green,[(.92,5.66,2.79,.14),(1.12,6.91,2.52,.32),(1.84,7.79,2.11,.4),
                     (2.94,8,1.81,.42),(4,7.45,1.71,.37),(4.5,6.4,1.69,.24),(4.38,5.56,1.9,.08)])
    shell(head,carbon,(2.56,6.13,2.6),(1.78,1.78,1.14),.22,32)
    shell(head,alloy,(2.57,6.21,2.87),(1.69,1.69,.99),.2,28)
    shell(head,glass,(2.57,6.21,3.03),(1.58,1.6,.99),.2,32)
    band(head,copper,p(2.57,6.21,3.49),(1.37,1.39),.09)
    shell(eye,orange,(2.46,6.16,3.67),(1.29,1.27,.55),0,32)
    shell(eye,iris,(2.44,6.16,3.76),(1.19,1.19,.54),0,32)
    shell(eye,glass,(2.35,6.13,4.14),(.98,.41,.26),.19,28)
    shell(eye,spark,(2.72,6.46,4.32),(.21,.21,.1),0,16)
    shell(eye,bone,(2.27,6.34,4.4),(.081,.081,.04),0,12)
    line(head,jade,[(.99,6.34,3.5,.17),(1.31,6.9,3.87,.23),(2.4,7.52,3.62,.34),
                    (3.57,7.87,3,.28),(4.26,7.99,2.4,.03)])
    line(head,green,[(1.02,6.49,3.58,.12),(1.37,7.08,3.93,.21),(1.93,7.5,3.87,.26),(2.49,7.72,3.65,.3),
                      (3.65,8,2.94,.27),(4.3,8.08,2.38,.035)])
    # Breather inlets, warning spots and hardware along the smile.
    shell(head,jade,(.67,4.81,3.95),(.4,.32,.17),-.34)
    shell(head,carbon,(.68,4.85,4.065),(.25,.155,.082),-.36,16)
    shell(head,acid,(.67,4.86,4.13),(.156,.046,.03),-.36,12)
    for x,y,z,r in [(2.91,4.71,3.32,.18),(3.36,4.77,3.03,.23),(3.68,4.93,2.7,.14),
                    (1.52,5.05,3.72,.12),(1.22,5.22,3.65,.066)]:
        shell(head,yellow,(x,y,z),(r*.87,r,.12),0,12)
    shell(head,copper,(4.31,4.22,2.09),(.48,.52,.33))
    shell(head,carbon,(4.34,4.22,2.25),(.39,.41,.28))
    shell(head,acid,(4.37,4.22,2.45),(.22,.23,.14))
    # Side saddle toxin reservoirs, built into the haunches.
    thigh = joint('Spring'+key,p(3.21,3.29,-2.5),body)
    shell(thigh,carbon,(5.13,3.25,-2.38),(2.2,2.8,2.18),-.48,28)
    shell(thigh,mint,(5.48,3.85,-2.39),(2.12,2.63,2.22),-.48,28)
    shell(thigh,green,(6.04,4.01,-2.35),(1.69,2.33,2.03),-.47,24)
    for x,y,z,r in [(6.44,5.32,-.84,.4),(7.08,4.7,-.97,.3),(6.95,5.4,-1.36,.16),
                    (7.34,4.17,-1.32,.16)]:
        shell(thigh,jade,(x,y,z),(r,r,r*.7),0,16)
    shell(thigh,alloy,(5.85,3.68,-.41),(1.36,1.36,.49))
    for radius,material,w,z in [(1.19,carbon,.15,-.14),(1.05,copper,.09,-.01),
                                (.87,jade,.14,.1),(.68,acid,.077,.16)]:
        band(thigh,material,p(5.85,3.68,z),(radius,radius),w)
    shell(thigh,carbon,(5.85,3.68,.14),(.6,.6,.15))
    shell(thigh,acid,(5.85,3.68,.26),(.38,.38,.11))
    piston(thigh,carbon,p(6.09,3.01,-.63),p(5,.7,-3.48),.83)
    piston(thigh,alloy,p(6.8,3.29,-1.06),p(6.12,.77,-3.13),.43)
    shell(thigh,jade,(5.7,.61,-1.6),(1.32,.62,2.57))
    for i in range(3):
        x = 5.59+.89*i
        piston(thigh,green,p(5.7,.51,-1.61),p(x,.28,1.43-.36*i),.32)
        shell(thigh,orange,(x,.28,1.43-.36*i),(.42,.27,.53),0,16)
    # Splayed front digits with suction pads, broken at the elbow for the bound.
    arm = joint('Arm'+key,p(3.48,3.48,.14),body)
    wrist = joint('Wrist'+key,p(5.11,2.31,1.92),arm)
    piston(arm,carbon,p(3.27,3.39,.08),p(5.16,2.24,1.95),.86)
    piston(arm,mint,p(3.43,3.29,.34),p(4.88,2.65,1.59),.95)
    shell(arm,carbon,(5.06,2.36,1.94),(.91,.91,.91))
    shell(arm,copper,(5.53,2.45,2.39),(.48,.53,.45))
    shell(arm,alloy,(5.63,2.46,2.48),(.4,.46,.41))
    shell(arm,acid,(5.76,2.49,2.69),(.21,.25,.18))
    piston(wrist,alloy,p(5.06,2.36,1.94),p(4.06,.86,3.93),.63)
    line(wrist,mint,[(5.15,2.18,2.12,.48),(5.13,2.05,2.31,.8),(4.89,1.63,2.94,.97),
                     (4.39,1.22,3.61,.79),(4.09,1,3.97,.52)],18)
    line(wrist,green,[(5.53,2.15,2.37,.11),(5.71,2.05,2.95,.25),(5.49,1.56,3.62,.24),
                      (4.65,1.13,4.02,.12),(4.34,.94,4.11,.05)])
    piston(wrist,copper,p(4.31,1.09,3.75),p(4.11,.83,4.05),.65)
    shell(wrist,jade,(4,.68,4.32),(.97,.56,.9),.16)
    for i in range(-1,2):
        x = 3.83+1.29*i
        z = 6.27-.68*i*i-.18*i
        line(wrist,green,[(4+.43*i,.61,4.39,.31),(3.89+.9*i,.72,4.98-.29*i*i,.29),
                          (x,.31,z-.1,.21)])
        shell(wrist,carbon,(x,.16,z),(.54,.16,.62),0,16)
        shell(wrist,orange,(x,.29,z),(.53,.27,.61),0,20)
        shell(wrist,yellow,(x,.38,z+.2),(.32,.17,.39),0,16)

# Keep the motion pivots, merge the individual plates by rigid part.
for group, objects in parts.items():
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = group+'Plating'
    obj.data.name = obj.name
    obj.data.update()

bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        view = area.spaces.active
        view.overlay.show_overlays = False
        view.shading.color_type = 'MATERIAL'
        view.region_3d.view_distance = 28
        view.region_3d.view_rotation = Vector((.25,-1,-.07)).to_track_quat('-Z','Y')
        view.clip_end = 500
bpy.context.preferences.filepaths.save_version = 0
with TemporaryDirectory() as temp:
    src = str(Path(temp)/'frog.glb')
    bpy.ops.export_scene.gltf(filepath=src,export_format='GLB',export_tangents=False)
    subprocess.run(['gltfpack','-i',src,'-o',str(out.parent/'public/toxhop.glb'),
                    '-kn','-cc','-ce','ext','-vp','15'],check=True)

# A separate studio rig stays in the source file, out of the runtime export.
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.cycles.use_denoising=True
scene.render.resolution_x=1800
scene.render.resolution_y=1200
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Midnight')
scene.world.color=(.026,.042,.102)
studio=bpy.data.collections.new('Studio')
scene.collection.children.link(studio)


def aim(obj, at=(0,0,0)):
    obj.rotation_euler=(Vector(at)-obj.location).to_track_quat('-Z','Y').to_euler()


def light(label, position, watt, tint, size, at=(0,0,0)):
    lamp=bpy.data.lights.new(label,'AREA')
    lamp.shape='DISK'
    lamp.size=size
    lamp.energy=watt*.77
    lamp.color=tint
    obj=bpy.data.objects.new(label,lamp)
    studio.objects.link(obj)
    obj.location=position
    aim(obj,at)


data=bpy.data.cameras.new('Hero')
camera=bpy.data.objects.new('Hero',data)
studio.objects.link(camera)
camera.location=(10,27,10)
data.lens=49
aim(camera,(0,0,3.6))
scene.camera=camera
rig[jaw].rotation_euler.x=-.105
rig[sac].scale=(1.05,1.025,1.02)
light('Overhead softbox', (4,8,14), 4100, (1,.87,.7), 10)
light('Cool fill',(-12,10,3), 2900, (.48,.71,1), 8)
light('Edge light',(-6,-9,8), 5800, (.29,.68,1), 9)
light('Bounce', (2,4,-8), 2300, (.38,1,.17), 7)
light('Leading edge',(14,8,4), 2100, (1,.51,.21), 6,(10,0,3))
light('Eye light',(0,12,6), 1200, (1,.96,.92), 5,(0,3,5))
# Curved, seamless floor with a soft pool of reflected light.
sweep=[(38,-.055),(-6,-.055)]+[(-6-9*sin(a),8.945-9*cos(a)) for a in
                                  [i*pi/40 for i in range(1,21)]]+[(-15,42)]
data=bpy.data.meshes.new("Cove")
data.from_pydata([(x,y,z) for y,z in sweep for x in (65,-65)],[],
                 [(i,i+1,i+3,i+2) for i in range(0,2*len(sweep)-2,2)])
for f in data.polygons:
    f.use_smooth=True
data.materials.append(enamel("Slate","203853",.43,.38))
studio.objects.link(bpy.data.objects.new("Cyclorama",data))
light('Backdrop pool',(0,-7,6),9400,(.22,.53,1),10,(-5,-15,3))
scene.view_settings.look='AgX - Medium High Contrast'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Toxhop.blend'),compress=True)

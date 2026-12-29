"""Blender 5.3. Build Stingwing in its neutral pose, then light the studio portrait.
PATH=...:$PATH blender -b --factory-startup --python-exit-code 1 -P art/stingwing.py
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
jade = enamel('Emerald','007950',.42,.25,.1)
green = enamel('Lime shell','70e918',.31,.24,.18)
yellow = enamel('Citrus edge','caff3f',.25,.25,.3)
bone = enamel('Porcelain','fff2cb',.19,.26)
copper = enamel('Machined brass','ef9735',.68)
acid = enamel('Venom','a2ff0d',.09,.2,1.42)
iris = enamel('Amber facets','ff6706',.18,.18,1.3)
spark = enamel('Lens flare','fffcdc',.05,.2,3.2)
wing = enamel('Opal','45ffc1',.29,.21,.23)
vein = enamel('Filigree','a1ffe5',.26,.22,.59)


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


body = joint('Stingwing',(0,0,0))
head = joint('Mask',(0,0,1.2),body)
tail = joint('Stinger',(0,0,-1.7),body)
oval(body,carbon,(0,0,0),(1.85,1.67,2.38),n=32)
oval(body,jade,(0,.27,-.28),(1.91,1.5,2.19),n=32)
oval(body,green,(0,.7,-.31),(1.74,1.22,1.9),n=32)
piston(tail,alloy,(0,0,-1.4),(0,0,-3.3),.73)
# Nested bands taper into the sting.
oval(tail,carbon,(0,0,-5),(1.68,1.6,2.87),n=32)
for z,r in [(-3.71,1.63),(-5.18,1.79),(-6.56,1.42)]:
    oval(tail,green,(0,0,z),(r,.95*r,.68),n=32)
    band(tail,yellow,(0,0,z-.12),(r*.99,r*.94),.055)
pipe(tail,bone,[((0,0,-7.3),.55),((0,-.12,-8.25),.34),((0,-.53,-9.6),.012)])
band(tail,acid,(0,0,-7.58),(.72,.68),.086)

# A split visor, compound amber lenses and a recessed venom port.
oval(head,carbon,(0,.04,2.49),(2.64,1.96,1.78),n=36)
oval(head,green,(0,.52,2.47),(2.65,1.78,1.78),n=36)
oval(head,jade,(0,-.95,2.86),(1.8,1.15,1.22),n=28)
oval(head,green,(0,.45,3.62),(.83,1.76,.86),n=28)
oval(head,yellow,(0,.95,3.8),(.29,1.11,.7))
oval(head,carbon,(0,-1.08,4.04),(.92,.77,.53))
band(head,alloy,(0,-1.08,4.39),(.71,.59),.13)
band(head,acid,(0,-1.08,4.53),(.48,.4),.083)
oval(head,glass,(0,-1.08,4.51),(.46,.39,.12))
oval(head,acid,(0,-1.08,4.61),(.27,.22,.05))

for side,s in [('L',-1),('R',1)]:
    def point(x,y,z):
        return (s*x,y,z)

    def shell(g,m,c,r,tilt=0,n=20):
        oval(g,m,point(*c),r,s*tilt,n)

    def line(g,m,path,n=12):
        pipe(g,m,[(point(x,y,z),r) for x,y,z,r in path],n)

    shell(head,carbon,(1.54,.18,3.36),(1.41,1.18,.97),.69,32)
    shell(head,copper,(1.59,.13,3.57),(1.3,1.06,.87),.69,32)
    shell(head,glass,(1.6,.14,3.69),(1.26,1.02,.86),.69,32)
    # Convex hexagonal facets with dark gutters, clipped at the brow.
    for j in range(-3,4):
        for i in range(-4,5):
            u,v = (i+.5*(j%2))*.275,j*.239
            if (u/1.17)**2+(v/.925)**2>1 or v>.24+.34*u:
                continue
            x,y = 1.6+u*cos(.69)-v*sin(.69),.14+u*sin(.69)+v*cos(.69)
            z = 3.69+.86*(1-(u/1.26)**2-(v/1.02)**2)**.5
            shell(head,iris,(x,y,z),(.149,.15,.105),.69,6)
    shell(head,spark,(1.93,.36,4.55),(.19,.11,.08),.72)
    shell(head,spark,(2.21,.43,4.46),(.065,.065,.045))
    line(head,green,[(.22,.08,4.1,.19),(.69,.39,4.49,.28),(1.61,.95,4.21,.44),
                     (2.43,1.61,3.41,.4),(3.16,2.41,2.5,.015)],20)
    line(head,yellow,[(.37,.15,4.31,.08),(.81,.46,4.76,.094),(1.6,.97,4.64,.12),
                      (2.49,1.65,3.76,.065),(3.15,2.4,2.55,.01)])
    line(head,carbon,[(.7,1.85,2.88,.21),(.96,2.87,2.41,.19),
                      (1.84,3.84,2.28,.14),(3.1,4.22,2.45,.085)])
    shell(head,copper,(.96,2.87,2.41),(.24,.24,.24))
    shell(head,acid,(3.08,4.21,2.45),(.48,.17,.19),.29)
    jaw = joint('Mandible'+side,point(1.38,-1.05,3.6),head)
    shell(jaw,green,(1.39,-1.18,3.75),(.7,.57,.6),.35)
    line(jaw,bone,[(1.46,-1.21,4.0,.37),(1.51,-1.73,4.44,.38),
                   (1.16,-2.16,4.83,.26),(.42,-2.49,5.08,.015)],20)
    line(jaw,bone,[(1.44,-1.74,4.41,.21),(.87,-1.75,4.94,.008)])

    # Two spars hinge independently on each side. The membranes are
    # convex lenses, with raised veins following the leading edge.
    for front in (True,False):
        root = point(1.39,.74,.43 if front else -.83)
        group = joint(('Forewing' if front else 'Hindwing')+side,root,body)
        shell(group,alloy,(1.39,.74,root[2]),(.69,.66,.68))
        shell(group,copper,(1.68,.74,root[2]),(.54,.55,.57))
        length = 9.84 if front else 7.72
        def foil(t,v,r=0):
            w = (sin(t*pi)**.56 if 0<t<1 else .018)*(.6+t*.67)*(1.68 if front else 1.23)
            return (1.39+length*t,.74+(3.2 if front else -.83)*t+w*v,
                    root[2]-(2.15 if front else 4.12)*t+.69*w*v,r)
        rows = []
        for j in range(25):
            t = j/24
            rows.append([point(x,y,z+sin(a)*.12) for a in [tau*i/14 for i in range(14)]
                         for x,y,z,_ in [foil(t,cos(a))]])
        loft(group,wing,rows)
        for v in [1,-1]:
            line(group,jade,[foil(j/24,v,.12-.059*j/24) for j in range(25)],8)
        line(group,vein,[(x,y,z+.12,r) for j in range(25) for x,y,z,r in [foil(j/24,0,.06)]],8)
        line(group,vein,[foil(j/24,1,.063) for j in range(4,25)],8)
        for t in [.14,.39,.62]:
            for v in [1,-1]:
                path = [foil(t+.24*j/6,v*j/6,.046) for j in range(7)]
                line(group,vein,[(x,y,z+.12,r) for x,y,z,r in path],8)

    legs = joint('Legs'+side,point(1.17,-.66,0),body)
    for i in range(3):
        a,b,c = (1.2,-.49,1.13-1.21*i),(3.38+.53*i,-.37-i*.41,1.7-i*2.35),(3.91+.51*i,-2.26-i*.34,2.6-i*3.1)
        piston(legs,alloy,point(*a),point(*b),.22)
        shell(legs,copper,b,(.31,.31,.31))
        piston(legs,jade,point(*b),point(*c),.31)
        line(legs,green,[(*b,.16),(*Vector(b).lerp(Vector(c),.41),.41),(*c,.14)])
        x,y,z = c
        line(legs,carbon,[(*c,.23),(x-.19,y-.68,z+.34,.19),(x-.39,y-1.04,z+.49,.13)])
        line(legs,bone,[(x-.34,y-.91,z+.39,.17),(x-.62,y-1.29,z+.61,.13),(x-1.18,y-1.38,z+.85,.01)])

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
    src = str(Path(temp)/'wasp.glb')
    bpy.ops.export_scene.gltf(filepath=src,export_format='GLB',export_tangents=False)
    subprocess.run(['gltfpack','-i',src,'-o',str(out.parent/'public/stingwing.glb'),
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
camera.location=(17,37,11)
data.lens=49
aim(camera,(0,0,5))
scene.camera=camera
rig[body].location.z=5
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
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Stingwing.blend'),compress=True)

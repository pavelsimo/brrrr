"""Rebuild the articulated Firehawk. Requires Blender 5 and gltfpack on PATH.
blender -b --factory-startup --python-exit-code 1 -P art/firehawk.py
"""
from math import cos, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import bpy
import bmesh
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
out = Path(__file__).resolve().parent
rig = {}
pieces = {}
origin = {None: Vector()}


def paint(name, rgb, metal=.46, rough=.29, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    c = tuple((int(rgb[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    m.diffuse_color = c
    bs = m.node_tree.nodes.get('Principled BSDF').inputs
    for key, val in [('Base Color', c), ('Roughness', rough), ('Metallic', metal),
                     ('Emission Color', c), ('Emission Strength', glow)]:
        bs[key].default_value = val
    return m


black = paint('Obsidian', '11162b', .55, .22)
gun = paint('Tempered titanium', '364158', .78)
red = paint('Vermilion lacquer', 'e13017', .33, .245)
ruby = paint('Oxblood', '800f21', .52)
gold = paint('Anodised gold', 'ffac2b', .62, .235)
ivory = paint('Porcelain', 'fff0d3', .23, .26)
ember = paint('Hot copper', 'ff490b', .08, .28, 2.1)
sun = paint('Plasma', 'ffb225', .02, .31, 3.7)
white = paint('Arc', 'fff3ad', .05, .24, 4.8)


# Draw in elevation, using (span, height, distance towards the viewer).
def xyz(v):
    return Vector((v[0],v[2],v[1]))


def joint(name, pos, parent=None):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.empty_display_size = .35
    obj.parent = rig.get(parent)
    origin[name] = xyz(pos)
    obj.location = origin[name]-origin[parent]
    rig[name] = obj
    pieces[name] = []
    return name


def mesh(group, mat, vertices, faces, bevel=0, smooth=False):
    data = bpy.data.meshes.new(mat.name)
    data.from_pydata([xyz(v)-origin[group] for v in vertices], [], faces)
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2,
                        affect='EDGES', clamp_overlap=True)
    bm.to_mesh(data)
    bm.free()
    if smooth:
        for f in data.polygons:
            f.use_smooth = True
    data.materials.append(mat)
    obj = bpy.data.objects.new(mat.name, data)
    scene.collection.objects.link(obj)
    obj.parent = rig[group]
    pieces[group].append(obj)


def loft(g, mat, rings, smooth=True):
    n = len(rings[0])
    top = n*(len(rings)-1)
    faces = [list(reversed(range(n))), list(range(top,top+n))]
    for a in range(0,top,n):
        for i in range(n):
            b = a+(i+1)%n
            faces.append((a+i, b, b+n, a+i+n))
    mesh(g, mat, [v for row in rings for v in row], faces, smooth=smooth)


def oval(g, mat, center, radii, n=20, tilt=0):
    x,y,z = center
    w,h,d = radii
    rings = []
    for i in range(11):
        t = (i/10-.5)*3.11
        ring = []
        for j in range(n):
            a = j*tau/n
            u,v = w*cos(t)*cos(a), h*cos(t)*sin(a)
            ring.append((x+u*cos(tilt)-v*sin(tilt),y+v*cos(tilt)+u*sin(tilt),z+d*sin(t)))
        rings.append(ring)
    loft(g, mat, rings)


def panel(g, mat, points, front, thick, bevel=.05, slope=0):
    n = len(points)
    mesh(g, mat, [(x,y,front-k+abs(x)*slope) for k in (0,thick) for x,y in points],
         [list(range(n)),list(reversed(range(n,2*n)))]+
         [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)], bevel)


def collar(g, mat, x,y,z,r,thickness):
    loft(g, mat, [[(x+cos(a)*(r+thickness*cos(t)),y+sin(a)*(r+thickness*cos(t)),z+thickness*sin(t))
                   for a in [tau*i/32 for i in range(32)]] for t in [tau*k/10 for k in range(11)]])


def pinion(g, mat, root, mid, tip, width, depth, light=None):
    # Convex airfoil swept on a quadratic spine. The enamel ridge, chamfer
    # and inset filament taper with the blade instead of ending in a cap.
    r,m,t = map(Vector,(root,mid,tip))
    def section(u, breadth, height, offset):
        c = (1-u)**2*r + 2*u*(1-u)*m + u*u*t
        v = (m-r).lerp(t-m,u)
        normal = Vector((-v.y,v.x,0)).normalized()
        return [c+normal*(x*breadth)+Vector((0,0,z*height+offset))
                for x,z in [(-1,0),(-.84,.52),(-.16,1),(.78,.61),(1,.05),(.85,-.66),(0,-1),(-.84,-.59)]]
    shape = [(0,.49),(.16,.87),(.42,1),(.7,.76),(.9,.34),(1,.018)]
    loft(g, mat, [section(u,s*width,s*depth,0) for u,s in shape],False)
    if light:
        loft(g, light,[section(u,s*width*.148,s*.035,s*depth)
                       for u,s in shape[1:]],False)


body = joint('Firehawk',(0,0,0))
head = joint('Skull',(0,.9,1.6),body)
jaw = joint('Mandible',(0,.45,3.23),head)
tail = joint('Rudder',(0,0,-1.9),body)
oval(body,gun,(0,-.27,-.46),(2.17,2.06,3.42),32)
oval(body,ruby,(0,.07,.16),(2.32,1.79,2.53),28)
oval(body,black,(0,-.88,1.73),(1.46,1.48,.98))
for i in range(7):
    k=i-3
    pinion(tail, red if i%2 else ruby,(k*.28,-.1,-1),(k*.93,-.8,-5),
           (k*1.27,-.7+abs(k)*.18,-10+abs(k)*.9),.68,.27,ember)
for radius,material,thick in [(.86,gold,.115),(.7,black,.12),(.56,ember,.064),(.35,gold,.065)]:
    collar(body,material,0,-1.03,2.55,radius,thick)
oval(body,sun,(0,-1.03,2.59),(.34,.34,.14))
oval(head,ivory,(0,1.4,2.56),(1.9,1.48,1.42),32)
oval(head,black,(0,1.12,3.36),(1.81,1.14,.79),32)
for side, suffix in [(-1,'L'),(1,'R')]:
    s = side
    def pt(x,y,d):
        return (s*x,y,d)
    def blade(group,mat,a,b,c,w,h,light=None):
        pinion(group,mat,pt(*a),pt(*b),pt(*c),w,h,light)
    def plate(group,mat,points,z,depth,bevel=.05,slope=0):
        panel(group,mat,[(s*x,y) for x,y in points],z,depth,bevel,slope)
    arm = joint('Wing'+suffix,pt(1.67,.37,.12),body)
    wrist = joint('Wrist'+suffix,pt(7.2,1.85,-.2),arm)
    foot = joint('Claw'+suffix,pt(1.25,-1.06,.3),body)
    # Carbon spars with a stepped leading edge and a separate folding wrist.
    blade(arm,gun,(1.38,.26,0),(4.5,2.42,-.25),(8.7,1.98,-.47),1.14,.71)
    for i in range(7):
        u = i/6
        x=2.45+u*4.74
        y=.85+1.2*u
        blade(arm,black if i%2 else gun,(x,y,-.5),(x+.25,y-2,-1.9),
              (x+1.63+u,-2.37+1.6*u,-3.46),.72,.27,ember)
        blade(arm,red if i%2 else ruby,(x,y,.14),(x+.27,y-.93,-.2),
              (x+1.55,y-2.15,-.71),.65,.29,gold)
    tips = [(16.35,5.55),(16.12,3.48),(15.82,1.54),(15.13,-.2),
            (14.2,-1.63),(12.85,-2.71),(11.34,-3.44),(9.82,-3.75)]
    for i,(x,y) in reversed(list(enumerate(tips))):
        z=-.88-i*.27
        a=(7.06+.52*sin(i*.52),2.06-i*.21,z)
        b=(x*.73+2.32,y*.62+.14,z-.4)
        c=(x,y,z-1.6)
        blade(wrist,black,a,b,c,.88,.32)
        blade(wrist,red if i<4 else ruby,(a[0],a[1]+.1,z+.24),
              (b[0],b[1]+.1,z-.03),(x-.42,y-.03,z-1.23),.66,.25,ember)
        blade(wrist,gold if i%2==0 else red,(7,1.95-i*.19,z+.78),
              (9,1.87-i*.24,z+.65),(x*.69+.15,y*.63+.18,z+.17),.51,.25,sun)
    blade(wrist,red,(6.9,1.92,.25),(9.54,3.84,.03),(14.23,4.07,-.99),.58,.38,gold)
    blade(arm,red,(1.18,.86,.56),(4.05,3.72,.9),(8.41,2.02,.42),.88,.62,gold)
    blade(arm,ivory,(1.43,.69,1.08),(2.95,2.72,1.34),(5.94,2.73,1.25),.55,.47)
    blade(arm,red,(1.59,.25,1.18),(2.86,1.61,1.64),(5.82,1.25,1.18),.53,.42,sun)
    for x,y,d,r,group in [(2.69,.44,1.32,.95,arm),(7.17,1.83,.65,.65,wrist)]:
        oval(group,gun,pt(x,y,d),(r,r,.49))
        for factor,material in [(1,gold),(.74,black),(.48,ember)]:
            collar(group,material,x*s,y,d+.39,r*factor,r*.098)
        oval(group,sun,pt(x,y,d+.43),(r*.33,r*.33,.18))
    for i in range(4):
        blade(body,ivory if i<2 else red,(1.04,.29-i*.44,1.62),
              (1.98,-.17-i*.45,1.81),(2.67-i*.33,-1.48-i*.34,1.64),.47,.26,gold)
    # Tucked legs and three forward talons with black ceramic points.
    oval(foot,ruby,pt(1.53,-1.67,.33),(.64,.97,.9),tilt=.47*s)
    oval(foot,gun,pt(1.9,-2.15,1.07),(.65,.53,.71))
    for j in range(3):
        x=1.5+.42*j
        h=-2.04-.12*abs(j-1)
        oval(foot,gold,pt(x,h,1.68),(.237,.36,.46),16)
        blade(foot,gold,(x,h,1.82),(x+.06,h-.61,2.19),(x-.16,h-1.05,2.03),.215,.22)
        blade(foot,black,(x,h-.49,2.1),(x-.05,h-.96,2.26),(x-.28,h-1.21,1.77),.156,.18)
    # Raked cheek and temple feathers. A continuous dark visor sits under
    # separate brows so the eyes stay readable as the head tracks a lane.
    for i in range(3):
        blade(head,ivory,(1.11,1.47-.32*i,3.14),(2.08,1.34-.61*i,3.07),
              (2.74-.13*i,1.43-.89*i,2.26),.46,.32)
    blade(head,red,(1.06,1.96,2.38),(2.39,2.71,1.7),(3.25,3.42,-.42),.41,.42,gold)
    blade(head,ruby,(1.17,1.77,2.36),(2.86,2.44,1.06),(3.77,2.36,-.81),.33,.36,ember)
    eye=[(.31,1.19),(1.6,1.83),(1.54,1.06),(1.19,.72),(.72,.72),(.49,.87)]
    plate(head,ember,eye,4.225,.23,.085,-.23)
    plate(head,sun,[(.42,1.17),(1.5,1.69),(1.39,1.06),(1.13,.83),(.78,.83)],4.26,.1,.04,-.23)
    oval(head,black,pt(.96,1.11,4.06),(.132,.284,.064),16,tilt=-.21*s)
    oval(head,white,pt(.88,1.22,4.13),(.064,.081,.035),12)
    plate(head,gold,[(.07,1.25),(.42,1.87),(2.24,2.51),(1.74,1.76),(.35,1.07)],4.34,.57,.06,-.25)
    plate(head,ivory,[(.07,1.51),(.37,2.31),(1.27,2.58),(2.59,2.84),
                      (1.81,1.99),(.31,1.28)],4.37,.89,.09,-.27)
    blade(head,red,(.08,2.02,3.78),(.65,3.17,3.1),(1.49,3.82,.6),.38,.33,ember)

blade_center = [(0,1.73,4.21),(0,3.32,3.57),(0,4.22,-.28)]
pinion(head,red,*blade_center,.49,.44,gold)
panel(head,gold,[(0,1.37),(.31,1.93),(0,2.61),(-.31,1.93)],4.63,.41,.065)
panel(head,ember,[(0,1.66),(.16,1.97),(0,2.32),(-.16,1.97)],4.69,.21,.034)
# The upper bill curves down past the lower one, leaving a hot throat.
def bill(group,mat,rows):
    loft(group,mat,[[(w*x,y+h*v,d) for x,v in
        [(-1,0),(-.78,.49),(-.34,.91),(0,1),(.34,.91),(.78,.49),(1,0),
         (.78,-.32),(0,-.48),(-.78,-.32)]] for d,y,w,h in rows])
bill(head,gold,[(3.64,.58,.61,.54),(4.14,.73,.84,.58),(4.73,.62,.6,.65),
                (5.07,.44,.32,.51),(5.18,.15,.15,.36),(5.11,-.18,.02,.04)])
bill(jaw,gold,[(3.29,.49,.73,-.45),(3.99,.46,.68,-.48),(4.72,.44,.32,-.27),(4.99,.42,.036,-.04)])
oval(jaw,ember,(0,.51,4.03),(.56,.19,.77))

# Keep the motion pivots, merge the individual plates by rigid part.
for group, objects in pieces.items():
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
    src = str(Path(temp)/'bird.glb')
    bpy.ops.export_scene.gltf(filepath=src,export_format='GLB',export_tangents=False)
    subprocess.run(['gltfpack','-i',src,'-o',str(out.parent/'public/firehawk.glb'),
                    '-kn','-cc','-ce','ext','-vp','15'],check=True)

# A separate studio rig stays in the source file, out of the runtime export.
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.cycles.use_denoising=True
scene.render.resolution_x=2048
scene.render.resolution_y=940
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
camera.location=(14,37,5)
data.lens=42
aim(camera,(2.12,0,1.76))
scene.camera=camera
rig[body].rotation_euler.y=-.13
rig[head].rotation_euler.z=-.24
rig[jaw].rotation_euler.x=-.31
for s,k in [(-1,'L'),(1,'R')]:
    rig['Wing'+k].rotation_euler.y=-s*.13
    rig['Wrist'+k].rotation_euler.y=s*.19
light('Overhead softbox', (4,8,14), 4100, (1,.87,.7), 10)
light('Cool fill',(-12,10,3), 2900, (.48,.71,1), 8)
light('Edge light',(-6,-9,8), 5800, (.29,.68,1), 9)
light('Furnace', (2,4,-8), 2300, (1,.21,.04), 7)
light('Leading edge',(14,8,4), 2100, (1,.51,.21), 6,(10,0,3))
light('Eye light',(0,12,1), 1200, (1,.96,.92), 5,(0,3,1))
bpy.ops.mesh.primitive_plane_add(size=120,location=(-7,-15,-2))
back=bpy.context.object
back.name='Cyclorama'
back.rotation_euler=camera.rotation_euler
back.data.materials.append(paint('Backdrop','152949',0,.98))
studio.objects.link(back)
scene.collection.objects.unlink(back)
light('Backdrop pool',(0,-7,4),12400,(.22,.53,1),10,(-5,-15,0))
scene.view_settings.look='AgX - Medium High Contrast'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Firehawk.blend'),compress=True)

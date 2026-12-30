# Motion in the near field is quicker than the distant pylons.
asphalt = mat("Asphalt", "172443", 0.42, 0.32)
tile = mat("Tracks", "273556", 0.56, 0.31)
rim = mat("Sidewall", "192943", 0.44, 0.32)
ice = mat("Grid", "518ccf", 0.12, 0.28, 1.35)
dusk = mat("Skyline", "142349", 0.14, 0.42, 0.3)
far = Part("Horizon", coll=stage)
far.box(asphalt, (0, -0.17, 0), (90, 0.15, 120))
lane = Part("Passing lane", coll=stage).animate(lambda t: ((0, 0, 45 - 15 * t),))
for i in range(-23, 23):
    z = i * 4
    lane.box(tile, (0, -0.05, z), (7, 0.058, 1.971), 0.016)
    for s in (-1, 1):
        lane.box(ice, (s * 6.8, 0.009, z), (0.028, 0.004, 1.96))
        lane.box(rim, (s * 7.7, 0.1, z), (0.65, 0.22, 1.984), 0.06)
        lane.box(accent, (s * 7.48, 0.324, z), (0.075, 0.008, 1.81))
        lane.box(ice, (s * 2.15, 0.011, z), (0.017, 0.004, 0.61))
        for k in range(3):
            lane.box(silver, (s * (6.02 + 0.14 * k), 0.011, z), (0.038, 0.004, 0.19 + 0.09 * k))
# Gradient towards the horizontal plane
sky = mat("Cobalt dusk", "101831", 0, 0.6)
nodes = sky.node_tree.nodes
link = sky.node_tree.links.new
geo = nodes.new("ShaderNodeNewGeometry")
sep = nodes.new("ShaderNodeSeparateXYZ")
rem = nodes.new("ShaderNodeMapRange")
grad = nodes.new("ShaderNodeValToRGB")
link(geo.outputs["Position"], sep.inputs[0])
link(sep.outputs["Z"], rem.inputs[0])
rem.inputs[1].default_value = 1
rem.inputs[2].default_value = 34
link(rem.outputs[0], grad.inputs[0])
grad.color_ramp.elements[0].color = (0.059, 0.15, 0.35, 1)
grad.color_ramp.elements[1].color = (0.003, 0.006, 0.02, 1)
bs = nodes.get("Principled BSDF")
link(grad.outputs[0], bs.inputs["Emission Color"])
bs.inputs["Emission Strength"].default_value = 1
far.box(sky, (0, 20, -82), (180, 70, 1))
for side in [-1, 1]:
    far.box(sky, (78 * side, 22, 0), (1, 70, 110))
    for j in range(80):
        a = random.uniform(-1.68, 1.68)
        r = random.uniform(34, 66)
        x, z = sin(a) * r, -cos(a) * r
        h = random.uniform(1, 8.5)
        far.box(dusk, (x, h / 2, z), (1.5, h / 2, 1.4), 0.09)
        far.box(ice, (x, h + 0.07, z), (0.036, 0.054, 0.03))
        for j in range(3):
            far.box(ice, (x - 0.95, h - 0.38 - 0.38 * j, z + 1.41), (0.31, 0.038, 0.03))
    for j in range(95):
        far.oval(
            ice,
            (side * random.uniform(0, 51), random.uniform(7, 28), random.uniform(-51, -25)),
            random.uniform(0.012, 0.049),
            n=8,
        )


def aim(o, p):
    o.rotation_euler = (xyz(p) - o.location).to_track_quat("-Z", "Y").to_euler()


def lamp(n, pos, power, color, size, target=(0, 3, 0)):
    d = bpy.data.lights.new(n, "AREA")
    d.energy = power
    d.shape = "DISK"
    d.size = size
    d.color = color
    obj = bpy.data.objects.new(n, d)
    stage.objects.link(obj)
    obj.location = xyz(pos)
    aim(obj, target)
    return obj


lamp("Key", (-6, 13, 8), 3300, (1, 0.9, 0.79), 8)
lamp("Fill", (9, 7, 5), 2200, (0.58, 0.74, 1), 7)
lamp("Edge", (-4, 10, -7), 5300, (0.23, 0.56, 1), 6)
lamp("Shell", (7, 7, -6), 3500, tint, 5)
lamp("Eyes", (0, 3, 11), 1050, (0.7, 0.81, 1), 6)
d = bpy.data.cameras.new("Tracking camera")
cam = bpy.data.objects.new("Pursuit", d)
sc.camera = cam
stage.objects.link(cam)
d.lens = lens
d.dof.use_dof = True
d.dof.aperture_fstop = 1.2
for f in range(1, 146):
    t = (f - 1) / 24
    dist, angle, height, y, z = shot(t)
    a = radians(angle)
    cam.location = xyz((dist * sin(a), height, dist * cos(a) + z))
    aim(cam, (0, y, z))
    d.dof.focus_distance = (cam.location - xyz((0, y, z + 1.35))).length
    d.dof.keyframe_insert(data_path="focus_distance", frame=f)
    for k in ("location", "rotation_euler"):
        cam.keyframe_insert(data_path=k, frame=f)
    for obj, fun in motion:
        step(obj, f, *fun(t))
for obj in parts:
    obj.finish()
for n, f in [("Approach", 1), ("Windup", 64), ("Attack", 84), ("Recovery", 114)]:
    sc.timeline_markers.new(n, frame=f)
sc.frame_set(49)
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.overlay.show_overlays = False
        view.shading.color_type = "MATERIAL"
        view.region_3d.view_perspective = "CAMERA"
        view.region_3d.view_camera_zoom = 10
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(folder / (name + ".blend")), compress=True)

"""Optional OptiX preview renderer. blender -b File.blend -P art/pursuers/render.py -o /tmp/frame -a"""

import bpy

p = bpy.context.preferences.addons["cycles"].preferences
p.compute_device_type = "OPTIX"
p.get_devices()
for d in p.devices:
    d.use = d.type == "OPTIX"
s = bpy.context.scene
s.cycles.device = "GPU"
s.cycles.denoiser = "OPTIX"

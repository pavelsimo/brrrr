"""Optional render settings for an RTX workstation."""

import os

import bpy as b

p = b.context.preferences.addons["cycles"].preferences
p.compute_device_type = "OPTIX"
p.refresh_devices()
for gpu in p.devices:
    gpu.use = gpu.type == "OPTIX"
s = b.context.scene
if any(g.use for g in p.devices):
    s.cycles.device = "GPU"
    s.cycles.denoiser = "OPTIX"
    s.cycles.denoising_use_gpu = True
s.cycles.samples = int(os.getenv("SAMPLES", "7"))
s.render.resolution_percentage = int(os.getenv("PCT", "100"))

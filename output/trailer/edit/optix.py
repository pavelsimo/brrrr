import bpy as b

s = b.context.scene
p = b.context.preferences.addons["cycles"].preferences
p.compute_device_type = "OPTIX"
p.refresh_devices()
for gpu in p.devices:
    gpu.use = gpu.type == "OPTIX"
    print(gpu.name, gpu.type, gpu.use)
s.cycles.device = "GPU"
s.cycles.samples = 12
s.cycles.denoiser = "OPTIX"
s.cycles.denoising_use_gpu = True
s.cycles.use_adaptive_sampling = False

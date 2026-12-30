"""Re-time the Mirage performance in Blender for the 90-second edit."""

from pathlib import Path
import bpy

s = bpy.context.scene


def retime(f):
    return 1 + (f - 1) * 1.4


assert s.frame_end == 337
for action in bpy.data.actions:
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in bag.fcurves:
                    for key in curve.keyframe_points:
                        l, x, r = key.handle_left.x, key.co.x, key.handle_right.x
                        key.co.x = retime(x)
                        key.handle_left.x = retime(l)
                        key.handle_right.x = retime(r)
                    curve.update()
for mark in s.timeline_markers:
    mark.frame = round(retime(mark.frame))
s.frame_end = 472
s.frame_set(400)
s.render.filepath = "//../../../test-results/cut/ninety/encounter/"
s.render.use_persistent_data = True
bpy.ops.wm.save_as_mainfile(
    filepath=str(Path(__file__).parent.resolve() / "Encounter.blend"), compress=True
)

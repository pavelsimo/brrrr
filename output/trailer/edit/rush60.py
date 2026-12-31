"""Render the full commute from rush.blend at delivery cadence."""

import bpy

scene = bpy.context.scene
scale = 60 / scene.render.fps
scene.render.fps = 60
for marker in scene.timeline_markers:
    marker.frame = 1 + round((marker.frame - 1) * scale)
for action in bpy.data.actions:
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in bag.fcurves:
                    # Keep 07, 08 and the camera paths on the dialogue clock.
                    # Let both streams of passing traffic move faster through the shot.
                    traffic = (
                        action.name.startswith("ExpressAction")
                        and curve.data_path == "location"
                        and curve.array_index == 1
                    )
                    keys = curve.keyframe_points
                    extra = (keys[1].co.y - keys[0].co.y) * 0.65 / 5 if traffic else 0
                    for key in reversed(list(keys)):
                        for point in (key.handle_left, key.handle_right, key.co):
                            point.y += extra * min(6, (point.x - 1) / 24 - 4)
                            point.x = 1 + (point.x - 1) * scale
                        if traffic:
                            key.interpolation = "LINEAR"
                    curve.update()
scene.frame_set(1)
scene.frame_end = 1500

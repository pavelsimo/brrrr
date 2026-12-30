"""Shared ion exhaust for the street escape and GPU landing."""

from math import cos, sin, tau

import bpy as b


# Shared tapered jet, from a white-hot nozzle to an electric blue tip.
def plume_mesh():
    mesh = b.data.meshes.new("Ion exhaust")
    glow = b.data.materials.new("Ion")
    glow.use_nodes = True
    nodes = glow.node_tree.nodes
    link = glow.node_tree.links.new
    nodes.clear()
    height = nodes.new("ShaderNodeSeparateXYZ")
    link(nodes.new("ShaderNodeTexCoord").outputs["Generated"], height.inputs[0])
    ramp = nodes.new("ShaderNodeValToRGB")
    link(height.outputs["Z"], ramp.inputs[0])
    colors = ramp.color_ramp.elements
    colors[0].color = (0, 0, 0, 1)
    colors.new(0.35).color = (0.001, 0.035, 0.3, 1)
    colors.new(0.77).color = (0.01, 0.67, 1, 1)
    emission = nodes.new("ShaderNodeEmission")
    emission.inputs["Strength"].default_value = 4
    link(ramp.outputs[0], emission.inputs[0])
    add = nodes.new("ShaderNodeAddShader")
    link(emission.outputs[0], add.inputs[0])
    link(nodes.new("ShaderNodeBsdfTransparent").outputs[0], add.inputs[1])
    link(add.outputs[0], nodes.new("ShaderNodeOutputMaterial").inputs[0])
    mesh.materials.append(glow)
    vertices, faces = [], []
    for z, radius in [(0, 1), (-0.31, 0.79), (-0.63, 0.43), (-1, 0.01)]:
        for i in range(16):
            a = tau * i / 16
            vertices.append((radius * cos(a), radius * sin(a), z))
    for j in range(3):
        for i in range(16):
            a, c = 16 * j + i, 16 * j + (i + 1) % 16
            faces.append((a, a + 16, c + 16, c))
    mesh.from_pydata(vertices, [], faces)
    return mesh

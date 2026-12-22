"""Create the bottle and deformable parchment sheet for the island."""
import bpy
import math
from pathlib import Path
from mathutils import Vector, noise

ROOT = Path(__file__).resolve().parents[1]
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)


def material(name, color, roughness):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    return mat


def mesh(name, vertices, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(mat)
    return obj


def turn(name, profile, mat, ripple=0):
    sides = 64
    vertices = []
    faces = []
    for radius, z in profile:
        for j in range(sides):
            a = j * math.tau / sides
            r = radius * (1 + ripple * math.sin(a * 5 + z * 13))
            vertices.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(len(profile) - 1):
        for j in range(sides):
            a = i * sides + j
            b = i * sides + (j + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.extend([tuple(reversed(range(sides))), tuple(range(len(vertices) - sides, len(vertices)))])
    obj = mesh(name, vertices, faces, mat)
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices) == 4
    return obj


glass = material('Sea-green glass', (.75, .94, .83), .105)
shader = glass.node_tree.nodes.get('Principled BSDF')
shader.inputs['Transmission Weight'].default_value = 1
shader.inputs['IOR'].default_value = 1.46
turn('BottleGlass', [
    (.045, .046), (.115, .015), (.164, .004), (.184, .017), (.190, .054),
    (.196, .107), (.192, .208), (.177, .315), (.160, .416), (.157, .494),
    (.171, .584), (.180, .673), (.172, .732), (.149, .786), (.115, .837),
    (.087, .893), (.072, .954), (.071, 1.089), (.077, 1.105), (.087, 1.116),
    (.088, 1.155), (.079, 1.174), (.067, 1.175), (.060, 1.164),
    (.059, .952), (.071, .888), (.100, .827), (.137, .776), (.158, .722),
    (.166, .668), (.156, .584), (.144, .496), (.147, .415), (.163, .312),
    (.177, .205), (.179, .110), (.167, .074), (.116, .061), (.045, .076),
], glass, .013)

paper = material('Aged parchment', (.78, .55, .28), .89)
nodes = paper.node_tree.nodes
ink = nodes.new('ShaderNodeVertexColor')
ink.layer_name = 'Paper color'
paper.node_tree.links.new(ink.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])

# The sheet lies in XZ so its exported local axes form an upright page.
# Its height is the parameter used by the web animation to vary the curl.
columns, rows = 38, 64
vertices, faces, colors = [], [], []
for j in range(rows + 1):
    v = j / rows
    for i in range(columns + 1):
        u = i / columns
        side = noise.noise(Vector((v * 39, u * 7, 11)))
        end = noise.noise(Vector((u * 31, v * 8, 19)))
        x = (u - .5) * (1 - (.018 + side * .026) * abs(2 * u - 1)**8)
        z = (v - .5) * 1.25 * (1 - (.017 + end * .029) * abs(2 * v - 1)**8)
        grain = noise.noise(Vector((u * 46, v * 53, 8)))
        mottling = noise.noise(Vector((u * 7, v * 9, 4))) * .04 + grain * .022
        edge = min(u, 1 - u, v, 1 - v)
        worn = max(0, 1 - edge / (.047 + side * .017))**2
        colors.append(tuple(t + mottling - worn * d for t, d in zip(
            (.88, .695, .418), (.40, .39, .30)
        )))
        vertices.append((x, grain * .0015, z))
        if i and j:
            k = len(vertices) - 1
            faces.append((k - columns - 2, k - columns - 1, k, k - 1))
sheet = mesh('Parchment', vertices, faces, paper)
attribute = sheet.data.color_attributes.new(name='Paper color', type='FLOAT_COLOR', domain='POINT')
for color, entry in zip(colors, attribute.data):
    entry.color = (*color, 1)
for face in sheet.data.polygons:
    face.use_smooth = True

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'art/bottle.blend'))
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/bottle.glb'), export_format='GLB')

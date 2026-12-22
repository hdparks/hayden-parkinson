"""Build the editable island scene and export its web-ready model in Blender."""
import bpy
import math
import random
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
random.seed(29)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def material(name, color):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = .86
    return mat

def mesh(name, vertices, faces, materials):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    for mat in materials:
        data.materials.append(mat)
    return obj

def sphere(name, at, size, mat, subdivisions=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, location=at)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    obj.data.materials.append(mat)
    return obj

sand = [material('Sand ' + str(i), c) for i, c in enumerate([
    (.72,.41,.20), (.81,.55,.29), (.89,.65,.38), (.93,.72,.45)
])]
rock = [material('Stone ' + str(i), c) for i, c in enumerate([
    (.27,.24,.18), (.38,.34,.24), (.47,.41,.30)
])]

vertices = [(0, 0, .91)]
segments = 96
rings = [(0.20,.86),(.37,.71),(.54,.46),(.70,.24),(.86,.10),(1,0),(1.13,-.17),(1.23,-.39)]
for radius, height in rings:
    for j in range(segments):
        angle = math.tau*j/segments
        edge = 1 + .075*math.sin(3*angle+.6) + .045*math.cos(5*angle-.4)
        vertices.append((3.52*radius*edge*math.cos(angle),
                         2.64*radius*edge*math.sin(angle),
                         height + .07*(1-radius)*math.sin(2*angle+radius*4)))
faces = [(0,1+j,1+(j+1)%segments) for j in range(segments)]
for ring in range(len(rings)-1):
    a = 1 + ring*segments
    b = a+segments
    for j in range(segments):
        k = (j+1)%segments
        faces.append((a+j,b+j,b+k,a+k))
beach = mesh('Sandbank',vertices,faces,sand)
for face in beach.data.polygons:
    face.use_smooth = True
    ring = face.index//segments
    face.material_index = 3 if ring < 5 else 2 if ring < 6 else 1 if ring < 7 else 0

def seat_on_sand(obj):
    # Measure vertical clearance at the actual vertices, including scale and rotation.
    bpy.context.view_layer.update()
    down = Vector((0, 0, -1))
    clearances = []
    for vertex in obj.data.vertices:
        point = obj.matrix_world @ vertex.co
        hit, surface, _, _ = beach.ray_cast(Vector((point.x, point.y, 2)), down)
        if not hit:
            raise ValueError(f'{obj.name} extends beyond the sandbank')
        clearances.append(point.z - surface.z)
    lowest, highest = min(clearances), max(clearances)
    # Embed the lower third while leaving the top visible.
    obj.location.z -= lowest + (highest - lowest) / 3

for x,y,s in [(-2.18,-.84,.48),(-2.48,-.49,.30),(-1.94,-1.03,.32),
              (1.96,.82,.46),(2.27,.75,.27),(1.65,.97,.29)]:
    obj = sphere('Weathered basalt',(x,y,0),(s,s*.76,s*.62),random.choice(rock))
    obj.rotation_euler = (random.random(),random.random(),random.random()*6)
    seat_on_sand(obj)

# Blender Y maps to negative Z in glTF.
trunk = bpy.data.objects.new('Palm', None)
bpy.context.collection.objects.link(trunk)
trunk.location = (-.42,.19,.78)
bark = [material('Bark ' + str(i),c) for i,c in enumerate([
    (.23,.105,.042),(.38,.19,.075),(.47,.27,.105)
])]
def axis(t):
    return (.92*t**1.65, -.28*t*t, 3.91*t)

v, f = [], []
steps, sides = 76, 13
for i in range(steps+1):
    t = i/steps
    x,y,z = axis(t)
    radius = .23*(1-t)+.095 + .026*(1-t)**9
    radius *= (1.035,1, .96, 1)[i%4]
    for j in range(sides):
        a = math.tau*j/sides
        v.append((x+radius*math.cos(a),y+radius*math.sin(a),z))
for i in range(steps):
    for j in range(sides):
        a = i*sides+j
        b = i*sides+(j+1)%sides
        f.append((a,b,b+sides,a+sides))
stem = mesh('Ringed trunk',v,f,bark)
stem.parent = trunk
for face in stem.data.polygons:
    face.material_index = 0 if face.index//sides%4 == 2 else (1 if face.index%sides%4 else 2)
    face.use_smooth = True

crown = bpy.data.objects.new('Crown', None)
bpy.context.collection.objects.link(crown)
crown.parent = trunk
crown.location = axis(1)
greens = [material('Frond ' + str(i), c) for i,c in enumerate([
    (.029,.16,.078),(.043,.26,.10),(.08,.36,.125),(.17,.43,.12),(.27,.50,.15)
])]
for i in range(11):
    angle = i*2.39996 + .25
    length = random.uniform(2.1,2.8) if i<8 else random.uniform(1.38,1.95)
    rise = random.uniform(.57,1.04) if i<8 else random.uniform(1.25,1.59)
    droop = random.uniform(.15,.58) if i<8 else -.36
    width = random.uniform(.43,.58) if i<8 else .36
    def leaf(t, side, lift=0):
        along = t*length
        cross = side + .11*math.sin(t*math.pi)
        return (along*math.cos(angle)-cross*math.sin(angle),
                along*math.sin(angle)+cross*math.cos(angle),
                rise*math.sin(math.pi*t*.94)-droop*t*t+lift)
    v,f,colors = [],[],[]
    for j in range(22):
        t = j/22
        u = (j+1)/22
        for flank in (-1,1):
            span = flank*width*math.sin(math.pi*(t+.018))**.78
            start = len(v)
            v.extend([leaf(t,0),leaf(min(1,t+.115),span*.9,-.17*abs(span)/width),
                      leaf(min(1,t+.16),span,-.29*abs(span)/width),leaf(u,0)])
            f.extend([(start,start+1,start+3),(start+1,start+2,start+3)])
            colors.extend([random.choice([1,2,2,3,4]),random.choice([0,1,2,3])])
        start = len(v)
        v.extend([leaf(t,-.018,.018),leaf(t,.018,.018),leaf(u,.013,.018),leaf(u,-.013,.018)])
        f.append((start,start+1,start+2,start+3))
        colors.append(4)
    frond = mesh(f'Frond {i+1:02}',v,f,greens)
    frond.parent = crown
    for face, color in zip(frond.data.polygons,colors):
        face.material_index = color

for i in range(4):
    angle = i*math.tau/4+.4
    nut = sphere('Coconut',(.18*math.cos(angle),.18*math.sin(angle),-.16),(.14,.14,.20),bark[1])
    nut.parent = crown

for i in range(70):
    a = random.random()*math.tau
    r = random.uniform(.23,.82)
    x,y = 3.52*r*math.cos(a),2.64*r*math.sin(a)
    s = random.uniform(.018,.059)
    obj = sphere('Sand grain',(x,y,0),(s,s*.81,s*.48),random.choice(sand[:3]),1)
    seat_on_sand(obj)

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art/island.blend'))
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/island.glb'), export_format='GLB')

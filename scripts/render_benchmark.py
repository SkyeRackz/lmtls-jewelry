import bpy
import math
from pathlib import Path
from mathutils import Vector, Matrix

root = Path(__file__).resolve().parents[1]
out = root / 'renders'
out.mkdir(exist_ok=True)

def enum(owner, prop, value):
    choices = owner.bl_rna.properties[prop].enum_items
    if value not in [item.identifier for item in choices]:
        raise ValueError((prop, value))
    setattr(owner, prop, value)

scene = bpy.context.scene
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
try:
    scene.render.engine = 'CYCLES'
except TypeError as error:
    raise RuntimeError('Cycles renderer required') from error
scene.cycles.samples = 96
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 12
scene.cycles.transmission_bounces = 10
scene.render.resolution_x = 1500
scene.render.resolution_y = 1100
scene.render.resolution_percentage = 100
enum(scene.render.image_settings, 'file_format', 'PNG')
scene.render.filepath = str(out / 'LMTLS-ring-full-resolution-closeup.png')
scene.world.use_nodes = True
background = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
background.inputs['Color'].default_value = (0.15, 0.18, 0.23, 1)
background.inputs['Strength'].default_value = 0.12

def material(name, color, metallic=0, roughness=0.4):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    return mat, bsdf

gold, _ = material('Brushed champagne brass', (0.61, 0.40, 0.15), 1, 0.24)
black, _ = material('Blackened case metal', (0.008, 0.009, 0.011), 0.65, 0.29)
velvet, velvet_bsdf = material('Graphite velvet', (0.009, 0.012, 0.011), 0, 0.84)
velvet_bsdf.inputs['Sheen Weight'].default_value = 0.5
nodes = velvet.node_tree.nodes
tex = nodes.new('ShaderNodeTexImage')
tex.image = bpy.data.images.load(str(root / 'public/materials/velour_velvet-normal.jpg'))
enum(tex.image.colorspace_settings, 'name', 'Non-Color')
normal = nodes.new('ShaderNodeNormalMap')
normal.inputs['Strength'].default_value = 0.13
velvet.node_tree.links.new(tex.outputs['Color'], normal.inputs['Color'])
velvet.node_tree.links.new(normal.outputs['Normal'], velvet_bsdf.inputs['Normal'])
marble, marble_bsdf = material('Obsidian marble fine gold veins', (0.007, 0.008, 0.009), 0, 0.23)
marble_bsdf.inputs['Coat Weight'].default_value = 0.28
n = marble.node_tree.nodes
coord = n.new('ShaderNodeTexCoord')
noise = n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 4.5; noise.inputs['Detail'].default_value = 4
wave = n.new('ShaderNodeTexWave'); wave.inputs['Scale'].default_value = 2.5; wave.inputs['Distortion'].default_value = 9
ramp = n.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position = 0.91
ramp.color_ramp.elements[0].color = (0.004, 0.005, 0.006, 1)
ramp.color_ramp.elements[1].position = 0.985
ramp.color_ramp.elements[1].color = (0.25, 0.15, 0.052, 1)
marble.node_tree.links.new(coord.outputs['Generated'], wave.inputs['Vector'])
marble.node_tree.links.new(wave.outputs['Color'], ramp.inputs[0])
marble.node_tree.links.new(ramp.outputs[0], marble_bsdf.inputs['Base Color'])
glass, glass_bsdf = material('Low iron showcase glass', (0.97, 0.99, 0.98), 0, 0.018)
glass_bsdf.inputs['Transmission Weight'].default_value = 1
glass_bsdf.inputs['IOR'].default_value = 1.5
diffuser, diff_bsdf = material('Warm white LED diffuser', (0.95, 0.85, 0.66), 0, 0.3)
diff_bsdf.inputs['Emission Color'].default_value = (1, 0.82, 0.55, 1)
diff_bsdf.inputs['Emission Strength'].default_value = 3

def box(name, loc, size, mat, bevel=0.002):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object; obj.name = name; obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new('Machined edge radius', 'BEVEL'); mod.width = bevel; mod.segments = 3
        obj.modifiers.new('Weighted corner normals', 'WEIGHTED_NORMAL')
    return obj

box('Counter marble plinth', (0, 0, 0.57), (1.5, 0.8, 1.14), marble, 0.008)
box('Brass counter rim', (0, 0, 1.145), (1.52, 0.82, 0.025), gold)
box('Recessed velvet display bed', (0, 0, 1.165), (1.46, 0.76, 0.028), velvet)
box('Rear low iron glass', (0, 0.39, 1.38), (1.48, 0.008, 0.4), glass, 0.001)
for side in [-1, 1]:
    box('Glass side', (side * 0.746, 0, 1.38), (0.008, 0.78, 0.4), glass, 0.001)
    for y in [-0.39, 0.39]:
        box('Gold corner post', (side * 0.75, y, 1.38), (0.013, 0.013, 0.43), gold)
box('Upper LED housing', (0, 0.365, 1.58), (1.48, 0.045, 0.026), black)
box('Recessed luminous strip', (0, 0.35, 1.565), (1.42, 0.018, 0.005), diffuser, 0.001)
box('Fine brass drawer seam', (0, -0.402, 0.97), (1.34, 0.002, 0.003), gold, 0)
box('Counter front plate', (0, -0.405, 0.89), (0.36, 0.008, 0.06), black)

def text(name, content, position, size, rotation, mat):
    curve = bpy.data.curves.new(name, 'FONT'); curve.body = content; curve.size = size
    enum(curve, 'align_x', 'CENTER'); curve.extrude = 0.00015
    obj = bpy.data.objects.new(name, curve); scene.collection.objects.link(obj)
    obj.location = position; obj.rotation_euler = rotation; obj.data.materials.append(mat)
    return obj

text('Counter signature', 'L M T L S', (0, -0.411, 0.88), 0.024, (math.pi/2, 0, 0), gold)
bed_top = 1.165 + 0.028 / 2
foot_height = 0.004
stand_height = 0.046
stand_top = bed_top + foot_height + stand_height
box('Pedestal fine brass foot', (0, -0.045, bed_top + foot_height / 2), (0.081, 0.073, foot_height), gold, 0.0005)
box('Ring pedestal', (0, -0.045, bed_top + foot_height + stand_height / 2), (0.082, 0.074, stand_height), velvet, 0.004)

with bpy.data.libraries.load(str(out / 'Queen-2kt-full-resolution.blend'), link=False) as (source, target):
    target.collections = ['Full-resolution Queen 2kt']
collection = target.collections[0]
scene.collection.children.link(collection)
meshes = list(collection.objects)
points = [o.matrix_world @ Vector(v) for o in meshes for v in o.bound_box]
lo = Vector(tuple(min(p[i] for p in points) for i in range(3)))
hi = Vector(tuple(max(p[i] for p in points) for i in range(3)))
scale = 0.057 / max(hi-lo)
center = (lo + hi) / 2
ring_center_z = stand_top + (hi.z - lo.z) * scale / 2 - 0.0002
placement = Matrix.Translation(Vector((0, -0.045, ring_center_z))) @ Matrix.Scale(scale, 4) @ Matrix.Translation(-center)
for obj in meshes:
    obj.matrix_world = placement @ obj.matrix_world

box('Product name card', (0.115, -0.08, 1.185), (0.10, 0.052, 0.005), black, 0.001)
text('Product engraving', 'ICE QUEEN\n2kt PRINCESS', (0.115, -0.088, 1.188), 0.0065, (0, 0, 0), gold)
box('Room floor', (0, 0, -0.015), (8, 8, 0.03), marble)
box('Background wall', (0, 1.5, 1.6), (8, 0.1, 3.2), marble)
for x in [-1.1, 0.6, 1.4]: box('Architectural gold inset', (x, 1.44, 1.8), (0.012, 0.008, 2.6), gold)

def area(name, location, target, power, size, color):
    data = bpy.data.lights.new(name, 'AREA'); data.energy = power; data.shape = 'DISK'; data.size = size; data.color = color
    obj = bpy.data.objects.new(name, data); scene.collection.objects.link(obj); obj.location = location
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z', 'Y').to_euler()
area('Large neutral key', (0.0, -0.15, 2.3), (0, 0, 1.2), 110, 1.1, (1, 0.94, 0.85))
area('Jewelry edge reflection', (-0.3, -0.3, 1.7), (0, 0, 1.25), 24, 0.2, (0.84, 0.91, 1))
area('Case warm illumination', (0, 0.3, 1.55), (0, -0.1, 1.2), 12, 0.55, (1, 0.85, 0.66))
area('Long soft reflection', (0.5, 0.1, 1.85), (0, 0, 1.25), 45, 0.6, (1, 0.97, 0.9))
data = bpy.data.cameras.new('Benchmark camera'); camera = bpy.data.objects.new('Benchmark camera', data); scene.collection.objects.link(camera)
focus = Vector((0, -0.045, ring_center_z))
camera.location = focus + Vector((0.34, -0.525, 0.332)).normalized() * 0.27
camera.rotation_euler = (focus-camera.location).to_track_quat('-Z', 'Y').to_euler()
data.lens = 85; data.dof.use_dof = True; data.dof.focus_distance = (focus-camera.location).length; data.dof.aperture_fstop = 16
scene.camera = camera
bpy.ops.wm.save_as_mainfile(filepath=str(out / 'LMTLS-ring-full-resolution-closeup.blend'))
bpy.ops.render.render(write_still=True)
print('BENCHMARK_COMPLETE', scene.render.filepath, flush=True)

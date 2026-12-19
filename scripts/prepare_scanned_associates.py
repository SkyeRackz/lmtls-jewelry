"""Private scanned-character look development. Never publishes vendor model files."""
import bpy
import json
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
source_root = Path('/var/folders/m3/c4cpqbvj4b52ms8181btf7v80000gn/T/opencode/renderpeople-offline-audit')
output = root / 'private-character-work'
output.mkdir(exist_ok=True)
results = []
for identifier in ['rp_eric_rigged_001', 'rp_carla_rigged_001']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder = source_root / (identifier + '_FBX')
    bpy.ops.import_scene.fbx(filepath=str(folder / (identifier + '_zup_a.fbx')))
    scene = bpy.context.scene
    meshes = [o for o in scene.objects if o.type == 'MESH']
    rig = next(o for o in scene.objects if o.type == 'ARMATURE')
    for obj in meshes:
        mat = bpy.data.materials.new(identifier + '_PBR')
        mat.use_nodes = True
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
        shader.inputs['Roughness'].default_value = 0.5
        for suffix in ['dif', 'norm', 'gloss']:
            image = bpy.data.images.load(str(folder / 'tex' / (identifier + '_' + suffix + '.jpg')))
            if image.size[0] > 4096:
                image.scale(4096, int(image.size[1] * 4096 / image.size[0]))
            tex = nodes.new('ShaderNodeTexImage'); tex.image = image
            if suffix == 'dif': links.new(tex.outputs['Color'], shader.inputs['Base Color'])
            else:
                image.colorspace_settings.name = next(i.identifier for i in image.colorspace_settings.bl_rna.properties['name'].enum_items if i.identifier == 'Non-Color')
                if suffix == 'norm':
                    normal = nodes.new('ShaderNodeNormalMap'); normal.inputs['Strength'].default_value = 0.7
                    links.new(tex.outputs['Color'], normal.inputs['Color']); links.new(normal.outputs['Normal'], shader.inputs['Normal'])
                else:
                    invert = nodes.new('ShaderNodeInvert'); links.new(tex.outputs['Color'], invert.inputs['Color']); links.new(invert.outputs['Color'], shader.inputs['Roughness'])
        obj.data.materials.clear(); obj.data.materials.append(mat)
    points = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    lower = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    upper = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    height = upper.z - lower.z
    center = (upper + lower) / 2
    # The supplied bone rig includes facial bones, even though it has no blendshapes.
    groups = {g.name: g.index for o in meshes for g in o.vertex_groups}
    facial = {}
    for name in ['jaw', 'eye_l', 'eye_r', 'eyelid_l', 'eyelid_r', 'mouth_l', 'mouth_r']:
        facial[name] = {'bone': name in rig.data.bones, 'weightedVertices': sum(1 for o in meshes for v in o.data.vertices if any(g.group == groups.get(name, -1) and g.weight > 0 for g in v.groups))}
    scene.world = bpy.data.worlds.new('Neutral review world'); scene.world.use_nodes = True
    background = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
    background.inputs['Color'].default_value = (0.09, 0.1, 0.12, 1); background.inputs['Strength'].default_value = 0.35
    for name, offset, energy, size in [('Soft key', (1, -1.5, 1.1), 180, 1), ('Fill', (-1, -0.6, 0.5), 70, 0.8), ('Rim', (0.3, 0.8, 1), 130, 0.6)]:
        data = bpy.data.lights.new(name, 'AREA'); data.energy = energy * height * height; data.size = size * height
        light = bpy.data.objects.new(name, data); scene.collection.objects.link(light)
        light.location = center + Vector(offset) * height
        light.rotation_euler = (center-light.location).to_track_quat('-Z', 'Y').to_euler()
    data = bpy.data.cameras.new('Character review'); camera = bpy.data.objects.new('Character review', data); scene.collection.objects.link(camera)
    focus = Vector((center.x, center.y, lower.z + height * 0.72))
    camera.location = focus + Vector((0.08, -1.1, 0.04)) * height
    camera.rotation_euler = (focus-camera.location).to_track_quat('-Z', 'Y').to_euler(); data.lens = 65
    scene.camera = camera
    try: scene.render.engine = 'CYCLES'
    except TypeError as error: raise RuntimeError('Cycles required') from error
    scene.cycles.samples = 32; scene.cycles.use_denoising = True
    scene.render.resolution_x = 800; scene.render.resolution_y = 1000; scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = next(i.identifier for i in scene.render.image_settings.bl_rna.properties['file_format'].enum_items if i.identifier == 'PNG')
    scene.render.filepath = str(output / (identifier + '-review.png'))
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(output / (identifier + '-review.blend')))
    bpy.ops.render.render(write_still=True)
    results.append({'id': identifier, 'facialBones': facial, 'actions': len(bpy.data.actions), 'status': 'offline material and rig review only'})
(output / 'review.json').write_text(json.dumps(results, indent=2))
print(json.dumps(results, indent=2), flush=True)

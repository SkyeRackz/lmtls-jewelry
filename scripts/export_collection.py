import bpy
import json
import hashlib
from pathlib import Path
from mathutils import Vector

root = Path('/Users/macbooka12/Desktop/Ice Queen')
output = Path(__file__).resolve().parents[1] / 'public' / 'models'
output.mkdir(exist_ok=True)
sources = [
    ('queen-1kt', 'Queen 1kt Princess/ICE_QUEEN_MASTER.blend'),
    ('queen-2kt', 'Queen 2kt Princess/ICE_QUEEN_2CT_MASTER.blend'),
    ('queen-3kt', 'queen 3kt.blend'),
    ('queen-4kt', 'queen 4kt.blend'),
    ('king-1kt', 'King 1 kt Princess/ICE_KING_MASTER.blend'),
]
records = []
for name, relative in sources:
    source = root / relative
    checksum = hashlib.sha256(source.read_bytes()).hexdigest()
    bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    visible = [o for o in scene.objects if o.type == 'MESH' and not o.hide_render and not o.hide_get()]
    depsgraph = bpy.context.evaluated_depsgraph_get()
    copies = []
    for original in visible:
        mesh = original.data.copy()
        obj = bpy.data.objects.new('Display_' + original.name, mesh)
        scene.collection.objects.link(obj)
        obj.matrix_world = original.matrix_world.copy()
        copies.append(obj)
        if len(mesh.polygons) > 600:
            bpy.context.view_layer.objects.active = obj
            modifier = obj.modifiers.new('Web display simplification only', 'DECIMATE')
            modifier.ratio = max(0.01, min(1, 1200 / len(mesh.polygons)))
            bpy.ops.object.modifier_apply(modifier=modifier.name)
    for obj in list(scene.objects):
        if obj not in copies:
            bpy.data.objects.remove(obj, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in copies:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    before = len(obj.data.polygons)
    bounds = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    lower = Vector(tuple(min(v[i] for v in bounds) for i in range(3)))
    upper = Vector(tuple(max(v[i] for v in bounds) for i in range(3)))
    center = (lower + upper) / 2
    dimensions = upper - lower
    # Normalize visualization to 1.8 units; manufacturing millimeters remain in the manifest.
    scale = 1.8 / max(dimensions)
    for vertex in obj.data.vertices:
        vertex.co = (obj.matrix_world @ vertex.co - center) * scale
    obj.matrix_world.identity()
    scene.unit_settings.scale_length = 1
    obj.name = name
    bpy.ops.export_scene.gltf(filepath=str(output / (name + '.glb')), export_format='GLB', use_selection=True, export_animations=False)
    assert hashlib.sha256(source.read_bytes()).hexdigest() == checksum
    record = {'id': name, 'source': str(source), 'sha256': checksum, 'dimensionsMm': list(dimensions), 'displayPolygons': len(obj.data.polygons), 'assetUrl': '/models/' + name + '.glb', 'bytes': (output / (name + '.glb')).stat().st_size}
    records.append(record)
    print('EXPORTED ' + json.dumps(record), flush=True)
(output / 'manifest.json').write_text(json.dumps(records, indent=2))

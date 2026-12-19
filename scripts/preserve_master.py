import bpy
import hashlib
import json
from pathlib import Path

source = Path('/Users/macbooka12/Desktop/Ice Queen/Queen 2kt Princess/ICE_QUEEN_2CT_MASTER.blend')
out = Path(__file__).resolve().parents[1] / 'renders'
checksum = hashlib.sha256(source.read_bytes()).hexdigest()
bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
graph = bpy.context.evaluated_depsgraph_get()
originals = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.hide_render and not o.hide_get()]
collection = bpy.data.collections.new('Full-resolution Queen 2kt')
report = []
for original in originals:
    evaluated = original.evaluated_get(graph)
    mesh = bpy.data.meshes.new_from_object(evaluated, preserve_all_data_layers=True, depsgraph=graph)
    obj = bpy.data.objects.new(original.name + '_exact', mesh)
    obj.matrix_world = original.matrix_world.copy()
    collection.objects.link(obj)
    reference = evaluated.to_mesh(preserve_all_data_layers=True, depsgraph=graph)
    assert len(mesh.vertices) == len(reference.vertices)
    assert len(mesh.polygons) == len(reference.polygons)
    deviation = max(((a.co-b.co).length for a,b in zip(mesh.vertices, reference.vertices)), default=0)
    assert deviation == 0
    evaluated.to_mesh_clear()
    report.append({'object': original.name, 'vertices': len(mesh.vertices), 'polygons': len(mesh.polygons), 'maxLocalVertexDeviation': deviation})
bpy.data.libraries.write(str(out / 'Queen-2kt-full-resolution.blend'), {collection})
assert hashlib.sha256(source.read_bytes()).hexdigest() == checksum
(out / 'Queen-2kt-geometry-verification.json').write_text(json.dumps({'source': str(source), 'sourceSha256': checksum, 'method': 'Full evaluated meshes including source viewport modifier evaluation; no simplification or material edits. Visible non-hidden assembly only.', 'objects': report}, indent=2))
print('VERIFIED', len(report), 'objects with zero local vertex deviation', flush=True)

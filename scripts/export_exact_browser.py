import bpy
import numpy as np
from pathlib import Path
from mathutils import Vector, Matrix
import json

root = Path(__file__).resolve().parents[1]
source = root / 'renders/Queen-2kt-full-resolution.blend'
with bpy.data.libraries.load(str(source), link=False) as (available, target):
    target.collections = ['Full-resolution Queen 2kt']
collection = target.collections[0]
bpy.context.scene.collection.children.link(collection)
objects = list(collection.objects)
points = [o.matrix_world @ Vector(c) for o in objects for c in o.bound_box]
lower = Vector(tuple(min(v[i] for v in points) for i in range(3)))
upper = Vector(tuple(max(v[i] for v in points) for i in range(3)))
center = (lower + upper) / 2
transform = Matrix.Scale(1.8 / max(upper-lower), 4) @ Matrix.Translation(-center)
bpy.ops.object.select_all(action='DESELECT')
for obj in objects:
    obj.matrix_world = transform @ obj.matrix_world
    obj.select_set(True)
bpy.context.view_layer.objects.active = objects[0]
# Joining consolidates draw calls; it does not decimate, remesh or smooth geometry.
vertices_before = sum(len(o.data.vertices) for o in objects)
polygons_before = sum(len(o.data.polygons) for o in objects)
bpy.ops.object.join()
merged = bpy.context.object
assert len(merged.data.vertices) == vertices_before
assert len(merged.data.polygons) == polygons_before
out = root / 'public/models/queen-2kt-exact.glb'
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', use_selection=True, export_animations=False)
(root / 'public/models/queen-2kt-exact.json').write_text(json.dumps({
    'source': str(source), 'vertices': vertices_before, 'polygons': polygons_before,
    'bytes': out.stat().st_size, 'dimensionsMm': list(upper-lower),
    'processing': 'Evaluated master geometry; joined and uniformly normalized only. No decimation. glTF triangulation and float32 export apply.',
}, indent=2))
print('EXACT_EXPORT', out.stat().st_size, vertices_before, flush=True)

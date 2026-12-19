import bpy
import numpy as np
import json
import hashlib
from pathlib import Path

root = Path('/Users/macbooka12/Desktop/Ice Queen')
out = Path(__file__).resolve().parents[1] / 'public/models'
out.mkdir(exist_ok=True)
sources = [('queen-1kt', 'Queen 1kt Princess/ICE_QUEEN_MASTER.blend'), ('queen-2kt', 'Queen 2kt Princess/ICE_QUEEN_2CT_MASTER.blend'), ('queen-3kt', 'queen 3kt.blend'), ('queen-4kt', 'queen 4kt.blend'), ('king-1kt', 'King 1 kt Princess/ICE_KING_MASTER.blend')]
records = []
for name, relative in sources:
    path = root / relative
    checksum = hashlib.sha256(path.read_bytes()).hexdigest()
    if (out / (name + '.npz')).exists():
        records.append({'id': name, 'source': str(path), 'sha256': checksum})
        continue
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    groups = {'metal': [[], [], 0], 'stone': [[], [], 0]}
    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH' or obj.hide_render or obj.hide_get():
            continue
        mesh = obj.data
        mesh.calc_loop_triangles()
        vertices = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
        mesh.vertices.foreach_get('co', vertices)
        vertices = vertices.reshape(-1, 3)
        matrix = np.array(obj.matrix_world)
        vertices = vertices @ matrix[:3, :3].T + matrix[:3, 3]
        triangles = np.empty(len(mesh.loop_triangles) * 3, dtype=np.int32)
        mesh.loop_triangles.foreach_get('vertices', triangles)
        triangles = triangles.reshape(-1, 3)
        indices = np.empty(len(mesh.loop_triangles), dtype=np.int32)
        mesh.loop_triangles.foreach_get('material_index', indices)
        stones = [i for i, m in enumerate(mesh.materials) if m and any(s in m.name.lower() for s in ['diamond', 'gem'])]
        mask = np.isin(indices, stones)
        for key, selected in [('stone', mask), ('metal', ~mask)]:
            faces = triangles[selected]
            if not len(faces): continue
            used, remap = np.unique(faces, return_inverse=True)
            group = groups[key]
            group[0].append(vertices[used]); group[1].append(remap.reshape(-1, 3) + group[2]); group[2] += len(used)
    arrays = {}
    for key, (verts, faces, count) in groups.items():
        arrays[key + '_vertices'] = np.concatenate(verts)
        arrays[key + '_faces'] = np.concatenate(faces)
    np.savez(out / (name + '.npz'), **arrays)
    records.append({'id': name, 'source': str(path), 'sha256': checksum})
    print('EXTRACTED', name, flush=True)
(out / 'sources.json').write_text(json.dumps(records, indent=2))

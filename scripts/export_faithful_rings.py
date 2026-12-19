"""Export evaluated visible jewelry only, without decimation; preserve vertex normals."""
import bpy
import numpy as np
import json
import hashlib
import struct
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = root / 'public/models'
sources = json.loads((out / 'manifest.json').read_text())
excluded = {'Studio_Ground', 'IQ_Dark_Reflective_Surface', 'IQ_NEUTRAL_REFLECTIVE_FLOOR'}
reports = []
for record in sources:
    path = Path(record['source'])
    before = hashlib.sha256(path.read_bytes()).hexdigest()
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    graph = bpy.context.evaluated_depsgraph_get()
    groups = {'metal': [[], [], [], 0], 'stone': [[], [], [], 0]}
    for obj in list(bpy.context.scene.objects):
        if obj.type != 'MESH' or not obj.visible_get() or obj.hide_render or obj.name in excluded: continue
        evaluated = obj.evaluated_get(graph)
        mesh = evaluated.to_mesh(preserve_all_data_layers=True, depsgraph=graph)
        mesh.calc_loop_triangles()
        vertices = np.empty(len(mesh.vertices)*3, np.float32); mesh.vertices.foreach_get('co', vertices); vertices = vertices.reshape(-1,3)
        matrix = np.array(obj.matrix_world)
        vertices = vertices @ matrix[:3,:3].T + matrix[:3,3]
        normals = np.empty(len(mesh.corner_normals)*3, np.float32); mesh.corner_normals.foreach_get('vector', normals); normals = normals.reshape(-1,3)
        normals = normals @ np.linalg.inv(matrix[:3,:3])
        normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12)
        loops = np.empty(len(mesh.loop_triangles)*3, np.int32); mesh.loop_triangles.foreach_get('loops', loops); loops = loops.reshape(-1,3)
        corner_vertices = np.empty(len(mesh.loops), np.int32); mesh.loops.foreach_get('vertex_index', corner_vertices)
        material_indices = np.empty(len(mesh.loop_triangles), np.int32); mesh.loop_triangles.foreach_get('material_index', material_indices)
        gems = [i for i,m in enumerate(mesh.materials) if m and any(t in m.name.lower() for t in ['diamond','gem'])]
        mask = np.isin(material_indices, gems)
        for key, select in [('metal', ~mask), ('stone', mask)]:
            selected = loops[select].reshape(-1)
            if not len(selected): continue
            used, remap = np.unique(selected, return_inverse=True)
            group = groups[key]
            group[0].append(vertices[corner_vertices[used]])
            group[1].append(normals[used])
            group[2].append(remap.reshape(-1,3) + group[3]); group[3] += len(used)
        evaluated.to_mesh_clear()
    data = {k: [np.concatenate(g[0]), np.concatenate(g[1]), np.concatenate(g[2])] for k,g in groups.items()}
    all_positions = np.concatenate([g[0] for g in data.values()]); lower = all_positions.min(0); upper = all_positions.max(0)
    center = (lower+upper)/2; scale = 1.8 / max(upper-lower)
    document = {'asset': {'version':'2.0','generator':'LMTLS evaluated-source export; no decimation'}, 'scene':0,'scenes':[{'nodes':[0,1]}], 'nodes':[], 'meshes':[], 'materials':[
        {'name':'metal','pbrMetallicRoughness':{'baseColorFactor':[0.72,0.51,0.23,1],'metallicFactor':1,'roughnessFactor':0.19}},
        {'name':'stone','pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':0.025}}
    ], 'buffers':[{}], 'bufferViews':[], 'accessors':[]}
    binary = bytearray()
    def accessor(array, component, shape, bounds=False):
        while len(binary)%4: binary.append(0)
        index = len(document['accessors']); view = len(document['bufferViews']); offset = len(binary); binary.extend(array.tobytes())
        document['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':array.nbytes})
        item = {'bufferView':view,'componentType':component,'count':len(array),'type':shape}
        if bounds: item.update(min=array.min(0).tolist(), max=array.max(0).tolist())
        document['accessors'].append(item); return index
    for i,(key,(positions,normals,faces)) in enumerate(data.items()):
        positions = (((positions-center)*scale)[:,[0,2,1]] * [1,1,-1]).astype('<f4')
        normals = (normals[:,[0,2,1]] * [1,1,-1]).astype('<f4')
        attrs = {'POSITION':accessor(positions,5126,'VEC3',True),'NORMAL':accessor(normals,5126,'VEC3')}
        indices = accessor(faces.astype('<u4').reshape(-1),5125,'SCALAR')
        document['meshes'].append({'primitives':[{'attributes':attrs,'indices':indices,'material':i}]}); document['nodes'].append({'mesh':i,'name':key})
    document['buffers'][0]['byteLength'] = len(binary)
    encoded = json.dumps(document,separators=(',',':')).encode(); encoded += b' ' * (-len(encoded)%4); binary += b'\0' * (-len(binary)%4)
    destination = out / (record['id'] + '-faithful.glb')
    with destination.open('wb') as stream:
        stream.write(struct.pack('<III',0x46546c67,2,12+8+len(encoded)+8+len(binary))); stream.write(struct.pack('<II',len(encoded),0x4e4f534a)); stream.write(encoded); stream.write(struct.pack('<II',len(binary),0x004e4942)); stream.write(binary)
    assert before == hashlib.sha256(path.read_bytes()).hexdigest()
    report = {'id':record['id'],'sourceSha256':before,'sourceUnchanged':True,'dimensionsMm':(upper-lower).tolist(),'triangles':sum(len(g[2]) for g in data.values()),'bytes':destination.stat().st_size,'decimation':False,'modifiersEvaluated':True,'splitNormalsPreserved':True}
    reports.append(report); print('FAITHFUL',json.dumps(report),flush=True)
    (out / 'faithful-export-report.json').write_text(json.dumps(reports,indent=2))

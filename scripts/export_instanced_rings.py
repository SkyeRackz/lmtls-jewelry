"""Preserve evaluated geometry and normals; share repeated meshes instead of decimating."""
import bpy
import numpy as np
import hashlib
import json
import struct
from pathlib import Path
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parents[1]
out = root / 'public/models'
records = json.loads((out / 'manifest.json').read_text())
excluded = {'Studio_Ground', 'IQ_Dark_Reflective_Surface', 'IQ_NEUTRAL_REFLECTIVE_FLOOR'}
reports = []
for record in records:
    source = Path(record['source']); checksum = hashlib.sha256(source.read_bytes()).hexdigest()
    bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
    graph = bpy.context.evaluated_depsgraph_get()
    assets = {}; lower = np.full(3, np.inf); upper = np.full(3, -np.inf); object_count = 0
    materials = []; material_ids = {}
    def material_id(mat):
        name = mat.name if mat else 'unassigned'
        if name in material_ids: return material_ids[name]
        node = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if mat and mat.use_nodes else None
        color = list(node.inputs['Base Color'].default_value) if node else [0.7, 0.5, 0.2, 1]
        metal = node.inputs['Metallic'].default_value if node else 1
        rough = node.inputs['Roughness'].default_value if node else 0.3
        item = {'name':name,'pbrMetallicRoughness':{'baseColorFactor':color,'metallicFactor':metal,'roughnessFactor':rough}}
        if node:
            item['extensions'] = {'KHR_materials_ior':{'ior':node.inputs['IOR'].default_value}}
            transmission = node.inputs['Transmission Weight'].default_value
            if transmission: item['extensions']['KHR_materials_transmission'] = {'transmissionFactor':transmission}
        material_ids[name] = len(materials); materials.append(item); return len(materials)-1
    for obj in list(bpy.context.scene.objects):
        if obj.type != 'MESH' or obj.hide_get() or obj.hide_render or obj.name in excluded: continue
        evaluated = obj.evaluated_get(graph); mesh = evaluated.to_mesh(preserve_all_data_layers=True, depsgraph=graph); mesh.calc_loop_triangles()
        positions = np.empty(len(mesh.vertices)*3,np.float32); mesh.vertices.foreach_get('co',positions); positions = positions.reshape(-1,3)
        if not len(positions): evaluated.to_mesh_clear(); continue
        world = np.array(obj.matrix_world); transformed = positions @ world[:3,:3].T + world[:3,3]
        lower = np.minimum(lower,transformed.min(0)); upper = np.maximum(upper,transformed.max(0))
        normals = np.empty(len(mesh.corner_normals)*3,np.float32); mesh.corner_normals.foreach_get('vector',normals); normals = normals.reshape(-1,3)
        corners = np.empty(len(mesh.loops),np.int32); mesh.loops.foreach_get('vertex_index',corners)
        loops = np.empty(len(mesh.loop_triangles)*3,np.int32); mesh.loop_triangles.foreach_get('loops',loops); loops = loops.reshape(-1,3)
        mids = np.empty(len(mesh.loop_triangles),np.int32); mesh.loop_triangles.foreach_get('material_index',mids)
        primitives = []
        for mid in np.unique(mids):
            used, remap = np.unique(loops[mids == mid].reshape(-1),return_inverse=True)
            data = np.concatenate([positions[corners[used]], normals[used]],axis=1).astype('<f4')
            # Exact row deduplication preserves hard edges and all geometric coordinates.
            unique, inverse = np.unique(data,axis=0,return_inverse=True)
            faces = inverse[remap].astype('<u4')
            mat = mesh.materials[int(mid)] if int(mid)<len(mesh.materials) else None
            primitives.append((unique[:,:3].copy(),unique[:,3:].copy(),faces,material_id(mat)))
        digest = hashlib.sha256()
        for p,n,f,m in primitives: digest.update(p.tobytes()); digest.update(n.tobytes()); digest.update(f.tobytes()); digest.update(str(m).encode())
        key = digest.hexdigest()
        if key not in assets: assets[key] = {'primitives':primitives,'transforms':[]}
        assets[key]['transforms'].append(obj.matrix_world.copy()); object_count += 1
        evaluated.to_mesh_clear()
    doc = {'asset':{'version':'2.0','generator':'LMTLS evaluated geometry, exact deduplication, no decimation'},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':materials,'buffers':[{}],'bufferViews':[],'accessors':[], 'extensionsUsed':['EXT_mesh_gpu_instancing','KHR_materials_ior','KHR_materials_transmission'],'extensionsRequired':['EXT_mesh_gpu_instancing']}
    binary = bytearray()
    def acc(array, component, kind, bounds=False):
        array = np.ascontiguousarray(array)
        while len(binary)%4: binary.append(0)
        view = len(doc['bufferViews']); doc['bufferViews'].append({'buffer':0,'byteOffset':len(binary),'byteLength':array.nbytes}); binary.extend(array.tobytes())
        a = {'bufferView':view,'componentType':component,'count':len(array),'type':kind}
        if bounds: a.update(min=array.min(0).tolist(),max=array.max(0).tolist())
        doc['accessors'].append(a); return len(doc['accessors'])-1
    convert = Matrix(((1,0,0,0),(0,0,1,0),(0,-1,0,0),(0,0,0,1)))
    normalize = Matrix.Scale(1.8 / max(upper-lower),4) @ Matrix.Translation(-Vector((lower+upper)/2))
    for asset in assets.values():
        prims = []
        for p,n,f,m in asset['primitives']:
            prims.append({'attributes':{'POSITION':acc(p,5126,'VEC3',True),'NORMAL':acc(n,5126,'VEC3')},'indices':acc(f,5125,'SCALAR'),'material':m})
        mesh_id = len(doc['meshes']); doc['meshes'].append({'primitives':prims})
        translations, rotations, scales = [], [], []
        for transform in asset['transforms']:
            placement = convert @ normalize @ transform
            loc, rot, scale = placement.decompose()
            reconstructed = Matrix.LocRotScale(loc,rot,scale)
            if max(abs(placement[i][j]-reconstructed[i][j]) for i in range(4) for j in range(4)) > 1e-5:
                raise ValueError('Non-TRS transform requires exact matrix export')
            translations.append(list(loc)); rotations.append([rot.x,rot.y,rot.z,rot.w]); scales.append(list(scale))
        node = {'mesh':mesh_id,'extensions':{'EXT_mesh_gpu_instancing':{'attributes':{'TRANSLATION':acc(np.array(translations,dtype='<f4'),5126,'VEC3'),'ROTATION':acc(np.array(rotations,dtype='<f4'),5126,'VEC4'),'SCALE':acc(np.array(scales,dtype='<f4'),5126,'VEC3')}}}}
        doc['scenes'][0]['nodes'].append(len(doc['nodes'])); doc['nodes'].append(node)
    doc['buffers'][0]['byteLength']=len(binary)
    encoded=json.dumps(doc,separators=(',',':')).encode(); encoded+=b' '*(-len(encoded)%4); binary+=b'\0'*(-len(binary)%4)
    destination=out/(record['id']+'-instanced.glb')
    with destination.open('wb') as f:
        f.write(struct.pack('<III',0x46546c67,2,28+len(encoded)+len(binary)));f.write(struct.pack('<II',len(encoded),0x4e4f534a));f.write(encoded);f.write(struct.pack('<II',len(binary),0x004e4942));f.write(binary)
    assert checksum==hashlib.sha256(source.read_bytes()).hexdigest()
    report={'id':record['id'],'sourceSha256':checksum,'objects':object_count,'uniqueGeometryGroups':len(assets),'bytes':destination.stat().st_size,'dimensionsMm':(upper-lower).tolist(),'decimation':False,'evaluatedModifiers':True,'sourceUnchanged':True}
    reports.append(report);print('INSTANCED',json.dumps(report),flush=True)
    (out/'instanced-export-report.json').write_text(json.dumps(reports,indent=2))

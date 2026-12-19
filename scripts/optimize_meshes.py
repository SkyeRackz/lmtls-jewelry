from pathlib import Path
import json
import numpy as np
import trimesh
import fast_simplification

out = Path(__file__).resolve().parents[1] / 'public/models'
records = json.loads((out / 'sources.json').read_text())
for record in records:
    name = record['id']
    data = np.load(out / (name + '.npz'))
    scene = trimesh.Scene()
    all_vertices = np.concatenate([data['metal_vertices'], data['stone_vertices']])
    lower, upper = all_vertices.min(axis=0), all_vertices.max(axis=0)
    center = (lower + upper) / 2
    scale = 1.8 / max(upper - lower)
    for key in ['metal', 'stone']:
        vertices, faces = data[key + '_vertices'], data[key + '_faces']
        if key == 'metal' and len(faces) > 160000:
            vertices, faces = fast_simplification.simplify(vertices, faces, target_count=160000)
        vertices = (vertices - center) * scale
        # Blender Z-up to browser Y-up.
        vertices = vertices[:, [0, 2, 1]] * [1, 1, -1]
        mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
        material = trimesh.visual.material.PBRMaterial(name=key, baseColorFactor=[210, 181, 120, 255] if key == 'metal' else [225, 239, 255, 255], metallicFactor=1 if key == 'metal' else 0.05, roughnessFactor=0.23 if key == 'metal' else 0.07)
        mesh.visual = trimesh.visual.TextureVisuals(material=material)
        scene.add_geometry(mesh, node_name=key)
    (out / (name + '.glb')).write_bytes(scene.export(file_type='glb'))
    record.update(assetUrl='/models/' + name + '.glb', dimensionsMm=(upper-lower).tolist(), bytes=(out / (name + '.glb')).stat().st_size)
    print('READY', name, record['bytes'], flush=True)
(out / 'manifest.json').write_text(json.dumps(records, indent=2))

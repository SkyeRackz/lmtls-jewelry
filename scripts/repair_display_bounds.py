from pathlib import Path
import trimesh
import numpy as np
import shutil
import json

root = Path(__file__).resolve().parents[1]
backup = root / 'backups/display-before-floor-removal'
backup.mkdir(parents=True, exist_ok=True)
reports = []
for name in ['queen-1kt', 'queen-2kt', 'queen-3kt', 'queen-4kt', 'king-1kt']:
    path = root / 'public/models' / (name + '.glb')
    original = backup / path.name
    if not original.exists(): shutil.copy2(path, original)
    scene = trimesh.load(original, force='scene', process=False)
    removed = 0
    for mesh in scene.geometry.values():
        # Studio planes have edges larger than the entire ring; source audit identifies them.
        triangles = mesh.vertices[mesh.faces]
        spans = np.ptp(triangles, axis=1).max(axis=1)
        keep = spans < 0.3
        removed += int((~keep).sum())
        mesh.update_faces(keep); mesh.remove_unreferenced_vertices()
    bounds = scene.bounds
    center = bounds.mean(axis=0)
    scale = 1.8 / max(bounds[1] - bounds[0])
    transform = np.eye(4); transform[:3,:3] *= scale; transform[:3,3] = -center * scale
    scene.apply_transform(transform)
    path.write_bytes(scene.export(file_type='glb'))
    reports.append({'id': name, 'removedLargeStudioTriangles': removed, 'boundsBeforeRefit': bounds.tolist(), 'displayScaleFactor': scale, 'note':'No further jewelry simplification. Earlier display-copy decimation remains; manufacturing sources untouched.'})
    print(reports[-1], flush=True)
(backup / 'repair-report.json').write_text(json.dumps(reports, indent=2))

"""Inspect licensed samples offline; do not put vendor models in public assets."""
import bpy
import zipfile
import io
import json
from pathlib import Path

temp = Path('/var/folders/m3/c4cpqbvj4b52ms8181btf7v80000gn/T/opencode')
target = temp / 'renderpeople-offline-audit'
results = []
with zipfile.ZipFile(temp / 'renderpeople-rigged.zip') as outer:
    for package in outer.namelist():
        if not package.endswith('.zip'): continue
        folder = target / package.removesuffix('.zip')
        with zipfile.ZipFile(io.BytesIO(outer.read(package))) as inner:
            for member in inner.infolist():
                relative = Path(member.filename.replace('\\', '/'))
                if relative.is_absolute() or '..' in relative.parts: raise ValueError('Unsafe archive member')
                if member.is_dir(): continue
                if not (str(relative).endswith('_zup_a.fbx') or str(relative).startswith('tex/')): continue
                destination = folder / relative
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(inner.read(member))
        bpy.ops.wm.read_factory_settings(use_empty=True)
        fbx = next(folder.glob('*_zup_a.fbx'))
        bpy.ops.import_scene.fbx(filepath=str(fbx), use_anim=True)
        meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
        rigs = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE']
        results.append({
            'asset': package, 'sourceFile': str(fbx),
            'meshes': [{'name': o.name, 'vertices': len(o.data.vertices), 'polygons': len(o.data.polygons), 'vertexGroups': len(o.vertex_groups), 'shapeKeys': [k.name for k in o.data.shape_keys.key_blocks] if o.data.shape_keys else [], 'armatureModifier': any(m.type == 'ARMATURE' for m in o.modifiers)} for o in meshes],
            'rigs': [{'name': o.name, 'bones': [b.name for b in o.data.bones]} for o in rigs],
            'actions': [a.name for a in bpy.data.actions],
            'textureFiles': [p.name for p in (folder / 'tex').glob('*')],
        })
out = Path(__file__).resolve().parents[1] / 'docs/scanned-character-audit.json'
out.write_text(json.dumps(results, indent=2))
for r in results:
    print('CANDIDATE', r['asset'], 'vertices', sum(m['vertices'] for m in r['meshes']), 'bones', sum(len(a['bones']) for a in r['rigs']), 'shapeKeys', sum(len(m['shapeKeys']) for m in r['meshes']), 'actions', r['actions'], flush=True)

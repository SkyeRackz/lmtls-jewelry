import bpy
import json
from pathlib import Path

root = Path('/Users/macbooka12/Desktop/Ice Queen')
paths = [root / 'Queen 1kt Princess/ICE_QUEEN_MASTER.blend', root / 'Queen 2kt Princess/ICE_QUEEN_2CT_MASTER.blend', root / 'queen 3kt.blend', root / 'queen 4kt.blend', root / 'King 1 kt Princess/ICE_KING_MASTER.blend']
for path in paths:
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.hide_render and not o.hide_get()]
    print('COLLECTION_RECORD ' + json.dumps({'file': str(path), 'units': bpy.context.scene.unit_settings.scale_length, 'visible_meshes': len(meshes), 'vertices': sum(len(o.data.vertices) for o in meshes), 'objects': [{'name': o.name, 'dimensions': list(o.dimensions), 'materials': [m.name for m in o.data.materials if m]} for o in meshes[:6]]}))

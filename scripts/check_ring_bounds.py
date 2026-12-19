import bpy
import json
from pathlib import Path

source = '/Users/macbooka12/Desktop/Ice Queen/Queen 2kt Princess/ICE_QUEEN_2CT_MASTER.blend'
bpy.ops.wm.open_mainfile(filepath=source, load_ui=False, use_scripts=False)
objects = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.hide_get() and not o.hide_render]
print('OVERSIZED', json.dumps([{'name':o.name,'dimensions':list(o.dimensions)} for o in objects if max(o.dimensions)>80]), flush=True)

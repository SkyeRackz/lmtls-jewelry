import bpy
import json
bpy.ops.wm.open_mainfile(filepath='/Users/macbooka12/Desktop/Ice Queen/Queen 2kt Princess/ICE_QUEEN_2CT_MASTER.blend', load_ui=False, use_scripts=False)
objects = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.hide_get() and not o.hide_render]
objects.sort(key=lambda o:len(o.data.polygons),reverse=True)
print(json.dumps([{'name':o.name,'faces':len(o.data.polygons),'hide_viewport':o.hide_viewport,'visible':o.visible_get(),'collections':[c.name for c in o.users_collection],'modifiers':[(m.name,m.type,m.show_viewport) for m in o.modifiers]} for o in objects[:20]],indent=2),flush=True)

"""Export approved visual candidates privately; validate preserved rigs and clips."""
import bpy
import json
import struct
from pathlib import Path

root = Path(__file__).resolve().parents[1]
folder = root / 'private-character-work'
reports = []
for identifier in ['rp_eric_rigged_001', 'rp_carla_rigged_001']:
    bpy.ops.wm.open_mainfile(filepath=str(folder / (identifier + '-animation-study.blend')), load_ui=False, use_scripts=False)
    rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    actions = [a for a in bpy.data.actions if a.name.startswith(identifier + '_')]
    rig.animation_data.action = None
    for action in actions:
        track = rig.animation_data.nla_tracks.new()
        track.name = action.name.removeprefix(identifier + '_')
        strip = track.strips.new(track.name, 1, action)
        track.mute = True
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    for obj in bpy.context.scene.objects:
        if obj.type == 'MESH': obj.select_set(True)
    bpy.context.view_layer.objects.active = rig
    destination = folder / (identifier + '.glb')
    bpy.ops.export_scene.gltf(filepath=str(destination), export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True)
    with destination.open('rb') as stream:
        stream.read(12)
        length, chunk_type = struct.unpack('<II', stream.read(8))
        data = json.loads(stream.read(length))
    names = [a.get('name') for a in data.get('animations', [])]
    expected = ['Idle', 'Walk', 'Present', 'Point', 'Blink', 'JawOpen']
    assert set(expected).issubset(names), names
    assert len(data.get('skins', [])) > 0
    reports.append({'asset': identifier, 'file': destination.name, 'bytes': destination.stat().st_size, 'animations': names, 'jointCount': sum(len(s['joints']) for s in data['skins']), 'embeddedImages': len(data.get('images', [])), 'status': 'Private export verified structurally; motion appearance and runtime not approved.'})
(folder / 'export-verification.json').write_text(json.dumps(reports, indent=2))
print(json.dumps(reports, indent=2), flush=True)

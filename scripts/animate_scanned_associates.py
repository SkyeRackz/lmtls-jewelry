"""Author inspectable animation studies on the vendor rig, without remeshing it."""
import bpy
import math
import json
from pathlib import Path

output = Path(__file__).resolve().parents[1] / 'private-character-work'
report = []
for identifier in ['rp_eric_rigged_001', 'rp_carla_rigged_001']:
    bpy.ops.wm.open_mainfile(filepath=str(output / (identifier + '-review.blend')), load_ui=False, use_scripts=False)
    rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    rig.animation_data_create()
    clips = []
    for name, duration in [('Idle', 120), ('Walk', 32), ('Present', 60), ('Point', 60), ('Blink', 12), ('JawOpen', 24)]:
        rig.animation_data.action = bpy.data.actions.new(identifier + '_' + name)
        action = rig.animation_data.action
        action.use_fake_user = True
        for frame in range(1, duration + 1):
            t = (frame - 1) / (duration - 1)
            pulse = math.sin(math.pi * t) ** 2
            for bone in rig.pose.bones:
                bone.rotation_mode = next(i.identifier for i in bone.bl_rna.properties['rotation_mode'].enum_items if i.identifier == 'XYZ')
                bone.rotation_euler = (0, 0, 0)
            def rotate(bone, xyz):
                if bone in rig.pose.bones: rig.pose.bones[bone].rotation_euler = xyz
            for side, sign in [('l', 1), ('r', -1)]:
                rotate('upperarm_' + side, (0, 0, sign * 0.35))
                rotate('lowerarm_' + side, (-0.1, 0, 0))
                if name == 'Walk':
                    stride = math.sin(t * math.tau) * sign
                    rotate('upperleg_' + side, (stride * 0.32, 0, 0))
                    rotate('lowerleg_' + side, (max(0, -stride) * 0.42, 0, 0))
                    rotate('upperarm_' + side, (-stride * 0.15, 0, sign * 0.35))
                if name == 'Present':
                    rotate('upperarm_' + side, (-0.35 * pulse, 0, sign * 0.35))
                    rotate('lowerarm_' + side, (-0.1 - 0.85 * pulse, 0, 0))
                    for finger in ['index', 'middle', 'ring', 'pinky']:
                        rotate(finger + '_01_' + side, (0.18 * pulse, 0, 0))
                if name == 'Blink': rotate('eyelid_' + side, (pulse * 0.18, 0, 0))
            if name == 'Idle': rotate('spine_02', (math.sin(t * math.tau) * 0.007, 0, 0))
            if name == 'Point':
                rotate('upperarm_r', (-0.5 * pulse, 0, -0.35 - 0.25 * pulse))
                rotate('lowerarm_r', (-0.1 - 0.4 * pulse, 0, 0))
            if name == 'JawOpen': rotate('jaw', (0.12 * pulse, 0, 0))
            for bone in rig.pose.bones:
                bone.keyframe_insert('rotation_euler', frame=frame, group=bone.name)
        clips.append({'name': action.name, 'frames': duration})
    idle = bpy.data.actions[identifier + '_Idle']
    rig.animation_data.action = idle
    scene = bpy.context.scene; scene.frame_start = 1; scene.frame_end = 120; scene.render.fps = 30; scene.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(output / (identifier + '-animation-study.blend')))
    report.append({'id': identifier, 'clips': clips, 'quality': 'Authored skeletal studies; unapproved motion, no retargeted mocap or speech alignment.'})
(output / 'animation-studies.json').write_text(json.dumps(report, indent=2))
print(json.dumps(report, indent=2))

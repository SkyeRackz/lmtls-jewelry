import sys
from pathlib import Path
import bpy

temp = Path('/var/folders/m3/c4cpqbvj4b52ms8181btf7v80000gn/T/opencode')
sys.path.insert(0, str(temp / 'lmtls-mpfb/src'))
import mpfb
mpfb.get_preference = lambda key: {'mpfb_shelf_label': 'MPFB', 'mpfb_user_data': str(temp / 'mpfb-authoring')}.get(key, '')
original_extension_path = bpy.utils.extension_path_user
bpy.utils.extension_path_user = lambda package, **kwargs: str(temp / 'mpfb-authoring') if package == 'mpfb' else original_extension_path(package, **kwargs)
mpfb.register()
from mpfb.services.humanservice import HumanService
from mpfb.services.exportservice import ExportService
from mpfb.services.targetservice import TargetService

# Authored fictional adults. Numeric body controls are not gender identity labels.
profiles = [
    ('sofia', 0.15, 0.42, 'young_caucasian_female', 'ponytail01', 'female_casualsuit01'),
    ('james', 0.9, 0.55, 'middleage_african_male', 'short02', 'male_casualsuit01'),
    ('mei', 0.1, 0.46, 'middleage_asian_female', 'bob01', 'female_casualsuit02'),
    ('alex', 0.55, 0.44, 'young_caucasian_male', 'short03', 'male_casualsuit04'),
    ('amira', 0.2, 0.5, 'middleage_caucasian_female', 'long01', 'female_casualsuit01'),
    ('rafael', 0.85, 0.48, 'middleage_caucasian_male', 'short04', 'male_casualsuit06'),
    ('imani', 0.45, 0.43, 'young_african_female', 'afro01', 'female_casualsuit02'),
    ('oliver', 0.95, 0.72, 'old_caucasian_male', 'short01', 'male_casualsuit01'),
    ('priya', 0.12, 0.47, 'middleage_asian_female', 'braid01', 'female_casualsuit01'),
    ('noor', 0.5, 0.52, 'middleage_caucasian_male', 'bob02', 'male_casualsuit04'),
    ('kenji', 0.85, 0.58, 'middleage_asian_male', 'short02', 'male_casualsuit06'),
    ('elena', 0.18, 0.68, 'middleage_caucasian_female', 'bob02', 'female_casualsuit01'),
]
index = int(sys.argv[sys.argv.index('--') + 1]) if '--' in sys.argv else 11
identifier, body, age, skin_name, hairstyle, clothing = profiles[index]

assets = temp / 'mh-assets'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
macro = TargetService.get_default_macro_info_dict()
macro.update(gender=body, age=age, height=0.43 + (index % 4) * 0.055, muscle=0.4 + (index % 3) * 0.06, weight=0.43 + (index % 4) * 0.045)
human = HumanService.create_human(macro_detail_dict=macro)
HumanService.set_character_skin(str(assets / f'skins/{skin_name}/{skin_name}.mhmat'), human, skin_type='MAKESKIN')
rig = HumanService.add_builtin_rig(human, 'default')
for relative, kind in [
    (f'clothes/{clothing}/{clothing}.mhclo', 'Clothes'),
    ('eyes/high-poly/high-poly.mhclo', 'Eyes'),
    (f'hair/{hairstyle}/{hairstyle}.mhclo', 'Hair'),
    ('eyebrows/eyebrow001/eyebrow001.mhclo', 'Eyebrows'),
    ('eyelashes/eyelashes01/eyelashes01.mhclo', 'Eyelashes'),
]:
    path = assets / relative
    if path.exists():
        HumanService.add_mhclo_asset(str(path), human, asset_type=kind, subdiv_levels=0)
ExportService.bake_modifiers_remove_helpers(human, bake_masks=True, remove_helpers=True)
for image in bpy.data.images:
    if image.size[0] > 2048:
        image.scale(2048, max(1, int(image.size[1] * 2048 / image.size[0])))
for obj in bpy.context.scene.objects:
    if obj.type == 'MESH':
        for face in obj.data.polygons: face.use_smooth = True
out = Path(__file__).resolve().parents[1] / 'public/characters'
out.mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(out / f'{identifier}.glb'), export_format='GLB', export_animations=False)
print('CHARACTER_EXPORTED', identifier, flush=True)

"""Back up character integration and inspect local archives without publishing them."""
from pathlib import Path
from datetime import datetime
import hashlib
import json
import shutil
import struct
import zipfile
import io

root = Path(__file__).resolve().parents[1]
backup = root / 'backups' / ('character-replacement-' + datetime.now().strftime('%Y%m%d-%H%M%S'))
files = ['src/humanConsultant.js', 'src/Boutique.jsx', 'src/App.jsx', 'src/voices.js', 'shared/catalog.js', 'scripts/create_consultant.py']
files += [str(p.relative_to(root)) for p in (root / 'public/characters').rglob('*') if p.is_file()]
manifest = []
for relative in files:
    source = root / relative
    target = backup / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, target)
    checksum = hashlib.sha256(source.read_bytes()).hexdigest()
    assert checksum == hashlib.sha256(target.read_bytes()).hexdigest()
    manifest.append({'path': relative, 'sha256': checksum})
(backup / 'manifest.json').write_text(json.dumps(manifest, indent=2))
report = {'backup': str(backup), 'existing': [], 'candidates': []}
for path in (root / 'public/characters').glob('*.glb'):
    with path.open('rb') as f:
        f.read(12)
        length, kind = struct.unpack('<II', f.read(8))
        data = json.loads(f.read(length))
    report['existing'].append({'file': path.name, 'skins': len(data.get('skins', [])), 'joints': sum(len(s['joints']) for s in data.get('skins', [])), 'animationClips': len(data.get('animations', [])), 'morphTargets': sum(len(p.get('targets', [])) for m in data.get('meshes', []) for p in m['primitives']), 'images': len(data.get('images', []))})
archive = Path('/var/folders/m3/c4cpqbvj4b52ms8181btf7v80000gn/T/opencode/renderpeople-rigged.zip')
with zipfile.ZipFile(archive) as outer:
    for name in outer.namelist():
        if not name.endswith('.zip'): continue
        with zipfile.ZipFile(io.BytesIO(outer.read(name))) as inner:
            report['candidates'].append({'package': name, 'files': inner.namelist()})
output = root / 'docs/character-audit.json'
output.write_text(json.dumps(report, indent=2))
print(json.dumps(report, indent=2))

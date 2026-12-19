"""Snapshot source outside cloud-backed Documents for reliable local execution."""
from pathlib import Path
import subprocess

source = Path(__file__).resolve().parents[1]
target = Path.home() / '.local/share/lmtls-azure-runtime'
target.mkdir(parents=True, exist_ok=True)
for folder in ('src', 'server', 'shared', 'test', 'e2e'):
    (target / folder).mkdir(exist_ok=True)
    for path in (source / folder).glob('*'):
        if path.is_file():
            (target / folder / path.name).write_bytes(path.read_bytes())
for name in ('package.json', 'package-lock.json', 'index.html', 'vite.config.js', 'playwright.config.js'):
    (target / name).write_bytes((source / name).read_bytes())
for name in ('public', 'private-character-work'):
    path = target / name
    if path.is_symlink():
        path.unlink()
    path.mkdir(exist_ok=True)
    files = (source / name).rglob('*') if name == 'public' else [source / name / f'azure-runtime-{edge}.glb' for edge in (2048, 1024)]
    for asset in files:
        if asset.is_file():
            output = path / asset.relative_to(source / name)
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_bytes(asset.read_bytes())
modules = target / 'node_modules'
if modules.is_symlink():
    modules.unlink()
if not modules.exists():
    subprocess.run(['npm', 'ci', '--no-audit', '--no-fund'], cwd=target, check=True)
subprocess.run(['npm', 'run', 'build'], cwd=target, check=True)
print(f'Runtime snapshot: {target}')
print('Source remains in the original boutique. Re-run this script after edits.')

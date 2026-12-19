"""Create local-only texture tiers; preserve original geometry, skinning and clips."""
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'private-character-work/rp_carla_rigged_001.glb'


def optimize(edge):
    source = SOURCE.read_bytes()
    length, _ = struct.unpack_from('<II', source, 12)
    document = json.loads(source[20:20 + length])
    binary = source[28 + length:]
    replacements = {}
    with tempfile.TemporaryDirectory(prefix='azure-textures-') as temp:
        for index, image in enumerate(document.get('images', [])):
            view = document['bufferViews'][image['bufferView']]
            offset = view.get('byteOffset', 0)
            suffix = '.png' if image['mimeType'] == 'image/png' else '.jpg'
            path = Path(temp) / (str(index) + suffix)
            path.write_bytes(binary[offset:offset + view['byteLength']])
            subprocess.run(['sips', '-Z', str(edge), str(path)], check=True, capture_output=True)
            replacements[image['bufferView']] = path.read_bytes()
    packed = bytearray()
    for index, view in enumerate(document['bufferViews']):
        offset = view.get('byteOffset', 0)
        data = replacements.get(index, binary[offset:offset + view['byteLength']])
        packed.extend(b'\0' * (-len(packed) % 4))
        view['byteOffset'] = len(packed)
        view['byteLength'] = len(data)
        packed.extend(data)
    document['buffers'][0]['byteLength'] = len(packed)
    packed.extend(b'\0' * (-len(packed) % 4))
    header = json.dumps(document, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    output = SOURCE.with_name(f'azure-runtime-{edge}.glb')
    output.write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(header) + len(packed)) +
                       struct.pack('<II', len(header), 0x4E4F534A) + header +
                       struct.pack('<II', len(packed), 0x004E4942) + packed)
    return {'path': output.name, 'bytes': output.stat().st_size,
            'textureMaxEdge': edge, 'joints': len(document['skins'][0]['joints']),
            'clips': [a['name'] for a in document.get('animations', [])],
            'sourceSHA256': hashlib.sha256(source).hexdigest(),
            'geometry': 'unchanged', 'deployment': 'local workstation only'}


if __name__ == '__main__':
    report = [optimize(edge) for edge in (2048, 1024)]
    (ROOT / 'private-character-work/azure-runtime-audit.json').write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))

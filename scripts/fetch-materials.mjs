import { mkdir, writeFile } from 'node:fs/promises';

const directory = new URL('../public/materials/', import.meta.url);
await mkdir(directory, { recursive: true });
const provenance = [];
for (const id of ['marble_01', 'fabric_leather_01', 'velour_velvet']) {
  const response = await fetch(`https://api.polyhaven.com/files/${id}`);
  if (!response.ok) throw new Error(`Material metadata unavailable: ${id}`);
  const files = await response.json();
  for (const [map, keys] of Object.entries({ color: ['Diffuse', 'diff'], normal: ['nor_gl'], roughness: ['Rough', 'rough'] })) {
    const asset = keys.map(key => files[key]?.['1k']?.jpg).find(Boolean);
    if (!asset) continue;
    const download = await fetch(asset.url);
    if (!download.ok) throw new Error(`Download failed: ${asset.url}`);
    await writeFile(new URL(`${id}-${map}.jpg`, directory), Buffer.from(await download.arrayBuffer()));
    provenance.push({ id, map, source: asset.url, license: 'CC0', licenseUrl: 'https://polyhaven.com/license' });
  }
}
await writeFile(new URL('sources.json', directory), JSON.stringify(provenance, null, 2));
console.log(`Downloaded ${provenance.length} CC0 material maps.`);

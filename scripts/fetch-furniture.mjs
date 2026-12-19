import { mkdir, writeFile } from 'node:fs/promises';

const id = 'mid_century_lounge_chair';
const directory = new URL(`../public/furniture/${id}/`, import.meta.url);
await mkdir(new URL('textures/', directory), { recursive: true });
const metadata = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json();
const asset = metadata.gltf['1k'].gltf;
for (const [path, entry] of Object.entries({ [`${id}.gltf`]: asset, ...asset.include })) {
  if (path.includes('..') || path.startsWith('/')) throw new Error('Invalid asset path');
  const response = await fetch(entry.url);
  if (!response.ok) throw new Error(`Failed: ${entry.url}`);
  await writeFile(new URL(path, directory), Buffer.from(await response.arrayBuffer()));
}
await writeFile(new URL('LICENSE-SOURCE.json', directory), JSON.stringify({ name: id, source: `https://polyhaven.com/a/${id}`, license: 'CC0-1.0', licenseUrl: 'https://polyhaven.com/license', files: asset }, null, 2));
console.log('Downloaded CC0 lounge chair and its texture dependencies.');

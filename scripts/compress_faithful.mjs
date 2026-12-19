import { readFile, writeFile } from 'node:fs/promises';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
for (const name of ['queen-1kt', 'queen-2kt', 'queen-3kt', 'queen-4kt', 'king-1kt']) {
  const path = new URL(`../public/models/${name}-faithful.glb`, import.meta.url);
  const file = await readFile(path), jsonLength = file.readUInt32LE(12);
  const doc = JSON.parse(file.subarray(20, 20 + jsonLength));
  const data = file.subarray(28 + jsonLength);
  const chunks = []; let offset = 0;
  for (let index = 0; index < doc.bufferViews.length; index++) {
    const view = doc.bufferViews[index], accessor = doc.accessors.find(a => a.bufferView === index);
    const stride = accessor.type === 'VEC3' ? 12 : 4;
    const original = new Uint8Array(data.subarray(view.byteOffset, view.byteOffset + view.byteLength));
    // ATTRIBUTES mode is byte-preserving, including for scalar index data.
    const encoded = MeshoptEncoder.encodeGltfBuffer(original, accessor.count, stride, 'ATTRIBUTES');
    const decoded = new Uint8Array(original.length);
    MeshoptDecoder.decodeGltfBuffer(decoded, accessor.count, stride, encoded, 'ATTRIBUTES');
    if (!Buffer.from(decoded).equals(Buffer.from(original))) throw new Error(`Lossless verification failed: ${name}`);
    view.buffer = 1;
    view.extensions = { EXT_meshopt_compression: { buffer: 0, byteOffset: offset, byteLength: encoded.length, byteStride: stride, count: accessor.count, mode: 'ATTRIBUTES' } };
    chunks.push(Buffer.from(encoded)); offset += encoded.length;
  }
  doc.buffers = [{ byteLength: offset }, { byteLength: data.length, extensions: { EXT_meshopt_compression: { fallback: true } } }];
  doc.extensionsUsed = ['EXT_meshopt_compression']; doc.extensionsRequired = ['EXT_meshopt_compression'];
  const json = Buffer.from(JSON.stringify(doc)), padding = Buffer.alloc((4-json.length%4)%4, 32);
  const binary = Buffer.concat(chunks), binaryPadding = Buffer.alloc((4-binary.length%4)%4);
  const header = Buffer.alloc(20); header.writeUInt32LE(0x46546c67); header.writeUInt32LE(2,4); header.writeUInt32LE(28+json.length+padding.length+binary.length+binaryPadding.length,8); header.writeUInt32LE(json.length+padding.length,12); header.writeUInt32LE(0x4e4f534a,16);
  const binHeader = Buffer.alloc(8); binHeader.writeUInt32LE(binary.length+binaryPadding.length); binHeader.writeUInt32LE(0x004e4942,4);
  await writeFile(new URL(`../public/models/${name}-verified.glb`,import.meta.url),Buffer.concat([header,json,padding,binHeader,binary,binaryPadding]));
  console.log(name, 'byte-identical decoded geometry', Math.round(offset/1048576), 'MiB');
}

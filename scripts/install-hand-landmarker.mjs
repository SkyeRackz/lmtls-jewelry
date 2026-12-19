import { mkdir, cp, writeFile } from 'node:fs/promises';
const root = new URL('../public/hand-vision/', import.meta.url);
await mkdir(root, { recursive: true });
await cp(new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url), new URL('wasm/', root), { recursive: true });
const url = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const response = await fetch(url); if (!response.ok) throw new Error('Landmarker download failed');
await writeFile(new URL('hand_landmarker.task', root), Buffer.from(await response.arrayBuffer()));
await writeFile(new URL('SOURCE.json', root), JSON.stringify({ source: url, software: '@mediapipe/tasks-vision', softwareLicense: 'Apache-2.0', modelDocumentation: 'https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker', purpose: 'Local hand landmarks; images never sent to Google' }, null, 2));

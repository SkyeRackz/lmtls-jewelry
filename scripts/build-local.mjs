import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

// Rebuild application code without copying the multi-gigabyte CAD asset directory.
const result = await build({
  entryPoints: ['src/main.jsx'], bundle: true, splitting: true, format: 'esm',
  outdir: 'dist/assets', entryNames: 'local-[hash]', chunkNames: 'local-chunk-[hash]',
  jsx: 'automatic', minify: false, metafile: true, target: ['safari16', 'chrome110'],
  define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'info',
});
const entry = Object.entries(result.metafile.outputs).find(([, info]) => info.entryPoint === 'src/main.jsx');
if (!entry) throw new Error('Application entry not built.');
const [script, info] = entry;
const html = (await readFile('index.html', 'utf8')).replace(
  '<script type="module" src="/src/main.jsx"></script>',
  `<script type="module" src="/${script.replace(/^dist\//, '')}"></script>${info.cssBundle ? `\n<link rel="stylesheet" href="/${info.cssBundle.replace(/^dist\//, '')}">` : ''}`,
);
await writeFile('dist/index.html', html);
console.log('Local application rebuilt; existing asset files preserved.');

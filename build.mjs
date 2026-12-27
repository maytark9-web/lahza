import { build } from 'esbuild';
import { cp, mkdir, rm, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const f of await readdir('public')) {
  await cp('public/' + f, 'dist/' + f, { recursive: true });
}
await build({
  entryPoints: ['src/worker.js'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: 'dist/_worker.js',
  minify: false,
  legalComments: 'none',
});
console.log('built dist/');

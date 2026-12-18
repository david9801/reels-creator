// Depuración de animaciones: renderiza un personaje en varios clips y monta una cuadrícula.
// Uso (desde la raíz): npm run poses -- <modelo> <vista_grados> <clip> [<clip>...]  -> /tmp/poses/grid-*.png
import fs from 'node:fs';
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const [modelo, vista = '30', ...clips] = process.argv.slice(2);
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
fs.mkdirSync('/tmp/poses', {recursive: true});
const files = [];
for (const clip of clips) {
  for (const t of [0.2, 0.9]) {
    const inputProps = {modelo, clip, t, vista: Number(vista)};
    const composition = await selectComposition({serveUrl, id: 'Poses', inputProps});
    const out = `/tmp/poses/${modelo}-${clip}-${t}.png`;
    await renderStill({composition, serveUrl, output: out, inputProps, chromiumOptions: {gl: 'swangle'}});
    files.push(out);
  }
}
const args = files.flatMap((f) => ['-i', f]);
const n = files.length;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args, '-filter_complex', files.map((_, i) => `[${i}]scale=300:-1[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${n}:layout=` + files.map((_, i) => `${(i % 6) * 300}_${Math.floor(i / 6) * 400}`).join('|'), `/tmp/poses/grid-${modelo}-${vista}.png`]);
console.log('grid ok');

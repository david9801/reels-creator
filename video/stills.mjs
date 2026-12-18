import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const frames = process.argv.slice(2).map(Number);
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const inputProps = {ep: 'tumadre-001-has-comido'};
const composition = await selectComposition({serveUrl, id: 'Episodio', inputProps});
const files = [];
for (const f of frames) {
  const out = `/tmp/stills/e${f}.png`;
  await renderStill({composition, serveUrl, output: out, inputProps, frame: f, chromiumOptions: {gl: 'swangle'}});
  files.push(out);
}
const n = files.length;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex',
  files.map((_, i) => `[${i}]scale=360:-1[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') +
  (n > 1 ? `xstack=inputs=${n}:layout=` + files.map((_, i) => `${(i % 5) * 360}_${Math.floor(i / 5) * 640}`).join('|') : 'null'),
  '/tmp/stills/grid.png']);
console.log('ok');

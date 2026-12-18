#!/usr/bin/env node
// Renderiza un episodio ya preparado y mide cuánto tarda.
// Uso (desde la raíz): npm run render -- <id> [--still=<frame>] [--concurrency=4]
//   --still=N  renderiza solo el fotograma N a out/<id>-N.png (prueba rápida)
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const VIDEO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(VIDEO, '..', 'out');
const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--'));
const opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
if (!id) {
  console.error('Uso: npm run render -- <id> [--still=<frame>] [--concurrency=N]');
  process.exit(2);
}
if (!fs.existsSync(path.join(VIDEO, 'public', 'ep', id, 'episodio.json'))) {
  console.error(`No existe video/public/ep/${id}/episodio.json: ejecuta antes npm run preparar -- episodios/${id}`);
  process.exit(1);
}
fs.mkdirSync(OUT, {recursive: true});
const t0 = Date.now();
const serveUrl = await bundle({entryPoint: path.join(VIDEO, 'src', 'index.ts')});
const inputProps = {ep: id};
const composition = await selectComposition({serveUrl, id: 'Episodio', inputProps});
const chromiumOptions = {gl: 'swangle'};
const still = opt('still');
if (still !== undefined) {
  const output = path.join(OUT, `${id}-${still}.png`);
  await renderStill({composition, serveUrl, output, inputProps, frame: Number(still), chromiumOptions});
  console.log(`OK ${output} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
} else {
  const output = path.join(OUT, `${id}.mp4`);
  const concurrency = Number(opt('concurrency') ?? os.cpus().length);
  let ultimo = -1;
  await renderMedia({
    composition, serveUrl, outputLocation: output, inputProps, codec: 'h264', concurrency, chromiumOptions,
    imageFormat: 'jpeg', jpegQuality: 92,
    onProgress: ({progress}) => {
      const p = Math.floor(progress * 10);
      if (p !== ultimo) {
        ultimo = p;
        console.log(`${p * 10}% (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
      }
    },
  });
  const seg = (Date.now() - t0) / 1000;
  const stats = {id, frames: composition.durationInFrames, duracionVideo: composition.durationInFrames / composition.fps,
    segundosRender: Math.round(seg), concurrency, cpus: os.cpus().length, fecha: new Date().toISOString()};
  fs.writeFileSync(path.join(OUT, `${id}.json`), JSON.stringify(stats, null, 1));
  console.log(`OK ${output}: ${stats.duracionVideo.toFixed(1)} s de vídeo en ${(seg / 60).toFixed(1)} min`);
}

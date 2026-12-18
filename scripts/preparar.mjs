#!/usr/bin/env node
// Prepara un episodio para render: valida el guion, genera la voz de cada línea con ElevenLabs
// (con tiempos por carácter) y escribe video/public/ep/<id>/episodio.json + audio/*.mp3.
//
// Uso: npm run preparar -- episodios/<id> [--sin-voz]
//   --sin-voz: no llama a ElevenLabs; estima los tiempos (solo para probar el montaje).
// Clave: ELEVENLABS_API_KEY en .env (ver .env.example) o un secreto de red que inyecte la cabecera xi-api-key.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {estimar, limpiar, montarLineas, palabrasDesdeAlineacion} from './lib/tiempos.mjs';
import {validarGuion} from './lib/validar.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = process.argv[2];
const sinVoz = process.argv.includes('--sin-voz');
if (!dir || dir.startsWith('--')) {
  console.error('Uso: npm run preparar -- episodios/<id> [--sin-voz]');
  process.exit(2);
}

const guion = JSON.parse(fs.readFileSync(path.join(dir, 'guion.json'), 'utf8'));
const errores = validarGuion(guion, path.join(ROOT, 'video', 'public', 'models'));
if (errores.length) {
  console.error(`El guion tiene ${errores.length} errores:\n- ${errores.join('\n- ')}`);
  process.exit(1);
}
const voces = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'voces.json'), 'utf8'));
const cuenta = voces[guion.cuenta];
const out = path.join(ROOT, 'video', 'public', 'ep', guion.id);
fs.mkdirSync(path.join(out, 'audio'), {recursive: true});

async function tts(linea, idx, prev, next) {
  const voz = cuenta[guion.reparto[linea.quien].voz];
  if (!voz?.id || voz.id === 'PENDIENTE') throw new Error(`Falta el id de voz de "${linea.quien}" en config/voces.json`);
  const body = {
    text: limpiar(linea.texto),
    model_id: voz.modelo ?? cuenta.modelo,
    voice_settings: voz.ajustes ?? cuenta.ajustes,
    previous_text: prev ? limpiar(prev) : undefined,
    next_text: next ? limpiar(next) : undefined,
    language_code: 'es',
  };
  const headers = {'Content-Type': 'application/json', Accept: 'application/json'};
  if (process.env.ELEVENLABS_API_KEY) headers['xi-api-key'] = process.env.ELEVENLABS_API_KEY;
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voz.id}/with-timestamps?output_format=mp3_44100_128`;
  for (let intento = 0; intento < 3; intento++) {
    const r = await fetch(url, {method: 'POST', headers, body: JSON.stringify(body)});
    if (r.ok) {
      const j = await r.json();
      const audio = `audio/${String(idx).padStart(2, '0')}-${linea.quien}.mp3`;
      fs.writeFileSync(path.join(out, audio), Buffer.from(j.audio_base64, 'base64'));
      return {audio, alineacion: j.normalized_alignment ?? j.alignment};
    }
    const txt = await r.text();
    if (r.status === 429 || r.status >= 500) {
      await new Promise((res) => setTimeout(res, 2000 * (intento + 1)));
      continue;
    }
    throw new Error(`ElevenLabs ${r.status}: ${txt.slice(0, 300)}`);
  }
  throw new Error('ElevenLabs: demasiados reintentos');
}

const duracionAudio = (f) =>
  parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());

const tomas = [];
for (let i = 0; i < guion.lineas.length; i++) {
  const l = guion.lineas[i];
  if (sinVoz) {
    const palabras = estimar(l.texto);
    tomas.push({palabras, duracion: palabras[palabras.length - 1].fin});
  } else {
    const r = await tts(l, i, guion.lineas[i - 1]?.texto, guion.lineas[i + 1]?.texto);
    const duracion = duracionAudio(path.join(out, r.audio));
    tomas.push({palabras: palabrasDesdeAlineacion(l.texto, r.alineacion), duracion, audio: r.audio});
    console.log(`voz ${i + 1}/${guion.lineas.length} (${duracion.toFixed(2)} s)`);
  }
}
const episodio = {...montarLineas(guion, tomas), conVoz: !sinVoz};
fs.writeFileSync(path.join(out, 'episodio.json'), JSON.stringify(episodio, null, 1));
const chars = guion.lineas.reduce((a, l) => a + limpiar(l.texto).length, 0);
console.log(`OK ${guion.id}: ${episodio.lineas.length} líneas, ${episodio.duracion.toFixed(1)} s, ${chars} caracteres`);

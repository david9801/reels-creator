#!/usr/bin/env node
// Prepara un episodio para render: genera la voz de cada línea con ElevenLabs (con tiempos por carácter),
// calcula los tiempos de cada palabra y escribe video/public/ep/<id>/episodio.json + audio/*.mp3.
//
// Uso: node scripts/preparar.mjs episodios/<id> [--sin-voz]
//   --sin-voz: no llama a ElevenLabs; estima los tiempos (solo para probar el montaje).
// Clave: variable ELEVENLABS_API_KEY, o un secreto de red que inyecte la cabecera xi-api-key.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = process.argv[2];
const sinVoz = process.argv.includes('--sin-voz');
if (!dir) throw new Error('Uso: node scripts/preparar.mjs episodios/<id> [--sin-voz]');

const guion = JSON.parse(fs.readFileSync(path.join(dir, 'guion.json'), 'utf8'));
const voces = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'voces.json'), 'utf8'));
const cuenta = voces[guion.cuenta];
const out = path.join(ROOT, 'video', 'public', 'ep', guion.id);
fs.mkdirSync(path.join(out, 'audio'), {recursive: true});

const PAUSA = 0.28; // silencio entre líneas
const PAUSA_ESCENA = 0.5; // extra al cambiar de rótulo
const INICIO = 0.35;

const limpiar = (t) => t.replace(/[«»]/g, '');

async function tts(linea, idx, prev, next) {
  const voz = cuenta[guion.reparto[linea.quien].voz];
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
      const archivo = `audio/${String(idx).padStart(2, '0')}-${linea.quien}.mp3`;
      fs.writeFileSync(path.join(out, archivo), Buffer.from(j.audio_base64, 'base64'));
      return {archivo, alineacion: j.normalized_alignment ?? j.alignment};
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

function duracionAudio(f) {
  const s = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();
  return parseFloat(s);
}

// Palabras de la línea con sus tiempos relativos a partir de la alineación por carácter.
function palabrasDesdeAlineacion(texto, al) {
  const chars = al.characters;
  const ini = al.character_start_times_seconds;
  const fin = al.character_end_times_seconds;
  const limpio = limpiar(texto);
  // emparejamos el texto limpio con la alineación carácter a carácter (ElevenLabs devuelve el mismo texto)
  const words = [];
  let cur = null;
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (/\s/.test(c)) {
      if (cur) words.push(cur);
      cur = null;
      continue;
    }
    if (!cur) cur = {texto: '', inicio: ini[i], fin: fin[i]};
    cur.texto += c;
    cur.fin = fin[i];
  }
  if (cur) words.push(cur);
  // si el recuento no cuadra con el texto original, usamos las palabras del texto con los tiempos repartidos
  const orig = texto.split(/\s+/);
  if (words.length === orig.length) return words.map((w, i) => ({...w, texto: orig[i]}));
  console.warn('Aviso: alineación no cuadra en', JSON.stringify(limpio));
  const t0 = words[0]?.inicio ?? 0;
  const t1 = words[words.length - 1]?.fin ?? orig.length * 0.33;
  return orig.map((w, i) => ({texto: w, inicio: t0 + ((t1 - t0) * i) / orig.length, fin: t0 + ((t1 - t0) * (i + 1)) / orig.length}));
}

function estimar(texto) {
  let t = 0;
  return texto.split(/\s+/).map((w) => {
    const sil = Math.max(1, (w.match(/[aeiouáéíóúü]+/gi) ?? []).length);
    const d = 0.1 + sil * 0.16;
    const p = {texto: w, inicio: t, fin: t + d};
    t += d + (/[.,?!»]$/.test(w) ? 0.22 : 0.03);
    return p;
  });
}

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ]/g, '');

const resultado = [];
let t = INICIO;
for (let i = 0; i < guion.lineas.length; i++) {
  const l = guion.lineas[i];
  if (i > 0 && l.rotulo) t += PAUSA_ESCENA;
  let palabras;
  let archivo = null;
  let dur;
  if (sinVoz) {
    palabras = estimar(l.texto);
    dur = palabras[palabras.length - 1].fin;
  } else {
    const r = await tts(l, i, guion.lineas[i - 1]?.texto, guion.lineas[i + 1]?.texto);
    archivo = r.archivo;
    palabras = palabrasDesdeAlineacion(l.texto, r.alineacion);
    dur = duracionAudio(path.join(out, archivo));
    process.stdout.write(`voz ${i + 1}/${guion.lineas.length} (${dur.toFixed(2)} s)\n`);
  }
  const claves = (l.clave ?? '').split(/\s+/).map(norm);
  resultado.push({
    ...l,
    audio: archivo,
    inicio: t,
    fin: t + dur,
    palabras: palabras.map((p) => ({texto: p.texto, inicio: t + p.inicio, fin: t + p.fin, clave: claves.includes(norm(p.texto))})),
  });
  t += dur + PAUSA;
}
const duracion = t + 1.2;
const episodio = {...guion, lineas: resultado, duracion, conVoz: !sinVoz};
fs.writeFileSync(path.join(out, 'episodio.json'), JSON.stringify(episodio, null, 1));
console.log(`OK ${guion.id}: ${resultado.length} líneas, ${duracion.toFixed(1)} s, ${guion.lineas.reduce((a, l) => a + limpiar(l.texto).length, 0)} caracteres`);

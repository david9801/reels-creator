#!/usr/bin/env node
// Busca voces en la biblioteca de ElevenLabs y genera muestras para elegir.
// Uso:
//   node scripts/voces.mjs buscar female middle_aged    -> lista voces en español (España)
//   node scripts/voces.mjs muestra <voice_id> "texto"     -> guarda out/muestras/<voice_id>.mp3
//   node scripts/voces.mjs anadir <public_owner_id> <voice_id> <nombre>  -> añade una voz compartida a tu cuenta
import fs from 'node:fs';

const H = {'Content-Type': 'application/json'};
if (process.env.ELEVENLABS_API_KEY) H['xi-api-key'] = process.env.ELEVENLABS_API_KEY;
const API = 'https://api.elevenlabs.io';
const [cmd, ...a] = process.argv.slice(2);

if (cmd === 'buscar') {
  const [gender = '', age = ''] = a;
  const q = new URLSearchParams({language: 'es', page_size: '40', sort: 'usage_character_count_1y'});
  if (gender) q.set('gender', gender);
  if (age) q.set('age', age);
  const r = await fetch(`${API}/v1/shared-voices?${q}`, {headers: H});
  const j = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(j));
  for (const v of j.voices) {
    const acc = `${v.accent ?? ''}`.toLowerCase();
    if (/(latin|mexic|argent|colomb|venez|chile|peru)/.test(acc)) continue;
    console.log([v.voice_id, v.public_owner_id, v.name, v.gender, v.age, v.accent, v.use_case, (v.descriptive ?? '')].join(' | '));
  }
} else if (cmd === 'muestra') {
  const [id, texto] = a;
  const r = await fetch(`${API}/v1/text-to-speech/${id}?output_format=mp3_44100_128`, {
    method: 'POST', headers: H,
    body: JSON.stringify({text: texto, model_id: 'eleven_multilingual_v2', language_code: 'es'}),
  });
  if (!r.ok) throw new Error(await r.text());
  fs.mkdirSync('out/muestras', {recursive: true});
  fs.writeFileSync(`out/muestras/${id}.mp3`, Buffer.from(await r.arrayBuffer()));
  console.log('OK', `out/muestras/${id}.mp3`);
} else if (cmd === 'anadir') {
  const [owner, id, nombre] = a;
  const r = await fetch(`${API}/v1/voices/add/${owner}/${id}`, {method: 'POST', headers: H, body: JSON.stringify({new_name: nombre})});
  console.log(r.status, await r.text());
} else {
  console.log('Uso: buscar [gender] [age] | muestra <id> "texto" | anadir <owner> <id> <nombre>');
}

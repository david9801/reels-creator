#!/usr/bin/env node
// Sube un archivo a R2 y muestra su URL pública (la que se pasa a Instagram como video_url).
// Uso: npm run subir -- <archivo> [clave_en_bucket]
//      npm run subir -- --prueba     sube un texto pequeño, lo descarga por la URL pública y lo borra
import fs from 'node:fs';
import path from 'node:path';
import {borrar, configR2, subir} from './lib/r2.mjs';

const args = process.argv.slice(2);
const cfg = configR2();
if (args[0] === '--prueba') {
  const clave = `prueba/conectividad-${Date.now()}.txt`;
  const texto = `prueba de subida ${new Date().toISOString()}\n`;
  const url = await subir(cfg, clave, Buffer.from(texto));
  console.log(`Subido: ${url}`);
  const r = await fetch(url);
  const ok = r.ok && (await r.text()) === texto;
  console.log(ok ? 'Descarga pública: OK' : `Descarga pública: falla (${r.status})`);
  await borrar(cfg, clave);
  console.log('Borrado: OK');
  process.exit(ok ? 0 : 1);
}
const archivo = args[0];
if (!archivo || !fs.existsSync(archivo)) {
  console.error('Uso: npm run subir -- <archivo> [clave] | --prueba');
  process.exit(2);
}
const clave = args[1] ?? `videos/${path.basename(archivo)}`;
const url = await subir(cfg, clave, fs.readFileSync(archivo));
console.log(url);

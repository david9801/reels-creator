#!/usr/bin/env node
// Publica un episodio ya renderizado como Reel en Instagram.
//
// Regla del proyecto: nada se publica sin la orden explícita de una persona. Sin --confirmar solo
// enseña lo que haría (cuenta, vídeo, caption) y comprueba la conexión, sin publicar nada.
//
// Uso: npm run publicar -- <id> [--cuenta=tumadre.dice] [--confirmar]
//      npm run publicar -- --comprobar     comprueba token, permisos y cuota de las cuentas
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {CUENTAS, crearCliente, idCuenta, validarCaption} from './lib/instagram.mjs';
import {borrar, configR2, subir} from './lib/r2.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const ig = crearCliente();

if (args.includes('--comprobar')) {
  for (const cuenta of Object.keys(CUENTAS)) {
    const id = idCuenta(cuenta);
    const [usuario, cuota] = await Promise.all([ig.usuario(id), ig.cuota(id)]);
    console.log(`✓ ${cuenta}: @${usuario}, ${cuota?.quota_usage ?? '?'} de ${cuota?.config?.quota_total ?? '?'} publicaciones en 24 h`);
  }
  process.exit(0);
}

const id = args.find((a) => !a.startsWith('--'));
if (!id) {
  console.error('Uso: npm run publicar -- <id> [--cuenta=...] [--confirmar] | --comprobar');
  process.exit(2);
}
const guion = JSON.parse(fs.readFileSync(path.join(ROOT, 'episodios', id, 'guion.json'), 'utf8'));
const cuenta = opt('cuenta') ?? guion.cuenta;
const igId = idCuenta(cuenta);
const video = path.join(ROOT, 'out', `${id}.mp4`);
const registro = path.join(ROOT, 'episodios', id, 'publicado.json');
const errores = validarCaption(guion.caption);
if (!fs.existsSync(video)) errores.push(`no existe ${path.relative(ROOT, video)}: renderiza antes (npm run render -- ${id})`);
if (fs.existsSync(registro)) errores.push(`ya se publicó (ver ${path.relative(ROOT, registro)})`);
if (errores.length) {
  console.error(`No se puede publicar:\n- ${errores.join('\n- ')}`);
  process.exit(1);
}

const usuario = await ig.usuario(igId);
console.log(`Cuenta: @${usuario}\nVídeo: ${path.relative(ROOT, video)} (${(fs.statSync(video).size / 1e6).toFixed(1)} MB)\nCaption: ${guion.caption}`);
if (!args.includes('--confirmar')) {
  console.log('\nModo prueba: no se ha publicado nada. Añade --confirmar para publicar.');
  process.exit(0);
}

const r2 = configR2();
const clave = `videos/${id}-${Date.now()}.mp4`;
const videoUrl = await subir(r2, clave, fs.readFileSync(video));
console.log(`Subido a R2: ${videoUrl}`);
try {
  const {mediaId, permalink} = await ig.publicarReel(igId, {videoUrl, caption: guion.caption}, {
    onEstado: ({estado}) => console.log(`Instagram: ${estado}`),
  });
  fs.writeFileSync(registro, JSON.stringify({cuenta, mediaId, permalink, fecha: new Date().toISOString()}, null, 1) + '\n');
  console.log(`Publicado: ${permalink}`);
} finally {
  await borrar(r2, clave).catch((e) => console.warn(`Aviso: no se pudo borrar ${clave} de R2: ${e.message}`));
}

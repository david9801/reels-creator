// El repo es público: ninguna clave puede acabar en git.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => execFileSync('git', a, {cwd: ROOT}).toString();
const PATRONES = [
  /sk_[a-f0-9]{40,}/, // ElevenLabs
  /EAA[A-Za-z0-9]{60,}/, // token de Meta
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /AKIA(?!IOSFODNN7EXAMPLE)[0-9A-Z]{16}/, // salvo la clave de ejemplo de la documentación de AWS
  /(ELEVENLABS_API_KEY|META_ACCESS_TOKEN|R2_SECRET_ACCESS_KEY|CLOUDFLARE_API_TOKEN)=\S{8,}/,
  /cfat_[A-Za-z0-9_-]{20,}/, // token de Cloudflare
];

test('ningún archivo del repo contiene claves', () => {
  const archivos = git('ls-files', '--cached', '--others', '--exclude-standard').split('\n').filter(Boolean);
  const malos = [];
  for (const f of archivos) {
    if (/\.(glb|woff2|png|jpg|mp3|mp4)$/.test(f)) continue;
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) continue;
    const txt = fs.readFileSync(p, 'utf8');
    for (const re of PATRONES) if (re.test(txt)) malos.push(`${f} (${re})`);
  }
  assert.deepEqual(malos, []);
});

test('.env está ignorado y .env.example no', () => {
  const ignorado = (f) => {
    try {
      git('check-ignore', '-q', f);
      return true;
    } catch {
      return false;
    }
  };
  assert.ok(ignorado('.env'), '.env debe estar en .gitignore');
  assert.ok(ignorado('video/.env'), 'video/.env debe estar en .gitignore');
  assert.ok(!ignorado('.env.example'), '.env.example debe poder subirse');
});

test('.env.example no trae valores reales', () => {
  const lineas = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8').split('\n');
  for (const l of lineas) {
    if (!l.trim() || l.startsWith('#')) continue;
    const [, valor = ''] = l.split('=');
    assert.equal(valor.trim(), '', `en .env.example las variables van vacías: ${l}`);
  }
});

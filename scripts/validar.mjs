#!/usr/bin/env node
// Valida uno o varios guiones. Uso: npm run validar -- episodios/<id> [episodios/<id2> ...]
// Sin argumentos valida todos los de episodios/.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validarGuion} from './lib/validar.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dirs = process.argv.slice(2);
const lista = dirs.length
  ? dirs
  : fs.readdirSync(path.join(ROOT, 'episodios')).map((d) => path.join(ROOT, 'episodios', d));
let total = 0;
for (const d of lista) {
  const guion = JSON.parse(fs.readFileSync(path.join(d, 'guion.json'), 'utf8'));
  const errores = validarGuion(guion, path.join(ROOT, 'video', 'public', 'models'));
  total += errores.length;
  console.log(errores.length ? `✗ ${guion.id}\n  - ${errores.join('\n  - ')}` : `✓ ${guion.id}`);
}
process.exit(total ? 1 : 0);

import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validarGuion} from '../scripts/lib/validar.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODELOS = path.join(ROOT, 'video', 'public', 'models');
const episodios = fs.readdirSync(path.join(ROOT, 'episodios'));
const leer = (id) => JSON.parse(fs.readFileSync(path.join(ROOT, 'episodios', id, 'guion.json'), 'utf8'));

for (const id of episodios) {
  test(`el guion ${id} es válido`, () => {
    assert.deepEqual(validarGuion(leer(id), MODELOS), []);
  });
}

const base = () => leer(episodios[0]);

test('detecta una escena que no existe', () => {
  const g = base();
  g.lineas[1].escena = 'luna';
  assert.match(validarGuion(g, MODELOS).join('\n'), /escena "luna" no existe/);
});

test('detecta un clip que el modelo no tiene', () => {
  const g = base();
  Object.values(g.escenas)[0].actores[0].clip = 'bailar_tango';
  assert.match(validarGuion(g, MODELOS).join('\n'), /clip "bailar_tango" no existe/);
});

test('detecta una palabra clave que no está en el texto', () => {
  const g = base();
  g.lineas[0].clave = 'paraguas';
  assert.match(validarGuion(g, MODELOS).join('\n'), /clave "paraguas" no aparece/);
});

test('detecta un plano de un actor que no está en la escena', () => {
  const g = base();
  const l = g.lineas.find((x) => g.escenas[x.escena].actores.length === 1);
  l.plano = g.escenas[l.escena].actores[0].id === 'madre' ? 'hijo' : 'madre';
  assert.match(validarGuion(g, MODELOS).join('\n'), /plano "\w+" no válido/);
});

test('exige rótulo en la primera línea', () => {
  const g = base();
  delete g.lineas[0].rotulo;
  assert.match(validarGuion(g, MODELOS).join('\n'), /primera línea debe llevar rótulo/);
});

test('detecta desdeLinea fuera de rango', () => {
  const g = base();
  const esc = Object.values(g.escenas).find((e) => (e.props ?? []).length);
  esc.props[0].desdeLinea = 999;
  assert.match(validarGuion(g, MODELOS).join('\n'), /desdeLinea 999 fuera de rango/);
});

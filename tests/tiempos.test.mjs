import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estimar, limpiar, montarLineas, norm, palabrasDesdeAlineacion, INICIO, PAUSA, PAUSA_ESCENA, COLA} from '../scripts/lib/tiempos.mjs';

// Alineación sintética al estilo de ElevenLabs: cada carácter dura 0,05 s.
const alinear = (texto) => {
  const characters = [...texto];
  return {
    characters,
    character_start_times_seconds: characters.map((_, i) => i * 0.05),
    character_end_times_seconds: characters.map((_, i) => (i + 1) * 0.05),
  };
};

test('norm quita tildes, mayúsculas y puntuación pero conserva la ñ', () => {
  assert.equal(norm('¿Qué?'), 'que');
  assert.equal(norm('«Tú'), 'tu');
  assert.equal(norm('Muñeca,'), 'muñeca');
});

test('limpiar quita las comillas latinas que no se leen', () => {
  assert.equal(limpiar('«Tú verás». Vale.'), 'Tú verás. Vale.');
});

test('palabrasDesdeAlineacion agrupa caracteres en palabras con sus tiempos', () => {
  const ps = palabrasDesdeAlineacion('Ni hola.', alinear('Ni hola.'));
  assert.deepEqual(ps.map((p) => p.texto), ['Ni', 'hola.']);
  assert.equal(ps[0].inicio, 0);
  assert.ok(Math.abs(ps[0].fin - 0.1) < 1e-9);
  assert.ok(Math.abs(ps[1].inicio - 0.15) < 1e-9);
});

test('palabrasDesdeAlineacion conserva el texto original con comillas', () => {
  const texto = '«Tú verás». Vale.';
  const ps = palabrasDesdeAlineacion(texto, alinear(limpiar(texto)));
  assert.deepEqual(ps.map((p) => p.texto), ['«Tú', 'verás».', 'Vale.']);
});

test('palabrasDesdeAlineacion reparte el tiempo si la alineación no cuadra', () => {
  const ps = palabrasDesdeAlineacion('uno dos tres', alinear('unodos tres'));
  assert.equal(ps.length, 3);
  for (let i = 1; i < ps.length; i++) assert.ok(ps[i].inicio >= ps[i - 1].fin - 1e-9);
});

test('estimar da tiempos crecientes y sin solapes', () => {
  const ps = estimar('Llamas a tu madre. Para una cosa rápida.');
  assert.equal(ps.length, 8);
  for (const p of ps) assert.ok(p.fin > p.inicio);
  for (let i = 1; i < ps.length; i++) assert.ok(ps[i].inicio >= ps[i - 1].fin);
});

test('montarLineas encadena líneas con pausas y marca las palabras clave', () => {
  const guion = {
    id: 'x',
    lineas: [
      {quien: 'narrador', texto: 'Ni hola.', clave: 'hola', escena: 'a', plano: 'general', rotulo: 'LUNES'},
      {quien: 'madre', texto: '¿Has comido?', clave: 'comido', escena: 'a', plano: 'general'},
      {quien: 'madre', texto: 'Vale.', clave: 'vale', escena: 'b', plano: 'general', rotulo: 'MARTES'},
    ],
  };
  const tomas = guion.lineas.map((l) => ({palabras: estimar(l.texto), duracion: 1}));
  const ep = montarLineas(guion, tomas);
  const casi = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
  casi(ep.lineas[0].inicio, INICIO);
  casi(ep.lineas[1].inicio, INICIO + 1 + PAUSA);
  casi(ep.lineas[2].inicio, INICIO + 2 + 2 * PAUSA + PAUSA_ESCENA);
  casi(ep.duracion, ep.lineas[2].fin + PAUSA + COLA);
  assert.deepEqual(ep.lineas[1].palabras.map((p) => p.clave), [false, true]);
  assert.equal(ep.lineas[0].audio, null);
});

test('montarLineas exige una toma por línea', () => {
  assert.throws(() => montarLineas({lineas: [{texto: 'a'}]}, []));
});

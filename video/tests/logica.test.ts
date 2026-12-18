import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  ADELANTO_CORTE, aperturaBoca, bloqueVisible, bloques, indiceLinea, rotuloActivo, textoSubtitulo, tramoEscena, tramosActor,
} from '../src/logica.ts';
import type {Episodio, Palabra} from '../src/tipos.ts';

const pal = (texto: string, inicio: number, clave = false): Palabra => ({texto, inicio, fin: inicio + 0.3, clave});

const ep: Episodio = {
  id: 't', cuenta: 'c', titulo: 't', conVoz: false, duracion: 10,
  reparto: {narrador: {voz: 'n'}, madre: {modelo: 'madre', voz: 'm'}},
  escenas: {
    casa: {decorado: 'piso', actores: [{id: 'madre', pos: [0, 0, 0], giro: 0, clip: 'idle', clipHabla: 'talk',
      entra: {desde: [-3, 0], seg: 1, clip: 'walk'}}]},
    cocina: {decorado: 'cocina', actores: [{id: 'madre', pos: [0, 0, 0], giro: 0, clip: 'phone'}]},
  },
  lineas: [
    {quien: 'narrador', texto: 'Llega tu madre.', escena: 'casa', plano: 'general', rotulo: 'LUNES', audio: null,
      inicio: 0.5, fin: 1.5, palabras: [pal('Llega', 0.5), pal('tu', 0.9), pal('madre.', 1.2, true)]},
    {quien: 'madre', texto: '¿Has comido?', escena: 'casa', plano: 'madre', audio: null,
      inicio: 2, fin: 3, palabras: [pal('¿Has', 2), pal('comido?', 2.5, true)]},
    {quien: 'madre', texto: 'Vale.', escena: 'cocina', plano: 'madre', rotulo: 'MARTES', audio: null,
      inicio: 4, fin: 4.5, palabras: [pal('Vale.', 4)]},
  ],
};

test('indiceLinea corta de plano un poco antes de que suene la línea', () => {
  assert.equal(indiceLinea(ep, 0), 0);
  assert.equal(indiceLinea(ep, 2 - ADELANTO_CORTE - 0.01), 0);
  assert.equal(indiceLinea(ep, 2 - ADELANTO_CORTE), 1);
  assert.equal(indiceLinea(ep, 9), 2);
});

test('tramoEscena agrupa líneas seguidas de la misma escena', () => {
  assert.deepEqual(tramoEscena(ep, 1), {i0: 0, i1: 1, inicio: 0});
  assert.deepEqual(tramoEscena(ep, 2), {i0: 2, i1: 2, inicio: 4 - ADELANTO_CORTE});
});

test('tramosActor: entra caminando, reposa, habla y vuelve a reposo', () => {
  const a = ep.escenas.casa.actores[0];
  const ts = tramosActor(ep, a, 0, 1, 0);
  assert.deepEqual(ts.map((x) => x.clip), ['walk', 'idle', 'talk', 'idle']);
  assert.equal(ts[1].inicio, 1);
  assert.equal(ts[2].inicio, 2);
});

test('tramosActor no repite tramos cuando el clip no cambia', () => {
  const a = ep.escenas.cocina.actores[0];
  assert.deepEqual(tramosActor(ep, a, 2, 2, 4 - ADELANTO_CORTE).map((x) => x.clip), ['phone']);
});

test('bloques corta cada 3 palabras y tras puntuación', () => {
  const ps = ['Ahí', 'está.', 'La', 'pregunta', 'trampa', 'de', 'siempre'].map((t, i) => pal(t, i));
  assert.deepEqual(bloques(ps).map((b) => b.map((p) => p.texto).join(' ')), ['Ahí está.', 'La pregunta trampa', 'de siempre']);
});

test('bloqueVisible muestra el bloque de la última palabra dicha y nada en los silencios', () => {
  assert.equal(bloqueVisible(ep, 0.2), null);
  assert.deepEqual(bloqueVisible(ep, 1.3)!.palabras.map((p) => p.texto), ['Llega', 'tu', 'madre.']);
  assert.equal(bloqueVisible(ep, 3.7), null);
  assert.equal(bloqueVisible(ep, 4.1)!.linea, 2);
});

test('textoSubtitulo pasa a mayúsculas y quita comillas y punto final', () => {
  assert.equal(textoSubtitulo('«verás».'), 'VERÁS');
  assert.equal(textoSubtitulo('¿comido?'), '¿COMIDO?');
});

test('rotuloActivo dura hasta el siguiente rótulo', () => {
  assert.equal(rotuloActivo(ep, 0), null);
  assert.equal(rotuloActivo(ep, 3)!.texto, 'LUNES');
  assert.equal(rotuloActivo(ep, 4)!.texto, 'MARTES');
});

test('aperturaBoca solo abre la boca de quien habla y mientras dice palabras', () => {
  assert.equal(aperturaBoca(ep, 'madre', 1), 0);
  assert.ok(aperturaBoca(ep, 'madre', 2.1) > 0);
  assert.equal(aperturaBoca(ep, 'madre', 2.4), 0);
  assert.equal(aperturaBoca(ep, 'hijo', 2.1), 0);
});

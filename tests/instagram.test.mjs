import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GRAPH, crearCliente, estadoContenedor, idCuenta, paramsReel, validarCaption} from '../scripts/lib/instagram.mjs';

test('idCuenta lee el ID de la variable de cada cuenta', () => {
  assert.equal(idCuenta('tumadre.dice', {IG_USER_ID_TUMADRE: '17841400000000000'}), '17841400000000000');
  assert.throws(() => idCuenta('tumadre.dice', {}), /IG_USER_ID_TUMADRE/);
  assert.throws(() => idCuenta('otra.cuenta', {}), /desconocida/);
});

test('validarCaption aplica los límites de Instagram', () => {
  assert.deepEqual(validarCaption('Hola #tumadredice'), []);
  assert.match(validarCaption('').join(), /vacío/);
  assert.match(validarCaption('a'.repeat(2201)).join(), /2.200/);
  assert.match(validarCaption(Array.from({length: 31}, (_, i) => `#t${i}`).join(' ')).join(), /31 hashtags/);
});

test('paramsReel pide un Reel compartido en el feed', () => {
  assert.deepEqual(paramsReel({videoUrl: 'https://x/v.mp4', caption: 'c'}),
    {media_type: 'REELS', video_url: 'https://x/v.mp4', caption: 'c', share_to_feed: 'true'});
});

test('estadoContenedor', () => {
  assert.equal(estadoContenedor({status_code: 'FINISHED'}), 'listo');
  assert.equal(estadoContenedor({status_code: 'IN_PROGRESS'}), 'esperar');
  assert.throws(() => estadoContenedor({status_code: 'ERROR', status: 'formato no válido'}), /formato no válido/);
  assert.throws(() => estadoContenedor({status_code: 'EXPIRED'}), /EXPIRED/);
});

// Graph API falsa que registra las llamadas
function grafoFalso(estados) {
  const llamadas = [];
  const f = async (url, {method, body}) => {
    const u = new URL(url);
    llamadas.push({method, ruta: u.pathname.replace('/v23.0', ''), params: Object.fromEntries(method === 'GET' ? u.searchParams : body)});
    const ruta = u.pathname;
    let j;
    if (method === 'POST' && ruta.endsWith('/media')) j = {id: 'C1'};
    else if (method === 'GET' && ruta.endsWith('/C1')) j = {status_code: estados.shift()};
    else if (method === 'POST' && ruta.endsWith('/media_publish')) j = {id: 'M1'};
    else if (method === 'GET' && ruta.endsWith('/M1')) j = {permalink: 'https://www.instagram.com/reel/abc/'};
    else j = {error: {message: 'ruta inesperada'}};
    return {ok: !j.error, status: j.error ? 400 : 200, json: async () => j};
  };
  return {f, llamadas};
}

test('publicarReel crea el contenedor, espera a FINISHED y publica', async () => {
  const {f, llamadas} = grafoFalso(['IN_PROGRESS', 'IN_PROGRESS', 'FINISHED']);
  const esperas = [];
  const ig = crearCliente({fetch: f, token: 't', esperar: async (ms) => esperas.push(ms)});
  const r = await ig.publicarReel('17841400000000000', {videoUrl: 'https://x/v.mp4', caption: 'c'}, {intervaloMs: 5});
  assert.deepEqual(r, {mediaId: 'M1', permalink: 'https://www.instagram.com/reel/abc/'});
  assert.deepEqual(esperas, [5, 5]);
  assert.deepEqual(llamadas.map((l) => `${l.method} ${l.ruta}`), [
    'POST /17841400000000000/media', 'GET /C1', 'GET /C1', 'GET /C1', 'POST /17841400000000000/media_publish', 'GET /M1',
  ]);
  assert.equal(llamadas[0].params.media_type, 'REELS');
  assert.equal(llamadas[4].params.creation_id, 'C1');
});

test('publicarReel no publica si Instagram da error al procesar', async () => {
  const {f, llamadas} = grafoFalso(['IN_PROGRESS', 'ERROR']);
  const ig = crearCliente({fetch: f, token: 't', esperar: async () => {}});
  await assert.rejects(ig.publicarReel('1', {videoUrl: 'u', caption: 'c'}), /no pudo procesar/);
  assert.ok(!llamadas.some((l) => l.ruta.endsWith('/media_publish')));
});

test('la API usa la versión fijada de Graph', () => {
  assert.match(GRAPH, /graph\.facebook\.com\/v\d+\.0$/);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {codificarClave, configR2, firmarSigV4, tipoContenido, urlApi, urlObjeto, urlPublica, usaS3} from '../scripts/lib/r2.mjs';

const env = {R2_ACCOUNT_ID: 'a'.repeat(32), R2_BUCKET: 'reels', R2_PUBLIC_URL: 'https://pub-x.r2.dev/'};

test('configR2 lee el entorno y quita la barra final de la URL pública', () => {
  const c = configR2(env);
  assert.equal(c.publica, 'https://pub-x.r2.dev');
  assert.equal(c.accessKeyId, undefined);
});

test('configR2 dice qué variables faltan', () => {
  assert.throws(() => configR2({}), /R2_ACCOUNT_ID, R2_BUCKET, R2_PUBLIC_URL/);
  assert.throws(() => configR2({...env, R2_ACCOUNT_ID: 'xx'}), /32 caracteres/);
});

test('las URLs de objeto y pública codifican la clave', () => {
  const c = configR2(env);
  assert.equal(codificarClave('vídeos/¿has comido?.mp4'), 'v%C3%ADdeos/%C2%BFhas%20comido%3F.mp4');
  assert.equal(urlObjeto(c, 'videos/a b.mp4'), `https://${'a'.repeat(32)}.r2.cloudflarestorage.com/reels/videos/a%20b.mp4`);
  assert.equal(urlPublica(c, 'videos/a.mp4'), 'https://pub-x.r2.dev/videos/a.mp4');
});

test('tipoContenido según la extensión', () => {
  assert.equal(tipoContenido('a/b.MP4'), 'video/mp4');
  assert.equal(tipoContenido('a/b.bin'), 'application/octet-stream');
});

// Vector oficial de AWS (documentación de SigV4 para S3, ejemplo "GET Object"), adaptado a región y host.
test('firmarSigV4 coincide con el ejemplo oficial de AWS', () => {
  const cab = firmarSigV4({
    metodo: 'GET',
    url: 'https://examplebucket.s3.amazonaws.com/test.txt',
    cabeceras: {Range: 'bytes=0-9'},
    accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
    secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
    fecha: new Date('2013-05-24T00:00:00Z'),
    region: 'us-east-1',
  });
  assert.equal(cab['x-amz-date'], '20130524T000000Z');
  assert.equal(cab['x-amz-content-sha256'], 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(
    cab.Authorization,
    'AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, ' +
      'SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, ' +
      'Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41',
  );
});

test('por defecto usa la API de Cloudflare y con claves S3 usa el endpoint S3', () => {
  const c = configR2(env);
  assert.equal(usaS3(c), false);
  assert.equal(urlApi(c, 'videos/a b.mp4'),
    `https://api.cloudflare.com/client/v4/accounts/${'a'.repeat(32)}/r2/buckets/reels/objects/videos%2Fa%20b.mp4`);
  assert.equal(usaS3(configR2({...env, R2_ACCESS_KEY_ID: 'k', R2_SECRET_ACCESS_KEY: 's'})), true);
});

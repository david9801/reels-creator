// Subida de archivos a Cloudflare R2 (API compatible con S3).
//
// Dos modos:
// - API de Cloudflare (por defecto): PUT/DELETE a api.cloudflare.com con un token Bearer. En la nube el
//   proxy del entorno inyecta la cabecera Authorization (secreto de red), así el código no ve el token.
//   En local se puede poner CLOUDFLARE_API_TOKEN en .env. Límite: 300 MB por objeto.
// - S3 con SigV4: si hay R2_ACCESS_KEY_ID y R2_SECRET_ACCESS_KEY en .env, firmamos aquí y vamos al
//   endpoint compatible con S3. (El proxy no puede firmar SigV4 fuera de amazonaws.com.)
import crypto from 'node:crypto';

const sha256 = (d) => crypto.createHash('sha256').update(d).digest('hex');
const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();

/** Lee la configuración de R2 de las variables de entorno y avisa de lo que falta. */
export function configR2(env = process.env) {
  const cfg = {
    cuenta: env.R2_ACCOUNT_ID ?? '',
    bucket: env.R2_BUCKET ?? '',
    publica: (env.R2_PUBLIC_URL ?? '').replace(/\/+$/, ''),
    accessKeyId: env.R2_ACCESS_KEY_ID || undefined,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY || undefined,
    tokenApi: env.CLOUDFLARE_API_TOKEN || undefined,
  };
  const faltan = [
    ['R2_ACCOUNT_ID', cfg.cuenta],
    ['R2_BUCKET', cfg.bucket],
    ['R2_PUBLIC_URL', cfg.publica],
  ].filter(([, v]) => !v).map(([k]) => k);
  if (faltan.length) throw new Error(`Faltan variables de R2: ${faltan.join(', ')} (ver .env.example)`);
  if (!/^[a-f0-9]{32}$/.test(cfg.cuenta)) throw new Error('R2_ACCOUNT_ID debe ser el ID de cuenta de 32 caracteres hex');
  if (!/^https:\/\//.test(cfg.publica)) throw new Error('R2_PUBLIC_URL debe empezar por https://');
  return cfg;
}

/** Codifica cada segmento de la ruta como exige S3 (RFC 3986), manteniendo las barras. */
export const codificarClave = (clave) =>
  clave.split('/').map((s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())).join('/');

export const hostR2 = (cfg) => `${cfg.cuenta}.r2.cloudflarestorage.com`;
export const urlObjeto = (cfg, clave) => `https://${hostR2(cfg)}/${cfg.bucket}/${codificarClave(clave)}`;
export const urlApi = (cfg, clave) =>
  `https://api.cloudflare.com/client/v4/accounts/${cfg.cuenta}/r2/buckets/${cfg.bucket}/objects/${encodeURIComponent(clave)}`;
export const usaS3 = (cfg) => Boolean(cfg.accessKeyId && cfg.secretAccessKey);
export const urlPublica = (cfg, clave) => `${cfg.publica}/${codificarClave(clave)}`;

/**
 * Cabeceras SigV4 para una petición a R2 (región "auto", servicio "s3").
 * Devuelve las cabeceras a añadir: x-amz-date, x-amz-content-sha256 y Authorization.
 */
export function firmarSigV4({metodo, url, cuerpo, cabeceras = {}, accessKeyId, secretAccessKey, fecha = new Date(), region = 'auto'}) {
  const u = new URL(url);
  const amzDate = fecha.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dia = amzDate.slice(0, 8);
  const hashCuerpo = sha256(cuerpo ?? '');
  const todas = {...cabeceras, host: u.host, 'x-amz-content-sha256': hashCuerpo, 'x-amz-date': amzDate};
  const nombres = Object.keys(todas).map((k) => k.toLowerCase()).sort();
  const canonCab = nombres.map((k) => `${k}:${String(todas[Object.keys(todas).find((x) => x.toLowerCase() === k)]).trim()}\n`).join('');
  const firmadas = nombres.join(';');
  const query = [...u.searchParams].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  const canonica = [metodo, u.pathname, query, canonCab, firmadas, hashCuerpo].join('\n');
  const ambito = `${dia}/${region}/s3/aws4_request`;
  const aFirmar = ['AWS4-HMAC-SHA256', amzDate, ambito, sha256(canonica)].join('\n');
  let k = hmac('AWS4' + secretAccessKey, dia);
  for (const p of [region, 's3', 'aws4_request']) k = hmac(k, p);
  const firma = crypto.createHmac('sha256', k).update(aFirmar).digest('hex');
  return {
    'x-amz-date': amzDate,
    'x-amz-content-sha256': hashCuerpo,
    Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${ambito}, SignedHeaders=${firmadas}, Signature=${firma}`,
  };
}

const TIPOS = {mp4: 'video/mp4', png: 'image/png', jpg: 'image/jpeg', json: 'application/json', txt: 'text/plain'};
export const tipoContenido = (clave) => TIPOS[clave.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';

async function peticion(cfg, metodo, clave, cuerpo, extra = {}) {
  if (usaS3(cfg)) {
    const url = urlObjeto(cfg, clave);
    const firma = firmarSigV4({metodo, url, cuerpo, cabeceras: extra, accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey});
    return fetch(url, {method: metodo, headers: {...extra, ...firma}, body: cuerpo});
  }
  const headers = {...extra};
  if (cfg.tokenApi) headers.Authorization = `Bearer ${cfg.tokenApi}`;
  return fetch(urlApi(cfg, clave), {method: metodo, headers, body: cuerpo});
}

/** Sube un Buffer a R2 y devuelve su URL pública. */
export async function subir(cfg, clave, datos) {
  if (datos.length > 300 * 1024 * 1024 && !usaS3(cfg)) throw new Error('La API de Cloudflare admite hasta 300 MB');
  const r = await peticion(cfg, 'PUT', clave, datos, {'Content-Type': tipoContenido(clave)});
  if (!r.ok) throw new Error(`R2 PUT ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return urlPublica(cfg, clave);
}

/** Borra un objeto de R2 (por ejemplo, tras publicar). */
export async function borrar(cfg, clave) {
  const r = await peticion(cfg, 'DELETE', clave, undefined);
  if (!r.ok && r.status !== 404) throw new Error(`R2 DELETE ${r.status}: ${(await r.text()).slice(0, 300)}`);
}

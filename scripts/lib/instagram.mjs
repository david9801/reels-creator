// Publicación de Reels con la Instagram Graph API (Content Publishing).
// https://developers.facebook.com/docs/instagram-platform/content-publishing
//
// El token del usuario del sistema de Meta lo inyecta el proxy (secreto de red Bearer para
// graph.facebook.com). En local se puede poner META_ACCESS_TOKEN en .env.

export const GRAPH = 'https://graph.facebook.com/v23.0';

/** Cuentas conocidas y la variable de entorno con su ID de usuario de Instagram. */
export const CUENTAS = {
  'tumadre.dice': 'IG_USER_ID_TUMADRE',
  'tuhijo.dice': 'IG_USER_ID_TUHIJO',
};

export function idCuenta(cuenta, env = process.env) {
  const v = CUENTAS[cuenta];
  if (!v) throw new Error(`Cuenta desconocida "${cuenta}" (conocidas: ${Object.keys(CUENTAS).join(', ')})`);
  const id = env[v];
  if (!id || !/^\d{10,20}$/.test(id)) throw new Error(`Falta ${v} (ID de Instagram de ${cuenta}) en el entorno o en .env`);
  return id;
}

/** Límite de Instagram para el caption: 2.200 caracteres y 30 hashtags. */
export function validarCaption(caption) {
  const errores = [];
  if (!caption?.trim()) errores.push('el caption está vacío');
  if ((caption ?? '').length > 2200) errores.push(`el caption tiene ${caption.length} caracteres (máximo 2.200)`);
  const tags = (caption ?? '').match(/#[\p{L}\p{N}_]+/gu) ?? [];
  if (tags.length > 30) errores.push(`el caption tiene ${tags.length} hashtags (máximo 30)`);
  return errores;
}

/** Parámetros del contenedor de un Reel. */
export const paramsReel = ({videoUrl, caption, compartirEnFeed = true}) => ({
  media_type: 'REELS',
  video_url: videoUrl,
  caption,
  share_to_feed: String(compartirEnFeed),
});

/** Interpreta el status_code del contenedor: 'listo', 'esperar' o lanza un error. */
export function estadoContenedor({status_code: s, status}) {
  if (s === 'FINISHED') return 'listo';
  if (s === 'IN_PROGRESS' || s === undefined) return 'esperar';
  if (s === 'PUBLISHED') throw new Error('el contenedor ya está publicado');
  throw new Error(`Instagram no pudo procesar el vídeo (${s}${status ? `: ${status}` : ''})`);
}

export function crearCliente({fetch: f = fetch, token = process.env.META_ACCESS_TOKEN, esperar = (ms) => new Promise((r) => setTimeout(r, ms))} = {}) {
  const llamar = async (metodo, ruta, params = {}) => {
    const body = new URLSearchParams(params);
    const headers = token ? {Authorization: `Bearer ${token}`} : {};
    const url = metodo === 'GET' ? `${GRAPH}${ruta}?${body}` : `${GRAPH}${ruta}`;
    const r = await f(url, {method: metodo, headers, body: metodo === 'GET' ? undefined : body});
    const j = await r.json();
    if (!r.ok || j.error) throw new Error(`Graph API ${r.status}: ${j.error?.message ?? JSON.stringify(j).slice(0, 300)}`);
    return j;
  };
  return {
    llamar,
    /** Nombre de usuario de la cuenta: comprueba token y permisos sin publicar nada. */
    usuario: (igId) => llamar('GET', `/${igId}`, {fields: 'username'}).then((j) => j.username),
    /** Publicaciones por API usadas en las últimas 24 h (límite 100). */
    cuota: (igId) => llamar('GET', `/${igId}/content_publishing_limit`, {fields: 'quota_usage,config'}).then((j) => j.data?.[0]),
    /**
     * Crea el contenedor, espera a que Instagram procese el vídeo y lo publica.
     * Devuelve {mediaId, permalink}.
     */
    async publicarReel(igId, {videoUrl, caption}, {intervaloMs = 15000, maxEsperaMs = 15 * 60000, onEstado = () => {}} = {}) {
      const {id: contenedor} = await llamar('POST', `/${igId}/media`, paramsReel({videoUrl, caption}));
      onEstado({contenedor, estado: 'creado'});
      const inicio = Date.now();
      for (;;) {
        const st = await llamar('GET', `/${contenedor}`, {fields: 'status_code,status'});
        if (estadoContenedor(st) === 'listo') break;
        if (Date.now() - inicio > maxEsperaMs) throw new Error(`Instagram tarda más de ${maxEsperaMs / 60000} min en procesar el vídeo`);
        onEstado({contenedor, estado: st.status_code});
        await esperar(intervaloMs);
      }
      const {id: mediaId} = await llamar('POST', `/${igId}/media_publish`, {creation_id: contenedor});
      const {permalink} = await llamar('GET', `/${mediaId}`, {fields: 'permalink'});
      return {mediaId, permalink};
    },
  };
}

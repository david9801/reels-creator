// Lógica pura para calcular los tiempos de cada palabra. Sin red ni disco: se prueba en tests/.

export const PAUSA = 0.28; // silencio entre líneas (s)
export const PAUSA_ESCENA = 0.5; // extra cuando la línea abre un rótulo nuevo (s)
export const INICIO = 0.35; // silencio inicial (s)
export const COLA = 1.2; // silencio final (s)

/** Quita los caracteres que no se leen en voz alta. */
export const limpiar = (t) => t.replace(/[«»]/g, '');

/** Normaliza una palabra para compararla: minúsculas, sin tildes ni puntuación. */
export const norm = (s) =>
  s
    .toLowerCase()
    .replace(/ñ/g, '\u0000')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0000/g, 'ñ')
    .replace(/[^a-z0-9ñ]/g, '');

/**
 * Convierte la alineación por carácter de ElevenLabs en palabras con tiempos relativos a la línea.
 * Las palabras conservan el texto original (con «» y puntuación) para los subtítulos.
 */
export function palabrasDesdeAlineacion(texto, al) {
  const chars = al.characters;
  const ini = al.character_start_times_seconds;
  const fin = al.character_end_times_seconds;
  const words = [];
  let cur = null;
  for (let i = 0; i < chars.length; i++) {
    if (/\s/.test(chars[i])) {
      if (cur) words.push(cur);
      cur = null;
      continue;
    }
    if (!cur) cur = {texto: '', inicio: ini[i], fin: fin[i]};
    cur.texto += chars[i];
    cur.fin = fin[i];
  }
  if (cur) words.push(cur);
  const orig = texto.split(/\s+/).filter(Boolean);
  if (words.length === orig.length) return words.map((w, i) => ({...w, texto: orig[i]}));
  // Si no cuadra, repartimos el tramo hablado a partes iguales entre las palabras del texto.
  const t0 = words[0]?.inicio ?? 0;
  const t1 = words[words.length - 1]?.fin ?? orig.length * 0.33;
  return orig.map((w, i) => ({
    texto: w,
    inicio: t0 + ((t1 - t0) * i) / orig.length,
    fin: t0 + ((t1 - t0) * (i + 1)) / orig.length,
  }));
}

/** Tiempos estimados por sílabas, para probar el montaje sin generar voz. */
export function estimar(texto) {
  let t = 0;
  return texto
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const sil = Math.max(1, (w.match(/[aeiouáéíóúü]+/gi) ?? []).length);
      const d = 0.1 + sil * 0.16;
      const p = {texto: w, inicio: t, fin: t + d};
      t += d + (/[.,?!»]$/.test(w) ? 0.22 : 0.03);
      return p;
    });
}

/**
 * Coloca las líneas en la línea de tiempo del episodio.
 * @param guion el guion.json
 * @param tomas por cada línea: {palabras (tiempos relativos), duracion, audio}
 * @returns el episodio listo para Remotion (lineas con inicio, fin y palabras absolutas, y duracion total)
 */
export function montarLineas(guion, tomas) {
  if (tomas.length !== guion.lineas.length) throw new Error('Hay que dar una toma por línea');
  const lineas = [];
  let t = INICIO;
  guion.lineas.forEach((l, i) => {
    if (i > 0 && l.rotulo) t += PAUSA_ESCENA;
    const {palabras, duracion, audio = null} = tomas[i];
    const claves = (l.clave ?? '').split(/\s+/).map(norm).filter(Boolean);
    lineas.push({
      ...l,
      audio,
      inicio: t,
      fin: t + duracion,
      palabras: palabras.map((p) => ({
        texto: p.texto,
        inicio: t + p.inicio,
        fin: t + p.fin,
        clave: claves.includes(norm(p.texto)),
      })),
    });
    t += duracion + PAUSA;
  });
  return {...guion, lineas, duracion: t + COLA};
}

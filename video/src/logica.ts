// Lógica pura del montaje (sin three.js ni React), para poder probarla con `node --test`.
import type {ActorEscena, Episodio, Palabra} from './tipos';

/** Adelanto con el que se corta de plano antes de que empiece a sonar la línea (s). */
export const ADELANTO_CORTE = 0.12;
/** Tiempo que la boca y el clip de hablar siguen tras la última palabra (s). */
export const COLA_HABLA = 0.15;

/** Índice de la línea que está en pantalla en el segundo t. */
export function indiceLinea(ep: Episodio, t: number): number {
  let idx = 0;
  ep.lineas.forEach((l, i) => {
    if (t >= l.inicio - ADELANTO_CORTE) idx = i;
  });
  return idx;
}

/** Tramo de líneas seguidas que comparten escena con la línea idx, y cuándo empieza esa escena. */
export function tramoEscena(ep: Episodio, idx: number): {i0: number; i1: number; inicio: number} {
  const nombre = ep.lineas[idx].escena;
  let i0 = idx;
  while (i0 > 0 && ep.lineas[i0 - 1].escena === nombre) i0--;
  let i1 = idx;
  while (i1 < ep.lineas.length - 1 && ep.lineas[i1 + 1].escena === nombre) i1++;
  const inicio = i0 === 0 ? 0 : ep.lineas[i0].inicio - ADELANTO_CORTE;
  return {i0, i1, inicio};
}

export type Tramo = {inicio: number; clip: string};

/**
 * Secuencia de clips de un actor dentro de una escena: entrada caminando, reposo y clip de hablar
 * en sus líneas. Solo hay un tramo nuevo cuando el clip cambia, para poder fundir entre ellos.
 */
export function tramosActor(ep: Episodio, a: ActorEscena, i0: number, i1: number, ini: number): Tramo[] {
  const ls = ep.lineas.slice(i0, i1 + 1);
  const clipEn = (tt: number) => {
    if (a.entra && tt < ini + a.entra.seg) return a.entra.clip;
    const l = [...ls].reverse().find((x) => tt >= x.inicio);
    if (l && l.quien === a.id && tt <= l.fin + COLA_HABLA) return a.clipHabla ?? a.clip;
    return a.clip;
  };
  const puntos = [ini, ...(a.entra ? [ini + a.entra.seg] : []), ...ls.flatMap((l) => [l.inicio, l.fin + COLA_HABLA])]
    .filter((x) => x >= ini)
    .sort((x, y) => x - y);
  const out: Tramo[] = [];
  for (const p of puntos) {
    const c = clipEn(p + 1e-4);
    if (!out.length || out[out.length - 1].clip !== c) out.push({inicio: p, clip: c});
  }
  return out;
}

/** Agrupa las palabras en bloques de hasta 3, cortando tras puntuación. */
export function bloques(ps: Palabra[]): Palabra[][] {
  const out: Palabra[][] = [];
  let cur: Palabra[] = [];
  for (const p of ps) {
    cur.push(p);
    if (cur.length >= 3 || /[.,?!»:]$/.test(p.texto)) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Bloque de subtítulo visible en t, o null si no hay ninguno. */
export function bloqueVisible(ep: Episodio, t: number): {linea: number; palabras: Palabra[]} | null {
  const idx = ep.lineas.findIndex(
    (l, i) => t >= l.inicio && t < (ep.lineas[i + 1]?.inicio ?? Infinity) && t < l.fin + 0.6,
  );
  if (idx < 0) return null;
  const bs = bloques(ep.lineas[idx].palabras);
  let b = 0;
  bs.forEach((blk, i) => {
    if (t >= blk[0].inicio) b = i;
  });
  return {linea: idx, palabras: bs[b]};
}

/** Texto de una palabra tal como se muestra: mayúsculas, sin comillas ni puntuación final. */
export const textoSubtitulo = (s: string) => s.replace(/[«»]/g, '').replace(/[.,:]$/, '').toUpperCase();

/** Rótulo activo en t: el de la última línea con rótulo que ya ha empezado. */
export function rotuloActivo(ep: Episodio, t: number): {texto: string; desde: number} | null {
  const l = [...ep.lineas].reverse().find((x) => x.rotulo && t >= x.inicio - 0.15);
  return l ? {texto: l.rotulo!, desde: l.inicio - 0.15} : null;
}

/** Apertura de la boca (0 a 1) de un actor en t, según las palabras que está diciendo. */
export function aperturaBoca(ep: Episodio, id: string, t: number): number {
  const l = ep.lineas.find((x) => x.quien === id && t >= x.inicio && t <= x.fin);
  if (!l) return 0;
  const p = l.palabras.find((w) => t >= w.inicio && t <= w.fin);
  return p ? 0.25 + 0.75 * Math.abs(Math.sin((t - p.inicio) * 15)) : 0;
}

import React from 'react';
import {Episodio, Palabra} from './tipos';
import {fuente} from './fuente';

// Agrupa las palabras de una línea en bloques de hasta 3, cortando tras puntuación.
function bloques(ps: Palabra[]): Palabra[][] {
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

const limpiar = (s: string) => s.replace(/[«»]/g, '').replace(/[.,:]$/, '').toUpperCase();

export const Subtitulos: React.FC<{ep: Episodio; t: number}> = ({ep, t}) => {
  const idx = ep.lineas.findIndex((l, i) => t >= l.inicio && t < (ep.lineas[i + 1]?.inicio ?? l.fin + 0.6) && t < l.fin + 0.6);
  if (idx < 0) return null;
  const linea = ep.lineas[idx];
  const bs = bloques(linea.palabras);
  // bloque de la última palabra que ya ha empezado
  let b = 0;
  bs.forEach((blk, i) => {
    if (t >= blk[0].inicio) b = i;
  });
  const blk = bs[b];
  return (
    <div
      style={{
        position: 'absolute', top: 1220, left: 60, right: 60, display: 'flex', flexWrap: 'wrap',
        justifyContent: 'center', alignItems: 'center', gap: '10px 36px',
      }}
    >
      {blk.map((p, i) => {
        const visible = t >= p.inicio;
        const edad = t - p.inicio;
        const pop = visible ? (edad < 0.08 ? 1.18 : edad < 0.16 ? 1.08 : 1) : 1;
        const base: React.CSSProperties = {
          fontFamily: fuente, fontStyle: 'italic', fontWeight: 900, fontSize: 96, lineHeight: 1.08,
          letterSpacing: -1, opacity: visible ? 1 : 0, transform: `scale(${pop})`, display: 'inline-block',
        };
        if (p.clave) {
          return (
            <span key={i} style={{
              ...base, color: '#fff', background: '#e3262b', padding: '4px 22px 8px', borderRadius: 14,
              transform: `scale(${pop}) rotate(-2.5deg)`, boxShadow: '0 8px 0 rgba(0,0,0,.35)',
              textShadow: '0 3px 0 rgba(0,0,0,.25)',
            }}>{limpiar(p.texto)}</span>
          );
        }
        return (
          <span key={i} style={{
            ...base, color: '#fff', WebkitTextStroke: '14px #111', paintOrder: 'stroke fill',
            textShadow: '0 8px 0 rgba(0,0,0,.35)',
          }}>{limpiar(p.texto)}</span>
        );
      })}
    </div>
  );
};

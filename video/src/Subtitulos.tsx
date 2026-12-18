import React from 'react';
import {Episodio} from './tipos';
import {bloqueVisible, textoSubtitulo} from './logica';
import {fuente} from './fuente';

export const Subtitulos: React.FC<{ep: Episodio; t: number}> = ({ep, t}) => {
  const vis = bloqueVisible(ep, t);
  if (!vis) return null;
  const blk = vis.palabras;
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
            }}>{textoSubtitulo(p.texto)}</span>
          );
        }
        return (
          <span key={i} style={{
            ...base, color: '#fff', WebkitTextStroke: '14px #111', paintOrder: 'stroke fill',
            textShadow: '0 8px 0 rgba(0,0,0,.35)',
          }}>{textoSubtitulo(p.texto)}</span>
        );
      })}
    </div>
  );
};

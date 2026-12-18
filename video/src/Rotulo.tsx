import React from 'react';
import {interpolate, Easing} from 'remotion';
import {Episodio} from './tipos';
import {fuente} from './fuente';

// Banner rojo superior: fija el contexto (día, hora, lugar). Dura hasta el siguiente rótulo.
export const Rotulo: React.FC<{ep: Episodio; t: number}> = ({ep, t}) => {
  const l = [...ep.lineas].reverse().find((x) => x.rotulo && t >= x.inicio - 0.15);
  if (!l) return null;
  const desde = l.inicio - 0.15;
  const x = interpolate(t - desde, [0, 0.3], [-1100, 0], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  return (
    <div style={{position: 'absolute', top: 210, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
      <div
        style={{
          transform: `translateX(${x}px) rotate(-1.5deg)`, background: '#e3262b', color: '#fff', fontFamily: fuente,
          fontWeight: 900, fontSize: 76, letterSpacing: 1, padding: '14px 48px 18px', borderRadius: 10,
          boxShadow: '0 10px 0 rgba(0,0,0,.3)', textTransform: 'uppercase',
        }}
      >
        {l.rotulo}
      </div>
    </div>
  );
};

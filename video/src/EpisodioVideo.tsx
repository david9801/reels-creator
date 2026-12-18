import React from 'react';
import {AbsoluteFill, Html5Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {Escena3D} from './Escena3D';
import {Subtitulos} from './Subtitulos';
import {Rotulo} from './Rotulo';
import {Episodio, FPS} from './tipos';
import {fuente} from './fuente';

export const EpisodioVideo: React.FC<{ep: string; datos?: Episodio}> = ({datos}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  if (!datos) return null;
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{backgroundColor: '#1c1b22'}}>
      <ThreeCanvas
        width={width}
        height={height}
        flat
        shadows
        gl={{antialias: true, toneMapping: THREE.NoToneMapping, preserveDrawingBuffer: true}}
        camera={{fov: 40, near: 0.05, far: 60, position: [0, 1.6, 6]}}
      >
        <Escena3D ep={datos} t={t} />
      </ThreeCanvas>
      <Rotulo ep={datos} t={t} />
      <Subtitulos ep={datos} t={t} />
      <div
        style={{
          position: 'absolute', bottom: 150, width: '100%', textAlign: 'center', color: 'rgba(255,255,255,.8)',
          fontFamily: fuente, fontWeight: 800, fontSize: 34, textShadow: '0 2px 6px rgba(0,0,0,.7)',
        }}
      >
        @{datos.cuenta}
      </div>
      {datos.lineas.map((l, i) =>
        l.audio ? (
          <Sequence key={i} from={Math.round(l.inicio * FPS)} durationInFrames={Math.ceil((l.fin - l.inicio + 0.5) * FPS)}>
            <Html5Audio src={staticFile(`ep/${datos.id}/${l.audio}`)} />
          </Sequence>
        ) : null,
      )}
    </AbsoluteFill>
  );
};

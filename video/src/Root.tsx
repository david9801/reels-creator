import React from 'react';
import {CalculateMetadataFunction, Composition, staticFile} from 'remotion';
import {EpisodioVideo} from './EpisodioVideo';
import {Poses} from './Poses';
import {Episodio, FPS} from './tipos';

type Props = {ep: string; datos?: Episodio};

const calcular: CalculateMetadataFunction<Props> = async ({props}) => {
  const res = await fetch(staticFile(`ep/${props.ep}/episodio.json`));
  const datos = (await res.json()) as Episodio;
  return {props: {...props, datos}, durationInFrames: Math.ceil(datos.duracion * FPS)};
};

export const Root: React.FC = () => (
  <>
  <Composition id="Poses" component={Poses as any} width={600} height={800} fps={30} durationInFrames={1}
    defaultProps={{modelo: 'hijo', clip: 'idle', t: 0, vista: 30}} />
  <Composition
    id="Episodio"
    component={EpisodioVideo}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={300}
    defaultProps={{ep: 'tumadre-001-has-comido'} as Props}
    calculateMetadata={calcular}
  />
  </>
);

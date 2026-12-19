export type Vec3 = [number, number, number];

export type ActorEscena = {
  id: string;
  pos: Vec3;
  giro: number; // grados alrededor de Y
  clip: string;
  clipHabla?: string;
  entra?: {desde: [number, number]; seg: number; clip: string};
};

export type PropEscena = {
  modelo: string;
  pos: Vec3;
  giro?: Vec3; // grados
  actor?: string; // si va en la mano de un actor
  hueso?: string; // nombre del nodo (sin puntos: handR, handL, root...)
  cae?: boolean; // aparece cayendo al empezar
  desdeLinea?: number;
  desdeSeg?: number; // segundos desde el inicio de la escena
  hastaSeg?: number;
};

export type Escena = {
  decorado: string;
  luz?: 'dia' | 'tarde' | 'noche'; // tarde: interior con lámparas encendidas
  actores: ActorEscena[];
  props?: PropEscena[];
};

export type Palabra = {texto: string; inicio: number; fin: number; clave: boolean};

export type Linea = {
  quien: string;
  texto: string;
  clave?: string;
  escena: string;
  plano: string;
  rotulo?: string;
  audio: string | null;
  inicio: number;
  fin: number;
  palabras: Palabra[];
};

export type Episodio = {
  id: string;
  cuenta: string;
  titulo: string;
  reparto: Record<string, {modelo?: string; voz: string}>;
  escenas: Record<string, Escena>;
  lineas: Linea[];
  duracion: number;
  conVoz: boolean;
};

export const FPS = 30;

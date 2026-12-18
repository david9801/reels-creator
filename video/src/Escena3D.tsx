import React, {useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {staticFile} from 'remotion';
import * as THREE from 'three';
import {ActorEscena, Episodio, PropEscena} from './tipos';

const PERSONAJES = ['madre', 'hijo'];
const DECORADOS = ['piso', 'cocina'];
const ATREZO = ['taper', 'nevera', 'movil', 'caja', 'nota'];
const url = (m: string) => staticFile(`models/${m}.glb`);
[...PERSONAJES, ...DECORADOS, ...ATREZO].forEach((m) => useGLTF.preload(url(m)));

const DEG = Math.PI / 180;
const FUNDIDO = 0.25; // segundos de mezcla entre clips
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const suave = (x: number) => x * x * (3 - 2 * x);
const rebote = (x: number) => {
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
};

function sombras(o: THREE.Object3D, recibeSolo = false) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) {
      const pared = /^(wall|floor|plank|rug|ftile|wtile|skirt)/.test(m.name);
      m.castShadow = !recibeSolo && !pared;
      m.receiveShadow = true;
    }
  });
}

type Rig = {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  acciones: Record<string, THREE.AnimationAction>;
  boca?: THREE.Mesh;
  ojos: {o: THREE.Object3D; y: number}[];
};

function useRigs(): Record<string, Rig> {
  const gltfs = PERSONAJES.map((p) => useGLTF(url(p)));
  return useMemo(() => {
    const out: Record<string, Rig> = {};
    PERSONAJES.forEach((p, i) => {
      const g = gltfs[i];
      const root = g.scene;
      sombras(root);
      const mixer = new THREE.AnimationMixer(root);
      const acciones: Record<string, THREE.AnimationAction> = {};
      g.animations.forEach((c) => (acciones[c.name] = mixer.clipAction(c)));
      const boca = root.getObjectByName('Mouth') as THREE.Mesh | undefined;
      const ojos = ['Eye_L', 'Eye_R'].map((n) => root.getObjectByName(n)!).filter(Boolean).map((o) => ({o, y: o.scale.y}));
      out[p] = {root, mixer, acciones, boca, ojos};
    });
    return out;
  }, gltfs); // eslint-disable-line react-hooks/exhaustive-deps
}

type Tramo = {inicio: number; clip: string};

// Tramos de clip de un actor dentro de la escena actual, para mezclar al cambiar.
function tramos(ep: Episodio, a: ActorEscena, i0: number, i1: number, ini: number): Tramo[] {
  const ls = ep.lineas.slice(i0, i1 + 1);
  const clipEn = (tt: number) => {
    if (a.entra && tt < ini + a.entra.seg) return a.entra.clip;
    const l = [...ls].reverse().find((x) => tt >= x.inicio);
    if (l && l.quien === a.id && tt <= l.fin + 0.15) return a.clipHabla ?? a.clip;
    return a.clip;
  };
  const puntos = [ini, ...(a.entra ? [ini + a.entra.seg] : []), ...ls.flatMap((l) => [l.inicio, l.fin + 0.15])]
    .filter((x) => x >= ini)
    .sort((x, y) => x - y);
  const out: Tramo[] = [];
  for (const p of puntos) {
    const c = clipEn(p + 1e-4);
    if (!out.length || out[out.length - 1].clip !== c) out.push({inicio: p, clip: c});
  }
  return out;
}

function posar(rig: Rig, ts: Tramo[], t: number) {
  let k = 0;
  ts.forEach((x, i) => {
    if (t >= x.inicio) k = i;
  });
  const cur = ts[k];
  const prev = k > 0 ? ts[k - 1] : undefined;
  const w = prev ? clamp01((t - cur.inicio) / FUNDIDO) : 1;
  Object.values(rig.acciones).forEach((a) => a.stop());
  const poner = (tr: Tramo, peso: number) => {
    const a = rig.acciones[tr.clip] ?? rig.acciones.idle;
    const d = a.getClip().duration;
    a.play();
    a.setEffectiveWeight(peso);
    a.time = d > 0 ? (t - tr.inicio) % d : 0;
  };
  poner(cur, w);
  if (prev && w < 1) poner(prev, 1 - w);
  rig.mixer.update(0);
}

function bocaYojos(rig: Rig, ep: Episodio, id: string, t: number, semilla: number) {
  let abre = 0;
  const l = ep.lineas.find((x) => x.quien === id && t >= x.inicio && t <= x.fin);
  if (l) {
    const p = l.palabras.find((w) => t >= w.inicio && t <= w.fin);
    if (p) abre = 0.25 + 0.75 * Math.abs(Math.sin((t - p.inicio) * 15));
  }
  if (rig.boca?.morphTargetInfluences) rig.boca.morphTargetInfluences[0] = abre;
  const ciclo = (t + semilla) % 3.4;
  const k = ciclo < 0.12 ? 0.12 : 1;
  rig.ojos.forEach((e) => (e.o.scale.y = e.y * k));
}

export const Escena3D: React.FC<{ep: Episodio; t: number}> = ({ep, t}) => {
  const {camera} = useThree();
  const rigs = useRigs();
  const decorados = DECORADOS.map((d) => useGLTF(url(d)));
  const atrezo = ATREZO.map((d) => useGLTF(url(d)));

  // instancias de atrezo por escena (clonadas una vez)
  const props = useMemo(() => {
    const out: Record<string, THREE.Object3D[]> = {};
    for (const [nombre, esc] of Object.entries(ep.escenas)) {
      out[nombre] = (esc.props ?? []).map((p) => {
        const o = atrezo[ATREZO.indexOf(p.modelo)].scene.clone(true);
        sombras(o);
        return o;
      });
    }
    return out;
  }, [ep]); // eslint-disable-line react-hooks/exhaustive-deps
  useMemo(() => decorados.forEach((d) => sombras(d.scene)), [decorados]);

  // línea y escena actuales
  let idx = 0;
  ep.lineas.forEach((l, i) => {
    if (t >= l.inicio - 0.12) idx = i;
  });
  const linea = ep.lineas[idx];
  const nombreEsc = linea.escena;
  const esc = ep.escenas[nombreEsc];
  let i0 = idx;
  while (i0 > 0 && ep.lineas[i0 - 1].escena === nombreEsc) i0--;
  let i1 = idx;
  while (i1 < ep.lineas.length - 1 && ep.lineas[i1 + 1].escena === nombreEsc) i1++;
  const ini = i0 === 0 ? 0 : ep.lineas[i0].inicio - 0.12;
  const tEsc = t - ini;

  // ---- actores
  const enEscena = esc.actores.map((a, n) => {
    const rig = rigs[ep.reparto[a.id]?.modelo ?? a.id];
    let x = a.pos[0], z = a.pos[2];
    let giro = a.giro * DEG;
    if (a.entra) {
      const k = clamp01(tEsc / a.entra.seg);
      const e = suave(k);
      const [dx, dz] = a.entra.desde;
      x = dx + (a.pos[0] - dx) * e;
      z = dz + (a.pos[2] - dz) * e;
      const rumbo = Math.atan2(a.pos[0] - dx, a.pos[2] - dz);
      const g = clamp01((tEsc - a.entra.seg) / 0.4);
      giro = rumbo + (a.giro * DEG - rumbo) * suave(g);
    }
    rig.root.position.set(x, a.pos[1], z);
    rig.root.rotation.set(0, giro, 0);
    posar(rig, tramos(ep, a, i0, i1, ini), t);
    bocaYojos(rig, ep, a.id, t, n * 1.7);
    rig.root.updateMatrixWorld(true);
    return {a, rig};
  });

  // ---- atrezo
  const insts = props[nombreEsc];
  const visibles: THREE.Object3D[] = [];
  (esc.props ?? []).forEach((p: PropEscena, i) => {
    const o = insts[i];
    if (p.desdeLinea !== undefined && idx < p.desdeLinea) return;
    if (p.desdeSeg !== undefined && tEsc < p.desdeSeg) return;
    if (p.hastaSeg !== undefined && tEsc >= p.hastaSeg) return;
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(...p.pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...((p.giro ?? [0, 0, 0]).map((g) => g * DEG) as [number, number, number]))),
      new THREE.Vector3(1, 1, 1),
    );
    let m = local;
    if (p.actor) {
      const r = enEscena.find((x) => x.a.id === p.actor);
      const hueso = r?.rig.root.getObjectByName(p.hueso ?? 'root');
      if (!hueso) return;
      m = hueso.matrixWorld.clone().multiply(local);
    } else if (p.cae) {
      const desde = p.desdeLinea !== undefined ? ep.lineas[p.desdeLinea].inicio - ini : 0.2;
      const k = clamp01((tEsc - desde - i * 0.12 * (p.desdeLinea !== undefined ? 1 : 0)) / 0.5);
      if (tEsc < desde) return;
      m = new THREE.Matrix4().makeTranslation(0, (1 - rebote(k)) * 1.3, 0).multiply(local);
    }
    o.matrixAutoUpdate = false;
    o.matrix.copy(m);
    o.matrixWorldNeedsUpdate = true;
    visibles.push(o);
  });

  // ---- cámara
  const cam = camera as THREE.PerspectiveCamera;
  const pos = new THREE.Vector3();
  const mira = new THREE.Vector3();
  let fov = 40;
  const actorPlano = enEscena.find((x) => x.a.id === linea.plano);
  if (actorPlano) {
    const cabeza = new THREE.Vector3();
    actorPlano.rig.root.getObjectByName('head')!.getWorldPosition(cabeza);
    cabeza.y += 0.2;
    const g = actorPlano.rig.root.rotation.y;
    const dir = new THREE.Vector3(Math.sin(g), 0, Math.cos(g)).add(new THREE.Vector3(0, 0, 1.2)).normalize();
    pos.copy(cabeza).addScaledVector(dir, 3.6).add(new THREE.Vector3(0, 0.1, 0));
    mira.copy(cabeza).add(new THREE.Vector3(0, -0.32, 0));
    fov = 30;
  } else if (linea.plano === 'nota') {
    const i = (esc.props ?? []).findIndex((p) => p.modelo === 'nota');
    const p = esc.props![i].pos;
    mira.set(p[0], p[1], p[2]);
    pos.set(p[0] - 0.15, p[1] + 0.75, p[2] + 0.75);
    fov = 34;
  } else {
    const cx = enEscena.reduce((s, x) => s + x.rig.root.position.x, 0) / Math.max(1, enEscena.length);
    const cz = enEscena.reduce((s, x) => s + x.a.pos[2], 0) / Math.max(1, enEscena.length);
    mira.set(cx * 0.5, 1.05, cz);
    pos.set(cx * 0.5 + 0.5, 1.55, cz + 5.0);
    fov = 42;
  }
  const dur = Math.max(0.6, linea.fin - linea.inicio + 0.3);
  const empuje = 1 - 0.06 * suave(clamp01((t - linea.inicio) / dur));
  pos.sub(mira).multiplyScalar(empuje).add(mira);
  cam.position.copy(pos);
  cam.fov = fov;
  cam.updateProjectionMatrix();
  cam.lookAt(mira);

  const deco = decorados[DECORADOS.indexOf(esc.decorado)].scene;
  const noche = esc.luz === 'noche';
  return (
    <>
      <color attach="background" args={['#1c1b22']} />
      {noche ? (
        <>
          <hemisphereLight args={['#7d8fc8', '#2a2a3a', 1.0]} />
          <directionalLight position={[-3, 5, 4]} intensity={0.6} color="#9fb3ff" />
          <pointLight position={[1.1, 0.8, -1.2]} intensity={6} distance={5} decay={1.2} color="#e6f7ff" />
          <pointLight position={[-1.9, 1.5, -2.6]} intensity={3} distance={4} decay={1.2} color="#ffcf8a" />
        </>
      ) : (
        <>
          <hemisphereLight args={['#fff4e0', '#a07850', 1.25]} />
          <directionalLight
            position={[3, 7, 6]}
            intensity={2.1}
            color="#fff1d6"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-7}
            shadow-camera-right={7}
            shadow-camera-top={7}
            shadow-camera-bottom={-7}
            shadow-bias={-0.0008}
          />
        </>
      )}
      <primitive object={deco} />
      {enEscena.map(({a, rig}) => (
        <primitive key={a.id} object={rig.root} />
      ))}
      {visibles.map((o) => (
        <primitive key={o.uuid} object={o} />
      ))}
    </>
  );
};

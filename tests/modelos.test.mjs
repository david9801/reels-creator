// Contrato entre los GLB exportados desde Blender y el montaje de Remotion.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {leerGlb, nombreThree} from '../scripts/lib/glb.mjs';

const MODELOS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'video', 'public', 'models');
const PERSONAJES = ['madre', 'hijo', 'alex', 'david'];
const CLIPS = ['idle', 'talk', 'talk_both', 'point', 'hands_hips', 'shrug', 'phone', 'sit', 'sit_phone', 'sit_talk',
  'sit_eat', 'walk', 'walk_carry', 'carry', 'facepalm', 'arms_crossed'];
// Nodos que Escena3D busca por nombre (ya pasados por el saneado de three.js)
const NODOS = ['Mouth', 'Eye_L', 'Eye_R', 'head', 'handR', 'handL', 'root'];

for (const p of PERSONAJES) {
  test(`${p}.glb tiene todos los clips`, () => {
    const g = leerGlb(path.join(MODELOS, `${p}.glb`));
    const nombres = g.animations.map((a) => a.name).sort();
    assert.deepEqual(nombres, [...CLIPS].sort());
  });

  test(`${p}.glb tiene los nodos que usa el montaje`, () => {
    const g = leerGlb(path.join(MODELOS, `${p}.glb`));
    const nodos = new Set(g.nodes.map((n) => nombreThree(n.name)));
    for (const n of NODOS) assert.ok(nodos.has(n), `falta el nodo ${n}`);
  });

  test(`${p}.glb tiene la boca con el morph "open"`, () => {
    const g = leerGlb(path.join(MODELOS, `${p}.glb`));
    const boca = g.nodes.find((n) => n.name === 'Mouth');
    const mesh = g.meshes[boca.mesh];
    assert.deepEqual(mesh.extras?.targetNames, ['open']);
  });

  test(`${p}.glb anima solo huesos del rig`, () => {
    const g = leerGlb(path.join(MODELOS, `${p}.glb`));
    for (const a of g.animations) {
      for (const c of a.channels) {
        assert.ok(['rotation', 'translation', 'scale'].includes(c.target.path), `${a.name}: ${c.target.path}`);
      }
    }
  });
}

for (const m of ['piso', 'cocina', 'taper', 'nevera', 'movil', 'caja', 'nota', 'lata', 'patatas', 'regalo']) {
  test(`${m}.glb existe y no trae animaciones`, () => {
    const g = leerGlb(path.join(MODELOS, `${m}.glb`));
    assert.ok(g.meshes.length > 0);
    assert.equal((g.animations ?? []).length, 0);
  });
}

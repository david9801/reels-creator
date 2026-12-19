// Valida un guion.json antes de gastar créditos de voz o minutos de render.
// Devuelve una lista de errores legibles (vacía si todo está bien).
import fs from 'node:fs';
import path from 'node:path';
import {leerGlb} from './glb.mjs';
import {norm} from './tiempos.mjs';

export const DURACION_MIN = 60;
export const DURACION_MAX = 120;

/**
 * @param guion objeto del guion.json
 * @param modelosDir carpeta con los GLB (video/public/models)
 */
export function validarGuion(guion, modelosDir) {
  const errores = [];
  const err = (m) => errores.push(m);
  for (const k of ['id', 'cuenta', 'titulo', 'reparto', 'escenas', 'lineas']) {
    if (guion[k] === undefined) err(`falta el campo "${k}"`);
  }
  if (errores.length) return errores;

  const glb = (m) => {
    const f = path.join(modelosDir, `${m}.glb`);
    if (!fs.existsSync(f)) return null;
    return leerGlb(f);
  };
  const clipsDe = {};
  for (const [id, r] of Object.entries(guion.reparto)) {
    if (!r.voz) err(`reparto.${id}: falta "voz"`);
    if (r.modelo) {
      const g = glb(r.modelo);
      if (!g) err(`reparto.${id}: no existe el modelo ${r.modelo}.glb`);
      else clipsDe[id] = new Set((g.animations ?? []).map((a) => a.name));
    }
  }

  for (const [nombre, esc] of Object.entries(guion.escenas)) {
    const donde = `escenas.${nombre}`;
    if (!glb(esc.decorado ?? '')) err(`${donde}: no existe el decorado "${esc.decorado}"`);
    if (esc.luz && !['dia', 'tarde', 'noche'].includes(esc.luz)) err(`${donde}: luz "${esc.luz}" no válida`);
    const ids = new Set();
    for (const a of esc.actores ?? []) {
      if (!guion.reparto[a.id]) err(`${donde}: el actor "${a.id}" no está en el reparto`);
      ids.add(a.id);
      if (!Array.isArray(a.pos) || a.pos.length !== 3) err(`${donde}.${a.id}: pos debe ser [x, y, z]`);
      const clips = clipsDe[a.id];
      if (clips) {
        for (const c of [a.clip, a.clipHabla, a.entra?.clip].filter(Boolean)) {
          if (!clips.has(c)) err(`${donde}.${a.id}: el clip "${c}" no existe en el modelo`);
        }
      }
    }
    (esc.props ?? []).forEach((p, i) => {
      if (!glb(p.modelo ?? '')) err(`${donde}.props[${i}]: no existe el modelo "${p.modelo}"`);
      if (p.actor && !ids.has(p.actor)) err(`${donde}.props[${i}]: el actor "${p.actor}" no está en la escena`);
      if (p.desdeLinea !== undefined) {
        const l = guion.lineas[p.desdeLinea];
        if (!l) err(`${donde}.props[${i}]: desdeLinea ${p.desdeLinea} fuera de rango`);
        else if (l.escena !== nombre) err(`${donde}.props[${i}]: la línea ${p.desdeLinea} no es de esta escena`);
      }
    });
  }

  if (!guion.lineas.length) err('el guion no tiene líneas');
  if (guion.lineas[0] && !guion.lineas[0].rotulo) err('la primera línea debe llevar rótulo (banner rojo)');
  guion.lineas.forEach((l, i) => {
    const donde = `lineas[${i}] «${l.texto}»`;
    if (!guion.reparto[l.quien]) err(`${donde}: "${l.quien}" no está en el reparto`);
    const esc = guion.escenas[l.escena];
    if (!esc) {
      err(`${donde}: la escena "${l.escena}" no existe`);
      return;
    }
    const actores = (esc.actores ?? []).map((a) => a.id);
    const planos = ['general', ...actores, ...((esc.props ?? []).some((p) => p.modelo === 'nota') ? ['nota'] : [])];
    if (!planos.includes(l.plano)) err(`${donde}: plano "${l.plano}" no válido aquí (${planos.join(', ')})`);
    if (!l.clave) err(`${donde}: falta la palabra clave`);
    else {
      const palabras = l.texto.split(/\s+/).map(norm);
      for (const c of l.clave.split(/\s+/).map(norm)) {
        if (!palabras.includes(c)) err(`${donde}: la clave "${c}" no aparece en el texto`);
      }
    }
  });
  return errores;
}

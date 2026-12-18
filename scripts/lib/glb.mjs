// Lee la parte JSON de un archivo .glb (glTF binario) sin dependencias.
import fs from 'node:fs';

export function leerGlb(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'glTF') throw new Error(`${file} no es un GLB`);
  const len = b.readUInt32LE(12);
  const tipo = b.toString('ascii', 16, 20);
  if (tipo !== 'JSON') throw new Error(`${file}: el primer bloque no es JSON`);
  return JSON.parse(b.toString('utf8', 20, 20 + len));
}

/** Nombre de nodo tal como lo ve three.js (quita . : / [ ] y cambia espacios por _). */
export const nombreThree = (n) => n.replace(/\s/g, '_').replace(/[[\].:/]/g, '');

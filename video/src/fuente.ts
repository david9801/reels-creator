import {continueRender, delayRender, staticFile} from 'remotion';

// Fuente local (en public/fonts) para no depender de la red al renderizar.
export const fuente = 'Montserrat';
const fuentes: [string, string, string][] = [
  ['montserrat-latin-900-italic.woff2', '900', 'italic'],
  ['montserrat-latin-800-normal.woff2', '800', 'normal'],
  ['montserrat-latin-900-normal.woff2', '900', 'normal'],
];
if (typeof document !== 'undefined') {
  const h = delayRender('Cargando fuentes');
  Promise.all(
    fuentes.map(([f, weight, style]) => {
      const ff = new FontFace(fuente, `url(${staticFile('fonts/' + f)}) format('woff2')`, {weight, style});
      return ff.load().then((x) => document.fonts.add(x));
    }),
  ).then(() => continueRender(h));
}

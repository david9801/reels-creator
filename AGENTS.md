# Guía para agentes de IA

Este repo genera Reels 3D low-poly de 80 a 95 s para Instagram (@tumadre.dice y @tuhijo.dice): sitcom
narrada en segunda persona, escalada de tres y remate. Copia el **formato** de «Tu novia dice», nunca su
contenido ni sus personajes. Esta guía vale para cualquier agente (Claude Code, Codex, Cursor...).

## Reglas

1. **Nunca subas claves.** Van en `.env` (ignorado por git; plantilla en `.env.example`) o en los secretos
   del entorno. El repo es público. `npm test` falla si encuentra una clave en un archivo del repo.
2. **Nada se publica solo.** El agente genera el vídeo, el guion y el caption y se los enseña a una persona,
   que decide si se publica y a qué hora.
3. **Antes de entregar, pasa `npm test` y `npm run typecheck`.** Si tocas `blender/`, regenera los modelos
   (`npm run modelos`) y pasa `npm run test:blender`.
4. Personajes, paleta y decorados son propios. No copies los de la cuenta de referencia.

## Puesta en marcha

Requisitos: Node 22.21 o superior, ffmpeg, y Python 3.13 con `uv` (solo para regenerar modelos).

```bash
cd video && npm ci && cd ..
(cd video && NODE_USE_ENV_PROXY=1 npx remotion browser ensure)   # Chrome headless (host remotion.media)
cp .env.example .env                                              # y rellena ELEVENLABS_API_KEY
# solo si vas a tocar modelos:
uv venv -p 3.13 .venv-blender && uv pip install -p .venv-blender/bin/python bpy==5.3.1
```

`NODE_USE_ENV_PROXY=1` solo hace falta detrás de un proxy HTTP (por ejemplo, en los contenedores de Claude).
Los scripts de npm que llaman a APIs (`preparar`, `voces`, `subir`) ya usan `--use-env-proxy`.

## Hacer un episodio

```bash
npm run validar -- episodios/<id>                  # comprueba el guion sin gastar nada
npm run preparar -- episodios/<id>                 # voz con ElevenLabs + tiempos por palabra
npm run preparar -- episodios/<id> --sin-voz       # tiempos estimados, para probar el montaje
npm run render -- <id> --still=150                 # un fotograma de prueba (~30 s)
npm run render -- <id>                             # vídeo completo en out/<id>.mp4 (~19 min con 4 CPU)
```

El render es por software (`gl: swangle`), sin GPU. `out/<id>.json` guarda cuánto tardó.

```bash
npm run subir -- --prueba                          # sube, descarga por la URL pública y borra un archivo pequeño
# necesita R2_ACCOUNT_ID, R2_BUCKET y R2_PUBLIC_URL (en el entorno o en .env)
npm run subir -- out/<id>.mp4                      # sube el vídeo a R2 y muestra su URL pública
```

La subida usa la API de Cloudflare (`api.cloudflare.com`, hasta 300 MB por objeto) con el token de R2 como
Bearer. En la nube el proxy inyecta la cabecera `Authorization` con un secreto de red y el código no ve el
token (el proxy no puede firmar SigV4 fuera de `amazonaws.com`). En local, pon `CLOUDFLARE_API_TOKEN` en
`.env`, o el par `R2_ACCESS_KEY_ID`/`R2_SECRET_ACCESS_KEY` para usar el endpoint S3 con firma SigV4.

## Publicar en Instagram

Solo cuando una persona lo ordena para un episodio concreto (regla 2). El token de Meta lo inyecta el proxy en
`graph.facebook.com`; en local va en `META_ACCESS_TOKEN`. Hacen falta `IG_USER_ID_TUMADRE` e `IG_USER_ID_TUHIJO`.

```bash
npm run publicar -- --comprobar                    # comprueba token, cuentas y cuota (no publica)
npm run publicar -- <id>                           # simulacro: enseña cuenta, vídeo y caption
npm run publicar -- <id> --confirmar               # sube a R2, publica el Reel, guarda publicado.json y borra de R2
```

## Escribir un guion

Copia `episodios/tumadre-001-has-comido/guion.json` como plantilla.

- **Estructura:** gancho de una línea, tres escalones que empeoran, remate de resignación. Unas 40 líneas
  de 1 a 8 palabras; entre 800 y 1.100 caracteres dan 80 a 95 s.
- **Cada línea:** `quien` (del `reparto`), `texto`, `clave` (palabra del texto que sale en la caja roja),
  `escena`, `plano` (`general`, el id de un actor de la escena para primer plano, o `nota`) y, si cambia el
  día o el sitio, `rotulo` (banner rojo superior). La primera línea siempre lleva rótulo.
- **Cada escena:** `decorado` (`piso`, `cocina`), `luz` (`dia`, `tarde` con lámparas, `noche` a oscuras), `actores` con `pos` [x, y, z]
  (y = 0.16 para sentar en el sofá), `giro` en grados, `clip` en reposo, `clipHabla` cuando habla y
  `entra` para entrar caminando; `props` en el suelo, cayendo (`cae`, `desdeLinea`) o en la mano de un
  actor (`actor`, `hueso`: `handR`, `handL`, `root`).
- **Clips:** idle, talk, talk_both, point, hands_hips, shrug, phone, sit, sit_phone, sit_talk, sit_eat,
  walk, walk_carry, carry, facepalm, arms_crossed.
- **Coordenadas del piso:** sofá en z ≈ -2.4, mesa baja en z ≈ -1.15, zona de pie en z de -0.6 a 0.3,
  puerta en x ≈ -4.4. Cocina: encimera al fondo (z ≈ -3), madre de pie en z ≈ -2.

`npm run validar` avisa de escenas, clips, planos, claves y props que no cuadran.

## Mapa del código

| Ruta | Qué hace |
| --- | --- |
| `blender/` | Personajes con rig y clips, decorados y atrezo, con `bpy`. Salen a `video/public/models/*.glb` |
| `scripts/lib/tiempos.mjs` | Tiempos de palabras desde la alineación de ElevenLabs y montaje de la línea de tiempo |
| `scripts/lib/validar.mjs` | Validación del guion contra los modelos |
| `scripts/preparar.mjs` | Voz + tiempos → `video/public/ep/<id>/episodio.json` |
| `scripts/lib/instagram.mjs`, `scripts/publicar.mjs` | Publicación de Reels con la Graph API (contenedor, espera y publicación) |
| `scripts/lib/r2.mjs`, `scripts/subir.mjs` | Subida a Cloudflare R2 (API de Cloudflare con token inyectado, o S3 con SigV4 en local) |
| `video/src/logica.ts` | Lógica pura del montaje: línea actual, clips por actor, subtítulos, rótulo, boca |
| `video/src/Escena3D.tsx` | Escena React Three Fiber: actores, atrezo, luces y cámara por plano |
| `video/src/Subtitulos.tsx`, `Rotulo.tsx` | Subtítulos palabra a palabra con caja roja y banner rojo |
| `video/tools/` | `render.mjs` (vídeo o fotograma con tiempos) y `poses.mjs` (depurar animaciones) |
| `tests/`, `video/tests/` | Tests con `node --test` y `unittest` |
| `config/voces.json` | Voz de ElevenLabs fija por cuenta y personaje |

## Tests

| Comando | Qué cubre |
| --- | --- |
| `npm test` | Tiempos, validación de guiones, contrato de los GLB (clips, nodos, morph de la boca), lógica del montaje y búsqueda de claves |
| `npm run typecheck` | Tipos del proyecto Remotion |
| `npm run test:blender` | Regenera los modelos y comprueba que coinciden con los del repo |

La CI (`.github/workflows/ci.yml`) ejecuta todo esto y un render de un fotograma en cada push y PR.

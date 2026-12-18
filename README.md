# reels-dice

Agente de Reels diarios para **@tumadre.dice** y **@tuhijo.dice**: sitcom 3D low-poly de 80 a 95 s,
narración en segunda persona, escalada de tres y remate.

## Piezas

| Carpeta | Qué hay |
| --- | --- |
| `blender/` | Scripts de Blender (como módulo `bpy`) que construyen personajes con rig y clips, decorados y atrezo, y los exportan a GLB |
| `video/` | Proyecto Remotion + React Three Fiber que monta cada episodio (escena 3D, subtítulos palabra a palabra, banner rojo) |
| `episodios/<id>/guion.json` | Guion de cada episodio: reparto, escenas, líneas con palabra clave, plano y rótulo |
| `scripts/preparar.mjs` | Genera la voz con ElevenLabs (con tiempos por carácter) y escribe `video/public/ep/<id>/episodio.json` |
| `scripts/voces.mjs` | Buscar y probar voces de ElevenLabs |
| `config/voces.json` | Voz fija por cuenta y personaje |

## Uso

```bash
# una vez
uv venv -p 3.13 .venv-blender && uv pip install -p .venv-blender/bin/python bpy==5.3.1
(cd video && npm ci && NODE_USE_ENV_PROXY=1 npx remotion browser ensure)

# modelos (solo cuando cambian)
.venv-blender/bin/python blender/characters.py video/public/models
.venv-blender/bin/python blender/sets.py video/public/models

# episodio
node scripts/preparar.mjs episodios/tumadre-001-has-comido          # con voz (necesita clave)
node scripts/preparar.mjs episodios/tumadre-001-has-comido --sin-voz # tiempos estimados
cd video && npx remotion render src/index.ts Episodio ../out/<id>.mp4 --props='{"ep":"<id>"}' --concurrency=4
```

## Formato del guion

Cada línea: `quien` (narrador, madre, hijo), `texto`, `clave` (palabra en caja roja), `escena`, `plano`
(`general`, el id de un actor para primer plano, o `nota`) y opcionalmente `rotulo` (banner rojo superior).
Cada escena: `decorado` (piso, cocina), `luz`, `actores` con posición, giro y clips (`clip` en reposo,
`clipHabla` cuando habla, `entra` para entrar caminando) y `props` (en el suelo, cayendo, o en la mano de un actor).

Clips disponibles: idle, talk, talk_both, point, hands_hips, shrug, phone, sit, sit_phone, sit_talk, sit_eat,
walk, walk_carry, carry, facepalm, arms_crossed.

## Publicación

Nada se publica solo. El agente deja el vídeo, el guion y el caption para revisión manual. Una persona decide si
se publica y a qué hora (Instagram Graph API, con el vídeo alojado en Cloudflare R2).

## Licencias de terceros

La fuente Montserrat (`video/public/fonts`) es de Google Fonts, bajo SIL Open Font License 1.1.

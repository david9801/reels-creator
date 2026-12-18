# reels-dice

Agente de Reels diarios para **@tumadre.dice** y **@tuhijo.dice**: sitcom 3D low-poly de 80 a 95 s,
narración en segunda persona, escalada de tres y remate.

## Piezas

| Carpeta | Qué hay |
| --- | --- |
| `blender/` | Scripts de Blender (como módulo `bpy`) que construyen personajes con rig y clips, decorados y atrezo, y los exportan a GLB |
| `video/` | Proyecto Remotion + React Three Fiber que monta cada episodio (escena 3D, subtítulos palabra a palabra, banner rojo) |
| `episodios/<id>/guion.json` | Guion de cada episodio: reparto, escenas, líneas con palabra clave, plano y rótulo |
| `scripts/` | Validar guiones, generar la voz con ElevenLabs y montar la línea de tiempo (`video/public/ep/<id>/episodio.json`) |
| `tests/`, `video/tests/` | Tests (`npm test`, `npm run test:blender`) |
| `config/voces.json` | Voz fija por cuenta y personaje |

## Uso

```bash
cd video && npm ci && cd ..
cp .env.example .env          # claves; .env nunca se sube
npm run validar               # revisa los guiones
npm run preparar -- episodios/tumadre-001-has-comido   # voz + tiempos (añade --sin-voz para probar)
npm run render -- tumadre-001-has-comido               # out/tumadre-001-has-comido.mp4
npm test                      # tests
```

La guía completa (puesta en marcha, formato del guion, mapa del código y tests) está en [AGENTS.md](AGENTS.md),
pensada tanto para personas como para agentes de IA.

## Publicación

Nada se publica solo. El agente deja el vídeo, el guion y el caption para revisión manual. Una persona decide si
se publica y a qué hora (Instagram Graph API, con el vídeo alojado en Cloudflare R2).

## Licencias de terceros

La fuente Montserrat (`video/public/fonts`) es de Google Fonts, bajo SIL Open Font License 1.1.

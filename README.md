# MeowlAura (Salto 26 → 27)

Juego web viral, ligero y optimizado para 60 FPS en móviles, diseñado para la víspera de Año Nuevo (2026 → 2027) con mecánica de **Aura Farming**, eventos globales por hitos y links compartibles (`/?u=apodo`) sin login.

## Estructura del proyecto
- `index.html` / `styles.css` — HUD vertical optimizado para captura en Instagram Stories / TikTok.
- `src/config.js` — Configuración de rarezas, hitos (`1.000` Fiebre de Ráfaga / `6.700` Lluvia de 67), skins y rutas de sprites.
- `src/canvasEngine.js` — Motor Canvas 2D con flujo espacial infinito 2.5D/360°, ondas expansivas y **Object Pooling de 67 Meowls visibles simultáneamente**.
- `src/state.js` — Identidad anónima en `localStorage`, cálculo de **Aura Farming**, racha 24h + **Escudo 67**, invitados y skins desbloqueables.
- `src/audio.js` — Sintetizador Web Audio API (sin MP3 externos) con toggle de mute.
- `src/apiClient.js` — Cliente escalable con batching (`POST /api/hit` cada 1.8s), polling (`GET /api/state?u=slug`) y fallback offline automático.
- `api/worker.js` — Backend listo para **Cloudflare Workers + KV** con caché Edge (`TTL 4s`).

## Cómo reemplazar las imágenes de Meowl
Colocá tus PNG transparentes en `/assets/`:
- `/assets/meowl-normal.png`
- `/assets/meowl-gold.png`
- `/assets/meowl-glitch.png`
- `/assets/meowl-2027.png`

Mientras no existan los `.png`, el juego carga automáticamente los `.svg` estilizados de `/assets/`.

## Correr en local
```bash
npx serve .
```
Abrí `http://localhost:3000`. Funciona completo en modo local/offline si todavía no conectaste el backend.

## Desplegar en Cloudflare Workers + KV
1. Creá un namespace KV: `npx wrangler kv namespace create MEOWL_KV`
2. Pegá el `id` resultante en `wrangler.toml`.
3. Publicá con: `npx wrangler deploy`

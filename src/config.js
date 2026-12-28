/**
 * MeowlAura — Configuración global del juego y assets.
 *
 * REEMPLAZO DE IMÁGENES DE MEOWL:
 * Colocá tus archivos PNG transparentes en /assets/:
 *   - /assets/meowl-normal.png
 *   - /assets/meowl-gold.png
 *   - /assets/meowl-glitch.png
 *   - /assets/meowl-2027.png
 * Si el PNG no existe todavía, el cargador usa automáticamente el SVG estilizado (.svg)
 * para que el juego funcione al 100% desde el primer segundo.
 */

export const CONFIG = {
  MAX_VISIBLE_MEOWLS: 67,        // Límite de Object Pooling para mantener 60 FPS en móviles
  MAX_PARTICLES: 420,            // Pool de partículas neón / arcoíris
  API_BATCH_INTERVAL_MS: 1800,   // Batching de hits al servidor cada 1.8s
  API_POLL_INTERVAL_MS: 4000,    // Refresco de estado global (cacheado 3-5s en Edge)
  FEVER_MILESTONE: 1000,         // Cada 1.000 Meowls globales -> Fiebre de Ráfaga (30s)
  RAIN67_MILESTONE: 6700,        // Cada 6.700 Meowls globales -> Lluvia de 67
  FEVER_DURATION_MS: 30000,
  RAIN67_DURATION_MS: 22000,
  GLITCH_DURATION_MS: 3000,
  INVITE_BOOST_DURATION_MS: 67000,
  BASE_MAX_SHOTS: 25,
  SHOT_RECHARGE_MS: 1600,
  NEW_YEAR_TARGET_ISO: '2027-01-01T00:00:00', // Medianoche local 31/12/2026 -> 01/01/2027
};

export const MEOWL_VARIANTS = {
  normal: {
    id: 'normal',
    label: 'Meowl Clásico',
    png: './assets/meowl-normal.png',
    fallback: './assets/meowl-normal.svg',
    points: 1,
    glow: '#8be9fd',
  },
  gold: {
    id: 'gold',
    label: 'Meowl Dorado (1 en 67)',
    png: './assets/meowl-gold.png',
    fallback: './assets/meowl-gold.svg',
    points: 67,
    glow: '#ffd700',
  },
  glitch: {
    id: 'glitch',
    label: 'Meowl Glitch 2026 (1 en 200)',
    png: './assets/meowl-glitch.png',
    fallback: './assets/meowl-glitch.svg',
    points: 26,
    glow: '#00f5d4',
  },
  ny2027: {
    id: 'ny2027',
    label: 'Meowl 2027 Six-Seven',
    png: './assets/meowl-2027.png',
    fallback: './assets/meowl-2027.svg',
    points: 7,
    glow: '#ff5ec4',
  },
};

export const SKY_SKINS = [
  { id: 'dreamcore', name: 'Cielo Dreamcore', reqInvites: 0, bgTop: '#05071b', bgBot: '#211148', accent: '#ff5ec4' },
  { id: 'neon', name: 'Cielo Neón', reqInvites: 3, bgTop: '#021a26', bgBot: '#0a4a5e', accent: '#00f5d4' },
  { id: 'rain67', name: 'Lluvia de 67', reqInvites: 10, bgTop: '#19052e', bgBot: '#4c0f66', accent: '#a855f7' },
  { id: 'gold', name: 'Aura Dorada Permanente', reqInvites: 67, bgTop: '#1f1202', bgBot: '#4a2c04', accent: '#ffd700' },
];

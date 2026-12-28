import { CONFIG, MEOWL_VARIANTS, SKY_SKINS } from './config.js';
import { audio } from './audio.js';
import { GameState } from './state.js';
import { ApiClient } from './apiClient.js';
import { CanvasEngine } from './canvasEngine.js';

const state = new GameState();
const canvas = document.getElementById('sky-canvas');
const engine = new CanvasEngine(canvas);
engine.setSkin(state.activeSkin);

// DOM HUD
const elGlobalCount = document.getElementById('global-count');
const elOnlineCount = document.getElementById('online-count');
const elProgressFill = document.getElementById('progress-fill');
const elProgressLabel = document.getElementById('progress-label');
const elNyCountdown = document.getElementById('ny-countdown');
const elPersonalCount = document.getElementById('personal-count');
const elAuraLevel = document.getElementById('aura-level');
const elStreakCount = document.getElementById('streak-count');
const elStreakTimer = document.getElementById('streak-timer');
const elShieldBadge = document.getElementById('shield-badge');
const elAuraFarmingText = document.getElementById('aura-farming-text');
const elAuraFarmingBar = document.getElementById('aura-farming-bar');
const elShotsCount = document.getElementById('shots-count');
const elMultiplier = document.getElementById('multiplier-badge');
const elSyncBadge = document.getElementById('sync-badge');
const elTicker = document.getElementById('event-ticker');
const elEventBanner = document.getElementById('active-event-banner');

// Botones y Modales
const btnFarm = document.getElementById('farm-btn');
const btnMute = document.getElementById('mute-btn');
const btnCreateSky = document.getElementById('create-sky-btn');
const btnShare = document.getElementById('share-btn');
const btnSkins = document.getElementById('skins-btn');

const visitorBanner = document.getElementById('visitor-banner');
const visitorText = document.getElementById('visitor-text');
const btnVisitorClaim = document.getElementById('visitor-claim-btn');

const modalSky = document.getElementById('sky-modal');
const inputSlug = document.getElementById('slug-input');
const btnSaveCopySky = document.getElementById('save-copy-sky-btn');
const linkPreview = document.getElementById('link-preview');
const inviteStats = document.getElementById('invite-stats');

const modalShare = document.getElementById('share-modal');
const shareTotal = document.getElementById('share-total');
const shareAura = document.getElementById('share-aura');
const shareRarity = document.getElementById('share-rarity');
const shareStreak = document.getElementById('share-streak');
const shareBadge = document.getElementById('share-badge');

const modalSkins = document.getElementById('skins-modal');
const skinsList = document.getElementById('skins-list');

const rarePopup = document.getElementById('rare-popup');
const rareTitle = document.getElementById('rare-title');
const rareSub = document.getElementById('rare-sub');

// API Client con batching cada 1.8s y fallback offline
const api = new ApiClient(state, (isOffline) => {
  elSyncBadge.classList.toggle('visible', isOffline);
});
api.start();

// Ticker automático (sin texto escrito por usuarios)
const tickerQueue = [];
function pushTicker(msg, type = 'info') {
  tickerQueue.push({ msg, type });
  if (tickerQueue.length > 4) tickerQueue.shift();
  elTicker.innerHTML = tickerQueue
    .map((item) => `<div class="ticker-item ${item.type}">${item.msg}</div>`)
    .join('');
}

// Simulador orgánico de eventos raros de la comunidad (cuando hay miles online)
setInterval(() => {
  if (Math.random() < 0.45) {
    const msgs = [
      ['✨ ¡Alguien farmeó aura y sacó un Meowl Dorado x67!', 'gold'],
      ['⚡ ¡Alguien activó racha con Escudo 67!', 'info'],
      ['👾 ¡Un Meowl Glitch 2026 acaba de aparecer!', 'glitch'],
      ['🎆 ¡Nuevo Cielo Neón desbloqueado por invitación!', 'info'],
    ];
    const [msg, type] = msgs[Math.floor(Math.random() * msgs.length)];
    pushTicker(msg, type);
  }
}, 5500);

// Recarga automática de disparos
setInterval(() => {
  if (state.rechargeShot()) {
    updateHUD();
  }
}, CONFIG.SHOT_RECHARGE_MS);

// Comprobar eventos globales por hitos
let lastMilestoneBucket = Math.floor(state.globalCount / CONFIG.FEVER_MILESTONE);
let lastRainBucket = Math.floor(state.globalCount / CONFIG.RAIN67_MILESTONE);

function checkGlobalEvents() {
  const now = Date.now();
  if (state.activeEvent && now > state.eventUntil) {
    state.activeEvent = null;
  }

  const rainBucket = Math.floor(state.globalCount / CONFIG.RAIN67_MILESTONE);
  if (rainBucket > lastRainBucket) {
    lastRainBucket = rainBucket;
    state.activeEvent = 'rain67';
    state.eventUntil = now + CONFIG.RAIN67_DURATION_MS;
    state.bonusShots += 15;
    engine.triggerGiant67();
    audio.playEventBurst();
    pushTicker('🌧️ ¡LLUVIA DE 67 ACTIVA! Spawns x2 y +15 tiros gratis', 'gold');
    return;
  }

  const feverBucket = Math.floor(state.globalCount / CONFIG.FEVER_MILESTONE);
  if (feverBucket > lastMilestoneBucket) {
    lastMilestoneBucket = feverBucket;
    state.activeEvent = 'fever';
    state.eventUntil = now + CONFIG.FEVER_DURATION_MS;
    audio.playEventBurst();
    pushTicker('🔥 ¡FIEBRE DE RÁFAGA (30s)! Tiros ilimitados y cielo estrobo', 'gold');
  }
}

function showRarePopup(title, sub) {
  rareTitle.textContent = title;
  rareSub.textContent = sub;
  rarePopup.classList.add('open');
  setTimeout(() => rarePopup.classList.remove('open'), 3200);
}

// Acción principal: FARMEAR AURA (+67)
function handleFarmAction() {
  if (!state.canShoot()) {
    pushTicker('⏳ Recargando ráfagas... ¡Invitá un amigo para tiros extra!', 'info');
    return;
  }

  state.consumeShot();

  // Primer golpe de visitante por link (?u=apodo)
  if (state.visitedSlug && !state.visitedRewarded) {
    state.markVisitedRewarded();
    visitorText.textContent = `Le farmeaste aura a ${state.visitedSlug}. ¡Creá tu MeowlAura!`;
    visitorBanner.classList.add('open');
    pushTicker(`💜 ¡Le sumaste +1 Meowl al cielo de ${state.visitedSlug}!`, 'info');
  }

  const mult = state.getMultiplier();
  const variant = state.rollVariant();
  const basePts = MEOWL_VARIANTS[variant].points;
  const totalGain = Math.round(basePts * mult);

  state.personalCount += totalGain;
  state.globalCount += totalGain;
  state.auraPoints += totalGain;
  state.auraFarming = Math.min(200, state.auraFarming + (variant === 'normal' ? 1.8 : 8));
  state.streakLastHit = Date.now();
  state.save();

  // Encolar hit en batch para POST /api/hit
  api.queueHit(totalGain, variant);

  // Spawn visual (en Fiebre de Ráfaga salen triples!)
  const spawnCount = state.activeEvent === 'fever' ? 3 : 1;
  for (let i = 0; i < spawnCount; i++) {
    engine.spawnMeowl(i === 0 ? variant : 'normal', variant === 'gold' ? 36 : 14);
  }

  // Efectos especiales por rareza
  if (variant === 'gold') {
    audio.playGoldFanfare();
    pushTicker('✨ ¡SACASTE UN MEOWL DORADO x67 FARMEANDO AURA!', 'gold');
    showRarePopup('✨ MEOWL DORADO x67', 'Me tocó el Meowl Dorado farmeando aura — 1 en 67');
  } else if (variant === 'glitch') {
    audio.playGlitch();
    state.glitchUntil = Date.now() + CONFIG.GLITCH_DURATION_MS;
    document.body.classList.add('glitch-invert');
    setTimeout(() => document.body.classList.remove('glitch-invert'), CONFIG.GLITCH_DURATION_MS);
    pushTicker('👾 ¡MEOWL GLITCH 2026! Cielo invertido por 3s', 'glitch');
    showRarePopup('👾 MEOWL GLITCH 2026', 'Anomalía 26→27 detectada (1 en 200)');
  } else {
    audio.playPop(state.personalCount, state.activeEvent === 'fever');
  }

  checkGlobalEvents();
  updateHUD();
}

btnFarm.addEventListener('click', handleFarmAction);

// Mute toggle
function syncMuteUI() {
  btnMute.textContent = audio.muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-label', audio.muted ? 'Activar sonido' : 'Silenciar');
}
syncMuteUI();
btnMute.addEventListener('click', () => {
  audio.toggleMute();
  syncMuteUI();
});

// Modal Crear mi Cielo / Copiar Link
function refreshSkyModal() {
  inputSlug.value = state.mySlug;
  const shareUrl = `${window.location.origin}${window.location.pathname}?u=${state.mySlug}`;
  linkPreview.textContent = shareUrl;
  inviteStats.textContent = `Invitados: ${state.invitedFriends} • Próx. skin: ${
    state.invitedFriends < 3 ? '3 (Neón)' : state.invitedFriends < 10 ? '10 (Lluvia 67)' : state.invitedFriends < 67 ? '67 (Dorada)' : '¡Todas!'
  }`;
}

btnCreateSky.addEventListener('click', () => {
  refreshSkyModal();
  modalSky.classList.add('open');
});

btnVisitorClaim.addEventListener('click', () => {
  visitorBanner.classList.remove('open');
  refreshSkyModal();
  modalSky.classList.add('open');
});

btnSaveCopySky.addEventListener('click', async () => {
  const clean = state.setCustomSlug(inputSlug.value);
  if (!clean) return;
  const url = `${window.location.origin}${window.location.pathname}?u=${clean}`;
  linkPreview.textContent = url;
  try {
    await navigator.clipboard.writeText(url);
    btnSaveCopySky.textContent = '¡Link copiado! ✨';
    setTimeout(() => (btnSaveCopySky.textContent = 'Guardar y Copiar Link'), 1800);
  } catch {
    btnSaveCopySky.textContent = '¡Cielo guardado!';
  }
});

// Modal Compartir mi Aura (Overlay limpio para screenshot vertical)
btnShare.addEventListener('click', () => {
  shareTotal.textContent = state.personalCount.toLocaleString('es-AR');
  shareAura.textContent = `Nivel ${state.getAuraLevel()} (+${state.getAuraBonusPct()}%)`;
  shareRarity.textContent = state.maxRarity;
  shareStreak.textContent = `${state.streak} días ${state.shield67 ? '🛡️ Escudo 67' : ''}`;
  shareBadge.textContent = 'SOBREVIVÍ AL 26 → 27';
  modalShare.classList.add('open');
});

// Modal Skins
function renderSkinsModal() {
  skinsList.innerHTML = SKY_SKINS.map((s) => {
    const unlocked = state.invitedFriends >= s.reqInvites;
    const active = state.activeSkin === s.id;
    return `
      <button class="skin-card ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-skin="${s.id}" ${unlocked ? '' : 'disabled'}>
        <span class="skin-swatch" style="background: linear-gradient(135deg, ${s.bgTop}, ${s.bgBot}); border-color: ${s.accent}"></span>
        <div class="skin-info">
          <strong>${s.name}</strong>
          <small>${unlocked ? (active ? 'Equipado' : 'Tocar para equipar') : `Desbloquea con ${s.reqInvites} invitados`}</small>
        </div>
      </button>
    `;
  }).join('');

  skinsList.querySelectorAll('.skin-card[data-skin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.setSkin(btn.dataset.skin)) {
        engine.setSkin(state.activeSkin);
        renderSkinsModal();
      }
    });
  });
}

btnSkins.addEventListener('click', () => {
  renderSkinsModal();
  modalSkins.classList.add('open');
});

// Cerrar modales al tocar fondo o botón cerrar
document.querySelectorAll('[data-close-modal]').forEach((el) => {
  el.addEventListener('click', () => {
    el.closest('.modal-backdrop').classList.remove('open');
  });
});

function formatDuration(ms) {
  const totalSec = Math.floor(ms / 1000);
  const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function updateHUD() {
  elGlobalCount.textContent = state.globalCount.toLocaleString('es-AR');
  elOnlineCount.textContent = `${state.onlineCount.toLocaleString('es-AR')} en el cielo ahora`;

  // Progreso 6 -> 7 hacia siguiente hito (1.000)
  const mod = state.globalCount % CONFIG.FEVER_MILESTONE;
  const pct = Math.min(100, (mod / CONFIG.FEVER_MILESTONE) * 100);
  elProgressFill.style.width = `${pct}%`;
  elProgressLabel.textContent = `6 → 7 • ${mod}/${CONFIG.FEVER_MILESTONE} al próx. evento`;

  // Cuenta regresiva a Año Nuevo 2027
  const targetMs = new Date(CONFIG.NEW_YEAR_TARGET_ISO).getTime() - Date.now();
  if (targetMs > 0) {
    const hrs = Math.floor(targetMs / 3600000);
    const mins = Math.floor((targetMs % 3600000) / 60000);
    const secs = Math.floor((targetMs % 60000) / 1000);
    elNyCountdown.textContent = `26 → 27 en ${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  } else {
    elNyCountdown.textContent = '🎆 ¡FELIZ 2027! MODO 6→7 ACTIVO';
  }

  elPersonalCount.textContent = state.personalCount.toLocaleString('es-AR');
  elAuraLevel.textContent = `Nv.${state.getAuraLevel()}`;
  elStreakCount.textContent = `${state.streak}d`;
  elStreakTimer.textContent = formatDuration(state.getStreakRemainingMs());
  elShieldBadge.style.display = state.shield67 ? 'inline-flex' : 'none';

  const bonusPct = state.getAuraBonusPct();
  elAuraFarmingText.textContent = `AURA FARMING: +${bonusPct}% PROB. DE DROP & DISPAROS`;
  elAuraFarmingBar.style.width = `${Math.min(100, (bonusPct / 200) * 100)}%`;

  elShotsCount.textContent =
    state.activeEvent === 'fever' ? '∞' : `${state.shots}${state.bonusShots > 0 ? `+${state.bonusShots}` : ''}`;

  const mult = state.getMultiplier();
  elMultiplier.textContent = `x${mult}${mult > 1 ? ' BOOST' : ''}`;
  elMultiplier.classList.toggle('boosted', mult > 1);

  if (state.activeEvent === 'fever') {
    const sec = Math.max(0, Math.ceil((state.eventUntil - Date.now()) / 1000));
    elEventBanner.textContent = `🔥 FIEBRE DE RÁFAGA (${sec}s) — TIROS ILIMITADOS`;
    elEventBanner.classList.add('visible');
  } else if (state.activeEvent === 'rain67') {
    const sec = Math.max(0, Math.ceil((state.eventUntil - Date.now()) / 1000));
    elEventBanner.textContent = `🌧️ LLUVIA DE 67 (${sec}s) — SPAWNS x2`;
    elEventBanner.classList.add('visible');
  } else {
    elEventBanner.classList.remove('visible');
  }
}

// Loop principal 60 FPS
let lastTs = performance.now();
let lastHudTick = 0;

function loop(now) {
  const dt = Math.min((now - lastTs) / 1000, 0.05);
  lastTs = now;

  // Enfriamiento gradual suave del Aura Farming
  if (state.auraFarming > 0) {
    state.auraFarming = Math.max(0, state.auraFarming - dt * 0.65);
  }

  engine.render(dt, now, {
    activeEvent: state.activeEvent,
    isGlitch: Date.now() < state.glitchUntil,
  });

  if (now - lastHudTick > 250) {
    lastHudTick = now;
    updateHUD();
  }

  requestAnimationFrame(loop);
}

// Banner si entró por link de un amigo
if (state.visitedSlug && !state.visitedRewarded) {
  visitorText.textContent = `Visitando el cielo de ${state.visitedSlug}. ¡Tirá una ráfaga para darle +1 Meowl!`;
  visitorBanner.classList.add('open');
}

updateHUD();
requestAnimationFrame(loop);

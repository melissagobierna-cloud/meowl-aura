import { CONFIG, SKY_SKINS } from './config.js';

const STORAGE_KEY = 'meowl_aura_state_v1';

function randomId() {
  return 'u_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function defaultSlug() {
  return 'meowl-' + Math.floor(1000 + Math.random() * 8999);
}

export function sanitizeSlug(raw) {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 20);
}

export class GameState {
  constructor() {
    const urlParams = new URLSearchParams(window.location.search);
    const refSlug = sanitizeSlug(urlParams.get('u'));

    const saved = this._load();
    this.userId = saved.userId || randomId();
    this.mySlug = saved.mySlug || defaultSlug();
    this.hasCustomSky = Boolean(saved.hasCustomSky);

    this.personalCount = Number(saved.personalCount) || 0;
    this.auraPoints = Number(saved.auraPoints) || 0;
    this.auraFarming = Number(saved.auraFarming) || 0; // 0..100+ %
    this.shots = Number.isFinite(saved.shots) ? saved.shots : CONFIG.BASE_MAX_SHOTS;
    this.bonusShots = Number(saved.bonusShots) || 0;

    this.streak = Number(saved.streak) || 1;
    this.streakLastHit = Number(saved.streakLastHit) || Date.now();
    this.shield67 = Boolean(saved.shield67);

    this.invitedFriends = Number(saved.invitedFriends) || 0;
    this.activeSkin = saved.activeSkin || 'dreamcore';
    this.maxRarity = saved.maxRarity || 'Clásico';
    this.boostUntil = Number(saved.boostUntil) || 0;

    // Visitante por link (?u=apodo)
    this.visitedSlug = refSlug && refSlug !== this.mySlug ? refSlug : null;
    this.visitedRewarded = Boolean(
      this.visitedSlug && saved.rewardedSlugs && saved.rewardedSlugs.includes(this.visitedSlug)
    );
    this.rewardedSlugs = Array.isArray(saved.rewardedSlugs) ? saved.rewardedSlugs : [];

    // Estado global sincronizado con Edge/API
    this.globalCount = 26420;
    this.onlineCount = 1248;
    this.activeEvent = null; // 'fever' | 'rain67' | 'newyear' | null
    this.eventUntil = 0;
    this.glitchUntil = 0;
    this.syncing = false;

    this._checkStreakWindow();
    this.save();
  }

  _load() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  save() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          userId: this.userId,
          mySlug: this.mySlug,
          hasCustomSky: this.hasCustomSky,
          personalCount: this.personalCount,
          auraPoints: this.auraPoints,
          auraFarming: this.auraFarming,
          shots: this.shots,
          bonusShots: this.bonusShots,
          streak: this.streak,
          streakLastHit: this.streakLastHit,
          shield67: this.shield67,
          invitedFriends: this.invitedFriends,
          activeSkin: this.activeSkin,
          maxRarity: this.maxRarity,
          boostUntil: this.boostUntil,
          rewardedSlugs: this.rewardedSlugs.slice(-20),
        })
      );
    } catch {
      // Ignorar si localStorage está restringido
    }
  }

  _checkStreakWindow() {
    const now = Date.now();
    const diff = now - this.streakLastHit;
    const oneDay = 24 * 60 * 60 * 1000;
    if (diff > oneDay * 2) {
      if (this.shield67) {
        // Escudo 67 protege la racha una vez
        this.shield67 = false;
        this.streakLastHit = now;
      } else {
        this.streak = 1;
        this.streakLastHit = now;
      }
    } else if (diff > oneDay) {
      this.streak += 1;
      this.streakLastHit = now;
      if (this.streak >= 3) this.shield67 = true;
    }
  }

  getStreakRemainingMs() {
    const expiresAt = this.streakLastHit + 24 * 60 * 60 * 1000;
    return Math.max(0, expiresAt - Date.now());
  }

  getAuraLevel() {
    return Math.max(1, Math.floor(Math.sqrt(this.auraPoints / 25)) + 1);
  }

  getMultiplier() {
    let mult = 1;
    if (Date.now() < this.boostUntil) mult *= 6.7;
    if (this.activeEvent === 'rain67') mult *= 2;
    return Number(mult.toFixed(1));
  }

  getAuraBonusPct() {
    // Escala con racha, invitados y medidor de Aura Farming
    const base = Math.round(this.auraFarming + (this.streak - 1) * 8 + this.invitedFriends * 5);
    return Math.min(350, base);
  }

  isNewYearEventActive() {
    const now = new Date();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    return (m === 12 && d === 31) || (m === 1 && d === 1) || this.activeEvent === 'newyear';
  }

  rollVariant() {
    // Probabilidad determinista/local escalada por Aura Farming (sin saturar servidor)
    const bonusFactor = 1 + this.getAuraBonusPct() / 100;
    const goldChance = Math.min(0.22, (1 / 67) * bonusFactor);
    const glitchChance = Math.min(0.12, (1 / 200) * bonusFactor);
    const nyChance = this.isNewYearEventActive() ? 0.16 : 0.03;

    const r = Math.random();
    if (r < glitchChance) {
      this.maxRarity = 'Glitch 2026';
      return 'glitch';
    }
    if (r < glitchChance + goldChance) {
      if (this.maxRarity !== 'Glitch 2026') this.maxRarity = 'Meowl Dorado';
      return 'gold';
    }
    if (r < glitchChance + goldChance + nyChance) {
      if (this.maxRarity === 'Clásico') this.maxRarity = 'Meowl 2027';
      return 'ny2027';
    }
    return 'normal';
  }

  canShoot() {
    if (this.activeEvent === 'fever') return true; // Disparos ilimitados en Fiebre de Ráfaga
    return this.shots > 0 || this.bonusShots > 0;
  }

  consumeShot() {
    if (this.activeEvent === 'fever') return;
    // Probabilidad de disparo gratis al farmear aura
    const freeChance = Math.min(0.45, this.getAuraBonusPct() / 400);
    if (Math.random() < freeChance) {
      return;
    }
    if (this.bonusShots > 0) {
      this.bonusShots -= 1;
    } else if (this.shots > 0) {
      this.shots -= 1;
    }
  }

  rechargeShot() {
    if (this.shots < CONFIG.BASE_MAX_SHOTS) {
      this.shots += 1;
      return true;
    }
    return false;
  }

  markVisitedRewarded() {
    if (!this.visitedSlug || this.visitedRewarded) return false;
    this.visitedRewarded = true;
    this.rewardedSlugs.push(this.visitedSlug);
    this.bonusShots += 7;
    this.boostUntil = Math.max(this.boostUntil, Date.now() + 20000);
    this.save();
    return true;
  }

  applyInviteReward(extraInvites = 1) {
    this.invitedFriends += extraInvites;
    this.bonusShots += 10 * extraInvites;
    this.auraFarming = Math.min(200, this.auraFarming + 18 * extraInvites);
    this.streakLastHit = Date.now();
    this.shield67 = true;
    this.boostUntil = Date.now() + CONFIG.INVITE_BOOST_DURATION_MS;
    this.save();
  }

  getUnlockedSkins() {
    return SKY_SKINS.filter((s) => this.invitedFriends >= s.reqInvites);
  }

  setSkin(skinId) {
    const found = SKY_SKINS.find((s) => s.id === skinId && this.invitedFriends >= s.reqInvites);
    if (found) {
      this.activeSkin = found.id;
      this.save();
      return true;
    }
    return false;
  }

  setCustomSlug(slug) {
    const clean = sanitizeSlug(slug);
    if (!clean) return null;
    this.mySlug = clean;
    this.hasCustomSky = true;
    this.save();
    return clean;
  }
}

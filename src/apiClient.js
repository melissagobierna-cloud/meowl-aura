import { CONFIG } from './config.js';

/**
 * Cliente de API escalable para 8.000+ usuarios concurrentes:
 * - GET /api/state?u={slug}: cacheado en Edge/CDN (TTL 3-5s)
 * - POST /api/hit: batching cada 1.8s para no saturar con 1 POST por clic
 * - Fallback offline/local automático si el backend no está desplegado o hay rate-limit
 */
export class ApiClient {
  constructor(state, onStatusChange) {
    this.state = state;
    this.onStatusChange = onStatusChange;
    this.pendingDelta = 0;
    this.pendingRareHits = { gold: 0, glitch: 0, ny2027: 0 };
    this.targetSlug = state.visitedSlug || state.mySlug;
    this.isOffline = false;
    this.pollTimer = null;
    this.batchTimer = null;
  }

  start() {
    this.fetchState();
    this.pollTimer = setInterval(() => this.fetchState(), CONFIG.API_POLL_INTERVAL_MS);
    this.batchTimer = setInterval(() => this.flushHits(), CONFIG.API_BATCH_INTERVAL_MS);
  }

  stop() {
    clearInterval(this.pollTimer);
    clearInterval(this.batchTimer);
  }

  queueHit(delta, variant) {
    this.pendingDelta += delta;
    if (variant && this.pendingRareHits[variant] !== undefined) {
      this.pendingRareHits[variant] += 1;
    }
  }

  async fetchState() {
    const slug = encodeURIComponent(this.state.visitedSlug || this.state.mySlug);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`/api/state?u=${slug}`, { signal: controller.signal });
      clearTimeout(timeout);

      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();

      if (typeof data.globalCount === 'number') {
        this.state.globalCount = Math.max(this.state.globalCount, data.globalCount);
      }
      if (typeof data.onlineCount === 'number') {
        this.state.onlineCount = data.onlineCount;
      }
      if (typeof data.invitedFriends === 'number' && data.invitedFriends > this.state.invitedFriends) {
        const diff = data.invitedFriends - this.state.invitedFriends;
        this.state.applyInviteReward(diff);
      }

      this.isOffline = false;
      this.onStatusChange?.(false);
      return data;
    } catch {
      // Fallback local suave (sin errores visibles) + simulación orgánica de tráfico global
      this.isOffline = true;
      this.state.globalCount += Math.floor(1 + Math.random() * 5);
      const jitter = Math.floor((Math.random() - 0.48) * 18);
      this.state.onlineCount = Math.max(670, Math.min(8000, this.state.onlineCount + jitter));
      this.onStatusChange?.(true);
      return null;
    }
  }

  async flushHits() {
    if (this.pendingDelta <= 0) return;

    const payload = {
      userId: this.state.userId,
      targetSlug: this.state.visitedSlug || this.state.mySlug,
      delta: this.pendingDelta,
      rareHits: { ...this.pendingRareHits },
      auraFarmingLevel: this.state.getAuraLevel(),
    };

    // Limpiar buffer optimista
    this.pendingDelta = 0;
    this.pendingRareHits = { gold: 0, glitch: 0, ny2027: 0 };

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      const res = await fetch('/api/hit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      this.isOffline = false;
      this.onStatusChange?.(false);
    } catch {
      // Si el backend no responde o llega al rate-limit, sigue funcionando localmente
      this.isOffline = true;
      this.onStatusChange?.(true);
    }
  }
}

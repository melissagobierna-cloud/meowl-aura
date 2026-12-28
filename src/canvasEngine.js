import { CONFIG, MEOWL_VARIANTS, SKY_SKINS } from './config.js';

/**
 * Motor Canvas 2D de alto rendimiento (60 FPS en celulares):
 * - Flujo espacial infinito 2.5D/360° (sin isla estática)
 * - Object pooling estricto de 67 Meowls visibles simultáneos
 * - Pool de partículas neón/arcoíris y ondas expansivas suaves
 */
export class CanvasEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.sprites = {};
    this.skin = SKY_SKINS[0];
    this.pulse = 0;
    this.hueShift = 0;
    this.danceBeat = 0;
    this.giant67X = -9999;

    // Pool de estrellas infinitas 2.5D
    this.stars = Array.from({ length: 110 }, () => ({
      x: Math.random() * 2 - 1,
      y: Math.random() * 2 - 1,
      z: Math.random(),
      hue: Math.random() * 360,
    }));

    // Object Pool de 67 Meowls visibles
    this.meowlPool = Array.from({ length: CONFIG.MAX_VISIBLE_MEOWLS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      scale: 1,
      rot: 0,
      danceOffset: 0,
      variant: 'normal',
      life: 0,
      maxLife: 4.5,
      bornAt: 0,
    }));
    this.nextMeowlIdx = 0;

    // Object Pool de partículas
    this.particles = Array.from({ length: CONFIG.MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 3,
      hue: 0,
      life: 0,
      maxLife: 1,
    }));
    this.nextParticleIdx = 0;

    // Ondas 360° suaves (máximo 3 simultáneas, se disipan rápido)
    this.waves = [
      { active: false, prog: 0, hue: 300 },
      { active: false, prog: 0, hue: 180 },
      { active: false, prog: 0, hue: 50 },
    ];
    this.nextWaveIdx = 0;

    this._preloadSprites();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  _preloadSprites() {
    Object.values(MEOWL_VARIANTS).forEach((v) => {
      const img = new Image();
      img.src = v.png;
      img.onerror = () => {
        if (!img.dataset.fallbackTried) {
          img.dataset.fallbackTried = '1';
          img.src = v.fallback;
        }
      };
      this.sprites[v.id] = img;
    });
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setSkin(skinId) {
    const found = SKY_SKINS.find((s) => s.id === skinId);
    if (found) this.skin = found;
  }

  triggerGiant67() {
    this.giant67X = -220;
  }

  spawnMeowl(variant = 'normal', burstCount = 14) {
    // Reciclar slot del pool de 67 Meowls
    const m = this.meowlPool[this.nextMeowlIdx];
    this.nextMeowlIdx = (this.nextMeowlIdx + 1) % CONFIG.MAX_VISIBLE_MEOWLS;

    const cx = this.width * (0.16 + Math.random() * 0.68);
    const cy = this.height * (0.22 + Math.random() * 0.52);

    m.active = true;
    m.x = cx;
    m.y = cy;
    m.vx = (Math.random() - 0.5) * 75;
    m.vy = -45 - Math.random() * 65;
    m.scale = variant === 'gold' ? 1.25 : variant === 'ny2027' ? 1.12 : 0.9 + Math.random() * 0.25;
    m.rot = (Math.random() - 0.5) * 0.3;
    m.danceOffset = Math.random() * Math.PI * 2;
    m.variant = variant;
    m.life = 0;
    m.maxLife = variant === 'gold' ? 6.0 : 4.2 + Math.random() * 1.4;
    m.bornAt = performance.now();

    this.pulse = Math.min(1, this.pulse + (variant === 'gold' ? 0.95 : 0.45));
    this.danceBeat = 1.0;
    this.hueShift = (this.hueShift + 42) % 360;

    // Onda expansiva 360°
    const w = this.waves[this.nextWaveIdx];
    this.nextWaveIdx = (this.nextWaveIdx + 1) % this.waves.length;
    w.active = true;
    w.prog = 0;
    w.hue = variant === 'gold' ? 48 : (this.hueShift + Math.random() * 60) % 360;

    // Partículas alrededor del spawn
    const baseHue = variant === 'gold' ? 48 : variant === 'glitch' ? 170 : this.hueShift;
    for (let i = 0; i < burstCount; i++) {
      this._spawnParticle(cx, cy, (baseHue + i * 18) % 360, variant === 'gold' ? 5.2 : 3.6);
    }
  }

  _spawnParticle(x, y, hue, size = 3.5) {
    const p = this.particles[this.nextParticleIdx];
    this.nextParticleIdx = (this.nextParticleIdx + 1) % CONFIG.MAX_PARTICLES;
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 220;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed - 35;
    p.size = size + Math.random() * 2.5;
    p.hue = hue;
    p.life = 0;
    p.maxLife = 0.55 + Math.random() * 0.65;
  }

  render(dt, nowMs, { activeEvent, isGlitch }) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const t = nowMs * 0.001;

    this.pulse = Math.max(0, this.pulse - dt * 1.8);
    this.danceBeat = Math.max(0, this.danceBeat - dt * 3.2);

    // 1. Fondo cielo nocturno/espacial reactivo
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, this.skin.bgTop);
    grad.addColorStop(1, this.skin.bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Estrobo suave en Fiebre de Ráfaga
    if (activeEvent === 'fever') {
      const flash = (Math.sin(t * 16) * 0.5 + 0.5) * 0.16;
      ctx.fillStyle = `hsla(${(t * 220) % 360}, 95%, 60%, ${flash})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Aura arcoíris 360° reactiva
    if (this.pulse > 0.02) {
      const rad = Math.max(w, h) * 0.72;
      const aura = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, rad);
      aura.addColorStop(0, `hsla(${this.hueShift}, 95%, 65%, ${this.pulse * 0.24})`);
      aura.addColorStop(0.55, `hsla(${(this.hueShift + 90) % 360}, 95%, 55%, ${this.pulse * 0.12})`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Flujo espacial infinito 2.5D (estrellas hacia el espectador)
    const cx = w * 0.5;
    const cy = h * 0.5;
    const speedFactor = activeEvent === 'fever' ? 1.55 : 0.45 + this.pulse * 0.65;
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      s.z -= dt * speedFactor;
      if (s.z <= 0.02) {
        s.x = Math.random() * 2 - 1;
        s.y = Math.random() * 2 - 1;
        s.z = 1;
      }
      const px = cx + (s.x / s.z) * cx;
      const py = cy + (s.y / s.z) * cy;
      if (px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;
      const r = (1 - s.z) * 2.6 + 0.4;
      ctx.fillStyle = `hsla(${(s.hue + this.hueShift * 0.4) % 360}, 90%, 82%, ${0.35 + (1 - s.z) * 0.65})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Ondas expansivas 360° que se disipan rápido
    const maxR = Math.hypot(w, h) * 0.65;
    for (let i = 0; i < this.waves.length; i++) {
      const wave = this.waves[i];
      if (!wave.active) continue;
      wave.prog += dt * 1.45;
      if (wave.prog >= 1) {
        wave.active = false;
        continue;
      }
      const alpha = (1 - wave.prog) * 0.35;
      ctx.strokeStyle = `hsla(${wave.hue}, 100%, 70%, ${alpha})`;
      ctx.lineWidth = 4 * (1 - wave.prog) + 1;
      ctx.beginPath();
      ctx.arc(cx, cy, wave.prog * maxR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Lluvia de "67" gigante
    if (activeEvent === 'rain67' || this.giant67X > -250) {
      if (this.giant67X < -250 && activeEvent === 'rain67') this.giant67X = -200;
      if (this.giant67X >= -250) {
        this.giant67X += dt * (w * 0.42);
        ctx.save();
        ctx.font = `900 ${Math.min(180, w * 0.28)}px Outfit, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = `hsla(${(t * 140) % 360}, 100%, 68%, 0.28)`;
        ctx.shadowColor = '#ff5ec4';
        ctx.shadowBlur = 24;
        ctx.fillText('67', this.giant67X, h * 0.42 + Math.sin(t * 5) * 20);
        ctx.restore();
        if (this.giant67X > w + 260) {
          this.giant67X = activeEvent === 'rain67' ? -220 : -9999;
        }
      }
    }

    // 5. Partículas arcoíris
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy += 120 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const alpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = `hsla(${p.hue}, 100%, 68%, ${alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Pool de 67 Meowls visibles con bailecito sincronizado
    const baseSize = Math.min(92, Math.max(62, w * 0.14));
    for (let i = 0; i < this.meowlPool.length; i++) {
      const m = this.meowlPool[i];
      if (!m.active) continue;
      m.life += dt;
      if (m.life >= m.maxLife) {
        m.active = false;
        continue;
      }

      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.vy += 38 * dt;
      if (m.x < 40 || m.x > w - 40) m.vx *= -0.85;

      const fadeIn = Math.min(1, m.life / 0.18);
      const fadeOut = m.life > m.maxLife - 0.6 ? Math.max(0, (m.maxLife - m.life) / 0.6) : 1;
      const alpha = fadeIn * fadeOut;

      // Bailecito sincronizado (desfasado si es Glitch)
      const syncPhase = m.variant === 'glitch' ? t * 14 + m.danceOffset : t * 8.5;
      const bounce = Math.abs(Math.sin(syncPhase)) * (10 + this.danceBeat * 8);
      const sway = Math.sin(syncPhase * 0.5) * 0.18;

      const sprite = this.sprites[m.variant] || this.sprites.normal;
      const drawSize = baseSize * m.scale * (0.92 + Math.sin(syncPhase) * 0.08);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(m.x + (isGlitch ? (Math.random() - 0.5) * 8 : 0), m.y - bounce);
      ctx.rotate(m.rot + sway);

      if (m.variant === 'gold') {
        ctx.shadowColor = '#ffd700';
        ctx.shadowBlur = 22;
      } else if (m.variant === 'glitch') {
        ctx.shadowColor = '#00f5d4';
        ctx.shadowBlur = 14;
      }

      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      }
      ctx.restore();
    }
  }
}

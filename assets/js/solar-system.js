/**
 * PhotoSheet Pro — Realistic Interactive 3D-Projected Solar System Engine
 * 100% Vanilla Canvas 2D · Zero Dependencies · Procedural Surface Textures
 * Supports drag-orbit (yaw/pitch), wheel zoom, two-finger pinch zoom,
 * double-click reset, tap-to-inspect planets, ambient behind-paper mode,
 * and full-screen interactive mode when screen paper is hidden.
 */
(function (window) {
  'use strict';

  const PLANETS = [
    {
      name: 'Mercury', r: 0.115, size: 4.2, speed: 1.95, angle: 0.5,
      color: '#cbd5e1', shade: '#334155', glow: 'rgba(203,213,225,0.22)',
      info: '4,879 km · 0.39 AU · 88 days · 0 moons',
      texType: 'rock',
    },
    {
      name: 'Venus', r: 0.165, size: 6.4, speed: 1.38, angle: 2.3,
      color: '#f7d89c', shade: '#7c4a12', glow: 'rgba(251,191,36,0.34)',
      info: '12,104 km · 0.72 AU · 225 days · 0 moons',
      texType: 'venus',
    },
    {
      name: 'Earth', r: 0.228, size: 7.4, speed: 1.00, angle: 4.15,
      color: '#2563eb', shade: '#0b1d4a', glow: 'rgba(56,189,248,0.52)',
      info: '12,742 km · 1.00 AU · 365 days · 1 moon',
      texType: 'earth', moon: true,
    },
    {
      name: 'Mars', r: 0.292, size: 5.4, speed: 0.76, angle: 1.2,
      color: '#e06d44', shade: '#5c1f14', glow: 'rgba(244,114,82,0.36)',
      info: '6,779 km · 1.52 AU · 687 days · 2 moons',
      texType: 'mars',
    },
    {
      name: 'Jupiter', r: 0.395, size: 15.2, speed: 0.45, angle: 5.1,
      color: '#e6b88a', shade: '#522914', glow: 'rgba(251,176,105,0.32)',
      info: '139,820 km · 5.20 AU · 11.9 yrs · 95 moons',
      texType: 'jupiter', moons: 4,
    },
    {
      name: 'Saturn', r: 0.505, size: 12.6, speed: 0.33, angle: 2.85,
      color: '#f0d79d', shade: '#5c4218', glow: 'rgba(253,224,132,0.34)',
      info: '116,460 km · 9.58 AU · 29.5 yrs · 146 moons',
      texType: 'saturn', ring: true,
    },
    {
      name: 'Uranus', r: 0.605, size: 9.0, speed: 0.23, angle: 0.95,
      color: '#7dd3fc', shade: '#164e63', glow: 'rgba(103,232,249,0.40)',
      info: '50,724 km · 19.2 AU · 84 yrs · 28 moons',
      texType: 'uranus', icyRing: true,
    },
    {
      name: 'Neptune', r: 0.695, size: 8.6, speed: 0.17, angle: 3.75,
      color: '#3b82f6', shade: '#171554', glow: 'rgba(96,165,250,0.46)',
      info: '49,244 km · 30.1 AU · 165 yrs · 16 moons',
      texType: 'neptune',
    },
  ];

  const STAR_COLORS = ['#ffffff', '#e0f2fe', '#fef3c7', '#fae8ff', '#bae6fd', '#fed7aa'];

  function createPlanetTexture(type) {
    const size = 96;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const half = size / 2;

    ctx.beginPath();
    ctx.arc(half, half, half, 0, Math.PI * 2);
    ctx.clip();

    if (type === 'rock') {
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 24; i += 1) {
        const cx = ((i * 37) % 86) + 5;
        const cy = ((i * 53) % 86) + 5;
        const cr = (i % 5) + 2.2;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(71,85,105,0.42)' : 'rgba(226,232,240,0.28)';
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (type === 'venus') {
      const g = ctx.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, '#fef0c7');
      g.addColorStop(0.3, '#e5b869');
      g.addColorStop(0.55, '#d19843');
      g.addColorStop(0.8, '#ecc47f');
      g.addColorStop(1, '#fff3d1');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = 'rgba(255,247,220,0.28)';
      for (let y = 8; y < size; y += 14) {
        ctx.beginPath();
        ctx.ellipse(half, y, half, 5, 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (type === 'earth') {
      const g = ctx.createLinearGradient(0, 0, size, size);
      g.addColorStop(0, '#0284c7');
      g.addColorStop(0.5, '#1d4ed8');
      g.addColorStop(1, '#0c2d6b');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      // Continents
      const land = [
        [24, 34, 17, 13, -0.3, '#22c55e'],
        [30, 56, 10, 15, 0.2, '#16a34a'],
        [62, 32, 18, 12, 0.25, '#22c55e'],
        [66, 48, 12, 16, -0.1, '#ca8a04'],
        [78, 66, 9, 6, 0.1, '#15803d'],
      ];
      for (let i = 0; i < land.length; i += 1) {
        const [lx, ly, rx, ry, rot, col] = land[i];
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Polar ice caps
      ctx.fillStyle = 'rgba(248,250,252,0.88)';
      ctx.beginPath(); ctx.ellipse(half, 3, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(half, size - 2, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
      // Cloud wisps
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath(); ctx.ellipse(38, 22, 24, 4, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(58, 62, 26, 4.5, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(26, 44, 18, 3, 0.1, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'mars') {
      const g = ctx.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, '#fca5a5');
      g.addColorStop(0.25, '#dc5a32');
      g.addColorStop(0.65, '#b43e21');
      g.addColorStop(1, '#e87f57');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = 'rgba(80,22,12,0.36)';
      ctx.beginPath(); ctx.ellipse(34, 46, 20, 12, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(66, 62, 16, 10, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,248,240,0.8)';
      ctx.beginPath(); ctx.ellipse(half, 3, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'jupiter') {
      const bands = ['#f3e2c7', '#c97e48', '#edd3b1', '#a85a32', '#f5e6cf', '#d48d56', '#8d4c2c', '#e8ccb0', '#b87043'];
      const bh = size / bands.length;
      bands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * bh, size, bh + 1);
      });
      // Great Red Spot
      ctx.fillStyle = '#c2410c';
      ctx.beginPath(); ctx.ellipse(58, 56, 11, 6.2, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(254,215,170,0.45)';
      ctx.beginPath(); ctx.ellipse(58, 56, 6.5, 3.2, -0.1, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'saturn') {
      const bands = ['#f8ebc7', '#d9be83', '#efe0b7', '#c4a464', '#f4e3b8', '#b8985b', '#e8d49c'];
      const bh = size / bands.length;
      bands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * bh, size, bh + 1);
      });
    } else if (type === 'uranus') {
      const g = ctx.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, '#cffafe');
      g.addColorStop(0.5, '#67e8f9');
      g.addColorStop(1, '#0891b2');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, 28, size, 8);
      ctx.fillRect(0, 62, size, 6);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, '#60a5fa');
      g.addColorStop(0.4, '#2563eb');
      g.addColorStop(1, '#1e1b7a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = 'rgba(191,219,254,0.28)';
      ctx.fillRect(0, 26, size, 6);
      ctx.fillRect(0, 52, size, 4);
      ctx.fillStyle = 'rgba(15,23,42,0.42)';
      ctx.beginPath(); ctx.ellipse(42, 60, 12, 6, 0.1, 0, Math.PI * 2); ctx.fill();
    }

    return c;
  }

  const SolarSystem = {
    canvas: null,
    ctx: null,
    raf: null,
    running: false,
    fullScreenMode: false,
    paused: false,
    showOrbits: true,
    showLabels: true,
    speed: 1.0,
    time: 0,
    lastTs: 0,
    w: 0,
    h: 0,
    zoom: 1.0,
    targetZoom: 1.0,
    yaw: 0.0,
    targetYaw: 0.0,
    pitch: 0.42,
    targetPitch: 0.42,
    centerFx: 0.56,
    centerFy: 0.50,
    targetCenterFx: 0.56,
    targetCenterFy: 0.50,
    cursorPx: -999,
    cursorPy: -999,
    selectedPlanet: null,
    textures: {},
    stars: [],
    milkyWay: [],
    asteroids: [],
    shootingStars: [],
    lastPositions: [],
    cometAngle: 0.6,
    activePointers: new Map(),
    dragMoved: false,
    pinchStartDist: 0,
    pinchStartZoom: 1,
    callbacks: null,
    boundResize: null,

    init(canvasEl, callbacks) {
      if (!canvasEl) return;
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext('2d');
      this.callbacks = callbacks || {};

      // Cache procedural textures once for silky 60fps
      PLANETS.forEach((p) => {
        this.textures[p.name] = createPlanetTexture(p.texType);
      });

      this.stars = Array.from({ length: 280 }, () => ({
        x: Math.random(),
        y: Math.random(),
        size: Math.random() * 1.65 + 0.3,
        phase: Math.random() * Math.PI * 2,
        twinkle: Math.random() * 2.1 + 0.6,
        color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
        depth: Math.random() * 0.9 + 0.15,
      }));

      // Diagonal Milky Way dust cluster points
      this.milkyWay = Array.from({ length: 160 }, () => {
        const t = Math.random();
        const spread = (Math.random() - 0.5) * 0.18;
        return {
          x: t,
          y: 0.85 - t * 0.72 + spread,
          r: Math.random() * 22 + 8,
          alpha: Math.random() * 0.045 + 0.015,
          hue: Math.random() > 0.45 ? '147, 197, 253' : '196, 181, 253',
        };
      });

      this.asteroids = Array.from({ length: 220 }, () => ({
        angle: Math.random() * Math.PI * 2,
        radiusFactor: 0.33 + Math.random() * 0.036,
        size: Math.random() * 1.45 + 0.55,
        speed: 0.48 + Math.random() * 0.2,
        alpha: 0.26 + Math.random() * 0.5,
      }));

      this.boundResize = () => this.resize();
      this.resize();
      window.addEventListener('resize', this.boundResize, { passive: true });
    },

    setMode(isFullScreen) {
      this.fullScreenMode = Boolean(isFullScreen);
      if (this.fullScreenMode) {
        this.targetCenterFx = 0.50;
        this.targetCenterFy = 0.45;
        if (this.targetZoom < 0.75) this.targetZoom = 1.0;
      } else {
        // Shift subtly into the open right/center workspace beside the left-aligned paper
        this.targetCenterFx = window.innerWidth > 900 ? 0.60 : 0.52;
        this.targetCenterFy = 0.52;
      }
      if (this.callbacks && this.callbacks.onZoomChange) {
        this.callbacks.onZoomChange(Math.round(this.targetZoom * 100));
      }
    },

    attachInteractionTarget(targetEl) {
      if (!targetEl) return;
      const shouldIgnore = (ev) => {
        if (this.fullScreenMode) return ev.target && ev.target.closest && Boolean(ev.target.closest('.solar-hud-bar, .solar-planet-info, button, input, select'));
        // In paper-visible mode, ignore interactions over the paper sheet, captions, or UI buttons
        return ev.target && ev.target.closest && Boolean(ev.target.closest('.paper-sheet, .sheet-caption, .sidebar, .topbar, .dock-wrap, .modal-overlay, button, input, select'));
      };

      targetEl.addEventListener('pointerdown', (ev) => {
        if (shouldIgnore(ev)) return;
        this.activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        this.dragMoved = false;
        if (this.activePointers.size === 2) {
          const pts = Array.from(this.activePointers.values());
          this.pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
          this.pinchStartZoom = this.targetZoom;
        }
      });

      window.addEventListener('pointermove', (ev) => {
        if (this.canvas) {
          const rect = this.canvas.getBoundingClientRect();
          this.cursorPx = ev.clientX - rect.left;
          this.cursorPy = ev.clientY - rect.top;
        }
        if (!this.activePointers.has(ev.pointerId)) return;
        const prev = this.activePointers.get(ev.pointerId);
        const dx = ev.clientX - prev.x;
        const dy = ev.clientY - prev.y;
        this.activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

        if (this.activePointers.size === 2) {
          const pts = Array.from(this.activePointers.values());
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
          this.setZoom(this.pinchStartZoom * (dist / this.pinchStartDist));
          this.dragMoved = true;
        } else if (this.activePointers.size === 1) {
          if (Math.hypot(dx, dy) > 1.5) this.dragMoved = true;
          this.targetYaw += dx * 0.0055;
          this.targetPitch = Math.max(0.14, Math.min(1.18, this.targetPitch + dy * 0.0042));
        }
      }, { passive: true });

      const endPtr = (ev) => {
        if (!this.activePointers.has(ev.pointerId)) return;
        this.activePointers.delete(ev.pointerId);
        if (this.activePointers.size === 0 && !this.dragMoved && !shouldIgnore(ev)) {
          this.handleTap(ev.clientX, ev.clientY);
        }
      };
      window.addEventListener('pointerup', endPtr, { passive: true });
      window.addEventListener('pointercancel', endPtr, { passive: true });

      targetEl.addEventListener('wheel', (ev) => {
        if (shouldIgnore(ev)) return;
        // When paper is hidden OR user holds Alt/Ctrl/clicks empty space around paper
        if (this.fullScreenMode || !(ev.target.closest && ev.target.closest('.paper-sheet'))) {
          ev.preventDefault();
          const factor = ev.deltaY < 0 ? 1.14 : 0.88;
          this.zoomBy(factor);
        }
      }, { passive: false });

      targetEl.addEventListener('dblclick', (ev) => {
        if (shouldIgnore(ev)) return;
        this.resetView();
      });
    },

    handleTap(clientX, clientY) {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      const tx = clientX - rect.left;
      const ty = clientY - rect.top;
      let hit = null;
      let best = 26;
      for (let i = 0; i < this.lastPositions.length; i += 1) {
        const p = this.lastPositions[i];
        const d = Math.hypot(tx - p.x, ty - p.y);
        if (d < Math.max(20, p.r * 2.2) && d < best + p.r) {
          best = d;
          hit = p.pl;
        }
      }
      this.selectedPlanet = hit;
      if (this.callbacks && this.callbacks.onPlanetSelect) {
        this.callbacks.onPlanetSelect(hit);
      }
    },

    setZoom(val) {
      this.targetZoom = Math.max(0.45, Math.min(4.2, Number(val) || 1));
      if (this.callbacks && this.callbacks.onZoomChange) {
        this.callbacks.onZoomChange(Math.round(this.targetZoom * 100));
      }
    },

    zoomBy(factor) {
      this.setZoom(this.targetZoom * factor);
    },

    resetView() {
      this.targetZoom = 1.0;
      this.targetYaw = 0.0;
      this.targetPitch = 0.42;
      this.selectedPlanet = null;
      if (this.callbacks && this.callbacks.onPlanetSelect) this.callbacks.onPlanetSelect(null);
      if (this.callbacks && this.callbacks.onZoomChange) this.callbacks.onZoomChange(100);
    },

    clearSelection() {
      this.selectedPlanet = null;
      if (this.callbacks && this.callbacks.onPlanetSelect) this.callbacks.onPlanetSelect(null);
    },

    resize() {
      if (!this.canvas || !this.ctx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = w;
      this.h = h;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },

    start() {
      if (!this.canvas || this.running) return;
      this.running = true;
      this.lastTs = 0;
      this.resize();
      const loop = (ts) => {
        if (!this.running) return;
        if (!this.lastTs) this.lastTs = ts;
        const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
        this.lastTs = ts;

        const perfOn = document.documentElement.getAttribute('data-performance') === 'on';
        const animOff = document.documentElement.getAttribute('data-animations') === 'off';
        const minimalBg = document.body.getAttribute('data-bg-mode') === 'minimal';

        if ((perfOn || animOff) && !this.fullScreenMode) {
          this.ctx.clearRect(0, 0, this.w, this.h);
          this.raf = window.requestAnimationFrame(loop);
          return;
        }
        if (minimalBg && !this.fullScreenMode) {
          this.ctx.clearRect(0, 0, this.w, this.h);
          this.raf = window.requestAnimationFrame(loop);
          return;
        }

        if (!this.paused && !animOff && !document.hidden) {
          this.time += dt * this.speed;
          this.cometAngle += dt * this.speed * 0.14;
          this.updateShootingStars(dt);
        }

        // Smooth camera damping
        this.zoom += (this.targetZoom - this.zoom) * 0.1;
        this.yaw += (this.targetYaw - this.yaw) * 0.1;
        this.pitch += (this.targetPitch - this.pitch) * 0.1;
        this.centerFx += (this.targetCenterFx - this.centerFx) * 0.08;
        this.centerFy += (this.targetCenterFy - this.centerFy) * 0.08;

        this.render(ts / 1000);
        this.raf = window.requestAnimationFrame(loop);
      };
      this.raf = window.requestAnimationFrame(loop);
    },

    stop() {
      this.running = false;
      if (this.raf) window.cancelAnimationFrame(this.raf);
      this.raf = null;
    },

    setSpeed(mult) {
      this.speed = Math.max(0.2, Math.min(3.5, Number(mult) || 1));
    },

    setOrbits(show) {
      this.showOrbits = Boolean(show);
    },

    setLabels(show) {
      this.showLabels = Boolean(show);
    },

    togglePause() {
      this.paused = !this.paused;
      return this.paused;
    },

    updateShootingStars(dt) {
      if (Math.random() < dt * 0.28 && this.shootingStars.length < 2) {
        this.shootingStars.push({
          x: Math.random() * this.w * 0.85,
          y: Math.random() * this.h * 0.42,
          vx: 420 + Math.random() * 240,
          vy: 140 + Math.random() * 120,
          life: 0,
          maxLife: 0.72 + Math.random() * 0.45,
        });
      }
      for (let i = this.shootingStars.length - 1; i >= 0; i -= 1) {
        const s = this.shootingStars[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life += dt;
        if (s.life >= s.maxLife) this.shootingStars.splice(i, 1);
      }
    },

    render(realSec) {
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;
      if (!ctx || w < 10 || h < 10) return;

      const isLight = document.documentElement.getAttribute('data-theme') === 'light' && !this.fullScreenMode;
      const bgMode = document.body.getAttribute('data-bg-mode') || 'aurora';

      // 1. Backdrop per active mode: Aurora (deep space Milky Way) | Gradient (colorful nebula)
      if (isLight) {
        const lb = ctx.createRadialGradient(w * this.centerFx, h * this.centerFy, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
        lb.addColorStop(0, '#dbeafe');
        lb.addColorStop(0.55, '#eef2ff');
        lb.addColorStop(1, '#e2e8f0');
        ctx.fillStyle = lb;
        ctx.fillRect(0, 0, w, h);
      } else if (bgMode === 'gradient' && !this.fullScreenMode) {
        const gg = ctx.createLinearGradient(0, 0, w, h);
        gg.addColorStop(0, '#071c3a');
        gg.addColorStop(0.45, '#1e1b4b');
        gg.addColorStop(1, '#3b0764');
        ctx.fillStyle = gg;
        ctx.fillRect(0, 0, w, h);

        const glow1 = ctx.createRadialGradient(w * 0.2, h * 0.25, 20, w * 0.2, h * 0.25, w * 0.5);
        glow1.addColorStop(0, 'rgba(6, 182, 212, 0.36)');
        glow1.addColorStop(1, 'transparent');
        ctx.fillStyle = glow1;
        ctx.fillRect(0, 0, w, h);

        const glow2 = ctx.createRadialGradient(w * 0.82, h * 0.78, 20, w * 0.82, h * 0.78, w * 0.52);
        glow2.addColorStop(0, 'rgba(236, 72, 153, 0.28)');
        glow2.addColorStop(1, 'transparent');
        ctx.fillStyle = glow2;
        ctx.fillRect(0, 0, w, h);
      } else {
        const bg = ctx.createRadialGradient(w * this.centerFx, h * this.centerFy, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
        bg.addColorStop(0, '#0f1738');
        bg.addColorStop(0.42, '#060a1c');
        bg.addColorStop(1, '#01030a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Luminous Milky Way dust clouds
        for (let i = 0; i < this.milkyWay.length; i += 1) {
          const m = this.milkyWay[i];
          ctx.fillStyle = `rgba(${m.hue}, ${m.alpha})`;
          ctx.beginPath();
          ctx.arc(m.x * w, m.y * h, m.r * (0.8 + this.zoom * 0.12), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Twinkling stars
      const sxOff = (this.cursorPx / Math.max(1, w) - 0.5) * -18;
      const syOff = (this.cursorPy / Math.max(1, h) - 0.5) * -12;
      if (!isLight) {
        for (let i = 0; i < this.stars.length; i += 1) {
          const st = this.stars[i];
          const x = (st.x * w + sxOff * st.depth + w) % w;
          const y = (st.y * h + syOff * st.depth + h) % h;
          ctx.globalAlpha = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(realSec * st.twinkle + st.phase));
          ctx.fillStyle = st.color;
          ctx.beginPath();
          ctx.arc(x, y, st.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // 3. Shooting stars
      if (!isLight) {
        for (let i = 0; i < this.shootingStars.length; i += 1) {
          const s = this.shootingStars[i];
          const fade = Math.sin((s.life / s.maxLife) * Math.PI);
          const grad = ctx.createLinearGradient(s.x, s.y, s.x - 105, s.y - 36);
          grad.addColorStop(0, `rgba(255,255,255,${0.95 * fade})`);
          grad.addColorStop(0.35, `rgba(56,189,248,${0.55 * fade})`);
          grad.addColorStop(1, 'transparent');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - 105, s.y - 36);
          ctx.stroke();
        }
      }

      const cx = w * this.centerFx;
      const cy = h * this.centerFy;
      const baseR = Math.min(w * 0.74, h * 0.88) * 0.66 * this.zoom;
      const tilt = this.pitch;
      const scaleFactor = Math.max(0.55, Math.min(2.6, baseR / 305));

      // 4. Orbit paths
      if (this.showOrbits) {
        for (let i = 0; i < PLANETS.length; i += 1) {
          const pl = PLANETS[i];
          const rx = pl.r * baseR * 1.15;
          const ry = rx * tilt;
          const isSel = this.selectedPlanet && this.selectedPlanet.name === pl.name;
          ctx.strokeStyle = isSel
            ? 'rgba(56, 189, 248, 0.72)'
            : isLight
            ? 'rgba(30, 58, 138, 0.16)'
            : 'rgba(148, 163, 184, 0.18)';
          ctx.lineWidth = isSel ? 1.8 : 1;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 5. Asteroid belt
      ctx.fillStyle = isLight ? 'rgba(71,85,105,0.28)' : 'rgba(203,213,225,0.45)';
      for (let i = 0; i < this.asteroids.length; i += 1) {
        const a = this.asteroids[i];
        const ang = a.angle + this.yaw + this.time * a.speed * 0.22;
        const rx = a.radiusFactor * baseR * 1.15;
        const ry = rx * tilt;
        const ax = cx + Math.cos(ang) * rx;
        const ay = cy + Math.sin(ang) * ry;
        ctx.globalAlpha = a.alpha;
        ctx.fillRect(ax, ay, a.size, a.size);
      }
      ctx.globalAlpha = 1;

      // 6. Periodic icy comet with tail pointing AWAY from Sun
      const cometRx = 0.76 * baseR * 1.15;
      const cometRy = cometRx * (tilt * 0.8);
      const comX = cx + Math.cos(this.cometAngle + this.yaw) * cometRx;
      const comY = cy + Math.sin(this.cometAngle + this.yaw) * cometRy;
      const awayX = comX - cx;
      const awayY = comY - cy;
      const awayLen = Math.hypot(awayX, awayY) || 1;
      const tx = comX + (awayX / awayLen) * 58 * scaleFactor;
      const ty = comY + (awayY / awayLen) * 58 * scaleFactor;
      const cg = ctx.createLinearGradient(comX, comY, tx, ty);
      cg.addColorStop(0, 'rgba(186,230,253,0.9)');
      cg.addColorStop(0.4, 'rgba(56,189,248,0.35)');
      cg.addColorStop(1, 'transparent');
      ctx.strokeStyle = cg;
      ctx.lineWidth = Math.max(1.5, 3 * scaleFactor);
      ctx.beginPath();
      ctx.moveTo(comX, comY);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.fillStyle = '#f0f9ff';
      ctx.beginPath();
      ctx.arc(comX, comY, Math.max(1.6, 2.5 * scaleFactor), 0, Math.PI * 2);
      ctx.fill();

      // 7. Depth-sort Sun + Planets
      const drawables = [{ type: 'sun', y: cy }];
      this.lastPositions = [];
      for (let i = 0; i < PLANETS.length; i += 1) {
        const pl = PLANETS[i];
        const ang = pl.angle + this.yaw + this.time * pl.speed * 0.52;
        const rx = pl.r * baseR * 1.15;
        const ry = rx * tilt;
        const px = cx + Math.cos(ang) * rx;
        const py = cy + Math.sin(ang) * ry;
        const pr = pl.size * scaleFactor;
        drawables.push({ type: 'planet', pl, px, py, r: pr, y: py });
        this.lastPositions.push({ pl, x: px, y: py, r: pr });
      }
      drawables.sort((a, b) => a.y - b.y);

      for (let i = 0; i < drawables.length; i += 1) {
        const d = drawables[i];
        if (d.type === 'sun') {
          this.drawSun(ctx, cx, cy, realSec, scaleFactor);
        } else {
          this.drawPlanet(ctx, d.pl, d.px, d.py, d.r, cx, cy, realSec, scaleFactor, isLight);
        }
      }
    },

    drawSun(ctx, cx, cy, realSec, s) {
      const pulse = 1 + Math.sin(realSec * 2.0) * 0.045;
      const sunR = 29 * s;

      // Subtle solar diffraction rays
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(realSec * 0.05);
      const rayGrad = ctx.createRadialGradient(0, 0, sunR * 0.7, 0, 0, sunR * 5.2 * pulse);
      rayGrad.addColorStop(0, 'rgba(255, 240, 175, 0.55)');
      rayGrad.addColorStop(0.22, 'rgba(251, 146, 60, 0.25)');
      rayGrad.addColorStop(0.55, 'rgba(234, 88, 12, 0.08)');
      rayGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.arc(0, 0, sunR * 5.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Core plasma disc
      const core = ctx.createRadialGradient(cx - sunR * 0.22, cy - sunR * 0.22, 2, cx, cy, sunR);
      core.addColorStop(0, '#fffff5');
      core.addColorStop(0.38, '#fef08a');
      core.addColorStop(0.75, '#f97316');
      core.addColorStop(1, '#c2410c');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, sunR, 0, Math.PI * 2);
      ctx.fill();

      // Bright chromosphere rim
      ctx.strokeStyle = 'rgba(255, 237, 213, 0.55)';
      ctx.lineWidth = Math.max(1, 1.5 * s);
      ctx.beginPath();
      ctx.arc(cx, cy, sunR, 0, Math.PI * 2);
      ctx.stroke();
    },

    drawPlanet(ctx, pl, px, py, r, cx, cy, realSec, s, isLight) {
      const isSel = this.selectedPlanet && this.selectedPlanet.name === pl.name;

      // Atmospheric halo
      const halo = ctx.createRadialGradient(px, py, r * 0.55, px, py, r * 2.5);
      halo.addColorStop(0, pl.glow);
      halo.addColorStop(1, 'transparent');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(px, py, r * 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Ring BACK half (Saturn multi-band Cassini division / Uranus icy rings)
      if (pl.ring) this.drawSaturnRings(ctx, px, py, r, true);
      if (pl.icyRing) this.drawUranusRings(ctx, px, py, r, true);

      // Textured planet sphere
      const tex = this.textures[pl.name];
      if (tex) {
        ctx.drawImage(tex, px - r, py - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = pl.color;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Realistic directional terminator shading (sunlit vs dark side)
      const dx = cx - px;
      const dy = cy - py;
      const dist = Math.hypot(dx, dy) || 1;
      const lx = px + (dx / dist) * r * 0.55;
      const ly = py + (dy / dist) * r * 0.55;
      const shade = ctx.createRadialGradient(lx, ly, r * 0.15, px, py, r * 1.12);
      shade.addColorStop(0, 'rgba(255,255,255,0.22)');
      shade.addColorStop(0.55, 'rgba(0,0,0,0.08)');
      shade.addColorStop(1, 'rgba(2,6,23,0.78)');
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(px, py, r + 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Ring FRONT half
      if (pl.ring) this.drawSaturnRings(ctx, px, py, r, false);
      if (pl.icyRing) this.drawUranusRings(ctx, px, py, r, false);

      // Earth's Moon
      if (pl.moon) {
        const ma = realSec * 1.9 * this.speed;
        const mx = px + Math.cos(ma) * r * 2.1;
        const my = py + Math.sin(ma) * r * 1.15;
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(mx, my, Math.max(1.8, r * 0.27), 0, Math.PI * 2);
        ctx.fill();
      }

      // Jupiter's 4 Galilean moons
      if (pl.moons === 4) {
        for (let m = 0; m < 4; m += 1) {
          const ma = realSec * (1.2 + m * 0.45) * this.speed + m * 1.7;
          const distR = r * (1.55 + m * 0.35);
          ctx.fillStyle = m === 0 ? '#fde68a' : '#cbd5e1';
          ctx.beginPath();
          ctx.arc(px + Math.cos(ma) * distR, py + Math.sin(ma) * distR * 0.42, Math.max(1.1, r * 0.11), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Selection ring
      if (isSel) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(px, py, r + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Label
      const hover = Math.hypot(this.cursorPx - px, this.cursorPy - py) < Math.max(24, r * 2.4);
      if ((this.showLabels && (this.fullScreenMode || isSel)) || hover) {
        ctx.font = `${isSel ? '700' : '600'} ${Math.max(10, Math.min(13, 10.5 * Math.sqrt(s)))}px "DM Sans", sans-serif`;
        ctx.fillStyle = isSel ? '#38bdf8' : isLight ? '#0f172a' : 'rgba(241, 245, 249, 0.88)';
        ctx.textAlign = 'center';
        ctx.fillText(pl.name, px, py - r - 8);
      }
    },

    drawSaturnRings(ctx, px, py, r, isBack) {
      const start = isBack ? Math.PI : 0;
      const end = isBack ? Math.PI * 2 : Math.PI;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.34);
      // A ring (outer pale gold)
      ctx.strokeStyle = 'rgba(224, 200, 145, 0.52)';
      ctx.lineWidth = Math.max(1.6, r * 0.24);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.38, r * 0.62, 0, start, end);
      ctx.stroke();
      // Cassini Division gap left blank!
      // B ring (bright dense ivory-gold)
      ctx.strokeStyle = 'rgba(253, 232, 168, 0.78)';
      ctx.lineWidth = Math.max(2, r * 0.34);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.82, r * 0.47, 0, start, end);
      ctx.stroke();
      // C ring (inner translucent crepe)
      ctx.strokeStyle = 'rgba(180, 155, 110, 0.32)';
      ctx.lineWidth = Math.max(1, r * 0.16);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.42, r * 0.37, 0, start, end);
      ctx.stroke();
      ctx.restore();
    },

    drawUranusRings(ctx, px, py, r, isBack) {
      const start = isBack ? Math.PI : 0;
      const end = isBack ? Math.PI * 2 : Math.PI;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(1.12);
      ctx.strokeStyle = 'rgba(165, 243, 252, 0.44)';
      ctx.lineWidth = Math.max(1.1, r * 0.13);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.85, r * 0.38, 0, start, end);
      ctx.stroke();
      ctx.restore();
    },
  };

  window.SolarSystem = SolarSystem;
})(window);

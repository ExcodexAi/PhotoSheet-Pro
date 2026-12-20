/**
 * PhotoSheet Pro — Realistic Interactive 3D Solar System Engine
 * 100% Vanilla Canvas 2D · Zero Dependencies · True Perspective 3D Depth
 * Procedural surface textures, inclined 3D orbits, perspective planet scaling,
 * depth-sorted front/back rings & moons, 3D starfield parallax, solar flares,
 * drag-orbit (yaw/pitch), wheel zoom, pinch zoom, double-click reset,
 * tap-to-inspect planets, default behind-paper 3D mode, and full-screen mode.
 */
(function (window) {
  'use strict';

  const PLANETS = [
    {
      name: 'Mercury', r: 0.12, size: 4.5, speed: 1.95, angle: 0.55, incl: 0.08,
      color: '#cbd5e1', shade: '#334155', glow: 'rgba(203,213,225,0.28)',
      info: '4,879 km · 0.39 AU · 88 days · 0 moons',
      texType: 'rock',
    },
    {
      name: 'Venus', r: 0.17, size: 6.8, speed: 1.38, angle: 2.35, incl: -0.05,
      color: '#f7d89c', shade: '#7c4a12', glow: 'rgba(251,191,36,0.42)',
      info: '12,104 km · 0.72 AU · 225 days · 0 moons',
      texType: 'venus',
    },
    {
      name: 'Earth', r: 0.235, size: 7.9, speed: 1.00, angle: 4.15, incl: 0.0,
      color: '#2563eb', shade: '#0b1d4a', glow: 'rgba(56,189,248,0.62)',
      info: '12,742 km · 1.00 AU · 365 days · 1 moon',
      texType: 'earth', moon: true,
    },
    {
      name: 'Mars', r: 0.30, size: 5.8, speed: 0.76, angle: 1.15, incl: 0.04,
      color: '#e06d44', shade: '#5c1f14', glow: 'rgba(244,114,82,0.44)',
      info: '6,779 km · 1.52 AU · 687 days · 2 moons',
      texType: 'mars',
    },
    {
      name: 'Jupiter', r: 0.405, size: 16.0, speed: 0.45, angle: 5.15, incl: -0.03,
      color: '#e6b88a', shade: '#522914', glow: 'rgba(251,176,105,0.40)',
      info: '139,820 km · 5.20 AU · 11.9 yrs · 95 moons',
      texType: 'jupiter', moons: 4,
    },
    {
      name: 'Saturn', r: 0.515, size: 13.4, speed: 0.33, angle: 2.75, incl: 0.055,
      color: '#f0d79d', shade: '#5c4218', glow: 'rgba(253,224,132,0.42)',
      info: '116,460 km · 9.58 AU · 29.5 yrs · 146 moons',
      texType: 'saturn', ring: true,
    },
    {
      name: 'Uranus', r: 0.615, size: 9.5, speed: 0.23, angle: 0.92, incl: -0.06,
      color: '#7dd3fc', shade: '#164e63', glow: 'rgba(103,232,249,0.50)',
      info: '50,724 km · 19.2 AU · 84 yrs · 28 moons',
      texType: 'uranus', icyRing: true,
    },
    {
      name: 'Neptune', r: 0.705, size: 9.2, speed: 0.17, angle: 3.72, incl: 0.045,
      color: '#3b82f6', shade: '#171554', glow: 'rgba(96,165,250,0.54)',
      info: '49,244 km · 30.1 AU · 165 yrs · 16 moons',
      texType: 'neptune',
    },
  ];

  const STAR_COLORS = ['#ffffff', '#e0f2fe', '#fef3c7', '#fae8ff', '#bae6fd', '#fed7aa'];
  const FOV = 920; // Perspective projection camera focal distance for rich 3D depth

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
      ctx.fillStyle = 'rgba(248,250,252,0.88)';
      ctx.beginPath(); ctx.ellipse(half, 3, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(half, size - 2, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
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

  /**
   * Projects a 3D orbital point (x, y, z in world pixels) to 2D canvas space
   * with camera tilt (pitch around X axis), optional orbit inclination, and perspective scale.
   */
  function project3D(worldX, worldY, worldZ, cx, cy, cosP, sinP) {
    // Rotate around X axis by camera pitch so +Z orbits swing down toward the viewer
    const ry = worldY * cosP + worldZ * sinP;
    const rz = -worldY * sinP + worldZ * cosP;
    const depthScale = FOV / Math.max(220, FOV - rz);
    return {
      x: cx + worldX * depthScale,
      y: cy + ry * depthScale,
      z: rz,
      scale: depthScale,
    };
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
    pitch: 0.48,
    targetPitch: 0.48,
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
    cometAngle: 0.65,
    activePointers: new Map(),
    dragMoved: false,
    pinchStartDist: 0,
    pinchStartZoom: 1,
    callbacks: null,
    boundResize: null,
    paperRects: [],
    lastMeasureTs: 0,
    fitBaseR: 0,
    targetFitBaseR: 0,

    init(canvasEl, callbacks) {
      if (!canvasEl) return;
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext('2d');
      this.callbacks = callbacks || {};

      PLANETS.forEach((p) => {
        this.textures[p.name] = createPlanetTexture(p.texType);
      });

      this.stars = Array.from({ length: 320 }, () => ({
        x: Math.random(),
        y: Math.random(),
        size: Math.random() * 1.75 + 0.35,
        phase: Math.random() * Math.PI * 2,
        twinkle: Math.random() * 2.2 + 0.6,
        color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
        depth: Math.random() * 1.0 + 0.18,
      }));

      this.milkyWay = Array.from({ length: 190 }, () => {
        const t = Math.random();
        const spread = (Math.random() - 0.5) * 0.24;
        const pick = Math.random();
        return {
          x: t,
          y: 0.86 - t * 0.74 + spread,
          r: Math.random() * 30 + 10,
          alpha: Math.random() * 0.068 + 0.022,
          hue: pick > 0.62 ? '125, 211, 252' : pick > 0.28 ? '196, 181, 253' : '253, 224, 132',
        };
      });

      this.asteroids = Array.from({ length: 240 }, () => ({
        angle: Math.random() * Math.PI * 2,
        radiusFactor: 0.335 + Math.random() * 0.038,
        yJitter: (Math.random() - 0.5) * 0.024,
        size: Math.random() * 1.6 + 0.6,
        speed: 0.48 + Math.random() * 0.22,
        alpha: 0.28 + Math.random() * 0.52,
      }));

      this.boundResize = () => this.resize();
      this.resize();
      window.addEventListener('resize', this.boundResize, { passive: true });
    },

    setMode(isFullScreen) {
      this.fullScreenMode = Boolean(isFullScreen);
      if (this.fullScreenMode) {
        this.targetCenterFx = 0.50;
        this.targetCenterFy = 0.46;
        this.targetFitBaseR = Math.min(this.w * 0.78, this.h * 0.90) * 0.68;
        this.paperRects = [];
        if (this.targetZoom < 0.75) this.targetZoom = 1.05;
      } else {
        this.measureOpenArea(true);
      }
      if (this.callbacks && this.callbacks.onZoomChange) {
        this.callbacks.onZoomChange(Math.round(this.targetZoom * 100));
      }
    },

    /**
     * Measures all visible paper sheets and finds the largest open non-paper area
     * (between paper, topbar, sidebar, and dock) so the entire Sun + all 8 planets
     * sit cleanly visible outside the paper sheet area.
     */
    measureOpenArea(snapImmediate) {
      const w = this.w || window.innerWidth;
      const h = this.h || window.innerHeight;
      if (this.fullScreenMode || w < 100 || h < 100) {
        this.paperRects = [];
        this.targetCenterFx = 0.50;
        this.targetCenterFy = 0.46;
        this.targetFitBaseR = Math.min(w * 0.78, h * 0.90) * 0.68;
        return;
      }

      const topbar = document.querySelector('.topbar');
      const sidebar = document.querySelector('.sidebar');
      const dock = document.querySelector('.dock-wrap');
      const topBound = topbar ? Math.max(0, topbar.getBoundingClientRect().bottom) : 60;
      let rightBound = w;
      if (sidebar && !sidebar.classList.contains('collapsed') && !sidebar.classList.contains('hidden')) {
        const sr = sidebar.getBoundingClientRect();
        if (sr.width > 60 && sr.left > 120 && sr.left < w - 10) {
          rightBound = sr.left;
        }
      }
      let bottomBound = h - 76;
      if (dock) {
        const dr = dock.getBoundingClientRect();
        if (dr.height > 10 && dr.top > topBound + 120 && dr.top < h) {
          bottomBound = dr.top - 8;
        }
      }

      const sheets = document.querySelectorAll('.paper-sheet');
      const rects = [];
      let uLeft = Infinity;
      let uTop = Infinity;
      let uRight = -Infinity;
      let uBottom = -Infinity;

      for (let i = 0; i < sheets.length; i += 1) {
        const el = sheets[i];
        if (!el.offsetParent) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 12 || r.height < 12) continue;
        // Skip sheets scrolled completely out of the visible viewport
        if (r.bottom <= topBound || r.top >= h || r.right <= 0 || r.left >= rightBound) continue;
        rects.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
        if (r.left < uLeft) uLeft = r.left;
        if (r.top < uTop) uTop = r.top;
        if (r.right > uRight) uRight = r.right;
        if (r.bottom > uBottom) uBottom = r.bottom;
      }

      this.paperRects = rects;

      if (rects.length === 0) {
        // No paper currently visible inside viewport — center nicely in open workspace
        const openW = Math.max(200, rightBound);
        const openH = Math.max(200, bottomBound - topBound);
        this.targetCenterFx = (openW * 0.5) / w;
        this.targetCenterFy = (topBound + openH * 0.5) / h;
        this.targetFitBaseR = Math.min((openW * 0.46) / 0.90, (openH * 0.46) / 0.58);
      } else {
        const pad = 16;
        const candidates = [
          // Region A: Right of the paper sheet (primary desktop open zone)
          { left: Math.min(rightBound, uRight + pad), top: topBound + pad, right: rightBound - pad, bottom: bottomBound - pad },
          // Region B: Left of the paper sheet
          { left: pad, top: topBound + pad, right: Math.max(pad, uLeft - pad), bottom: bottomBound - pad },
          // Region C: Below the paper sheet
          { left: pad, top: Math.min(bottomBound, uBottom + pad), right: rightBound - pad, bottom: bottomBound - pad },
          // Region D: Above the paper sheet
          { left: pad, top: topBound + pad, right: rightBound - pad, bottom: Math.max(topBound + pad, uTop - pad) },
        ];

        const estTiltSpan = Math.max(0.46, Math.sin(this.targetPitch) + 0.14);
        let best = null;
        let bestRadius = 0;

        for (let i = 0; i < candidates.length; i += 1) {
          const c = candidates[i];
          const cw = c.right - c.left;
          const ch = c.bottom - c.top;
          if (cw < 110 || ch < 100) continue;
          const fitR = Math.min((cw * 0.48) / 0.96, (ch * 0.48) / (0.96 * estTiltSpan));
          if (fitR > bestRadius) {
            bestRadius = fitR;
            best = c;
          }
        }

        if (best && bestRadius > 62) {
          const cx = (best.left + best.right) * 0.5;
          const cy = (best.top + best.bottom) * 0.5;
          this.targetCenterFx = cx / w;
          this.targetCenterFy = cy / h;
          this.targetFitBaseR = Math.max(72, Math.min(bestRadius, Math.min(w * 0.62, h * 0.72) * 0.65));
        } else {
          // Very tight viewport fallback: anchor cleanly to the right edge of visible canvas space
          const openW = Math.max(200, rightBound);
          this.targetCenterFx = (openW * 0.74) / w;
          this.targetCenterFy = (topBound + (bottomBound - topBound) * 0.48) / h;
          this.targetFitBaseR = Math.max(100, Math.min(openW * 0.28, (bottomBound - topBound) * 0.34));
        }
      }

      if (snapImmediate) {
        this.centerFx = this.targetCenterFx;
        this.centerFy = this.targetCenterFy;
        this.fitBaseR = this.targetFitBaseR;
      }
    },

    attachInteractionTarget(targetEl) {
      if (!targetEl) return;
      const shouldIgnore = (ev) => {
        if (this.fullScreenMode) return ev.target && ev.target.closest && Boolean(ev.target.closest('.solar-hud-bar, .solar-planet-info, button, input, select'));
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
          this.targetPitch = Math.max(0.16, Math.min(1.25, this.targetPitch + dy * 0.0044));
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
      let best = 28;
      for (let i = 0; i < this.lastPositions.length; i += 1) {
        const p = this.lastPositions[i];
        const d = Math.hypot(tx - p.x, ty - p.y);
        if (d < Math.max(22, p.r * 2.3) && d < best + p.r) {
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
      this.targetPitch = 0.48;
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
        if (window.__photosheetPrinting) {
          this.lastTs = 0;
          this.raf = window.requestAnimationFrame(loop);
          return;
        }
        if (!this.lastTs) this.lastTs = ts;
        const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
        this.lastTs = ts;

        const perfOn = document.documentElement.getAttribute('data-performance') === 'on';
        const animOff = document.documentElement.getAttribute('data-animations') === 'off';
        const bgMode = document.body.getAttribute('data-bg-mode') || 'solar';

        if (perfOn && !this.fullScreenMode && bgMode !== 'solar') {
          this.ctx.clearRect(0, 0, this.w, this.h);
          this.raf = window.requestAnimationFrame(loop);
          return;
        }

        // Periodically re-measure paper sheet & sidebar bounds so solar system always stays outside the paper area
        if (!this.fullScreenMode && (!this.lastMeasureTs || ts - this.lastMeasureTs > 180)) {
          this.measureOpenArea(false);
          this.lastMeasureTs = ts;
        }

        if (!this.paused && !animOff && !document.hidden) {
          this.time += dt * this.speed;
          this.cometAngle += dt * this.speed * 0.14;
          this.updateShootingStars(dt);
        }

        // Smooth camera damping + subtle pointer-driven 3D parallax tilt
        const normX = this.cursorPx > -100 ? (this.cursorPx / Math.max(1, this.w) - 0.5) : 0;
        const normY = this.cursorPy > -100 ? (this.cursorPy / Math.max(1, this.h) - 0.5) : 0;
        const parallaxYaw = animOff ? 0 : normX * 0.14;
        const parallaxPitch = animOff ? 0 : normY * -0.09;

        this.zoom += (this.targetZoom - this.zoom) * 0.1;
        this.yaw += (this.targetYaw + parallaxYaw - this.yaw) * 0.08;
        this.pitch += (Math.max(0.18, Math.min(1.22, this.targetPitch + parallaxPitch)) - this.pitch) * 0.08;
        this.centerFx += (this.targetCenterFx - this.centerFx) * 0.12;
        this.centerFy += (this.targetCenterFy - this.centerFy) * 0.12;
        const desiredR = this.targetFitBaseR || Math.min(this.w * 0.78, this.h * 0.90) * 0.68;
        this.fitBaseR = this.fitBaseR ? this.fitBaseR + (desiredR - this.fitBaseR) * 0.12 : desiredR;

        this.render(ts / 1000, false);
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
      if (Math.random() < dt * 0.34 && this.shootingStars.length < 3) {
        this.shootingStars.push({
          x: Math.random() * this.w * 0.85,
          y: Math.random() * this.h * 0.42,
          vx: 420 + Math.random() * 260,
          vy: 140 + Math.random() * 120,
          life: 0,
          maxLife: 0.72 + Math.random() * 0.48,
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

    /**
     * Draws a true perspective 3D orbital ellipse tilted by both planet inclination and camera pitch.
     * Near segments glow slightly brighter than far segments for authentic 3D depth.
     */
    drawOrbit3D(ctx, rx, incl, cx, cy, cosP, sinP, isSel, isLight) {
      const steps = 84;
      const sinI = Math.sin(incl);
      const cosI = Math.cos(incl);

      const drawHalf = (from, to, strokeColor, lineW) => {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        for (let s = from; s <= to; s += 1) {
          const a = (s / steps) * Math.PI * 2;
          const x0 = Math.cos(a) * rx;
          const z0 = Math.sin(a) * rx;
          // Apply planet orbital inclination tilt around Z axis
          const wx = x0 * cosI;
          const wy = x0 * sinI;
          const pt = project3D(wx, wy, z0, cx, cy, cosP, sinP);
          if (s === from) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      };

      // Back half (z < 0 -> sin(a) < 0 -> steps steps/2..steps)
      drawHalf(
        Math.floor(steps / 2),
        steps,
        isSel ? 'rgba(255, 208, 0, 0.56)' : isLight ? 'rgba(30, 41, 59, 0.14)' : 'rgba(148, 197, 255, 0.16)',
        isSel ? 1.5 : 0.95
      );
      // Front half (brighter & slightly thicker for crisp 3D depth!)
      drawHalf(
        0,
        Math.floor(steps / 2),
        isSel ? 'rgba(255, 208, 0, 0.95)' : isLight ? 'rgba(30, 41, 59, 0.30)' : 'rgba(186, 224, 255, 0.36)',
        isSel ? 2.2 : 1.25
      );
    },

    render(realSec, subtleMinimal = false) {
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;
      if (!ctx || w < 10 || h < 10) return;

      const isLight = document.documentElement.getAttribute('data-theme') === 'light' && !this.fullScreenMode;
      const bgMode = document.body.getAttribute('data-bg-mode') || 'solar';

      // 1. Deep-space cosmos backdrop
      if (subtleMinimal) {
        ctx.clearRect(0, 0, w, h);
      } else if (isLight) {
        const lb = ctx.createRadialGradient(w * this.centerFx, h * this.centerFy, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
        lb.addColorStop(0, '#dbeafe');
        lb.addColorStop(0.55, '#eef2ff');
        lb.addColorStop(1, '#e2e8f0');
        ctx.fillStyle = lb;
        ctx.fillRect(0, 0, w, h);
      } else if (bgMode === 'gradient' && !this.fullScreenMode) {
        const gg = ctx.createLinearGradient(0, 0, w, h);
        gg.addColorStop(0, '#0a0f24');
        gg.addColorStop(0.5, '#19142c');
        gg.addColorStop(1, '#0b1022');
        ctx.fillStyle = gg;
        ctx.fillRect(0, 0, w, h);

        const glow1 = ctx.createRadialGradient(w * 0.18, h * 0.22, 20, w * 0.18, h * 0.22, w * 0.54);
        glow1.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
        glow1.addColorStop(1, 'transparent');
        ctx.fillStyle = glow1;
        ctx.fillRect(0, 0, w, h);

        const glow2 = ctx.createRadialGradient(w * 0.82, h * 0.78, 20, w * 0.82, h * 0.78, w * 0.54);
        glow2.addColorStop(0, 'rgba(167, 139, 250, 0.22)');
        glow2.addColorStop(1, 'transparent');
        ctx.fillStyle = glow2;
        ctx.fillRect(0, 0, w, h);

        const glow3 = ctx.createRadialGradient(w * this.centerFx, h * this.centerFy, 20, w * this.centerFx, h * this.centerFy, w * 0.44);
        glow3.addColorStop(0, 'rgba(251, 191, 36, 0.16)');
        glow3.addColorStop(1, 'transparent');
        ctx.fillStyle = glow3;
        ctx.fillRect(0, 0, w, h);
      } else {
        const bg = ctx.createRadialGradient(w * this.centerFx, h * this.centerFy, 24, w * 0.5, h * 0.5, Math.max(w, h) * 0.88);
        bg.addColorStop(0, '#162854');
        bg.addColorStop(0.40, '#09112b');
        bg.addColorStop(0.76, '#040818');
        bg.addColorStop(1, '#02040a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const neb1 = ctx.createRadialGradient(w * 0.24, h * 0.72, 10, w * 0.24, h * 0.72, w * 0.48);
        neb1.addColorStop(0, 'rgba(56, 189, 248, 0.13)');
        neb1.addColorStop(1, 'transparent');
        ctx.fillStyle = neb1;
        ctx.fillRect(0, 0, w, h);

        const neb2 = ctx.createRadialGradient(w * 0.78, h * 0.22, 10, w * 0.78, h * 0.22, w * 0.46);
        neb2.addColorStop(0, 'rgba(139, 92, 246, 0.14)');
        neb2.addColorStop(1, 'transparent');
        ctx.fillStyle = neb2;
        ctx.fillRect(0, 0, w, h);

        const neb3 = ctx.createRadialGradient(w * this.centerFx, h * this.centerFy, 10, w * this.centerFx, h * this.centerFy, w * 0.34);
        neb3.addColorStop(0, 'rgba(253, 200, 90, 0.08)');
        neb3.addColorStop(1, 'transparent');
        ctx.fillStyle = neb3;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < this.milkyWay.length; i += 1) {
          const m = this.milkyWay[i];
          ctx.fillStyle = `rgba(${m.hue}, ${m.alpha})`;
          ctx.beginPath();
          ctx.arc(m.x * w, m.y * h, m.r * (0.88 + this.zoom * 0.14), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. 3D Parallax Twinkling Stars
      const sxOff = (this.cursorPx > -100 ? this.cursorPx / Math.max(1, w) - 0.5 : 0) * -28 - this.yaw * 40;
      const syOff = (this.cursorPy > -100 ? this.cursorPy / Math.max(1, h) - 0.5 : 0) * -18 - (this.pitch - 0.48) * 35;
      if (!isLight && !subtleMinimal) {
        for (let i = 0; i < this.stars.length; i += 1) {
          const st = this.stars[i];
          const x = ((st.x * w + sxOff * st.depth) % w + w) % w;
          const y = ((st.y * h + syOff * st.depth) % h + h) % h;
          ctx.globalAlpha = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(realSec * st.twinkle + st.phase));
          ctx.fillStyle = st.color;
          ctx.beginPath();
          ctx.arc(x, y, st.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // 3. Shooting Stars
      if (!isLight && !subtleMinimal) {
        for (let i = 0; i < this.shootingStars.length; i += 1) {
          const s = this.shootingStars[i];
          const fade = Math.sin((s.life / s.maxLife) * Math.PI);
          const grad = ctx.createLinearGradient(s.x, s.y, s.x - 115, s.y - 38);
          grad.addColorStop(0, `rgba(255,255,255,${0.98 * fade})`);
          grad.addColorStop(0.35, `rgba(56,189,248,${0.70 * fade})`);
          grad.addColorStop(1, 'transparent');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - 115, s.y - 38);
          ctx.stroke();
        }
      }

      const cx = w * this.centerFx;
      const cy = h * this.centerFy;
      const defaultR = Math.min(w * 0.78, h * 0.90) * 0.68;
      const baseR = (this.fullScreenMode ? defaultR : (this.fitBaseR || defaultR * 0.6)) * this.zoom;
      // Camera pitch around X axis: sin(pitch) squashes Y while cos(pitch) carries depth (+Z toward viewer)
      const cosP = Math.cos(this.pitch);
      const sinP = Math.sin(this.pitch);
      const scaleFactor = Math.max(0.46, Math.min(2.7, baseR / 280));

      // Clip out all visible paper-sheet areas so NOTHING from the solar system shows inside the paper area
      const clipPaper = !this.fullScreenMode && this.paperRects && this.paperRects.length > 0;
      ctx.save();
      if (clipPaper) {
        ctx.beginPath();
        ctx.rect(0, 0, w, h);
        for (let i = 0; i < this.paperRects.length; i += 1) {
          const pr = this.paperRects[i];
          ctx.rect(pr.left, pr.top, Math.max(0, pr.right - pr.left), Math.max(0, pr.bottom - pr.top));
        }
        ctx.clip('evenodd');
      }

      if (subtleMinimal) {
        ctx.globalAlpha = 0.68;
      }

      // 4. 3D Depth-Shaded Orbit Paths (back half dimmer, front half brighter)
      if (this.showOrbits) {
        for (let i = 0; i < PLANETS.length; i += 1) {
          const pl = PLANETS[i];
          const rx = pl.r * baseR * 1.15;
          const isSel = this.selectedPlanet && this.selectedPlanet.name === pl.name;
          this.drawOrbit3D(ctx, rx, pl.incl || 0, cx, cy, cosP, sinP, isSel, isLight);
        }
      }

      // 5. 3D Perspective Asteroid Belt
      ctx.fillStyle = isLight ? 'rgba(71,85,105,0.34)' : 'rgba(226,232,240,0.68)';
      for (let i = 0; i < this.asteroids.length; i += 1) {
        const a = this.asteroids[i];
        const ang = a.angle + this.yaw + this.time * a.speed * 0.22;
        const r = a.radiusFactor * baseR * 1.15;
        const pt = project3D(Math.cos(ang) * r, a.yJitter * baseR, Math.sin(ang) * r, cx, cy, cosP, sinP);
        const depthFade = Math.max(0.25, Math.min(1.15, pt.scale));
        ctx.globalAlpha = a.alpha * depthFade;
        const sz = a.size * pt.scale;
        ctx.fillRect(pt.x, pt.y, sz, sz);
      }
      ctx.globalAlpha = 1;

      // 6. Periodic 3D Icy Comet with tail pointing AWAY from Sun
      const cometR = 0.77 * baseR * 1.15;
      const comAng = this.cometAngle + this.yaw;
      const comPt = project3D(Math.cos(comAng) * cometR, Math.cos(comAng) * cometR * 0.14, Math.sin(comAng) * cometR, cx, cy, cosP, sinP);
      const awayX = comPt.x - cx;
      const awayY = comPt.y - cy;
      const awayLen = Math.hypot(awayX, awayY) || 1;
      const tx = comPt.x + (awayX / awayLen) * 66 * scaleFactor * comPt.scale;
      const ty = comPt.y + (awayY / awayLen) * 66 * scaleFactor * comPt.scale;
      const cg = ctx.createLinearGradient(comPt.x, comPt.y, tx, ty);
      cg.addColorStop(0, 'rgba(186,230,253,0.95)');
      cg.addColorStop(0.4, 'rgba(56,189,248,0.42)');
      cg.addColorStop(1, 'transparent');
      ctx.strokeStyle = cg;
      ctx.lineWidth = Math.max(1.5, 3.4 * scaleFactor * comPt.scale);
      ctx.beginPath();
      ctx.moveTo(comPt.x, comPt.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.fillStyle = '#f0f9ff';
      ctx.beginPath();
      ctx.arc(comPt.x, comPt.y, Math.max(1.8, 2.8 * scaleFactor * comPt.scale), 0, Math.PI * 2);
      ctx.fill();

      // 7. True 3D Z-Sorted Sun + Planets (back planets smaller & behind Sun, front planets larger & in front!)
      const drawables = [{ type: 'sun', z: 0 }];
      this.lastPositions = [];
      for (let i = 0; i < PLANETS.length; i += 1) {
        const pl = PLANETS[i];
        const ang = pl.angle + this.yaw + this.time * pl.speed * 0.52;
        const r = pl.r * baseR * 1.15;
        const incl = pl.incl || 0;
        const x0 = Math.cos(ang) * r;
        const z0 = Math.sin(ang) * r;
        const wx = x0 * Math.cos(incl);
        const wy = x0 * Math.sin(incl);
        const pt = project3D(wx, wy, z0, cx, cy, cosP, sinP);
        const pr = pl.size * scaleFactor * pt.scale;
        drawables.push({ type: 'planet', pl, px: pt.x, py: pt.y, r: pr, z: pt.z, depthScale: pt.scale });
        this.lastPositions.push({ pl, x: pt.x, y: pt.y, r: pr });
      }
      // Painter's algorithm: farthest negative z first (behind Sun), closest positive z last (in front of Sun)
      drawables.sort((a, b) => a.z - b.z);

      for (let i = 0; i < drawables.length; i += 1) {
        const d = drawables[i];
        if (d.type === 'sun') {
          this.drawSun(ctx, cx, cy, realSec, scaleFactor);
        } else {
          this.drawPlanet(ctx, d.pl, d.px, d.py, d.r, cx, cy, realSec, scaleFactor * d.depthScale, d.depthScale, isLight);
        }
      }

      ctx.restore();
    },

    drawSun(ctx, cx, cy, realSec, s) {
      const pulse = 1 + Math.sin(realSec * 2.1) * 0.05;
      const sunR = 31 * s;

      // Rotating volumetric solar corona + subtle rays
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(realSec * 0.08);
      const rayGrad = ctx.createRadialGradient(0, 0, sunR * 0.65, 0, 0, sunR * 5.6 * pulse);
      rayGrad.addColorStop(0, 'rgba(255, 244, 185, 0.64)');
      rayGrad.addColorStop(0.22, 'rgba(251, 146, 60, 0.30)');
      rayGrad.addColorStop(0.55, 'rgba(234, 88, 12, 0.10)');
      rayGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.arc(0, 0, sunR * 5.6 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Delicate rotating solar prominence flares
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i += 1) {
        ctx.rotate(Math.PI / 3);
        const flareLen = sunR * (2.4 + Math.sin(realSec * 1.8 + i * 1.7) * 0.38);
        const fg = ctx.createLinearGradient(0, 0, flareLen, 0);
        fg.addColorStop(0, 'rgba(255, 232, 160, 0.24)');
        fg.addColorStop(1, 'transparent');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(0, -sunR * 0.16);
        ctx.lineTo(flareLen, 0);
        ctx.lineTo(0, sunR * 0.16);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Core 3D plasma sphere
      const core = ctx.createRadialGradient(cx - sunR * 0.26, cy - sunR * 0.26, 2, cx, cy, sunR);
      core.addColorStop(0, '#ffffff');
      core.addColorStop(0.32, '#fef08a');
      core.addColorStop(0.72, '#f97316');
      core.addColorStop(1, '#c2410c');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, sunR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 237, 213, 0.65)';
      ctx.lineWidth = Math.max(1.2, 1.6 * s);
      ctx.beginPath();
      ctx.arc(cx, cy, sunR, 0, Math.PI * 2);
      ctx.stroke();
    },

    drawPlanet(ctx, pl, px, py, r, cx, cy, realSec, s, depthScale, isLight) {
      const isSel = this.selectedPlanet && this.selectedPlanet.name === pl.name;
      const depthAlpha = Math.max(0.72, Math.min(1, 0.8 + (depthScale - 0.85) * 0.8));

      ctx.save();
      ctx.globalAlpha = depthAlpha;

      // Atmospheric halo
      const halo = ctx.createRadialGradient(px, py, r * 0.55, px, py, r * 2.75);
      halo.addColorStop(0, pl.glow);
      halo.addColorStop(1, 'transparent');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(px, py, r * 2.75, 0, Math.PI * 2);
      ctx.fill();

      // Ring BACK half
      if (pl.ring) this.drawSaturnRings(ctx, px, py, r, true);
      if (pl.icyRing) this.drawUranusRings(ctx, px, py, r, true);

      // Textured sphere
      const tex = this.textures[pl.name];
      if (tex) {
        ctx.drawImage(tex, px - r, py - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = pl.color;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Directional 3D spherical terminator shading pointing toward the Sun
      const dx = cx - px;
      const dy = cy - py;
      const dist = Math.hypot(dx, dy) || 1;
      const lx = px + (dx / dist) * r * 0.58;
      const ly = py + (dy / dist) * r * 0.58;
      const shade = ctx.createRadialGradient(lx, ly, r * 0.12, px, py, r * 1.14);
      shade.addColorStop(0, 'rgba(255,255,255,0.28)');
      shade.addColorStop(0.52, 'rgba(0,0,0,0.06)');
      shade.addColorStop(1, 'rgba(2,6,23,0.78)');
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(px, py, r + 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Ring FRONT half
      if (pl.ring) this.drawSaturnRings(ctx, px, py, r, false);
      if (pl.icyRing) this.drawUranusRings(ctx, px, py, r, false);

      // Earth's Moon
      if (pl.moon) {
        const ma = realSec * 1.9 * this.speed;
        const mx = px + Math.cos(ma) * r * 2.15;
        const my = py + Math.sin(ma) * r * 1.12;
        const mr = Math.max(1.8, r * 0.28 * (0.85 + Math.sin(ma) * 0.22));
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Jupiter's 4 Galilean moons
      if (pl.moons === 4) {
        for (let m = 0; m < 4; m += 1) {
          const ma = realSec * (1.2 + m * 0.45) * this.speed + m * 1.7;
          const distR = r * (1.58 + m * 0.36);
          ctx.fillStyle = m === 0 ? '#fde68a' : '#cbd5e1';
          ctx.beginPath();
          ctx.arc(px + Math.cos(ma) * distR, py + Math.sin(ma) * distR * 0.44, Math.max(1.1, r * 0.12), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      // Selection ring
      if (isSel) {
        ctx.strokeStyle = '#ffd000';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(px, py, r + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Show subtle planet labels for all 8 planets whenever Show Labels is enabled so users can see every planet outside the paper
      const hover = Math.hypot(this.cursorPx - px, this.cursorPy - py) < Math.max(24, r * 2.4);
      if (this.showLabels || isSel || hover) {
        const fontSize = Math.max(9.5, Math.min(13.5, (this.fullScreenMode ? 11.2 : 10.2) * Math.sqrt(Math.max(0.72, s))));
        ctx.font = `${isSel || hover ? '700' : '600'} ${fontSize.toFixed(1)}px "DM Sans", sans-serif`;
        ctx.fillStyle = isSel ? '#ffd000' : isLight ? '#1a1916' : 'rgba(245, 242, 235, 0.92)';
        ctx.textAlign = 'center';
        ctx.fillText(pl.name, px, py - r - 6);
      }
    },

    drawSaturnRings(ctx, px, py, r, isBack) {
      const start = isBack ? Math.PI : 0;
      const end = isBack ? Math.PI * 2 : Math.PI;
      const ringSquash = Math.max(0.22, Math.min(0.46, this.pitch * 0.56));
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.34);
      ctx.strokeStyle = 'rgba(224, 200, 145, 0.56)';
      ctx.lineWidth = Math.max(1.6, r * 0.25);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.42, r * 2.42 * ringSquash, 0, start, end);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(253, 232, 168, 0.84)';
      ctx.lineWidth = Math.max(2, r * 0.34);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.84, r * 1.84 * ringSquash, 0, start, end);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(180, 155, 110, 0.36)';
      ctx.lineWidth = Math.max(1, r * 0.16);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.44, r * 1.44 * ringSquash, 0, start, end);
      ctx.stroke();
      ctx.restore();
    },

    drawUranusRings(ctx, px, py, r, isBack) {
      const start = isBack ? Math.PI : 0;
      const end = isBack ? Math.PI * 2 : Math.PI;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(1.12);
      ctx.strokeStyle = 'rgba(165, 243, 252, 0.50)';
      ctx.lineWidth = Math.max(1.2, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.88, r * 0.40, 0, start, end);
      ctx.stroke();
      ctx.restore();
    },
  };

  window.SolarSystem = SolarSystem;
})(window);

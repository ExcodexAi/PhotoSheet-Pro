/**
 * PhotoSheet Pro — Magical 3D Multi-Color Orbital Cursor Engine
 * Pure Vanilla Canvas 2D · Zero Dependencies · Auto-sleeps when idle
 * Features 4 harmonized colors orbiting in 3D tilted planes with front/back
 * depth sorting, volumetric aura, braided 3-color ribbon trails, 4-point
 * magic sparkles, and tilted 3D click shockwaves.
 */
(function (window) {
  'use strict';

  const MAX_TRAIL = 30;
  const MAX_SPARKLES = 52;
  const MAX_RIPPLES = 6;
  const INTERACTIVE_SEL = 'button, a, input, select, textarea, label, .paper-swatch, .box, .lamp-fob-hit, [role="button"]';

  // 4-color magical prism base hues (smoothly rotate together as cursor moves)
  const PALETTE_OFFSETS = [
    0,    // Electric Cyan
    76,   // Royal Violet
    152,  // Rose Magenta
    218,  // Solar Gold
  ];

  // 3 tilted 3D orbital rings around the cursor (different 3D tilts & speeds)
  const ORBITS = [
    { rx: 22, ry: 8.5, tilt: -0.45, speed: 2.35, colorIdx: 0, phase: 0.0 },
    { rx: 26, ry: 9.8, tilt: 0.62, speed: -1.85, colorIdx: 1, phase: 2.1 },
    { rx: 19, ry: 7.4, tilt: 1.52, speed: 2.75, colorIdx: 2, phase: 4.2 },
    { rx: 30, ry: 11.2, tilt: -1.18, speed: -1.45, colorIdx: 3, phase: 1.0 },
  ];

  const isTouchOnly = () =>
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none) and (pointer: coarse)').matches;

  function isEnabled() {
    if (isTouchOnly()) return false;
    if (document.hidden) return false;
    return true;
  }

  function hsla(h, s, l, a) {
    return `hsla(${((h % 360) + 360) % 360}, ${s}%, ${l}%, ${a.toFixed(3)})`;
  }

  function drawMagicStar(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.quadraticCurveTo(0, 0, 0, r);
    ctx.quadraticCurveTo(0, 0, -r, 0);
    ctx.quadraticCurveTo(0, 0, 0, -r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function init() {
    const canvas = document.getElementById('cursor-fx-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bgLightEl = document.getElementById('cursor-light');

    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = null;
    let lastTs = 0;

    let targetX = -200;
    let targetY = -200;
    let curX = -200;
    let curY = -200;
    let pointerActive = false;
    let isPressed = false;
    let isInteractive = false;
    let overLightPaper = false;
    let orbitScale = 1;
    let baseHue = 192; // Anchors cyan -> violet -> rose -> gold cycle
    let orbitTime = 0;
    let idleMs = 0;
    let glowOpacity = 0;
    let vx = 0;
    let vy = 0;

    const trail = [];
    const sparkles = [];
    const ripples = [];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function updateBgLightColor(h0) {
      if (!bgLightEl) return;
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const a1 = isLight ? 0.16 : 0.25;
      const a2 = isLight ? 0.10 : 0.15;
      const a3 = isLight ? 0.05 : 0.08;
      bgLightEl.style.background = `radial-gradient(circle, ${hsla(h0, 96, 62, a1)} 0%, ${hsla(h0 + PALETTE_OFFSETS[1], 92, 60, a2)} 34%, ${hsla(h0 + PALETTE_OFFSETS[3], 95, 58, a3)} 58%, transparent 74%)`;
    }

    function spawnSparkles(x, y, speed, hueSeed) {
      if (sparkles.length >= MAX_SPARKLES) return;
      const count = speed > 20 ? 3 : 1;
      for (let i = 0; i < count; i += 1) {
        if (sparkles.length >= MAX_SPARKLES) break;
        const angle = Math.random() * Math.PI * 2;
        const vel = 24 + Math.random() * Math.min(82, speed * 2.6);
        const colIdx = Math.floor(Math.random() * PALETTE_OFFSETS.length);
        sparkles.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(angle) * vel,
          vy: Math.sin(angle) * vel - 12,
          r: 3.2 + Math.random() * 4.4,
          hue: hueSeed + PALETTE_OFFSETS[colIdx],
          spin: (Math.random() - 0.5) * 3,
          life: 0,
          maxLife: 0.48 + Math.random() * 0.36,
        });
      }
    }

    function wake() {
      if (raf || !isEnabled()) return;
      lastTs = 0;
      raf = window.requestAnimationFrame(loop);
    }

    function clearAll() {
      ctx.clearRect(0, 0, w, h);
      trail.length = 0;
      sparkles.length = 0;
      ripples.length = 0;
    }

    function onMove(ev) {
      if (ev.pointerType === 'touch') return;
      if (!isEnabled()) {
        clearAll();
        return;
      }

      const nx = ev.clientX;
      const ny = ev.clientY;
      if (!pointerActive) {
        curX = nx;
        curY = ny;
      }

      const dx = nx - targetX;
      const dy = ny - targetY;
      const speed = pointerActive ? Math.hypot(dx, dy) : 0;
      vx = dx * 0.45;
      vy = dy * 0.45;

      targetX = nx;
      targetY = ny;
      pointerActive = true;
      idleMs = 0;

      if (speed > 0.5) {
        baseHue = (baseHue + Math.min(12, speed * 0.28)) % 360;
        if (trail.length === 0 || Math.hypot(nx - trail[trail.length - 1].x, ny - trail[trail.length - 1].y) > 2.4) {
          trail.push({ x: nx, y: ny, hue: baseHue, life: 1 });
          if (trail.length > MAX_TRAIL) trail.shift();
        }
        if (speed > 5 && Math.random() < 0.78) {
          spawnSparkles(nx, ny, speed, baseHue);
        }
        updateBgLightColor(baseHue);
      }

      const tgt = ev.target;
      isInteractive = Boolean(tgt && tgt.closest && tgt.closest(INTERACTIVE_SEL));
      // Detect white/light paper sheets so additive blending never washes the multi-color cursor out to invisible white
      const sheetEl = tgt && tgt.closest ? tgt.closest('.paper-sheet') : null;
      overLightPaper = Boolean(sheetEl && !sheetEl.classList.contains('dark-paper'));
      wake();
    }

    function onDown(ev) {
      if (ev.pointerType === 'touch' || !isEnabled()) return;
      isPressed = true;
      idleMs = 0;
      targetX = ev.clientX;
      targetY = ev.clientY;
      pointerActive = true;
      baseHue = (baseHue + 36) % 360;
      updateBgLightColor(baseHue);

      ripples.push({
        x: ev.clientX,
        y: ev.clientY,
        maxR: isInteractive ? 64 : 52,
        tilt: (Math.random() - 0.5) * 0.9,
        hue: baseHue,
        life: 1,
      });
      if (ripples.length > MAX_RIPPLES) ripples.shift();
      for (let k = 0; k < 4; k += 1) {
        spawnSparkles(ev.clientX, ev.clientY, 26 + k * 4, baseHue + k * 28);
      }
      wake();
    }

    function onUp() {
      isPressed = false;
    }

    function onLeave() {
      pointerActive = false;
      isPressed = false;
    }

    function drawOrbitArc(x, y, orb, scale, hueVal, isFront, isLight, sat, lit, alphaScale) {
      const start = isFront ? 0 : Math.PI;
      const end = isFront ? Math.PI : Math.PI * 2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(orb.tilt + Math.sin(orbitTime * 0.5 + orb.phase) * 0.14);
      ctx.strokeStyle = hsla(hueVal, sat, lit, (isFront ? 0.72 : 0.28) * alphaScale * (isLight ? 0.85 : 1));
      ctx.lineWidth = isFront ? 1.85 : 1.05;
      ctx.beginPath();
      ctx.ellipse(0, 0, orb.rx * scale, orb.ry * scale, 0, start, end);
      ctx.stroke();
      ctx.restore();
    }

    function drawOrbitingOrb(x, y, orb, scale, hueVal, isFront, isLight, sat, lit, alphaScale) {
      const angle = orb.phase + orbitTime * orb.speed;
      const rx = orb.rx * scale;
      const ry = orb.ry * scale;
      const dynTilt = orb.tilt + Math.sin(orbitTime * 0.5 + orb.phase) * 0.14;
      const cosT = Math.cos(dynTilt);
      const sinT = Math.sin(dynTilt);

      const lx = Math.cos(angle) * rx;
      const ly = Math.sin(angle) * ry;
      const ox = x + lx * cosT - ly * sinT;
      const oy = y + lx * sinT + ly * cosT;

      // Subtle glowing mini-tail behind each 3D orbiting bead
      const tailAng = angle - Math.sign(orb.speed) * 0.42;
      const tlx = Math.cos(tailAng) * rx;
      const tly = Math.sin(tailAng) * ry;
      const tx = x + tlx * cosT - tly * sinT;
      const ty = y + tlx * sinT + tly * cosT;
      const depth = 0.72 + Math.sin(angle) * 0.34;
      const beadR = (isFront ? 3.8 : 2.5) * depth * Math.min(1.25, scale);

      const tGrad = ctx.createLinearGradient(ox, oy, tx, ty);
      tGrad.addColorStop(0, hsla(hueVal, 100, lit + 10, (isFront ? 0.82 : 0.36) * alphaScale));
      tGrad.addColorStop(1, 'transparent');
      ctx.strokeStyle = tGrad;
      ctx.lineWidth = Math.max(1.2, beadR * 1.15);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // 3D glowing orb with bright specular center
      const og = ctx.createRadialGradient(ox - beadR * 0.28, oy - beadR * 0.28, 0.4, ox, oy, beadR * 2.2);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.28, hsla(hueVal, sat, lit + 12, (isFront ? 0.96 : 0.52) * alphaScale));
      og.addColorStop(1, 'transparent');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(ox, oy, beadR * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    function loop(ts) {
      if (!isEnabled() || window.__photosheetPrinting) {
        clearAll();
        raf = null;
        return;
      }

      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      baseHue = (baseHue + dt * 28) % 360;
      orbitTime += dt * (isPressed ? 2.1 : isInteractive ? 1.45 : 1.0);
      idleMs += dt * 1000;
      vx *= 0.88;
      vy *= 0.88;

      const lerp = 1 - Math.pow(0.0008, dt);
      curX += (targetX - curX) * Math.min(1, lerp * 0.46);
      curY += (targetY - curY) * Math.min(1, lerp * 0.46);

      const targetGlow = pointerActive ? (idleMs > 2600 ? 0.46 : 1) : 0;
      glowOpacity += (targetGlow - glowOpacity) * Math.min(1, dt * 7);

      const desiredScale = isPressed ? 0.78 : isInteractive ? 1.38 : 1.0;
      orbitScale += (desiredScale - orbitScale) * Math.min(1, dt * 14);

      ctx.clearRect(0, 0, w, h);

      const isLightSurface = overLightPaper || document.documentElement.getAttribute('data-theme') === 'light';
      const sat = isLightSurface ? 96 : 100;
      const lit = isLightSurface ? 46 : 64;
      const blendMode = isLightSurface ? 'source-over' : 'lighter';

      // 1. Braided 3-color flowing aurora ribbon trail
      for (let i = trail.length - 1; i >= 0; i -= 1) {
        trail[i].life -= dt * 2.05;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }

      if (trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalCompositeOperation = blendMode;
        for (let rIdx = 0; rIdx < 3; rIdx += 1) {
          const hOff = PALETTE_OFFSETS[rIdx];
          for (let i = 1; i < trail.length; i += 1) {
            const p0 = trail[i - 1];
            const p1 = trail[i];
            const t = i / trail.length;
            const wave = Math.sin(orbitTime * 5 + i * 0.55 + rIdx * 2.1) * (1 - t) * 7.5;
            const wavePrev = Math.sin(orbitTime * 5 + (i - 1) * 0.55 + rIdx * 2.1) * ((i - 1) / trail.length < 1 ? 1 - (i - 1) / trail.length : 0) * 7.5;
            const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x) + Math.PI / 2;
            const alpha = Math.max(0, p1.life) * t * (rIdx === 0 ? 0.66 : 0.48);
            ctx.strokeStyle = hsla(p1.hue + hOff, sat, lit, alpha);
            ctx.lineWidth = Math.max(1.2, t * (rIdx === 0 ? 6.4 : 4.2));
            ctx.beginPath();
            ctx.moveTo(p0.x + Math.cos(ang) * wavePrev, p0.y + Math.sin(ang) * wavePrev);
            ctx.lineTo(p1.x + Math.cos(ang) * wave, p1.y + Math.sin(ang) * wave);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 2. Magical 3D Multi-Color Orbital Aura around the cursor
      if (glowOpacity > 0.02) {
        const speedMag = Math.hypot(vx, vy);
        const auraR = (64 + Math.min(26, speedMag * 0.85)) * (isInteractive ? 1.18 : 1);

        // Multi-color volumetric halo clouds (4 offset glowing lobes around cursor for lush 3D depth)
        ctx.save();
        ctx.globalCompositeOperation = blendMode;
        for (let c = 0; c < 4; c += 1) {
          const lobeAng = orbitTime * 0.95 + c * (Math.PI / 2);
          const lx = curX + Math.cos(lobeAng) * 15 * orbitScale;
          const ly = curY + Math.sin(lobeAng) * 10 * orbitScale;
          const lobeHue = baseHue + PALETTE_OFFSETS[c];
          const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, auraR * 0.82);
          lg.addColorStop(0, hsla(lobeHue, sat, lit, (isLightSurface ? 0.24 : 0.28) * glowOpacity));
          lg.addColorStop(0.55, hsla(lobeHue + 18, sat, lit - 4, (isLightSurface ? 0.09 : 0.11) * glowOpacity));
          lg.addColorStop(1, 'transparent');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.arc(lx, ly, auraR * 0.82, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // BACK half of 3D tilted orbital rings + orbs passing BEHIND the cursor core
        ctx.save();
        ctx.globalCompositeOperation = blendMode;
        for (let i = 0; i < ORBITS.length; i += 1) {
          const orb = ORBITS[i];
          const orbHue = baseHue + PALETTE_OFFSETS[orb.colorIdx];
          drawOrbitArc(curX, curY, orb, orbitScale, orbHue, false, isLightSurface, sat, lit, glowOpacity);
          const sinA = Math.sin(orb.phase + orbitTime * orb.speed);
          if (sinA < 0) {
            drawOrbitingOrb(curX, curY, orb, orbitScale, orbHue, false, isLightSurface, sat, lit, glowOpacity);
          }
        }
        ctx.restore();

        // Bright 3D central prism gem tracking exact pointer
        ctx.save();
        const coreR = isPressed ? 4.4 : 5.4;
        const cg = ctx.createRadialGradient(targetX - 1.2, targetY - 1.2, 0.5, targetX, targetY, coreR * 2.5);
        cg.addColorStop(0, isLightSurface ? hsla(baseHue, 100, 38, 0.98 * glowOpacity) : '#ffffff');
        cg.addColorStop(0.32, hsla(baseHue, sat, lit + 8, 0.95 * glowOpacity));
        cg.addColorStop(0.66, hsla(baseHue + PALETTE_OFFSETS[1], sat, lit, 0.52 * glowOpacity));
        cg.addColorStop(1, 'transparent');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(targetX, targetY, coreR * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // FRONT half of 3D tilted orbital rings + orbs crossing IN FRONT of the cursor core!
        ctx.save();
        ctx.globalCompositeOperation = blendMode;
        for (let i = 0; i < ORBITS.length; i += 1) {
          const orb = ORBITS[i];
          const orbHue = baseHue + PALETTE_OFFSETS[orb.colorIdx];
          drawOrbitArc(curX, curY, orb, orbitScale, orbHue, true, isLightSurface, sat, lit, glowOpacity);
          const sinA = Math.sin(orb.phase + orbitTime * orb.speed);
          if (sinA >= 0) {
            drawOrbitingOrb(curX, curY, orb, orbitScale, orbHue, true, isLightSurface, sat, lit, glowOpacity);
          }
        }
        ctx.restore();
      }

      // 3. 4-Point Magic Diamond Sparkles
      if (sparkles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = blendMode;
        for (let i = sparkles.length - 1; i >= 0; i -= 1) {
          const s = sparkles[i];
          s.life += dt;
          if (s.life >= s.maxLife) {
            sparkles.splice(i, 1);
            continue;
          }
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vx *= 0.95;
          s.vy *= 0.95;
          const p = 1 - s.life / s.maxLife;
          drawMagicStar(ctx, s.x, s.y, s.r * (0.35 + p * 0.72), hsla(s.hue, sat, isLightSurface ? 44 : lit + 14, p * 0.95));
        }
        ctx.restore();
      }

      // 4. Tilted 3D Dual-Color Click Shockwaves
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        rp.life -= dt * 1.95;
        if (rp.life <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        const progress = 1 - rp.life;
        const rad = 8 + (rp.maxR - 8) * (1 - Math.pow(1 - progress, 3));
        ctx.save();
        ctx.translate(rp.x, rp.y);
        ctx.rotate(rp.tilt);
        ctx.globalCompositeOperation = blendMode;
        ctx.strokeStyle = hsla(rp.hue, sat, lit, rp.life * 0.88);
        ctx.lineWidth = Math.max(1.3, rp.life * 2.9);
        ctx.beginPath();
        ctx.ellipse(0, 0, rad, rad * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.rotate(1.1);
        ctx.strokeStyle = hsla(rp.hue + PALETTE_OFFSETS[2], sat, lit, rp.life * 0.78);
        ctx.lineWidth = Math.max(1.1, rp.life * 2.2);
        ctx.beginPath();
        ctx.ellipse(0, 0, rad * 0.82, rad * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Stay alive smoothly while hovering so the 3D rings orbit like magic, sleep once mouse leaves
      const stillBusy =
        pointerActive ||
        glowOpacity > 0.03 ||
        trail.length > 0 ||
        sparkles.length > 0 ||
        ripples.length > 0;

      if (stillBusy) {
        raf = window.requestAnimationFrame(loop);
      } else {
        raf = null;
      }
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave, { passive: true });
    window.addEventListener('blur', onLeave, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && raf) {
        window.cancelAnimationFrame(raf);
        raf = null;
      } else if (!document.hidden && pointerActive) {
        wake();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);

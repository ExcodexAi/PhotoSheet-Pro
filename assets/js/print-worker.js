/**
 * PhotoSheet Pro — High-Quality Multi-Core Print & Export Worker
 * Preserves full original photo sharpness (no lossy upscaling or pre-compression),
 * supports PNG/JPEG output at 300 / 450 / 600 DPI, uses duplicate stamp blitting,
 * batched cut marks, and immediate bitmap release for flat memory on 1,000+ photos.
 */
'use strict';

function isColorDark(hex) {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function computeCoverCrop(srcW, srcH, dstW, dstH) {
  const ia = srcW / Math.max(1, srcH);
  const ba = dstW / Math.max(1, dstH);
  if (ia > ba) {
    const sw = srcH * ba;
    return { sx: (srcW - sw) * 0.5, sy: 0, sw, sh: srcH };
  }
  const sh = srcW / ba;
  return { sx: 0, sy: (srcH - sh) * 0.5, sw: srcW, sh };
}

async function decodeSourceFullQuality(entry, minSlotPx, highQuality) {
  if (!entry) return null;
  let blob = entry.blob || null;
  if (!blob && entry.url && /^(blob:|data:|https?:)/i.test(entry.url)) {
    const resp = await fetch(entry.url);
    blob = await resp.blob();
  }
  if (!blob) return null;

  // Always preserve EXIF orientation and full untouched photo sharpness.
  // Never force a lossy resizeWidth that could shrink the shorter side below the print cell!
  try {
    return await createImageBitmap(blob, {
      imageOrientation: 'from-image',
      resizeQuality: highQuality ? 'high' : 'medium',
    });
  } catch {
    return createImageBitmap(blob);
  }
}

self.onmessage = async (ev) => {
  const msg = ev.data;
  if (!msg || !msg.jobId) return;

  // Fast single-cell micro-tile mode (crops each unique photo variant ONCE to exact print cell pixels)
  if (msg.mode === 'crop-cell') {
    const {
      jobId,
      cellW,
      cellH,
      quality = 0.94,
      smoothing = 'high',
      paperBg = '#ffffff',
      radPx = 0,
      source,
      transform,
    } = msg;
    let bm = null;
    try {
      const highQ = smoothing === 'high';
      bm = await decodeSourceFullQuality(source, Math.max(cellW, cellH), highQ);
      if (!bm) {
        self.postMessage({ jobId, ok: false, error: 'decode-failed' });
        return;
      }

      const rot = (transform && transform.rotation) || 0;
      const flipH = Boolean(transform && transform.flipH);
      const flipV = Boolean(transform && transform.flipV);
      const filterCss = (transform && transform.filterCss) || '';
      const vignette = (transform && transform.vignette) || 0;
      const rot90 = rot === 90 || rot === 270;

      // Never upscale low-res source photos (keeps crisp native pixels & smaller PDF size)
      const effSrcW = rot90 ? bm.height : bm.width;
      const effSrcH = rot90 ? bm.width : bm.height;
      const targetAspect = cellW / Math.max(1, cellH);
      const srcAspect = effSrcW / Math.max(1, effSrcH);
      const maxCropW = srcAspect > targetAspect ? effSrcH * targetAspect : effSrcW;
      const maxCropH = srcAspect > targetAspect ? effSrcH : effSrcW / targetAspect;

      let outW = Math.max(1, Math.round(cellW));
      let outH = Math.max(1, Math.round(cellH));
      if (maxCropW < outW && maxCropH < outH && radPx <= 0) {
        outW = Math.max(1, Math.round(maxCropW));
        outH = Math.max(1, Math.round(maxCropH));
      }

      const canvas = new OffscreenCanvas(outW, outH);
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = paperBg;
      ctx.fillRect(0, 0, outW, outH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = smoothing;

      if (radPx > 0) {
        const scaledRad = radPx * (outW / Math.max(1, cellW));
        drawRoundedRect(ctx, 0, 0, outW, outH, scaledRad);
        ctx.clip();
      }

      if (!rot && !flipH && !flipV && !filterCss) {
        const crop = computeCoverCrop(bm.width, bm.height, outW, outH);
        ctx.drawImage(bm, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);
      } else {
        ctx.save();
        if (filterCss) ctx.filter = filterCss;
        ctx.translate(outW / 2, outH / 2);
        if (rot) ctx.rotate((rot * Math.PI) / 180);
        if (flipH || flipV) ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        const tw = rot90 ? outH : outW;
        const th = rot90 ? outW : outH;
        const ia = bm.width / Math.max(1, bm.height);
        const ba = tw / Math.max(1, th);
        const dw = ia > ba ? th * ia : tw;
        const dh = ia > ba ? th : tw / ia;
        ctx.drawImage(bm, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      }

      if (vignette > 0) {
        const rad = Math.hypot(outW, outH) * 0.56;
        const vg = ctx.createRadialGradient(outW / 2, outH / 2, rad * 0.36, outW / 2, outH / 2, rad);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, `rgba(0,0,0,${((vignette / 100) * 0.85).toFixed(3)})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, outW, outH);
      }

      try { bm.close(); } catch {}
      bm = null;

      const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
      canvas.width = 0;
      canvas.height = 0;
      self.postMessage({ jobId, ok: true, blob, width: outW, height: outH });
    } catch (err) {
      if (bm) { try { bm.close(); } catch {} }
      self.postMessage({ jobId, ok: false, error: String((err && err.message) || err) });
    }
    return;
  }

  const {
    jobId,
    dpi,
    quality,
    mime = 'image/jpeg',
    smoothing = 'high',
    metrics: m,
    options: opt,
    pageIndex,
    items,
    sources,
  } = msg;

  try {
    const pxPerMm = dpi / 25.4;
    const ptToPx = dpi / 72;
    const canvasW = Math.max(1, Math.round(m.paperW * pxPerMm));
    const canvasH = Math.max(1, Math.round(m.paperH * pxPerMm));
    const canvas = new OffscreenCanvas(canvasW, canvasH);
    const ctx = canvas.getContext('2d', { alpha: false });

    const paperBg = opt.paperColor || '#ffffff';
    const exportInk = isColorDark(paperBg) ? '#f1f5f9' : '#0f172a';
    ctx.fillStyle = paperBg;
    ctx.fillRect(0, 0, canvasW, canvasH);

    const cellW = m.photoW * pxPerMm;
    const cellH = m.photoH * pxPerMm;
    const gapPx = m.gap * pxPerMm;
    const radPx = (opt.cornerRadiusMm || 0) * pxPerMm;
    const footerReserve = opt.showCalibrationRuler ? 9 : opt.sheetLabel ? 6 : 0;
    const availH = Math.max(m.totalGridH, m.printableH - footerReserve);
    const offsetX = opt.autoCenter
      ? (opt.margins.left + (m.printableW - m.totalGridW) / 2) * pxPerMm
      : opt.margins.left * pxPerMm;
    const offsetY = opt.autoCenter
      ? (opt.margins.top + (availH - m.totalGridH) / 2) * pxPerMm
      : opt.margins.top * pxPerMm;

    const stampW = Math.max(1, Math.round(cellW));
    const stampH = Math.max(1, Math.round(cellH));
    const minSlotPx = Math.max(cellW, cellH);
    const highQ = smoothing === 'high';

    // Group items by unique URL so each original photo is decoded ONCE, drawn to all its slots, and closed IMMEDIATELY
    const groups = new Map();
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      let arr = groups.get(it.url);
      if (!arr) {
        arr = [];
        groups.set(it.url, arr);
      }
      arr.push(it);
    }

    const groupList = Array.from(groups.entries());
    const deferredBorders = [];
    const cutLines = opt.showCutMarks ? [] : null;
    const cutLen = Math.min(2.2 * pxPerMm, cellW * 0.14);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = smoothing;

    // Lookahead decode pool (4 in-flight keeps CPU saturated while keeping RAM low for 1,000+ photos)
    const poolSize = Math.min(4, Math.max(1, groupList.length));
    let decodeCursor = 0;
    const inFlight = new Map();

    const kickNextDecode = () => {
      while (inFlight.size < poolSize && decodeCursor < groupList.length) {
        const idx = decodeCursor;
        decodeCursor += 1;
        const url = groupList[idx][0];
        const prom = decodeSourceFullQuality(sources[url], minSlotPx, highQ).catch(() => null);
        inFlight.set(idx, prom);
      }
    };

    kickNextDecode();

    for (let g = 0; g < groupList.length; g += 1) {
      const prom = inFlight.get(g);
      inFlight.delete(g);
      const bm = prom ? await prom : null;
      kickNextDecode();

      if (!bm) continue;

      const list = groupList[g][1];
      const stamps = new Map();
      const sigCounts = new Map();
      for (let i = 0; i < list.length; i += 1) {
        const it = list[i];
        const sig = `${it.filterCss}|${it.vignette}|${it.rotation}|${it.flipH ? 1 : 0}|${it.flipV ? 1 : 0}`;
        sigCounts.set(sig, (sigCounts.get(sig) || 0) + 1);
      }

      for (let i = 0; i < list.length; i += 1) {
        const it = list[i];
        const col = it.slotOffset % m.cols;
        const row = Math.floor(it.slotOffset / m.cols);
        const x = offsetX + col * (cellW + gapPx);
        const y = offsetY + row * (cellH + gapPx);
        const sig = `${it.filterCss}|${it.vignette}|${it.rotation}|${it.flipH ? 1 : 0}|${it.flipV ? 1 : 0}`;
        const isSimple =
          !it.rotation && !it.flipH && !it.flipV && !it.filterCss && !it.vignette && radPx <= 0;

        if (sigCounts.get(sig) > 1 && radPx <= 0) {
          let stamp = stamps.get(sig);
          if (!stamp) {
            stamp = new OffscreenCanvas(stampW, stampH);
            const sctx = stamp.getContext('2d', { alpha: false });
            sctx.fillStyle = paperBg;
            sctx.fillRect(0, 0, stampW, stampH);
            sctx.imageSmoothingEnabled = true;
            sctx.imageSmoothingQuality = smoothing;

            if (!it.rotation && !it.flipH && !it.flipV && !it.filterCss) {
              const crop = computeCoverCrop(bm.width, bm.height, stampW, stampH);
              sctx.drawImage(bm, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, stampW, stampH);
            } else {
              sctx.save();
              if (it.filterCss) sctx.filter = it.filterCss;
              sctx.translate(stampW / 2, stampH / 2);
              if (it.rotation) sctx.rotate((it.rotation * Math.PI) / 180);
              if (it.flipH || it.flipV) sctx.scale(it.flipH ? -1 : 1, it.flipV ? -1 : 1);
              const rot90 = it.rotation === 90 || it.rotation === 270;
              const tw = rot90 ? stampH : stampW;
              const th = rot90 ? stampW : stampH;
              const ia = bm.width / Math.max(1, bm.height);
              const ba = tw / Math.max(1, th);
              const dw = ia > ba ? th * ia : tw;
              const dh = ia > ba ? th : tw / ia;
              sctx.drawImage(bm, -dw / 2, -dh / 2, dw, dh);
              sctx.restore();
            }

            if (it.vignette > 0) {
              const rad = Math.hypot(stampW, stampH) * 0.56;
              const vg = sctx.createRadialGradient(stampW / 2, stampH / 2, rad * 0.36, stampW / 2, stampH / 2, rad);
              vg.addColorStop(0, 'rgba(0,0,0,0)');
              vg.addColorStop(1, `rgba(0,0,0,${((it.vignette / 100) * 0.85).toFixed(3)})`);
              sctx.fillStyle = vg;
              sctx.fillRect(0, 0, stampW, stampH);
            }
            stamps.set(sig, stamp);
          }
          ctx.drawImage(stamp, x, y, cellW, cellH);
        } else if (isSimple) {
          const crop = computeCoverCrop(bm.width, bm.height, cellW, cellH);
          ctx.drawImage(bm, crop.sx, crop.sy, crop.sw, crop.sh, x, y, cellW, cellH);
        } else {
          ctx.save();
          if (radPx > 0) {
            drawRoundedRect(ctx, x, y, cellW, cellH, radPx);
            ctx.clip();
          } else {
            ctx.beginPath();
            ctx.rect(x, y, cellW, cellH);
            ctx.clip();
          }
          if (it.filterCss) ctx.filter = it.filterCss;
          ctx.translate(x + cellW / 2, y + cellH / 2);
          if (it.rotation) ctx.rotate((it.rotation * Math.PI) / 180);
          if (it.flipH || it.flipV) ctx.scale(it.flipH ? -1 : 1, it.flipV ? -1 : 1);

          const rot90 = it.rotation === 90 || it.rotation === 270;
          const tw = rot90 ? cellH : cellW;
          const th = rot90 ? cellW : cellH;
          const ia = bm.width / Math.max(1, bm.height);
          const ba = tw / Math.max(1, th);
          const dw = ia > ba ? th * ia : tw;
          const dh = ia > ba ? th : tw / ia;
          ctx.drawImage(bm, -dw / 2, -dh / 2, dw, dh);
          ctx.restore();

          if (it.vignette > 0) {
            ctx.save();
            if (radPx > 0) {
              drawRoundedRect(ctx, x, y, cellW, cellH, radPx);
              ctx.clip();
            }
            const rad = Math.hypot(cellW, cellH) * 0.56;
            const vg = ctx.createRadialGradient(x + cellW / 2, y + cellH / 2, rad * 0.36, x + cellW / 2, y + cellH / 2, rad);
            vg.addColorStop(0, 'rgba(0,0,0,0)');
            vg.addColorStop(1, `rgba(0,0,0,${((it.vignette / 100) * 0.85).toFixed(3)})`);
            ctx.fillStyle = vg;
            ctx.fillRect(x, y, cellW, cellH);
            ctx.restore();
          }
        }

        if (it.border && it.border.widthPt > 0) {
          deferredBorders.push({ x, y, border: it.border });
        }
        if (cutLines) cutLines.push(x, y, cellW, cellH);
      }

      stamps.forEach((sc) => { sc.width = 0; sc.height = 0; });
      stamps.clear();
      try { bm.close(); } catch {}
    }

    for (let i = 0; i < deferredBorders.length; i += 1) {
      const db = deferredBorders[i];
      const lw = db.border.widthPt * ptToPx;
      if (radPx <= 0 && db.border.line === 'solid') {
        ctx.strokeStyle = db.border.color;
        ctx.lineWidth = lw;
        ctx.strokeRect(db.x + lw / 2, db.y + lw / 2, cellW - lw, cellH - lw);
      } else {
        ctx.save();
        drawRoundedRect(ctx, db.x + lw / 2, db.y + lw / 2, cellW - lw, cellH - lw, radPx);
        ctx.strokeStyle = db.border.color;
        ctx.lineWidth = lw;
        if (db.border.line === 'dashed') ctx.setLineDash([lw * 4, lw * 2.5]);
        else if (db.border.line === 'dotted') ctx.setLineDash([lw, lw * 1.8]);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (cutLines && cutLines.length > 0) {
      ctx.beginPath();
      for (let i = 0; i < cutLines.length; i += 4) {
        const x = cutLines[i];
        const y = cutLines[i + 1];
        const w = cutLines[i + 2];
        const h = cutLines[i + 3];
        ctx.moveTo(x, y); ctx.lineTo(x + cutLen, y);
        ctx.moveTo(x, y); ctx.lineTo(x, y + cutLen);
        ctx.moveTo(x + w, y); ctx.lineTo(x + w - cutLen, y);
        ctx.moveTo(x + w, y); ctx.lineTo(x + w, y + cutLen);
        ctx.moveTo(x, y + h); ctx.lineTo(x + cutLen, y + h);
        ctx.moveTo(x, y + h); ctx.lineTo(x, y + h - cutLen);
        ctx.moveTo(x + w, y + h); ctx.lineTo(x + w - cutLen, y + h);
        ctx.moveTo(x + w, y + h); ctx.lineTo(x + w, y + h - cutLen);
      }
      ctx.strokeStyle = opt.cutMarkColor || '#0f172a';
      ctx.lineWidth = Math.max(1, 0.18 * pxPerMm);
      ctx.stroke();
    }

    if (opt.showCalibrationRuler) {
      const rw = 50 * pxPerMm;
      const rx = (canvasW - rw) / 2;
      const ry = canvasH - 6.5 * pxPerMm;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + rw, ry);
      for (let mm = 0; mm <= 50; mm += 5) {
        const tx = rx + mm * pxPerMm;
        const th = mm % 10 === 0 ? 2.4 * pxPerMm : 1.3 * pxPerMm;
        ctx.moveTo(tx, ry);
        ctx.lineTo(tx, ry - th);
      }
      ctx.strokeStyle = exportInk;
      ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);
      ctx.stroke();
      ctx.font = `600 ${Math.round(2.1 * pxPerMm)}px monospace`;
      ctx.fillStyle = exportInk;
      ctx.textAlign = 'center';
      ctx.fillText('50 mm Print Scale Check', canvasW / 2, ry + 2.8 * pxPerMm);
    }

    if (opt.sheetLabel) {
      ctx.font = `600 ${Math.round(2.6 * pxPerMm)}px sans-serif`;
      ctx.fillStyle = isColorDark(paperBg) ? 'rgba(241,245,249,0.85)' : 'rgba(51,65,85,0.82)';
      ctx.textAlign = 'center';
      const text = opt.totalPages > 1 ? `${opt.sheetLabel}  •  Page ${pageIndex + 1}/${opt.totalPages}` : opt.sheetLabel;
      ctx.fillText(text, canvasW / 2, canvasH - 2 * pxPerMm);
    }

    const blobOpts = mime === 'image/png' ? { type: 'image/png' } : { type: 'image/jpeg', quality };
    const blob = await canvas.convertToBlob(blobOpts);
    canvas.width = 0;
    canvas.height = 0;
    self.postMessage({ jobId, pageIndex, ok: true, blob });
  } catch (err) {
    self.postMessage({ jobId, pageIndex, ok: false, error: String((err && err.message) || err) });
  }
};

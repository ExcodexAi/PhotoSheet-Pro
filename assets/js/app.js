/**
 * PhotoSheet Pro — Core Sheet Layout & Print Engine
 * Pure Vanilla JavaScript | Offline-Ready | Zero Dependencies | Exact 300 DPI Output
 */
(function () {
  'use strict';

  const PRINT_DPI = 300;
  const NO_BORDER = '0pt solid black';
  const MAX_HISTORY_NORMAL = 25;
  const MAX_HISTORY_LARGE = 5;
  const LARGE_SLOT_THRESHOLD = 1500;
  const IMAGE_EXT_RE = /\.(jpe?g|jfif|pjpeg|pjp|png|webp|gif|bmp|avif|svg|ico|tiff?|heic|heif)$/i;

  const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
  const ALLOWED_BORDER_STYLES = new Set(['solid', 'dashed', 'dotted']);

  function isImageFile(file) {
    if (!file) return false;
    if (file.type && file.type.startsWith('image/')) return true;
    return Boolean(file.name && IMAGE_EXT_RE.test(file.name));
  }

  function sanitizeHexColor(val, fallback) {
    return typeof val === 'string' && HEX_COLOR_RE.test(val) ? val.toLowerCase() : (fallback || '#000000');
  }

  function sanitizeBorderStyleType(val) {
    return typeof val === 'string' && ALLOWED_BORDER_STYLES.has(val) ? val : 'solid';
  }

  function sanitizeLabel(val) {
    if (typeof val !== 'string') return '';
    return val.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 160);
  }

  function clampNum(val, min, max, fallback) {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(min, Math.min(max, num));
  }

  function clampInt(val, min, max, fallback) {
    const num = parseInt(val, 10);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(min, Math.min(max, num));
  }

  function isSafeImageUrl(url) {
    if (typeof url !== 'string' || !url) return false;
    return (
      url.startsWith('blob:') ||
      /^data:image\/(jpeg|jpg|png|webp|gif|bmp|avif|tiff?|x-icon|svg\+xml);/i.test(url) ||
      url.startsWith('./')
    );
  }

  function sanitizeBorderCss(style) {
    if (!style || style === NO_BORDER || typeof style !== 'string') return NO_BORDER;
    const m = style.trim().match(/^(\d+(?:\.\d{1,2})?)pt\s+(solid|dashed|dotted)\s+(#[0-9a-f]{6})$/i);
    if (!m) return NO_BORDER;
    const w = clampNum(m[1], 0, 10, 0);
    if (w <= 0) return NO_BORDER;
    return `${w}pt ${m[2].toLowerCase()} ${m[3].toLowerCase()}`;
  }

  function appendSep(parent) {
    const sep = document.createElement('span');
    sep.className = 'sep';
    sep.textContent = '·';
    parent.appendChild(sep);
  }

  function persistWorkspaceSettings() {
    if (!window.AppSettings) return;
    window.AppSettings.update({
      defaultPaperSize: state.paperSize,
      defaultPhotoSize: state.photoSize,
      defaultDuplicateCount: state.duplicateCount,
      paperOrientation: state.paperOrientation,
      photoOrientation: state.photoOrientation,
      margins: {
        top: state.margins.top,
        bottom: state.margins.bottom,
        left: state.margins.left,
        right: state.margins.right,
      },
      customPhotoW: state.customPhotoW,
      customPhotoH: state.customPhotoH,
      gapMm: state.gapMm,
      layoutMode: state.layoutMode,
      customCols: state.customCols,
      customRows: state.customRows,
      autoCenter: state.autoCenter,
      borderColor: sanitizeHexColor(state.borderColor, '#000000'),
      borderWidth: clampNum(state.borderWidth, 0, 10, 1),
      borderStyleType: sanitizeBorderStyleType(state.borderStyleType),
      showBorderOnSelect: Boolean(state.showBorderOnSelect),
      cornerRadiusMm: clampNum(state.cornerRadiusMm, 0, 10, 0),
      showCutMarks: Boolean(state.showCutMarks),
      cutMarkColor: sanitizeHexColor(state.cutMarkColor, '#0f172a'),
      showCalibrationRuler: Boolean(state.showCalibrationRuler),
      showSheetRulers: Boolean(state.showSheetRulers),
      paperColor: sanitizeHexColor(state.paperColor, '#ffffff'),
      sheetLabel: sanitizeLabel(state.sheetLabel),
      printQuality: state.printQuality,
    });
  }

  function isDefaultFilters(f) {
    if (!f) return true;
    return (
      (f.brightness === undefined || f.brightness === 100) &&
      (f.contrast === undefined || f.contrast === 100) &&
      (f.saturation === undefined || f.saturation === 100) &&
      !f.warmth &&
      !f.hue &&
      !f.grayscale
    );
  }

  const PAPER_SIZES = {
    a4: { w: 210, h: 297, short: 'A4' },
    'us-letter': { w: 215.9, h: 279.4, short: 'US Letter' },
    a5: { w: 148, h: 210, short: 'A5' },
    a6: { w: 105, h: 148, short: 'A6' },
  };

  const PHOTO_SIZES = {
    '4x6': { w: 102, h: 152, short: '4×6 in' },
    '5x7': { w: 127, h: 178, short: '5×7 in' },
    '9x13': { w: 90, h: 130, short: '3.5×5 in' },
    '30x40': { w: 30, h: 40, short: '30×40 mm' },
    '35x50': { w: 35, h: 50, short: '35×50 mm' },
    '35x45': { w: 35, h: 45, short: '35×45 mm' },
    '4.5': { w: 45, h: 45, short: '45×45 mm' },
  };

  const LAYOUT_TEMPLATES = {
    passport35: { label: 'Passport 35×45', paper: 'a4', photo: '35x45', w: 35, h: 45, gap: 1, margin: 5, center: true },
    usvisa51: { label: 'US Visa 51×51', paper: 'a4', photo: 'custom', w: 51, h: 51, gap: 2, margin: 5, center: true },
    id30: { label: 'ID Card 30×40', paper: 'a4', photo: '30x40', w: 30, h: 40, gap: 1, margin: 5, center: true },
    stamp20: { label: 'Stamp 20×25', paper: 'a4', photo: 'custom', w: 20, h: 25, gap: 1, margin: 5, center: true },
    wallet45: { label: 'Square 45×45', paper: 'a4', photo: '4.5', w: 45, h: 45, gap: 1.5, margin: 5, center: true },
    print4x6: { label: '4×6 Sheet', paper: 'a4', photo: '4x6', w: 102, h: 152, gap: 2, margin: 2, center: true },
  };

  const DEFAULT_FILTERS = {
    brightness: 100,
    contrast: 100,
    saturation: 100,
    warmth: 0,
    hue: 0,
    grayscale: 0,
    vignette: 0,
  };

  const BG_MODES = ['solar', 'aurora', 'gradient'];
  const BG_LABELS = {
    solar: 'Solar System',
    aurora: 'Aurora',
    gradient: 'Gradient',
  };

  const state = {
    paperSize: 'a4',
    paperOrientation: 'portrait',
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    photoSize: '35x45',
    photoOrientation: 'portrait',
    customPhotoW: 35,
    customPhotoH: 45,
    gapMm: 0.5,
    layoutMode: 'normal',
    customCols: 6,
    customRows: 8,
    autoCenter: false,
    duplicateCount: 2,
    selectionMode: false,
    showBorderOnSelect: false,
    applyToAll: false,
    borderColor: '#000000',
    borderWidth: 1,
    borderStyleType: 'solid', // 'solid' | 'dashed' | 'dotted'
    userBorderStyle: NO_BORDER,
    cornerRadiusMm: 0,
    showCutMarks: false,
    cutMarkColor: '#0f172a',
    showCalibrationRuler: false,
    showSheetRulers: false,
    paperColor: '#ffffff',
    sheetLabel: '',
    printQuality: 'better',
    showPaper: true,
    sidebarOpen: true,
    zoomMode: 'width',
    manualScale: 0.75,
    fitScale: 0.75,
    slots: [],
    selectedIds: new Set(),
    past: [],
    future: [],
    allocatedUrls: new Set(),
    idSeq: 0,
    dragFromSlot: null,
    dragFileDepth: 0,
    isExporting: false,
    camStream: null,
    camMirrored: true,
  };

  const dom = {};

  function cacheDom() {
    const ids = [
      'bg-particles', 'aurora-parallax', 'cursor-light', 'status-strip', 'undo-btn', 'redo-btn',
      'toggle-bg-btn', 'bg-label', 'open-shortcuts-btn', 'open-clear-menu-btn', 'open-settings-btn', 'top-print-btn',
      'canvas-viewport', 'pages-scaler', 'paper-hidden-card', 'solar-canvas', 'solar-speed-slider',
      'solar-pause-btn', 'solar-orbits-btn', 'solar-labels-btn', 'solar-zoom-out-btn',
      'solar-zoom-in-btn', 'solar-zoom-readout', 'solar-reset-btn', 'solar-planet-info',
      'solar-planet-name', 'solar-planet-stats', 'solar-planet-close', 'hidden-show-paper-btn',
      'hidden-print-btn', 'hidden-summary', 'sidebar', 'sidebar-backdrop', 'sidebar-open-fab',
      'sidebar-close-btn', 'togglePaperBtn', 'top-toggle-paper-btn', 'top-paper-label', 'paper-size-select',
      'paper-color-picker', 'paper-color-hex', 'paper-color-reset', 'margin-top', 'margin-bottom',
      'margin-left', 'margin-right', 'printable-readout', 'photo-size-select',
      'custom-photo-size-wrap', 'custom-photo-w', 'custom-photo-h', 'gap-slider', 'gap-val',
      'layout-select', 'custom-layout-options', 'custom-cols', 'custom-rows', 'auto-center-checkbox',
      'apply-layout-btn', 'selection-mode-checkbox', 'show-border-checkbox', 'apply-to-all-checkbox',
      'border-color-picker', 'border-color-hex', 'border-width-input', 'border-style-select',
      'apply-border-btn', 'select-all-btn', 'clear-selection-btn', 'selected-count-badge',
      'corner-radius-slider', 'corner-radius-val', 'cut-marks-checkbox', 'cut-mark-color',
      'calibration-ruler-checkbox', 'sheet-rulers-checkbox', 'sheet-label-input', 'duplicate-count', 'multi-file-input',
      'single-file-input', 'multi-upload-btn', 'single-upload-btn',
      'open-camera-btn', 'open-editor-direct-btn', 'quick-fill-btn', 'print-btn', 'export-pdf-btn', 'export-jpg-btn', 'export-png-btn',
      'print-quality-select', 'quality-dpi-badge', 'export-heading-label',
      'upload-quality-select', 'upload-quality-badge',
      'clear-all-btn', 'selection-dock', 'dock-count',
      'dock-rotate-btn', 'dock-dup-btn', 'dock-del-btn', 'dock-clear-btn', 'zoom-out-btn',
      'zoom-in-btn', 'zoom-fit-btn', 'zoom-page-btn', 'zoom-readout', 'paper-zoom-slider', 'paper-zoom-val',
      'drop-portal', 'drop-portal-sub',
      'toast-container', 'clear-modal', 'clear-cancel-btn', 'clear-confirm-btn', 'clear-settings-btn', 'clear-everything-btn', 'clear-close-x',
      'settings-modal', 'settings-close-x', 'settings-done-btn', 'settings-reset-btn',
      'set-theme-dark', 'set-theme-light', 'set-animations', 'set-performance',
      'set-sidebar-open', 'set-dpi-warnings', 'set-paper-zoom-slider', 'set-paper-zoom-val', 'set-paper-zoom-auto',
      'set-default-paper', 'set-default-photo',
      'set-default-dup', 'shortcuts-modal', 'shortcuts-close-x', 'shortcuts-done-btn',
      'camera-modal', 'camera-close-x', 'camera-video', 'camera-mirror-btn', 'camera-capture-btn',
      'camera-error', 'print-raster-stage',
    ];
    ids.forEach((id) => {
      dom[id] = document.getElementById(id);
    });
  }

  function mmToPx(mm) { return (mm * 96) / 25.4; }
  function nextId() { state.idSeq += 1; return `ph-${Date.now().toString(36)}-${state.idSeq}`; }
  function cloneFilters(f) { return Object.assign({}, DEFAULT_FILTERS, f || {}); }

  function formatFilterCss(f) {
    if (isDefaultFilters(f)) return '';
    const x = cloneFilters(f);
    const parts = [`brightness(${x.brightness}%)`, `contrast(${x.contrast}%)`, `saturate(${x.saturation}%)`];
    if (x.warmth > 0) parts.push(`sepia(${x.warmth}%)`);
    if (x.hue !== 0) parts.push(`hue-rotate(${x.hue}deg)`);
    if (x.grayscale > 0) parts.push(`grayscale(${x.grayscale}%)`);
    return parts.join(' ');
  }

  function formatTransformCss(rot, fh, fv) {
    const sx = fh ? -1 : 1;
    const sy = fv ? -1 : 1;
    if (rot === 0 && sx === 1 && sy === 1) return 'none';
    return `rotate(${rot}deg) scale(${sx}, ${sy})`;
  }

  function computeBorderStyle() {
    const width = clampNum(state.borderWidth, 0, 10, 0);
    if (state.showBorderOnSelect && width > 0) {
      return `${width}pt ${sanitizeBorderStyleType(state.borderStyleType)} ${sanitizeHexColor(state.borderColor, '#000000')}`;
    }
    return NO_BORDER;
  }

  function parseBorderStyle(style) {
    const clean = sanitizeBorderCss(style);
    if (!clean || clean === NO_BORDER) return { widthPt: 0, line: 'solid', color: '#000000' };
    const m = clean.match(/^([\d.]+)pt\s+(solid|dashed|dotted)\s+(#[0-9a-f]{6})$/i);
    if (!m) return { widthPt: 0, line: 'solid', color: '#000000' };
    return { widthPt: clampNum(m[1], 0, 10, 0), line: m[2].toLowerCase(), color: m[3].toLowerCase() };
  }

  function showToast(text, tone) {
    const el = document.createElement('div');
    el.className = `toast ${tone || 'info'}`;
    const dot = document.createElement('span');
    dot.className = 'toast-dot';
    const msg = document.createElement('span');
    msg.textContent = text;
    el.appendChild(dot);
    el.appendChild(msg);
    dom['toast-container'].appendChild(el);
    window.setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 180ms ease, transform 180ms ease';
      window.setTimeout(() => el.remove(), 200);
    }, 2900);
  }

  function getMetrics() {
    const basePaper = PAPER_SIZES[state.paperSize] || PAPER_SIZES.a4;
    const paperW = state.paperOrientation === 'landscape' ? Math.max(basePaper.w, basePaper.h) : Math.min(basePaper.w, basePaper.h);
    const paperH = state.paperOrientation === 'landscape' ? Math.min(basePaper.w, basePaper.h) : Math.max(basePaper.w, basePaper.h);

    const rawPhotoW = state.photoSize === 'custom' ? Math.max(5, state.customPhotoW || 35) : (PHOTO_SIZES[state.photoSize] || PHOTO_SIZES['35x45']).w;
    const rawPhotoH = state.photoSize === 'custom' ? Math.max(5, state.customPhotoH || 45) : (PHOTO_SIZES[state.photoSize] || PHOTO_SIZES['35x45']).h;

    const isSquare = Math.abs(rawPhotoW - rawPhotoH) < 0.01;
    const photoW = isSquare ? rawPhotoW : state.photoOrientation === 'landscape' ? Math.max(rawPhotoW, rawPhotoH) : Math.min(rawPhotoW, rawPhotoH);
    const photoH = isSquare ? rawPhotoH : state.photoOrientation === 'landscape' ? Math.min(rawPhotoW, rawPhotoH) : Math.max(rawPhotoW, rawPhotoH);

    const m = state.margins;
    const printableW = Math.max(0, paperW - m.left - m.right);
    const printableH = Math.max(0, paperH - m.top - m.bottom);
    const footerReserve = state.showCalibrationRuler ? 9 : state.sheetLabel && state.sheetLabel.trim() ? 6 : 0;
    // Tiny 0.4mm subpixel buffer prevents browser mm->px rounding from overflowing onto a second page
    const safeW = Math.max(10, printableW - 0.4);
    const safeH = Math.max(10, printableH - footerReserve - 0.4);
    let gap = Math.max(0, state.gapMm);

    let cols, rows;
    if (state.layoutMode === 'custom') {
      cols = Math.max(1, parseInt(state.customCols, 10) || 1);
      rows = Math.max(1, parseInt(state.customRows, 10) || 1);
    } else {
      cols = Math.max(1, Math.floor((safeW + gap) / (photoW + gap)));
      rows = Math.max(1, Math.floor((safeH + gap) / (photoH + gap)));
    }

    let finalPhotoW = photoW;
    let finalPhotoH = photoH;
    let totalGridW = cols * finalPhotoW + (cols - 1) * gap;
    let totalGridH = rows * finalPhotoH + (rows - 1) * gap;

    // Auto-adjust proportionally strictly inside the printable area so NO photo ever spills onto another page
    if (totalGridW > safeW || totalGridH > safeH) {
      const fit = Math.min(safeW / Math.max(1, totalGridW), safeH / Math.max(1, totalGridH));
      finalPhotoW = Math.max(2, Number((finalPhotoW * fit).toFixed(3)));
      finalPhotoH = Math.max(2, Number((finalPhotoH * fit).toFixed(3)));
      gap = Number((gap * fit).toFixed(3));
      totalGridW = cols * finalPhotoW + (cols - 1) * gap;
      totalGridH = rows * finalPhotoH + (rows - 1) * gap;
    }

    return {
      paperW,
      paperH,
      photoW: finalPhotoW,
      photoH: finalPhotoH,
      gap,
      printableW,
      printableH,
      cols,
      rows,
      totalGridW,
      totalGridH,
      perPage: cols * rows,
    };
  }

  function getMaxHistory() {
    return state.slots.length > LARGE_SLOT_THRESHOLD ? MAX_HISTORY_LARGE : MAX_HISTORY_NORMAL;
  }

  function gcUnusedBlobUrls() {
    if (state.allocatedUrls.size === 0) return;
    const active = new Set();
    const scan = (arr) => {
      if (!arr) return;
      for (let i = 0; i < arr.length; i += 1) {
        if (arr[i] && arr[i].url) active.add(arr[i].url);
      }
    };
    scan(state.slots);
    for (let h = 0; h < state.past.length; h += 1) scan(state.past[h]);
    for (let h = 0; h < state.future.length; h += 1) scan(state.future[h]);
    state.allocatedUrls.forEach((url) => {
      if (url.startsWith('blob:') && !active.has(url)) {
        try { URL.revokeObjectURL(url); } catch { /* ignore */ }
        state.allocatedUrls.delete(url);
        blobSourceMap.delete(url);
        prunePrintCellCacheByUrl(url);
      }
    });
  }

  function pushHistory(snapshot, shouldGc) {
    state.past.push(snapshot);
    const cap = getMaxHistory();
    let evicted = false;
    while (state.past.length > cap) {
      state.past.shift();
      evicted = true;
    }
    const hadFuture = state.future.length > 0;
    state.future = [];
    if (shouldGc || evicted || hadFuture) {
      gcUnusedBlobUrls();
    }
    updateHistoryButtons();
  }

  function mutateSlots(fn, opts) {
    const prev = state.slots.slice();
    const next = fn(prev.slice());
    if (!next) return;
    // CRITICAL: Assign state.slots BEFORE pushHistory/gcUnusedBlobUrls so newly added blob URLs are never revoked!
    state.slots = next;
    pushHistory(prev, Boolean(opts && opts.gc));
    renderSheets();
  }

  function undo() {
    if (state.past.length === 0) return;
    state.future.unshift(state.slots.slice());
    state.slots = state.past.pop();
    state.selectedIds.clear();
    updateHistoryButtons();
    renderSheets();
    showToast('Undid last action.', 'info');
  }

  function redo() {
    if (state.future.length === 0) return;
    state.past.push(state.slots.slice());
    state.slots = state.future.shift();
    state.selectedIds.clear();
    updateHistoryButtons();
    renderSheets();
    showToast('Redid action.', 'info');
  }

  function updateHistoryButtons() {
    if (dom['undo-btn']) dom['undo-btn'].disabled = state.past.length === 0;
    if (dom['redo-btn']) dom['redo-btn'].disabled = state.future.length === 0;
  }

  function compactPhotos() {
    state.slots = state.slots.filter((item) => item !== null);
    state.selectedIds.clear();
  }

  function applyTemplate(tplKey) {
    const tpl = LAYOUT_TEMPLATES[tplKey];
    if (!tpl) return;
    state.paperSize = tpl.paper;
    state.paperOrientation = 'portrait';
    state.photoSize = tpl.photo;
    state.photoOrientation = 'portrait';
    state.customPhotoW = tpl.w;
    state.customPhotoH = tpl.h;
    state.gapMm = tpl.gap;
    state.margins = { top: tpl.margin, bottom: tpl.margin, left: tpl.margin, right: tpl.margin };
    state.autoCenter = tpl.center;
    state.layoutMode = 'normal';
    syncLayoutInputs();
    persistWorkspaceSettings();
    compactPhotos();
    renderSheets();
    updateFitScale();
    showToast(`Applied preset: ${tpl.label}`, 'success');
  }

  function syncLayoutInputs() {
    dom['paper-size-select'].value = state.paperSize;
    dom['photo-size-select'].value = state.photoSize;
    dom['custom-photo-size-wrap'].classList.toggle('hidden', state.photoSize !== 'custom');
    dom['custom-photo-w'].value = String(state.customPhotoW);
    dom['custom-photo-h'].value = String(state.customPhotoH);
    dom['margin-top'].value = String(state.margins.top);
    dom['margin-bottom'].value = String(state.margins.bottom);
    dom['margin-left'].value = String(state.margins.left);
    dom['margin-right'].value = String(state.margins.right);
    dom['gap-slider'].value = String(state.gapMm);
    dom['gap-val'].textContent = `${state.gapMm.toFixed(1)} mm`;
    dom['layout-select'].value = state.layoutMode;
    dom['custom-layout-options'].classList.toggle('hidden', state.layoutMode !== 'custom');
    dom['custom-cols'].value = String(state.customCols);
    dom['custom-rows'].value = String(state.customRows);
    dom['auto-center-checkbox'].checked = state.autoCenter;
    dom['border-color-picker'].value = state.borderColor;
    dom['border-color-hex'].textContent = state.borderColor.toUpperCase();
    dom['border-width-input'].value = String(state.borderWidth);
    dom['border-style-select'].value = state.borderStyleType;
    dom['corner-radius-slider'].value = String(state.cornerRadiusMm);
    dom['corner-radius-val'].textContent = `${state.cornerRadiusMm.toFixed(1)} mm`;
    dom['cut-marks-checkbox'].checked = state.showCutMarks;
    dom['cut-mark-color'].value = state.cutMarkColor;
    dom['calibration-ruler-checkbox'].checked = state.showCalibrationRuler;
    dom['sheet-rulers-checkbox'].checked = state.showSheetRulers;
    dom['paper-color-picker'].value = state.paperColor;
    dom['paper-color-hex'].textContent = state.paperColor.toUpperCase();
    document.querySelectorAll('.paper-swatch').forEach((sw) => {
      sw.classList.toggle('active', sw.getAttribute('data-paper-color')?.toLowerCase() === state.paperColor.toLowerCase());
    });
    dom['sheet-label-input'].value = state.sheetLabel;
    syncQualityUi();
    dom['duplicate-count'].value = String(state.duplicateCount);
    document.querySelectorAll('[data-paper-ori]').forEach((b) =>
      b.classList.toggle('active', b.getAttribute('data-paper-ori') === state.paperOrientation)
    );
    document.querySelectorAll('[data-photo-ori]').forEach((b) =>
      b.classList.toggle('active', b.getAttribute('data-photo-ori') === state.photoOrientation)
    );
  }

  // Exact @page dimensions & lightweight CSS variables (zero 5,000-ID selector bloat for instant print preview)
  function preparePrintStyles() {
    const existing = document.getElementById('print-box-borders');
    if (existing) existing.remove();
    const metrics = getMetrics();
    const styleEl = document.createElement('style');
    styleEl.id = 'print-box-borders';
    styleEl.textContent =
      `@page { size: ${metrics.paperW}mm ${metrics.paperH}mm; margin: 0; }\n` +
      `:root { --print-paper-w: ${metrics.paperW}mm; --print-paper-h: ${metrics.paperH}mm; --cut-mark-color: ${sanitizeHexColor(state.cutMarkColor, '#0f172a')}; }`;
    document.head.appendChild(styleEl);
  }

  function updateFitScale() {
    const vp = dom['canvas-viewport'];
    if (!vp) return;
    const metrics = getMetrics();
    const availW = Math.max(240, vp.clientWidth - 44);
    const availH = Math.max(240, vp.clientHeight - 126);
    const sW = availW / mmToPx(metrics.paperW);
    const sH = availH / mmToPx(metrics.paperH);
    const fitWidthScale = Math.max(0.35, Math.min(1.4, sW));
    const fitPageScale = Math.max(0.24, Math.min(1.25, Math.min(sW, sH)));
    state.fitScale = state.zoomMode === 'fit' ? fitPageScale : fitWidthScale;
    if (dom['zoom-fit-btn']) dom['zoom-fit-btn'].classList.toggle('btn-primary', state.zoomMode === 'width');
    if (dom['zoom-page-btn']) dom['zoom-page-btn'].classList.toggle('btn-primary', state.zoomMode === 'fit');
    applyZoomTransform();
    if (currentRenderCtx && currentRenderCtx.totalPages > VIRTUAL_MIN_PAGES) {
      window.requestAnimationFrame(syncVisiblePages);
    }
  }

  function applyZoomTransform() {
    const scale = state.zoomMode === 'manual' ? state.manualScale : state.fitScale;
    const pct = Math.round(scale * 100);
    const metrics = getMetrics();
    const pagesCount = Math.max(1, Math.ceil(state.slots.length / metrics.perPage));
    const scaler = dom['pages-scaler'];
    if (scaler) {
      scaler.style.transform = `scale(${scale})`;
      const estBaseH = pagesCount * (mmToPx(metrics.paperH) + 56);
      const baseH = pagesCount > 12 ? estBaseH : (scaler.offsetHeight || estBaseH);
      scaler.style.marginBottom = `${Math.round((scale - 1) * baseH)}px`;
      scaler.style.marginRight = scale > 1 ? `${Math.round((scale - 1) * mmToPx(metrics.paperW))}px` : '0px';
    }
    const label = `${pct}%`;
    if (dom['zoom-readout']) dom['zoom-readout'].textContent = label;
    if (dom['paper-zoom-val']) dom['paper-zoom-val'].textContent = label;
    if (dom['paper-zoom-slider']) dom['paper-zoom-slider'].value = String(Math.max(25, Math.min(180, pct)));
    if (dom['set-paper-zoom-val']) dom['set-paper-zoom-val'].textContent = label;
    if (dom['set-paper-zoom-slider']) dom['set-paper-zoom-slider'].value = String(Math.max(25, Math.min(180, pct)));
  }

  function applyManualZoomPct(percent, persist) {
    const clamped = Math.max(25, Math.min(180, parseInt(percent, 10) || 100));
    state.manualScale = clamped / 100;
    state.zoomMode = 'manual';
    if (dom['zoom-fit-btn']) dom['zoom-fit-btn'].classList.remove('btn-primary');
    if (dom['zoom-page-btn']) dom['zoom-page-btn'].classList.remove('btn-primary');
    if (persist) window.AppSettings.update({ paperViewZoom: clamped });
    applyZoomTransform();
    if (currentRenderCtx && currentRenderCtx.totalPages > VIRTUAL_MIN_PAGES) {
      window.requestAnimationFrame(syncVisiblePages);
    }
  }

  // Per-Page Quick Actions
  function duplicatePage(pageIndex) {
    const m = getMetrics();
    const start = pageIndex * m.perPage;
    const slice = state.slots.slice(start, start + m.perPage);
    if (!slice.some(Boolean)) return;
    const copy = slice.map((item) => (item ? Object.assign({}, item, { id: nextId(), filters: cloneFilters(item.filters) }) : null));
    mutateSlots((prev) => prev.concat(copy));
    showToast(`Duplicated Page ${pageIndex + 1}!`, 'success');
  }

  function deletePage(pageIndex) {
    const m = getMetrics();
    const start = pageIndex * m.perPage;
    state.selectedIds.clear();
    mutateSlots((prev) => {
      const next = prev.slice();
      next.splice(start, m.perPage);
      return next;
    }, { gc: true });
    showToast(`Removed Page ${pageIndex + 1}.`, 'info');
  }

  function buildCalibrationRulerEl() {
    const wrap = document.createElement('div');
    wrap.className = 'calibration-ruler';
    const bar = document.createElement('div');
    bar.className = 'cr-bar';
    for (let mm = 0; mm <= 50; mm += 5) {
      const tick = document.createElement('span');
      tick.className = mm % 10 === 0 ? 'cr-tick major' : 'cr-tick';
      tick.style.left = `${mm}mm`;
      bar.appendChild(tick);
    }
    const label = document.createElement('div');
    label.className = 'cr-label';
    label.textContent = '50 mm Print Scale Check';
    wrap.appendChild(bar);
    wrap.appendChild(label);
    return wrap;
  }

  // Virtualized High-Speed Sheet Renderer (handles 5,000+ photos at 60 FPS)
  let pageObserver = null;
  let currentRenderCtx = null;
  let isPrintingAll = false;
  let isGeneratingPrint = false;
  let printRasterUrls = [];
  const blobSourceMap = new Map();
  let lastPrintCache = null;
  let persistentWorkers = [];
  let workerIdleTimer = null;
  const PRINT_QUALITY_PROFILES = {
    standard: { id: 'standard', label: 'Standard', dpi: 300, printQuality: 0.90, saveQuality: 0.94, smoothing: 'medium' },
    better: { id: 'better', label: 'Better Quality', dpi: 300, printQuality: 0.95, saveQuality: 0.97, smoothing: 'high' },
    ultra: { id: 'ultra', label: 'Ultra HD', dpi: 450, printQuality: 0.97, saveQuality: 0.98, smoothing: 'high' },
    max: { id: 'max', label: 'Maximum', dpi: 600, printQuality: 0.99, saveQuality: 0.99, smoothing: 'high' },
  };
  function getQualityProfile() {
    return PRINT_QUALITY_PROFILES[state.printQuality] || PRINT_QUALITY_PROFILES.better;
  }
  function syncQualityUi() {
    const q = getQualityProfile();
    if (dom['print-quality-select']) dom['print-quality-select'].value = q.id;
    if (dom['upload-quality-select']) dom['upload-quality-select'].value = q.id;
    if (dom['quality-dpi-badge']) dom['quality-dpi-badge'].textContent = `${q.dpi} DPI`;
    if (dom['upload-quality-badge']) dom['upload-quality-badge'].textContent = `${q.dpi} DPI`;
    if (dom['export-heading-label']) dom['export-heading-label'].textContent = `Download ${q.label} Sheets (${q.dpi} DPI)`;
  }
  const VIRTUAL_KEEP_DISTANCE_PX = 2400;
  const VIRTUAL_MIN_PAGES = 6;
  let scrollPruneTimer = null;

  function hydratePage(sheet, p, ctx, forPrint) {
    if (!sheet || !ctx) return;
    if (!forPrint && sheet.dataset.hydrated === '1') return;
    if (forPrint && (sheet.dataset.hydrated === 'print' || sheet.dataset.hydrated === '1')) return;
    const { metrics, totalPages, showDpi } = ctx;
    const pageHasAny = ctx.pageHasAny[p];
    const frag = document.createDocumentFragment();
    const cutColor = sanitizeHexColor(state.cutMarkColor, '#0f172a');

    if (!forPrint && state.showSheetRulers) {
      const rTop = document.createElement('div');
      rTop.className = 'sheet-ruler-top no-print';
      const maxW = Math.floor(metrics.paperW);
      for (let mm = 0; mm <= maxW; mm += 5) {
        const tick = document.createElement('div');
        tick.className = mm % 10 === 0 ? 'sr-tick-h major' : 'sr-tick-h';
        tick.style.left = `${mm}mm`;
        if (mm % 20 === 0 && mm > 0) {
          const lbl = document.createElement('span');
          lbl.textContent = String(mm);
          tick.appendChild(lbl);
        }
        rTop.appendChild(tick);
      }
      frag.appendChild(rTop);

      const rLeft = document.createElement('div');
      rLeft.className = 'sheet-ruler-left no-print';
      const maxH = Math.floor(metrics.paperH);
      for (let mm = 0; mm <= maxH; mm += 5) {
        const tick = document.createElement('div');
        tick.className = mm % 10 === 0 ? 'sr-tick-v major' : 'sr-tick-v';
        tick.style.top = `${mm}mm`;
        if (mm % 20 === 0 && mm > 0) {
          const lbl = document.createElement('span');
          lbl.textContent = String(mm);
          tick.appendChild(lbl);
        }
        rLeft.appendChild(tick);
      }
      frag.appendChild(rLeft);
    }

    const grid = document.createElement('div');
    grid.className = 'grid-container';
    grid.id = `grid-${p}`;
    grid.style.gap = `${metrics.gap}mm`;
    grid.style.gridTemplateColumns = `repeat(${metrics.cols}, ${metrics.photoW}mm)`;
    grid.style.gridTemplateRows = `repeat(${metrics.rows}, ${metrics.photoH}mm)`;
    if (state.autoCenter) grid.style.width = 'auto';
    if (state.showCutMarks) grid.style.setProperty('--cut-mark-color', cutColor);

    const wCss = `${metrics.photoW}mm`;
    const hCss = `${metrics.photoH}mm`;
    const radCss = state.cornerRadiusMm > 0 ? `${state.cornerRadiusMm}mm` : '';
    const checkDpi = !forPrint && showDpi && totalPages <= 25;

    for (let i = 0; i < metrics.perPage; i += 1) {
      const slotIndex = p * metrics.perPage + i;
      const photo = slotIndex < state.slots.length ? state.slots[slotIndex] : null;

      const box = document.createElement('div');
      box.id = `box-${p}-${i + 1}`;
      box.className = photo ? (state.showCutMarks ? 'box has-photo has-cut-marks' : 'box has-photo') : 'box';
      box.dataset.slotIndex = String(slotIndex);
      box.style.width = wCss;
      box.style.height = hCss;
      if (radCss) box.style.borderRadius = radCss;

      if (photo) {
        box.dataset.hasPhoto = 'true';
        if (!forPrint) box.draggable = true;

        const isSelected = !forPrint && state.selectedIds.has(photo.id);
        if (isSelected) box.classList.add('selected');

        const borderToShow =
          !forPrint && isSelected && state.selectionMode && state.showBorderOnSelect && state.userBorderStyle !== NO_BORDER
            ? state.userBorderStyle
            : photo.borderStyle || NO_BORDER;
        if (borderToShow !== NO_BORDER) box.style.border = borderToShow;

        const img = document.createElement('img');
        img.className = 'box-image';
        img.decoding = forPrint ? 'auto' : 'async';
        img.draggable = false;
        const filterCss = formatFilterCss(photo.filters);
        if (filterCss) img.style.filter = filterCss;
        const transformCss = formatTransformCss(photo.rotation, photo.flipH, photo.flipV);
        if (transformCss !== 'none') img.style.transform = transformCss;
        img.alt = photo.sourceName || `Photo ${i + 1}`;
        if (isSafeImageUrl(photo.url)) {
          // Always bind the original full-resolution URL for crisp zero-loss print quality
          img.src = photo.url;
        }

        const vigVal = (photo.filters && photo.filters.vignette) || 0;
        if (vigVal > 0) {
          const vigEl = document.createElement('div');
          vigEl.style.position = 'absolute';
          vigEl.style.inset = '0';
          vigEl.style.pointerEvents = 'none';
          vigEl.style.zIndex = '2';
          vigEl.style.background = `radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,${((vigVal / 100) * 0.85).toFixed(3)}) 100%)`;
          box.appendChild(vigEl);
        }

        if (checkDpi) {
          img.onload = () => {
            if (!box.isConnected) return;
            const effDpi = Math.min(
              img.naturalWidth / (metrics.photoW / 25.4),
              img.naturalHeight / (metrics.photoH / 25.4)
            );
            if (effDpi > 0 && effDpi < 180) {
              const warn = document.createElement('span');
              warn.className = 'dpi-warn no-print';
              warn.title = `Low print resolution (~${Math.round(effDpi)} DPI). 300 DPI recommended.`;
              warn.textContent = `${Math.round(effDpi)} DPI`;
              box.appendChild(warn);
            }
          };
        }
        box.appendChild(img);

        if (!forPrint) {
          const badge = document.createElement('div');
          badge.className = 'select-badge';
          badge.textContent = '✓';
          box.appendChild(badge);
        }
      } else {
        box.dataset.hasPhoto = 'false';
        if (!forPrint) {
          const num = document.createElement('span');
          num.className = 'box-number';
          num.textContent = String(i + 1);
          box.appendChild(num);
        }
      }

      grid.appendChild(box);
    }

    frag.appendChild(grid);

    if (state.showCalibrationRuler) {
      frag.appendChild(buildCalibrationRulerEl());
    }

    if (state.sheetLabel.trim()) {
      const lbl = document.createElement('div');
      lbl.className = 'sheet-footer-label';
      lbl.textContent = totalPages > 1 ? `${state.sheetLabel.trim()}  •  Page ${p + 1}/${totalPages}` : state.sheetLabel.trim();
      frag.appendChild(lbl);
    }

    if (!forPrint && p === 0 && !pageHasAny) {
      const cta = document.createElement('div');
      cta.className = 'sheet-empty-cta no-print';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'empty-drop-card';
      btn.dataset.action = 'empty-upload';
      btn.innerHTML =
        '<div class="empty-icon-circle">' +
        '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>' +
        '</div>' +
        '<div style="font-weight:800;font-size:15px;">Drop photos, paste (Ctrl+V), or click to upload</div>' +
        '<div style="font-size:12px;color:#64748b;font-family:var(--font-mono);">Unlimited · Instant 5,000+ photo engine · 300 DPI print</div>';
      cta.appendChild(btn);
      frag.appendChild(cta);
    }

    if (sheet.firstChild) sheet.textContent = '';
    sheet.appendChild(frag);
    sheet.dataset.hydrated = forPrint ? 'print' : '1';
  }

  function dehydratePage(sheet) {
    if (!sheet || (sheet.dataset.hydrated !== '1' && sheet.dataset.hydrated !== 'print')) return;
    sheet.textContent = '';
    sheet.dataset.hydrated = '0';
  }

  function syncVisiblePages() {
    if (!currentRenderCtx || isPrintingAll) return;
    const vp = dom['canvas-viewport'];
    if (!vp) return;
    const vpRect = vp.getBoundingClientRect();
    const sheets = dom['pages-scaler'] ? dom['pages-scaler'].querySelectorAll('.paper-sheet') : [];
    const total = sheets.length;
    if (total === 0) return;

    const prune = total > VIRTUAL_MIN_PAGES;
    const hydrateMargin = Math.max(900, vpRect.height * 1.4);
    for (let i = 0; i < total; i += 1) {
      const sheet = sheets[i];
      const r = sheet.getBoundingClientRect();
      const dist = r.bottom < vpRect.top ? vpRect.top - r.bottom : r.top > vpRect.bottom ? r.top - vpRect.bottom : 0;
      if (dist <= hydrateMargin || i === 0) {
        if (sheet.dataset.hydrated === 'print') sheet.dataset.hydrated = '0';
        hydratePage(sheet, i, currentRenderCtx, false);
      } else if (prune && dist > VIRTUAL_KEEP_DISTANCE_PX) {
        dehydratePage(sheet);
      }
    }
  }

  function setPrintButtonsBusy(busy, label) {
    const btns = [dom['top-print-btn'], dom['print-btn'], dom['hidden-print-btn']];
    for (let i = 0; i < btns.length; i += 1) {
      const btn = btns[i];
      if (!btn) continue;
      if (busy) {
        if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        if (label) {
          const span = btn.querySelector('span');
          if (span) span.textContent = label;
          else btn.textContent = label;
        }
      } else {
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
        if (btn.dataset.origHtml) {
          btn.innerHTML = btn.dataset.origHtml;
          delete btn.dataset.origHtml;
        }
      }
    }
  }

  function cleanupPrintRasterStage() {
    document.body.classList.remove('printing-raster');
    const stage = dom['print-raster-stage'] || document.getElementById('print-raster-stage');
    if (stage) stage.textContent = '';
    if (printRasterUrls.length > 0) {
      for (let i = 0; i < printRasterUrls.length; i += 1) {
        URL.revokeObjectURL(printRasterUrls[i]);
      }
      printRasterUrls = [];
    }
    window.__photosheetPrinting = false;
  }

  function getDrawableDimensions(src) {
    if (!src) return { w: 0, h: 0 };
    return {
      w: src.naturalWidth || src.width || 0,
      h: src.naturalHeight || src.height || 0,
    };
  }

  function disposeDrawableEntry(entry) {
    if (!entry) return;
    if (entry.ownedBitmap && typeof entry.drawable.close === 'function') {
      try { entry.drawable.close(); } catch {}
    } else if (entry.ownedCanvas) {
      entry.drawable.width = 0;
      entry.drawable.height = 0;
    }
  }

  function prescaleDrawableIfHuge(src, w, h, maxSlotPx, ownedBitmap) {
    // Keep full original sharpness — never downscale below 2x the target print cell edge (600–1200 DPI effective)
    const shortEdge = Math.min(w, h);
    const targetShort = Math.max(800, Math.ceil(maxSlotPx * 2.2));
    if (shortEdge <= targetShort * 1.5) {
      return { drawable: src, w, h, ownedBitmap: Boolean(ownedBitmap), ownedCanvas: false };
    }
    const scale = targetShort / shortEdge;
    const nw = Math.max(1, Math.round(w * scale));
    const nh = Math.max(1, Math.round(h * scale));
    const c = document.createElement('canvas');
    c.width = nw;
    c.height = nh;
    const cctx = c.getContext('2d', { alpha: true });
    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = 'high';
    cctx.drawImage(src, 0, 0, nw, nh);
    if (ownedBitmap && typeof src.close === 'function') {
      try { src.close(); } catch {}
    }
    return { drawable: c, w: nw, h: nh, ownedBitmap: false, ownedCanvas: true };
  }

  function terminatePrintWorkers() {
    if (workerIdleTimer) {
      window.clearTimeout(workerIdleTimer);
      workerIdleTimer = null;
    }
    if (persistentWorkers.length > 0) {
      for (let i = 0; i < persistentWorkers.length; i += 1) {
        try { persistentWorkers[i].terminate(); } catch {}
      }
      persistentWorkers = [];
    }
  }

  function scheduleWorkerIdleCleanup() {
    if (workerIdleTimer) window.clearTimeout(workerIdleTimer);
    workerIdleTimer = window.setTimeout(() => {
      terminatePrintWorkers();
    }, 90000);
  }

  function clearLastPrintCache() {
    lastPrintCache = null;
  }

  function computePrintConfig() {
    const q = getQualityProfile();
    return { dpi: q.dpi, quality: q.printQuality, smoothing: q.smoothing, label: q.label };
  }

  function computePrintSignature(activePages, totalPages, m, cfg) {
    let h = 2166136261;
    const mix = (str) => {
      for (let i = 0; i < str.length; i += 1) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
    };
    mix(`${cfg.dpi}|${cfg.quality}|${totalPages}|${m.paperW}|${m.paperH}|${m.photoW}|${m.photoH}|${m.gap}|${m.cols}|${m.rows}|${state.autoCenter ? 1 : 0}|${state.margins.top},${state.margins.bottom},${state.margins.left},${state.margins.right}|${state.paperColor}|${state.cornerRadiusMm}|${state.showCutMarks ? 1 : 0}|${state.cutMarkColor}|${state.showCalibrationRuler ? 1 : 0}|${state.sheetLabel.trim()}`);
    for (let a = 0; a < activePages.length; a += 1) {
      const p = activePages[a];
      const start = p * m.perPage;
      const end = Math.min(state.slots.length, start + m.perPage);
      mix(`#P${p}:`);
      for (let i = start; i < end; i += 1) {
        const s = state.slots[i];
        if (!s) { mix('_,'); continue; }
        const f = s.filters || DEFAULT_FILTERS;
        mix(`${s.url}|${s.rotation || 0}|${s.flipH ? 1 : 0}|${s.flipV ? 1 : 0}|${s.borderStyle || ''}|${f.brightness},${f.contrast},${f.saturation},${f.warmth},${f.hue},${f.grayscale},${f.vignette};`);
      }
    }
    return (h >>> 0).toString(36);
  }

  function supportsPrintWorkers() {
    return typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function';
  }

  function getOrCreatePrintWorkers(needed) {
    if (workerIdleTimer) {
      window.clearTimeout(workerIdleTimer);
      workerIdleTimer = null;
    }
    const target = Math.min(12, Math.max(4, (navigator.hardwareConcurrency || 4)), Math.max(1, needed));
    while (persistentWorkers.length < target) {
      persistentWorkers.push(new Worker('./assets/js/print-worker.js'));
    }
    return persistentWorkers.slice(0, target);
  }

  let workersBusy = false;
  async function renderPagesViaWorkers(activePages, totalPages, m, cfg, onProgress, mime = 'image/jpeg') {
    if (workersBusy) return null;
    workersBusy = true;
    const results = new Array(activePages.length);
    const options = {
      paperColor: state.paperColor || '#ffffff',
      autoCenter: Boolean(state.autoCenter),
      margins: state.margins,
      cornerRadiusMm: state.cornerRadiusMm || 0,
      showCutMarks: Boolean(state.showCutMarks),
      cutMarkColor: sanitizeHexColor(state.cutMarkColor, '#0f172a'),
      showCalibrationRuler: Boolean(state.showCalibrationRuler),
      sheetLabel: state.sheetLabel.trim(),
      totalPages,
    };

    try {
      const workers = getOrCreatePrintWorkers(activePages.length);
      let nextIdx = 0;
      let doneCount = 0;
      let failed = false;

      const runWorker = (worker) =>
        new Promise((resolve) => {
          const dispatchNext = () => {
            if (failed || nextIdx >= activePages.length) {
              resolve();
              return;
            }
            const jobIdx = nextIdx;
            nextIdx += 1;
            const p = activePages[jobIdx];
            const start = p * m.perPage;
            const end = Math.min(state.slots.length, start + m.perPage);
            const items = [];
            const sources = Object.create(null);

            for (let i = start; i < end; i += 1) {
              const photo = state.slots[i];
              if (!photo) continue;
              if (!sources[photo.url]) {
                const fileObj = blobSourceMap.get(photo.url);
                sources[photo.url] = fileObj ? { blob: fileObj } : { url: photo.url };
              }
              items.push({
                slotOffset: i - start,
                url: photo.url,
                filterCss: formatFilterCss(photo.filters),
                vignette: (photo.filters && photo.filters.vignette) || 0,
                rotation: photo.rotation || 0,
                flipH: Boolean(photo.flipH),
                flipV: Boolean(photo.flipV),
                border: parseBorderStyle(photo.borderStyle),
              });
            }

            worker.onmessage = (ev) => {
              const d = ev.data;
              if (!d || !d.ok || !d.blob) {
                failed = true;
                resolve();
                return;
              }
              results[jobIdx] = d.blob;
              doneCount += 1;
              if (onProgress) onProgress(doneCount, activePages.length);
              dispatchNext();
            };
            worker.onerror = () => {
              failed = true;
              resolve();
            };
            worker.postMessage({
              jobId: `${Date.now()}-${jobIdx}`,
              dpi: cfg.dpi,
              quality: cfg.quality,
              mime,
              smoothing: cfg.smoothing || 'high',
              metrics: m,
              options,
              pageIndex: p,
              items,
              sources,
            });
          };
          dispatchNext();
        });

      await Promise.all(workers.map(runWorker));
      if (failed || results.some((b) => !b)) {
        terminatePrintWorkers();
        return null;
      }
      scheduleWorkerIdleCleanup();
      return results;
    } catch {
      terminatePrintWorkers();
      return null;
    } finally {
      workersBusy = false;
    }
  }

  function decodeSinglePrintDrawable(url, maxSlotPx) {
    if (!isSafeImageUrl(url)) return Promise.resolve(null);
    const knownBlob = blobSourceMap.get(url);
    if (knownBlob && typeof createImageBitmap === 'function') {
      return createImageBitmap(knownBlob, { imageOrientation: 'from-image', resizeQuality: 'high' })
        .then((bm) => prescaleDrawableIfHuge(bm, bm.width, bm.height, maxSlotPx, true))
        .catch(() => decodeUrlFallback(url, maxSlotPx));
    }
    if (typeof createImageBitmap === 'function' && (url.startsWith('blob:') || url.startsWith('data:'))) {
      return fetch(url)
        .then((resp) => resp.blob())
        .then((blob) => createImageBitmap(blob))
        .then((bm) => prescaleDrawableIfHuge(bm, bm.width, bm.height, maxSlotPx, true))
        .catch(() => decodeUrlFallback(url, maxSlotPx));
    }
    return decodeUrlFallback(url, maxSlotPx);
  }

  function decodeUrlFallback(url, maxSlotPx) {
    return new Promise((resolve) => {
      const img = new Image();
      if (!url.startsWith('blob:') && !url.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      img.decoding = 'async';
      img.onload = () => {
        if (!img.naturalWidth || !img.naturalHeight) {
          resolve(null);
          return;
        }
        resolve(prescaleDrawableIfHuge(img, img.naturalWidth, img.naturalHeight, maxSlotPx, false));
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  async function buildPrintDrawableCache(urls, maxSlotPx, existingCache) {
    const cache = existingCache || new Map();
    const unique = Array.from(new Set(urls)).filter((u) => u && !cache.has(u) && isSafeImageUrl(u));
    if (unique.length === 0) return cache;

    // Zero-cost reuse: grab any already-decoded DOM images visible on the canvas right now
    const domImgs = document.querySelectorAll('.box-image');
    const domMap = new Map();
    for (let i = 0; i < domImgs.length; i += 1) {
      const el = domImgs[i];
      if (el.complete && el.naturalWidth > 0 && el.naturalHeight > 0 && el.src) {
        if (!domMap.has(el.src)) domMap.set(el.src, el);
      }
    }

    const toDecode = [];
    for (let i = 0; i < unique.length; i += 1) {
      const u = unique[i];
      const existingEl = domMap.get(u);
      if (existingEl) {
        cache.set(u, prescaleDrawableIfHuge(existingEl, existingEl.naturalWidth, existingEl.naturalHeight, maxSlotPx, false));
      } else {
        toDecode.push(u);
      }
    }

    // Parallel off-thread decoding pool (8 concurrent decodes)
    const concurrency = Math.min(8, toDecode.length);
    let cursor = 0;
    const workers = [];
    for (let wIdx = 0; wIdx < concurrency; wIdx += 1) {
      workers.push(
        (async () => {
          while (cursor < toDecode.length) {
            const idx = cursor;
            cursor += 1;
            const url = toDecode[idx];
            const entry = await decodeSinglePrintDrawable(url, maxSlotPx);
            if (entry) cache.set(url, entry);
          }
        })()
      );
    }
    if (workers.length > 0) await Promise.all(workers);
    return cache;
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function getActivePrintPages(m) {
    const totalPages = Math.max(1, Math.ceil(state.slots.length / m.perPage));
    const activePages = [];
    for (let p = 0; p < totalPages; p += 1) {
      const start = p * m.perPage;
      const end = Math.min(state.slots.length, start + m.perPage);
      for (let i = start; i < end; i += 1) {
        if (state.slots[i]) {
          activePages.push(p);
          break;
        }
      }
    }
    return { totalPages, activePages };
  }

  // Ultra-Fast Exact-Cell Micro-Tile Cache (crops each unique photo variant ONCE to exact 300/450/600 DPI cell size)
  const MAX_CELL_CACHE_ENTRIES = 1200;
  const printCellCache = new Map();
  let activeTileJob = null;
  let prewarmTimer = null;

  function primeTileDecode(entry) {
    if (!entry || !entry.blobUrl) return Promise.resolve();
    if (entry.decodePromise) return entry.decodePromise;
    const img = new Image();
    entry.decodedImg = img;
    entry.decodePromise = new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        if (timer) window.clearTimeout(timer);
        resolve();
      };
      // Hard safety timeout guarantees Print can NEVER hang waiting on a single image decode
      const timer = window.setTimeout(done, 1800);
      img.src = entry.blobUrl;
      if (typeof img.decode === 'function') {
        img.decode().then(done, done);
      } else if (img.complete && img.naturalWidth > 0) {
        done();
      } else {
        img.onload = done;
        img.onerror = done;
      }
    });
    return entry.decodePromise;
  }

  function revokeCellEntry(entry) {
    if (!entry) return;
    if (entry.blobUrl) {
      try { URL.revokeObjectURL(entry.blobUrl); } catch {}
      entry.blobUrl = '';
    }
    entry.decodedImg = null;
    entry.decodePromise = null;
    entry.bytes = null;
    entry.blob = null;
  }

  function prunePrintCellCacheByUrl(sourceUrl) {
    for (const [k, v] of printCellCache.entries()) {
      if (v && v.url === sourceUrl) {
        revokeCellEntry(v);
        printCellCache.delete(k);
      }
    }
  }

  function clearPrintCellCache() {
    if (prewarmTimer) {
      window.clearTimeout(prewarmTimer);
      prewarmTimer = null;
    }
    for (const v of printCellCache.values()) revokeCellEntry(v);
    printCellCache.clear();
  }

  function setCachedCellEntry(key, entry) {
    if (printCellCache.has(key)) return;
    while (printCellCache.size >= MAX_CELL_CACHE_ENTRIES) {
      const oldestKey = printCellCache.keys().next().value;
      if (oldestKey === undefined) break;
      revokeCellEntry(printCellCache.get(oldestKey));
      printCellCache.delete(oldestKey);
    }
    printCellCache.set(key, entry);
  }

  function buildCellTileSpec(photo, cellW, cellH, q, paperBg, radPx) {
    const rot = photo.rotation || 0;
    const flipH = Boolean(photo.flipH);
    const flipV = Boolean(photo.flipV);
    const filterCss = formatFilterCss(photo.filters);
    const vignette = (photo.filters && photo.filters.vignette) || 0;
    const jpegQ = q.printQuality;
    const key = `${photo.url}|${cellW}x${cellH}|${q.dpi}|${jpegQ}|${rot}|${flipH ? 1 : 0}|${flipV ? 1 : 0}|${filterCss}|${vignette}|${radPx}|${paperBg}`;
    return {
      key,
      url: photo.url,
      cellW,
      cellH,
      quality: jpegQ,
      smoothing: q.smoothing || 'high',
      paperBg,
      radPx,
      transform: { rotation: rot, flipH, flipV, filterCss, vignette },
    };
  }

  function scheduleBackgroundTilePrewarm() {
    if (!supportsPrintWorkers() || isGeneratingPrint || state.isExporting) return;
    if (prewarmTimer) window.clearTimeout(prewarmTimer);
    prewarmTimer = window.setTimeout(() => {
      prewarmTimer = null;
      if (isGeneratingPrint || state.isExporting || workersBusy) return;
      const m = getMetrics();
      const { activePages } = getActivePrintPages(m);
      if (activePages.length === 0) return;
      const q = getQualityProfile();
      ensurePrintCellTiles(activePages, m, q, null).catch(() => {});
    }, 120);
  }

  async function ensurePrintCellTiles(activePages, m, q, onProgress) {
    // If a background pre-warm job is already running, wait briefly (capped) so we reuse its work without ever deadlocking
    if (activeTileJob) {
      try {
        await Promise.race([
          activeTileJob,
          new Promise((res) => window.setTimeout(res, 12000)),
        ]);
      } catch {}
    }

    const pxPerMm = q.dpi / 25.4;
    const cellW = Math.max(1, Math.round(m.photoW * pxPerMm));
    const cellH = Math.max(1, Math.round(m.photoH * pxPerMm));
    const radPx = state.cornerRadiusMm > 0 ? Math.round(state.cornerRadiusMm * pxPerMm) : 0;
    const paperBg = (state.paperColor || '#ffffff').toLowerCase();

    const uniqueSpecs = new Map();
    for (let a = 0; a < activePages.length; a += 1) {
      const p = activePages[a];
      const start = p * m.perPage;
      const end = Math.min(state.slots.length, start + m.perPage);
      for (let i = start; i < end; i += 1) {
        const photo = state.slots[i];
        if (!photo || !isSafeImageUrl(photo.url)) continue;
        const spec = buildCellTileSpec(photo, cellW, cellH, q, paperBg, radPx);
        if (!uniqueSpecs.has(spec.key)) uniqueSpecs.set(spec.key, spec);
      }
    }

    const resolved = new Map();
    const missing = [];
    for (const [key, spec] of uniqueSpecs.entries()) {
      const hit = printCellCache.get(key);
      if (hit && hit.blob) {
        if (!hit.blobUrl) hit.blobUrl = URL.createObjectURL(hit.blob);
        primeTileDecode(hit);
        resolved.set(key, hit);
      } else {
        missing.push(spec);
      }
    }

    if (missing.length > 0 && supportsPrintWorkers() && !workersBusy) {
      workersBusy = true;
      let finishJob;
      activeTileJob = new Promise((res) => { finishJob = res; });
      try {
        // Multi-agent pipelined pool: up to 12 worker agents x 3 concurrent jobs each (up to 36 parallel ops!)
        const workers = getOrCreatePrintWorkers(missing.length);
        const PIPELINE_DEPTH = 3;
        const JOB_TIMEOUT_MS = 8000;
        let nextIdx = 0;
        let doneCount = 0;
        let jobSeq = 0;
        const runTag = Date.now().toString(36);

        const runWorkerAgent = (worker) =>
          new Promise((resolve) => {
            const pending = new Map();
            let inFlight = 0;
            let closed = false;

            const checkDone = () => {
              if (!closed && nextIdx >= missing.length && inFlight === 0) {
                closed = true;
                resolve();
              }
            };

            const finishOne = (jobId, data) => {
              const info = pending.get(jobId);
              if (!info) return;
              pending.delete(jobId);
              if (info.timer) window.clearTimeout(info.timer);
              inFlight -= 1;

              if (data && data.ok && data.blob) {
                const entry = {
                  key: info.spec.key,
                  url: info.spec.url,
                  blob: data.blob,
                  blobUrl: URL.createObjectURL(data.blob),
                  decodedImg: null,
                  decodePromise: null,
                  bytes: null,
                  width: data.width || info.spec.cellW,
                  height: data.height || info.spec.cellH,
                };
                // Decode into Chrome's global image cache immediately in parallel with remaining workers
                primeTileDecode(entry);
                resolved.set(info.spec.key, entry);
                if (missing.length <= MAX_CELL_CACHE_ENTRIES) {
                  setCachedCellEntry(info.spec.key, entry);
                }
              }

              doneCount += 1;
              if (onProgress) onProgress(doneCount, missing.length);
              pump();
              checkDone();
            };

            const abortAllPending = () => {
              closed = true;
              for (const id of Array.from(pending.keys())) {
                finishOne(id, null);
              }
              resolve();
            };

            const pump = () => {
              while (!closed && inFlight < PIPELINE_DEPTH && nextIdx < missing.length) {
                const spec = missing[nextIdx];
                nextIdx += 1;
                jobSeq += 1;
                const jobId = `c-${runTag}-${jobSeq}`;
                inFlight += 1;
                const timer = window.setTimeout(() => finishOne(jobId, null), JOB_TIMEOUT_MS);
                pending.set(jobId, { spec, timer });
                const fileObj = blobSourceMap.get(spec.url);
                const source = fileObj ? { blob: fileObj } : { url: spec.url };
                try {
                  worker.postMessage({
                    mode: 'crop-cell',
                    jobId,
                    cellW: spec.cellW,
                    cellH: spec.cellH,
                    quality: spec.quality,
                    smoothing: spec.smoothing,
                    paperBg: spec.paperBg,
                    radPx: spec.radPx,
                    source,
                    transform: spec.transform,
                  });
                } catch {
                  finishOne(jobId, null);
                }
              }
            };

            worker.onmessage = (ev) => {
              const d = ev.data;
              if (d && d.jobId) finishOne(d.jobId, d);
            };
            worker.onerror = abortAllPending;
            worker.onmessageerror = abortAllPending;

            pump();
            checkDone();
          });

        await Promise.all(workers.map(runWorkerAgent));
        scheduleWorkerIdleCleanup();
      } catch {
        terminatePrintWorkers();
      } finally {
        workersBusy = false;
        activeTileJob = null;
        if (finishJob) finishJob();
      }
    }

    return { resolved, cellW, cellH, radPx, paperBg, tempKeys: missing.length > MAX_CELL_CACHE_ENTRIES };
  }

  function buildDirectPrintStage(stage, activePages, totalPages, m, tileResult) {
    const paperBg = state.paperColor || '#ffffff';
    const isDark = isColorDark(paperBg);
    const inkColor = isDark ? '#f1f5f9' : '#0f172a';
    const footerColor = isDark ? 'rgba(241,245,249,0.85)' : 'rgba(51,65,85,0.82)';
    const cutColor = sanitizeHexColor(state.cutMarkColor, '#0f172a');
    const showCut = Boolean(state.showCutMarks);
    const showRuler = Boolean(state.showCalibrationRuler);
    const labelText = state.sheetLabel.trim();

    const cw = m.photoW;
    const ch = m.photoH;
    const gap = m.gap;
    const rad = state.cornerRadiusMm > 0 ? state.cornerRadiusMm : 0;
    const footerReserve = showRuler ? 9 : labelText ? 6 : 0;
    const availH = Math.max(m.totalGridH, m.printableH - footerReserve);
    const offsetX = state.autoCenter
      ? state.margins.left + (m.printableW - m.totalGridW) / 2
      : state.margins.left;
    const offsetY = state.autoCenter
      ? state.margins.top + (availH - m.totalGridH) / 2
      : state.margins.top;

    // Precompute exact cell (x, y) strings once across all 100+ pages
    const xPos = new Array(m.cols);
    const yPos = new Array(m.rows);
    const xMm = new Array(m.cols);
    const yMm = new Array(m.rows);
    for (let c = 0; c < m.cols; c += 1) {
      xMm[c] = offsetX + c * (cw + gap);
      xPos[c] = `${xMm[c].toFixed(3)}mm`;
    }
    for (let r = 0; r < m.rows; r += 1) {
      yMm[r] = offsetY + r * (ch + gap);
      yPos[r] = `${yMm[r].toFixed(3)}mm`;
    }
    const cutLen = Math.min(2.2, cw * 0.14);
    const rLen = cutLen.toFixed(2);
    const clStr = cutLen.toFixed(2);

    let rulerPathD = '';
    if (showRuler) {
      const rx = (m.paperW - 50) / 2;
      const ry = m.paperH - 6.5;
      rulerPathD = `M${rx.toFixed(2)} ${ry.toFixed(2)}h50`;
      for (let mm = 0; mm <= 50; mm += 5) {
        const tx = (rx + mm).toFixed(2);
        const th = mm % 10 === 0 ? '2.4' : '1.3';
        rulerPathD += `M${tx} ${ry.toFixed(2)}v-${th}`;
      }
    }

    const viewBoxStr = `0 0 ${m.paperW} ${m.paperH}`;
    const cwCss = `${cw}mm`;
    const chCss = `${ch}mm`;
    const radCss = `${rad}mm`;
    const q = getQualityProfile();
    const tiles = tileResult ? tileResult.resolved : null;
    const tileCellW = tileResult ? tileResult.cellW : 0;
    const tileCellH = tileResult ? tileResult.cellH : 0;
    const tileRadPx = tileResult ? tileResult.radPx : 0;
    const tilePaperBg = tileResult ? tileResult.paperBg : paperBg.toLowerCase();

    stage.style.setProperty('--p-cw', cwCss);
    stage.style.setProperty('--p-ch', chCss);
    stage.style.setProperty('--p-rad', radCss);

    const frag = document.createDocumentFragment();
    let totalRendered = 0;

    for (let a = 0; a < activePages.length; a += 1) {
      const p = activePages[a];
      const start = p * m.perPage;
      const end = Math.min(state.slots.length, start + m.perPage);

      const pageEl = document.createElement('div');
      pageEl.className = 'p-page';
      pageEl.style.backgroundColor = paperBg;

      let cutPathD = '';

      for (let i = start; i < end; i += 1) {
        const photo = state.slots[i];
        if (!photo || !isSafeImageUrl(photo.url)) continue;
        const slotOffset = i - start;
        const col = slotOffset % m.cols;
        const row = (slotOffset / m.cols) | 0;

        const tileSpec = tiles ? buildCellTileSpec(photo, tileCellW, tileCellH, q, tilePaperBg, tileRadPx) : null;
        const hit = tileSpec ? tiles.get(tileSpec.key) : null;

        if (hit && hit.blobUrl) {
          // Ultra-fast bare exact-aspect-ratio <img> (no wrapper div, no object-fit, no filter, no transform!)
          const img = document.createElement('img');
          img.className = 'p-direct-img';
          img.alt = '';
          img.style.left = xPos[col];
          img.style.top = yPos[row];
          if (photo.borderStyle && photo.borderStyle !== NO_BORDER) {
            img.style.border = photo.borderStyle;
          }
          img.src = hit.blobUrl;
          pageEl.appendChild(img);
        } else {
          // Seamless raw fallback if a specific tile wasn't pre-cropped
          const cell = document.createElement('div');
          cell.className = 'p-cell';
          cell.style.left = xPos[col];
          cell.style.top = yPos[row];
          if (photo.borderStyle && photo.borderStyle !== NO_BORDER) {
            cell.style.border = photo.borderStyle;
          }
          const img = document.createElement('img');
          const rot = photo.rotation || 0;
          const rot90 = rot === 90 || rot === 270;
          img.className = rot90 ? 'p-img p-img-rot' : 'p-img';
          img.alt = '';
          const filterCss = formatFilterCss(photo.filters);
          if (filterCss) img.style.filter = filterCss;
          const transformCss = formatTransformCss(rot, photo.flipH, photo.flipV);
          if (rot90) {
            img.style.width = chCss;
            img.style.height = cwCss;
            img.style.transform = `translate(-50%, -50%) ${transformCss}`;
          } else if (transformCss !== 'none') {
            img.style.transform = transformCss;
          }
          img.src = photo.url;
          cell.appendChild(img);
          const vigVal = (photo.filters && photo.filters.vignette) || 0;
          if (vigVal > 0) {
            const vigEl = document.createElement('div');
            vigEl.className = 'p-vig';
            vigEl.style.background = `radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,${((vigVal / 100) * 0.85).toFixed(3)}) 100%)`;
            cell.appendChild(vigEl);
          }
          pageEl.appendChild(cell);
        }

        totalRendered += 1;

        if (showCut) {
          const x = xMm[col];
          const y = yMm[row];
          const x2 = x + cw;
          const y2 = y + ch;
          cutPathD +=
            `M${x.toFixed(2)} ${(y + cutLen).toFixed(2)}V${y.toFixed(2)}h${clStr}` +
            `M${(x2 - cutLen).toFixed(2)} ${y.toFixed(2)}h${clStr}v${rLen}` +
            `M${x.toFixed(2)} ${(y2 - cutLen).toFixed(2)}v${rLen}h${clStr}` +
            `M${(x2 - cutLen).toFixed(2)} ${y2.toFixed(2)}h${clStr}v-${rLen}`;
        }
      }

      if ((showCut && cutPathD) || showRuler) {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('class', 'p-overlay-svg');
        svg.setAttribute('viewBox', viewBoxStr);
        if (showCut && cutPathD) {
          const pCut = document.createElementNS(SVG_NS, 'path');
          pCut.setAttribute('d', cutPathD);
          pCut.setAttribute('fill', 'none');
          pCut.setAttribute('stroke', cutColor);
          pCut.setAttribute('stroke-width', '0.2');
          svg.appendChild(pCut);
        }
        if (showRuler) {
          const pRul = document.createElementNS(SVG_NS, 'path');
          pRul.setAttribute('d', rulerPathD);
          pRul.setAttribute('fill', 'none');
          pRul.setAttribute('stroke', inkColor);
          pRul.setAttribute('stroke-width', '0.25');
          svg.appendChild(pRul);
        }
        pageEl.appendChild(svg);
      }

      if (showRuler) {
        const rLbl = document.createElement('div');
        rLbl.className = 'p-ruler-label';
        rLbl.style.color = inkColor;
        rLbl.textContent = '50 mm Print Scale Check';
        pageEl.appendChild(rLbl);
      }

      if (labelText) {
        const fLbl = document.createElement('div');
        fLbl.className = 'p-footer';
        fLbl.style.color = footerColor;
        fLbl.textContent = totalPages > 1 ? `${labelText}  •  Page ${p + 1}/${totalPages}` : labelText;
        pageEl.appendChild(fLbl);
      }

      frag.appendChild(pageEl);
    }

    stage.textContent = '';
    stage.appendChild(frag);
    return totalRendered;
  }

  function hydrateAllPagesForPrint() {
    window.__photosheetPrinting = true;
    preparePrintStyles();
    if (document.body.classList.contains('printing-raster')) return;
    const stage = dom['print-raster-stage'] || document.getElementById('print-raster-stage');
    if (stage) {
      const m = getMetrics();
      const { totalPages, activePages } = getActivePrintPages(m);
      if (activePages.length > 0) {
        const q = getQualityProfile();
        const pxPerMm = q.dpi / 25.4;
        const cachedTileResult = printCellCache.size > 0
          ? {
              resolved: printCellCache,
              cellW: Math.max(1, Math.round(m.photoW * pxPerMm)),
              cellH: Math.max(1, Math.round(m.photoH * pxPerMm)),
              radPx: state.cornerRadiusMm > 0 ? Math.round(state.cornerRadiusMm * pxPerMm) : 0,
              paperBg: (state.paperColor || '#ffffff').toLowerCase(),
            }
          : null;
        buildDirectPrintStage(stage, activePages, totalPages, m, cachedTileResult);
        document.body.classList.add('printing-raster');
        return;
      }
    }
    if (isPrintingAll) return;
    isPrintingAll = true;
    if (pageObserver) {
      pageObserver.disconnect();
      pageObserver = null;
    }
    if (currentRenderCtx && dom['pages-scaler']) {
      const sheets = dom['pages-scaler'].querySelectorAll('.paper-sheet');
      for (let i = 0; i < sheets.length; i += 1) {
        if (sheets[i].dataset.hydrated === '0') {
          hydratePage(sheets[i], i, currentRenderCtx, true);
        }
      }
    }
  }

  async function triggerFastPrint() {
    if (isGeneratingPrint) return;

    const m = getMetrics();
    const { totalPages, activePages } = getActivePrintPages(m);

    // Empty sheet prints instantly with normal DOM
    if (activePages.length === 0) {
      window.__photosheetPrinting = true;
      preparePrintStyles();
      window.requestAnimationFrame(() => window.print());
      return;
    }

    const stage = dom['print-raster-stage'] || document.getElementById('print-raster-stage');
    if (!stage) {
      window.__photosheetPrinting = true;
      hydrateAllPagesForPrint();
      window.requestAnimationFrame(() => window.print());
      return;
    }

    isGeneratingPrint = true;
    setPrintButtonsBusy(true, 'Preparing…');
    if (prewarmTimer) {
      window.clearTimeout(prewarmTimer);
      prewarmTimer = null;
    }
    window.__photosheetPrinting = true;
    cleanupPrintRasterStage();
    window.__photosheetPrinting = true;
    preparePrintStyles();

    const q = getQualityProfile();
    let lastProgressTs = 0;
    const onProgress = (done, total) => {
      if (done >= total) return;
      const now = performance.now();
      if (now - lastProgressTs >= 80 || done === 1) {
        lastProgressTs = now;
        setPrintButtonsBusy(true, `${done}/${total}…`);
      }
    };

    try {
      // Multi-agent parallel exact-cell crop & pre-decode:
      // all unique photos processed concurrently across up to 12 pipelined worker agents.
      const tileResult = await ensurePrintCellTiles(activePages, m, q, onProgress);

      // Guarantee EVERY unique tile image is decoded in Chrome's image cache BEFORE window.print()
      // (with built-in 1.8s safety timeout so Print can NEVER hang or show blank pages!).
      if (tileResult && tileResult.resolved.size > 0) {
        const decodeWait = [];
        for (const entry of tileResult.resolved.values()) {
          if (entry && entry.blobUrl) {
            decodeWait.push(primeTileDecode(entry));
          }
        }
        if (decodeWait.length > 0) {
          await Promise.race([
            Promise.all(decodeWait),
            new Promise((res) => window.setTimeout(res, 2500)),
          ]);
        }
      }

      const count = buildDirectPrintStage(stage, activePages, totalPages, m, tileResult);
      if (tileResult && tileResult.tempKeys) {
        for (const [k, v] of tileResult.resolved.entries()) {
          if (!printCellCache.has(k) && v.blobUrl) {
            printRasterUrls.push(v.blobUrl);
          }
        }
      }
      if (count === 0) {
        cleanupPrintRasterStage();
        window.requestAnimationFrame(() => window.print());
        return;
      }

      // Ensure any fallback raw <img> elements are decoded too (timeout-protected)
      const fallbackImgs = stage.querySelectorAll('img.p-img');
      if (fallbackImgs.length > 0) {
        const seenSrc = new Set();
        const rawWaits = [];
        for (let i = 0; i < fallbackImgs.length; i += 1) {
          const el = fallbackImgs[i];
          if (!el.src || seenSrc.has(el.src)) continue;
          seenSrc.add(el.src);
          if (el.complete && el.naturalWidth > 0) continue;
          rawWaits.push(
            typeof el.decode === 'function'
              ? el.decode().catch(() => {})
              : new Promise((res) => { el.onload = res; el.onerror = res; })
          );
        }
        if (rawWaits.length > 0) {
          await Promise.race([
            Promise.all(rawWaits),
            new Promise((res) => window.setTimeout(res, 2000)),
          ]);
        }
      }

      document.body.classList.add('printing-raster');
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          window.print();
        });
      });
    } catch {
      cleanupPrintRasterStage();
      hydrateAllPagesForPrint();
      window.requestAnimationFrame(() => window.print());
    } finally {
      setPrintButtonsBusy(false);
      isGeneratingPrint = false;
    }
  }

  function restoreAfterPrint() {
    isPrintingAll = false;
    isGeneratingPrint = false;
    scheduleWorkerIdleCleanup();
    setPrintButtonsBusy(false);
    cleanupPrintRasterStage();
    document.getElementById('print-box-borders')?.remove();
    if (currentRenderCtx && currentRenderCtx.totalPages > VIRTUAL_MIN_PAGES) {
      setupPageObserver();
      syncVisiblePages();
    } else if (dom['pages-scaler']) {
      const sheets = dom['pages-scaler'].querySelectorAll('.paper-sheet');
      for (let i = 0; i < sheets.length; i += 1) {
        if (sheets[i].dataset.hydrated === 'print') {
          sheets[i].dataset.hydrated = '0';
          hydratePage(sheets[i], i, currentRenderCtx, false);
        }
      }
    }
  }

  function setupPageObserver() {
    if (pageObserver) {
      pageObserver.disconnect();
      pageObserver = null;
    }
    const vp = dom['canvas-viewport'];
    const scaler = dom['pages-scaler'];
    if (!vp || !scaler || !window.IntersectionObserver || !currentRenderCtx) return;
    pageObserver = new IntersectionObserver(
      (entries) => {
        if (!currentRenderCtx || isPrintingAll) return;
        for (let i = 0; i < entries.length; i += 1) {
          const en = entries[i];
          const sheet = en.target;
          const p = parseInt(sheet.dataset.pageIndex, 10);
          if (en.isIntersecting) {
            hydratePage(sheet, p, currentRenderCtx);
          }
        }
      },
      { root: vp, rootMargin: '1200px 0px', threshold: 0 }
    );
    const sheets = scaler.querySelectorAll('.paper-sheet');
    for (let i = 0; i < sheets.length; i += 1) {
      pageObserver.observe(sheets[i]);
    }
  }

  function updateSelectionUiOnly(slotIndex) {
    const metrics = getMetrics();
    const totalPages = Math.max(1, Math.ceil(state.slots.length / metrics.perPage));
    if (dom['selected-count-badge']) dom['selected-count-badge'].textContent = state.selectedIds.size > 0 ? `${state.selectedIds.size} selected` : '';
    if (dom['selection-dock']) {
      dom['selection-dock'].classList.toggle('hidden', !(state.selectedIds.size > 0 && state.showPaper));
      if (dom['dock-count']) dom['dock-count'].textContent = `${state.selectedIds.size} selected`;
    }
    const photo = slotIndex < state.slots.length ? state.slots[slotIndex] : null;
    if (!photo) return;
    const p = Math.floor(slotIndex / metrics.perPage);
    const idxInPage = (slotIndex % metrics.perPage) + 1;
    const box = document.getElementById(`box-${p}-${idxInPage}`);
    if (box && p < totalPages) {
      const isSelected = state.selectedIds.has(photo.id);
      box.classList.toggle('selected', isSelected);
      const borderToShow =
        isSelected && state.selectionMode && state.showBorderOnSelect && state.userBorderStyle !== NO_BORDER
          ? state.userBorderStyle
          : photo.borderStyle || NO_BORDER;
      box.style.border = borderToShow === NO_BORDER ? '' : borderToShow;
    }
  }

  function renderSheets() {
    const metrics = getMetrics();
    let totalPhotos = 0;
    const totalPages = Math.max(1, Math.ceil(state.slots.length / metrics.perPage));
    const pageHasAny = new Array(totalPages).fill(false);

    for (let i = 0; i < state.slots.length; i += 1) {
      if (state.slots[i]) {
        totalPhotos += 1;
        pageHasAny[Math.floor(i / metrics.perPage)] = true;
      }
    }

    const paperMeta = PAPER_SIZES[state.paperSize];
    const photoLabel = state.photoSize === 'custom' ? `${metrics.photoW}×${metrics.photoH} mm` : PHOTO_SIZES[state.photoSize].short;
    const showDpi = Boolean(window.AppSettings.get('showDpiWarnings'));

    if (dom['status-strip']) {
      const strip = dom['status-strip'];
      strip.textContent = '';
      const sPaper = document.createElement('strong');
      sPaper.textContent = paperMeta.short;
      const sPhoto = document.createElement('span');
      sPhoto.textContent = photoLabel;
      const sGrid = document.createElement('span');
      sGrid.textContent = `${metrics.cols}×${metrics.rows} (${metrics.perPage}/sheet)`;
      const sCount = document.createElement('strong');
      sCount.textContent = `${totalPhotos.toLocaleString()} photo${totalPhotos === 1 ? '' : 's'}`;
      const sPages = document.createElement('span');
      sPages.textContent = `${totalPages.toLocaleString()} page${totalPages === 1 ? '' : 's'}`;
      strip.appendChild(sPaper);
      appendSep(strip);
      strip.appendChild(sPhoto);
      appendSep(strip);
      strip.appendChild(sGrid);
      appendSep(strip);
      strip.appendChild(sCount);
      appendSep(strip);
      strip.appendChild(sPages);
    }
    if (dom['printable-readout']) dom['printable-readout'].textContent = `${Math.round(metrics.printableW)}×${Math.round(metrics.printableH)} mm`;
    if (dom['hidden-summary']) dom['hidden-summary'].textContent = `${totalPhotos.toLocaleString()} photo${totalPhotos === 1 ? '' : 's'} across ${totalPages.toLocaleString()} sheet${totalPages === 1 ? '' : 's'} ready to print.`;
    if (dom['selected-count-badge']) dom['selected-count-badge'].textContent = state.selectedIds.size > 0 ? `${state.selectedIds.size} selected` : '';

    if (dom['selection-dock']) {
      dom['selection-dock'].classList.toggle('hidden', !(state.selectedIds.size > 0 && state.showPaper));
      if (dom['dock-count']) dom['dock-count'].textContent = `${state.selectedIds.size} selected`;
    }

    if (dom['clear-all-btn']) dom['clear-all-btn'].disabled = totalPhotos === 0;
    if (dom['quick-fill-btn']) dom['quick-fill-btn'].disabled = totalPhotos === 0;
    if (dom['export-pdf-btn']) dom['export-pdf-btn'].disabled = totalPhotos === 0 || state.isExporting;
    if (dom['export-jpg-btn']) dom['export-jpg-btn'].disabled = totalPhotos === 0 || state.isExporting;
    if (dom['export-png-btn']) dom['export-png-btn'].disabled = totalPhotos === 0 || state.isExporting;

    const scaler = dom['pages-scaler'];
    if (!scaler) return;

    currentRenderCtx = { metrics, totalPages, showDpi, pageHasAny };
    const isDarkPaper = isColorDark(state.paperColor);
    const paperClass = isDarkPaper ? 'paper-sheet dark-paper' : 'paper-sheet';
    const paddingCss = `${state.margins.top}mm ${state.margins.right}mm ${state.margins.bottom}mm ${state.margins.left}mm`;
    const paperW = `${metrics.paperW}mm`;
    const paperH = `${metrics.paperH}mm`;
    const paperBg = state.paperColor || '#ffffff';

    const frag = document.createDocumentFragment();

    for (let p = 0; p < totalPages; p += 1) {
      const block = document.createElement('div');
      block.className = 'sheet-block';

      const caption = document.createElement('div');
      caption.className = 'sheet-caption';
      const capLeft = document.createElement('span');
      capLeft.textContent = `Page ${p + 1}/${totalPages} · ${paperMeta.short} (${metrics.paperW}×${metrics.paperH} mm) · ${metrics.cols}×${metrics.rows}`;
      caption.appendChild(capLeft);

      if (pageHasAny[p]) {
        const capActions = document.createElement('div');
        capActions.className = 'sheet-caption-actions';

        const mkBtn = (text, title, action, extraClass) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = extraClass ? `mini-action-btn ${extraClass}` : 'mini-action-btn';
          b.textContent = text;
          b.title = title;
          b.dataset.pageAction = action;
          b.dataset.pageIndex = String(p);
          return b;
        };

        capActions.appendChild(mkBtn('Duplicate', 'Duplicate this sheet', 'dup'));
        capActions.appendChild(mkBtn('JPG', 'Export this sheet as 300 DPI JPG', 'jpg'));
        capActions.appendChild(mkBtn('PNG', 'Export this sheet as 300 DPI PNG', 'png'));
        if (totalPages > 1) {
          capActions.appendChild(mkBtn('Delete', 'Remove this sheet', 'del', 'danger'));
        }
        caption.appendChild(capActions);
      }
      block.appendChild(caption);

      const sheet = document.createElement('div');
      sheet.id = `page-${p}`;
      sheet.className = paperClass;
      sheet.dataset.pageIndex = String(p);
      sheet.dataset.hydrated = '0';
      sheet.style.width = paperW;
      sheet.style.height = paperH;
      sheet.style.maxHeight = paperH;
      sheet.style.overflow = 'hidden';
      sheet.style.backgroundColor = paperBg;
      sheet.style.padding = paddingCss;
      if (state.autoCenter) {
        sheet.style.display = 'flex';
        sheet.style.alignItems = 'center';
        sheet.style.justifyContent = 'center';
      }

      block.appendChild(sheet);
      frag.appendChild(block);
    }

    scaler.textContent = '';
    scaler.style.setProperty('--print-paper-w', paperW);
    scaler.style.setProperty('--print-paper-h', paperH);
    scaler.appendChild(frag);
    applyZoomTransform();

    if (totalPages <= VIRTUAL_MIN_PAGES) {
      const sheets = scaler.querySelectorAll('.paper-sheet');
      for (let p = 0; p < sheets.length; p += 1) {
        hydratePage(sheets[p], p, currentRenderCtx);
      }
      if (pageObserver) {
        pageObserver.disconnect();
        pageObserver = null;
      }
    } else {
      // Immediately hydrate the first 3 pages synchronously so photos appear instantly!
      const sheets = scaler.querySelectorAll('.paper-sheet');
      const eagerCount = Math.min(3, sheets.length);
      for (let p = 0; p < eagerCount; p += 1) {
        hydratePage(sheets[p], p, currentRenderCtx);
      }
      setupPageObserver();
      window.requestAnimationFrame(syncVisiblePages);
    }

    updateHistoryButtons();
  }

  function bindSheetDelegation() {
    const scaler = dom['pages-scaler'];
    if (!scaler) return;

    scaler.addEventListener('click', (e) => {
      const emptyBtn = e.target.closest('[data-action="empty-upload"]');
      if (emptyBtn) {
        dom['multi-file-input'].click();
        return;
      }
      const actionBtn = e.target.closest('[data-page-action]');
      if (actionBtn) {
        const p = parseInt(actionBtn.dataset.pageIndex, 10);
        const act = actionBtn.dataset.pageAction;
        if (act === 'dup') duplicatePage(p);
        else if (act === 'jpg') exportSheetByIndex(p, 'jpeg');
        else if (act === 'png') exportSheetByIndex(p, 'png');
        else if (act === 'del') deletePage(p);
        return;
      }
      const box = e.target.closest('.box');
      if (box && box.dataset.slotIndex !== undefined) {
        handleBoxClick(parseInt(box.dataset.slotIndex, 10));
      }
    });

    scaler.addEventListener('dblclick', (e) => {
      const box = e.target.closest('.box');
      if (box && box.dataset.slotIndex !== undefined) {
        e.stopPropagation();
        handleBoxDoubleClick(parseInt(box.dataset.slotIndex, 10));
      }
    });

    scaler.addEventListener('dragstart', (e) => {
      const box = e.target.closest('.box.has-photo');
      if (!box || box.dataset.slotIndex === undefined) return;
      state.dragFromSlot = parseInt(box.dataset.slotIndex, 10);
    });

    scaler.addEventListener('dragend', () => {
      state.dragFromSlot = null;
      scaler.querySelectorAll('.box.drag-target').forEach((el) => el.classList.remove('drag-target'));
    });

    scaler.addEventListener('dragover', (e) => {
      if (state.dragFromSlot === null) return;
      const box = e.target.closest('.box');
      if (!box || box.dataset.slotIndex === undefined) return;
      const idx = parseInt(box.dataset.slotIndex, 10);
      if (idx !== state.dragFromSlot) {
        e.preventDefault();
        box.classList.add('drag-target');
      }
    });

    scaler.addEventListener('dragleave', (e) => {
      const box = e.target.closest('.box');
      if (box) box.classList.remove('drag-target');
    });

    scaler.addEventListener('drop', (e) => {
      if (state.dragFromSlot === null) return;
      const box = e.target.closest('.box');
      if (!box || box.dataset.slotIndex === undefined) return;
      const to = parseInt(box.dataset.slotIndex, 10);
      if (to !== state.dragFromSlot) {
        e.preventDefault();
        e.stopPropagation();
        const from = state.dragFromSlot;
        state.dragFromSlot = null;
        box.classList.remove('drag-target');
        swapSlots(from, to);
      }
    });

    if (dom['canvas-viewport']) {
      dom['canvas-viewport'].addEventListener(
        'scroll',
        () => {
          if (!currentRenderCtx || currentRenderCtx.totalPages <= VIRTUAL_MIN_PAGES) return;
          if (scrollPruneTimer) return;
          scrollPruneTimer = window.setTimeout(() => {
            scrollPruneTimer = null;
            syncVisiblePages();
          }, 80);
        },
        { passive: true }
      );
    }
  }

  function handleBoxClick(slotIndex) {
    const photo = slotIndex < state.slots.length ? state.slots[slotIndex] : null;
    if (!photo) {
      if (!state.selectionMode) dom['single-file-input'].click();
      return;
    }
    if (state.selectionMode) {
      if (state.selectedIds.has(photo.id)) state.selectedIds.delete(photo.id);
      else state.selectedIds.add(photo.id);
      updateSelectionUiOnly(slotIndex);
    } else {
      const m = getMetrics();
      window.PhotoEditor.open(slotIndex, photo, m.photoW, m.photoH);
    }
  }

  function handleBoxDoubleClick(slotIndex) {
    const photo = slotIndex < state.slots.length ? state.slots[slotIndex] : null;
    if (!photo) return;
    const m = getMetrics();
    window.PhotoEditor.open(slotIndex, photo, m.photoW, m.photoH);
  }

  function swapSlots(fromIdx, toIdx) {
    mutateSlots((next) => {
      while (next.length <= Math.max(fromIdx, toIdx)) next.push(null);
      const tmp = next[fromIdx];
      next[fromIdx] = next[toIdx];
      next[toIdx] = tmp;
      return next;
    });
  }

  function processFilesSerially(fileList) {
    const raw = fileList || [];
    const files = [];
    for (let i = 0; i < raw.length; i += 1) {
      if (isImageFile(raw[i])) files.push(raw[i]);
    }
    if (files.length === 0) return;
    const copies = Math.max(1, parseInt(state.duplicateCount, 10) || 1);
    const borderForNew = state.userBorderStyle || NO_BORDER;
    const baseFilters = cloneFilters(DEFAULT_FILTERS);
    const added = new Array(files.length * copies);
    const nowTag = Date.now().toString(36);
    let cursor = 0;
    for (let f = 0; f < files.length; f += 1) {
      const file = files[f];
      const url = URL.createObjectURL(file);
      state.allocatedUrls.add(url);
      blobSourceMap.set(url, file);
      const name = file.name || 'Captured photo';
      for (let i = 0; i < copies; i += 1) {
        state.idSeq += 1;
        added[cursor] = {
          id: `ph-${nowTag}-${state.idSeq}`,
          url,
          sourceName: name,
          filters: baseFilters,
          rotation: 0,
          flipH: false,
          flipV: false,
          borderStyle: borderForNew,
        };
        cursor += 1;
      }
    }
    mutateSlots((prev) => prev.concat(added));
    if (!state.showPaper) setPaperVisible(true);
    scheduleBackgroundTilePrewarm();
    showToast(`Added ${files.length.toLocaleString()} photo${files.length === 1 ? '' : 's'} (${added.length.toLocaleString()} copies).`, 'success');
  }

  // Webcam Capture Modal
  async function openCamera() {
    dom['camera-modal'].classList.remove('hidden');
    dom['camera-error'].classList.add('hidden');
    dom['camera-capture-btn'].disabled = true;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      dom['camera-error'].textContent = 'Camera access is not supported in this browser.';
      dom['camera-error'].classList.remove('hidden');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      state.camStream = stream;
      dom['camera-video'].srcObject = stream;
      dom['camera-video'].style.transform = state.camMirrored ? 'scaleX(-1)' : 'none';
      dom['camera-capture-btn'].disabled = false;
    } catch {
      dom['camera-error'].textContent = 'Camera permission denied or no camera detected.';
      dom['camera-error'].classList.remove('hidden');
    }
  }

  function closeCamera() {
    if (state.camStream) {
      state.camStream.getTracks().forEach((t) => t.stop());
      state.camStream = null;
    }
    if (dom['camera-video']) dom['camera-video'].srcObject = null;
    dom['camera-modal'].classList.add('hidden');
  }

  function captureWebcamPhoto() {
    const video = dom['camera-video'];
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (state.camMirrored) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        canvas.width = 0;
        canvas.height = 0;
        if (!blob) return;
        const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        closeCamera();
        processFilesSerially([file]);
      },
      'image/jpeg',
      0.98
    );
  }

  function applyBorders() {
    state.userBorderStyle = computeBorderStyle();
    document.body.style.setProperty('--print-border-style', state.userBorderStyle);
    const hasAny = state.slots.some((s) => s !== null);
    if (state.applyToAll) {
      if (!hasAny) { showToast('No photo uploaded yet. Border preference saved.', 'info'); return; }
      mutateSlots((prev) => prev.map((it) => (it ? Object.assign({}, it, { borderStyle: state.userBorderStyle }) : null)));
      showToast(state.userBorderStyle === NO_BORDER ? 'Borders cleared from all photos.' : `Applied ${state.borderWidth}pt border to all photos.`, 'success');
      return;
    }
    if (state.selectedIds.size === 0) { showToast('No photo selected. Border preference saved for future uploads.', 'info'); return; }
    mutateSlots((prev) => prev.map((it) => (it && state.selectedIds.has(it.id) ? Object.assign({}, it, { borderStyle: state.userBorderStyle }) : it)));
    showToast(state.userBorderStyle === NO_BORDER ? `Cleared border from ${state.selectedIds.size} photo(s).` : `Applied ${state.borderWidth}pt border to ${state.selectedIds.size} photo(s).`, 'success');
  }

  function rotateSelected() {
    if (state.selectedIds.size === 0) return;
    mutateSlots((prev) => prev.map((it) => (it && state.selectedIds.has(it.id) ? Object.assign({}, it, { rotation: ((it.rotation || 0) + 90) % 360 }) : it)));
    showToast(`Rotated ${state.selectedIds.size} photo(s).`, 'success');
  }

  function duplicateSelected() {
    if (state.selectedIds.size === 0) return;
    const copies = [];
    state.slots.forEach((it) => {
      if (it && state.selectedIds.has(it.id)) copies.push(Object.assign({}, it, { id: nextId(), filters: cloneFilters(it.filters) }));
    });
    if (copies.length > 0) {
      mutateSlots((prev) => prev.concat(copies));
      showToast(`Duplicated ${copies.length} photo(s).`, 'success');
    }
  }

  function deleteSelected() {
    if (state.selectedIds.size === 0) return;
    const toDelete = new Set(state.selectedIds);
    const count = toDelete.size;
    state.selectedIds.clear();
    mutateSlots((prev) => prev.map((it) => (it && toDelete.has(it.id) ? null : it)), { gc: true });
    showToast(`Deleted ${count} photo(s).`, 'info');
  }

  function fillRemainingSheet() {
    const valid = state.slots.filter((s) => s !== null);
    if (valid.length === 0) return;
    const source = valid.find((p) => state.selectedIds.has(p.id)) || valid[valid.length - 1];
    const m = getMetrics();
    const totalPages = Math.max(1, Math.ceil(state.slots.length / m.perPage));
    const targetLen = totalPages * m.perPage;
    let added = 0;
    mutateSlots((next) => {
      while (next.length < targetLen) next.push(null);
      for (let i = 0; i < targetLen; i += 1) {
        if (next[i] === null) {
          next[i] = Object.assign({}, source, { id: nextId(), filters: cloneFilters(source.filters) });
          added += 1;
        }
      }
      return added > 0 ? next : null;
    });
    showToast(added > 0 ? `Auto-filled ${added} empty slot(s)!` : 'Sheet is already full.', 'success');
  }

  function isColorDark(hex) {
    if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return false;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return 0.299 * r + 0.587 * g + 0.114 * b < 140;
  }

  function applyPaperColor(color, persist) {
    const clean = /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : '#ffffff';
    state.paperColor = clean;
    if (dom['paper-color-picker']) dom['paper-color-picker'].value = clean;
    if (dom['paper-color-hex']) dom['paper-color-hex'].textContent = clean.toUpperCase();
    document.querySelectorAll('.paper-swatch').forEach((sw) => {
      sw.classList.toggle('active', sw.getAttribute('data-paper-color')?.toLowerCase() === clean);
    });
    if (persist) window.AppSettings.update({ paperColor: clean });
    renderSheets();
  }

  function setPaperVisible(visible) {
    state.showPaper = visible;
    const vp = dom['canvas-viewport'];
    if (vp) {
      if (!visible) {
        vp.scrollTop = 0;
        vp.scrollLeft = 0;
        vp.style.touchAction = 'none';
        vp.style.cursor = 'grab';
      } else {
        vp.style.touchAction = 'auto';
        vp.style.cursor = 'default';
      }
      vp.style.overflow = visible ? 'auto' : 'hidden';
    }
    dom['pages-scaler'].parentElement.classList.toggle('hidden', !visible);
    dom['paper-hidden-card'].classList.toggle('hidden', visible);
    const paperZoomDock = dom['zoom-fit-btn'] && dom['zoom-fit-btn'].closest('.dock-wrap');
    if (paperZoomDock) paperZoomDock.classList.toggle('hidden', !visible);
    dom['togglePaperBtn'].textContent = visible ? 'Hide Screen Paper' : 'Show Screen Paper';
    if (dom['top-paper-label']) dom['top-paper-label'].textContent = visible ? 'Hide Paper' : 'Show Paper';
    if (dom['top-toggle-paper-btn']) dom['top-toggle-paper-btn'].setAttribute('aria-pressed', String(!visible));
    if (window.SolarSystem) {
      window.SolarSystem.setMode(!visible);
      window.SolarSystem.start();
    }
    renderSheets();
    if (visible) updateFitScale();
  }

  function setSidebarOpen(open) {
    state.sidebarOpen = open;
    const isDesktop = window.innerWidth > 1024;
    dom['sidebar'].classList.toggle('collapsed', !open);
    dom['sidebar-open-fab'].classList.toggle('hidden', open);
    dom['sidebar-backdrop'].classList.toggle('open', open && !isDesktop);
    const pad = open && isDesktop ? '356px' : '0px';
    document.querySelectorAll('.dock-wrap').forEach((el) => { el.style.paddingRight = pad; });
    window.setTimeout(() => {
      updateFitScale();
      if (!state.showPaper && window.SolarSystem) window.SolarSystem.resize();
    }, 280);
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

  function drawSheetToCanvas(p, totalPages, m, cache, dpiOverride) {
    const items = state.slots.slice(p * m.perPage, (p + 1) * m.perPage);
    if (!items.some(Boolean)) return null;

    const targetDpi = dpiOverride || PRINT_DPI;
    const pxPerMm = targetDpi / 25.4;
    const ptToPx = targetDpi / 72;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(m.paperW * pxPerMm);
    canvas.height = Math.round(m.paperH * pxPerMm);
    const ctx = canvas.getContext('2d', { alpha: false });
    const paperBg = state.paperColor || '#ffffff';
    const exportInk = isColorDark(paperBg) ? '#f1f5f9' : '#0f172a';
    ctx.fillStyle = paperBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cellW = m.photoW * pxPerMm;
    const cellH = m.photoH * pxPerMm;
    const gapPx = m.gap * pxPerMm;
    const radPx = state.cornerRadiusMm * pxPerMm;
    const footerReserve = state.showCalibrationRuler ? 9 : state.sheetLabel && state.sheetLabel.trim() ? 6 : 0;
    const availH = Math.max(m.totalGridH, m.printableH - footerReserve);

    const offsetX = state.autoCenter ? (state.margins.left + (m.printableW - m.totalGridW) / 2) * pxPerMm : state.margins.left * pxPerMm;
    const offsetY = state.autoCenter ? (state.margins.top + (availH - m.totalGridH) / 2) * pxPerMm : state.margins.top * pxPerMm;

    const stampW = Math.max(1, Math.round(cellW));
    const stampH = Math.max(1, Math.round(cellH));
    const sigCounts = new Map();
    const itemSigs = new Array(items.length);
    const filterCache = new Array(items.length);
    for (let i = 0; i < m.perPage; i += 1) {
      const ph = items[i];
      if (!ph) continue;
      const fs = formatFilterCss(ph.filters);
      filterCache[i] = fs;
      const vig = (ph.filters && ph.filters.vignette) || 0;
      const sig = `${ph.url}|${fs}|${vig}|${ph.rotation || 0}|${ph.flipH ? 1 : 0}|${ph.flipV ? 1 : 0}`;
      itemSigs[i] = sig;
      sigCounts.set(sig, (sigCounts.get(sig) || 0) + 1);
    }

    const stamps = new Map();
    const cutLines = state.showCutMarks ? [] : null;
    const cutLen = Math.min(2.2 * pxPerMm, cellW * 0.14);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = getQualityProfile().smoothing || 'high';

    for (let i = 0; i < m.perPage; i += 1) {
      const photo = items[i];
      if (!photo) continue;
      const entry = cache.get(photo.url);
      if (!entry) continue;
      const src = entry.drawable || entry;
      const dims = entry.w && entry.h ? entry : getDrawableDimensions(src);
      if (!dims.w || !dims.h) continue;

      const col = i % m.cols;
      const row = Math.floor(i / m.cols);
      const x = offsetX + col * (cellW + gapPx);
      const y = offsetY + row * (cellH + gapPx);
      const filterStr = filterCache[i];
      const vigExp = (photo.filters && photo.filters.vignette) || 0;
      const sig = itemSigs[i];
      const isSimple = !photo.rotation && !photo.flipH && !photo.flipV && !filterStr && vigExp <= 0 && radPx <= 0;

      if (sigCounts.get(sig) > 1 && radPx <= 0) {
        let stamp = stamps.get(sig);
        if (!stamp) {
          stamp = document.createElement('canvas');
          stamp.width = stampW;
          stamp.height = stampH;
          const sctx = stamp.getContext('2d', { alpha: false });
          sctx.fillStyle = paperBg;
          sctx.fillRect(0, 0, stampW, stampH);
          sctx.imageSmoothingEnabled = true;
          sctx.imageSmoothingQuality = 'high';
          if (!photo.rotation && !photo.flipH && !photo.flipV && !filterStr) {
            const crop = computeCoverCrop(dims.w, dims.h, stampW, stampH);
            sctx.drawImage(src, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, stampW, stampH);
          } else {
            sctx.save();
            if (filterStr) sctx.filter = filterStr;
            sctx.translate(stampW / 2, stampH / 2);
            if (photo.rotation) sctx.rotate((photo.rotation * Math.PI) / 180);
            if (photo.flipH || photo.flipV) sctx.scale(photo.flipH ? -1 : 1, photo.flipV ? -1 : 1);
            const rot90 = photo.rotation === 90 || photo.rotation === 270;
            const tw = rot90 ? stampH : stampW;
            const th = rot90 ? stampW : stampH;
            const ia = dims.w / Math.max(1, dims.h);
            const ba = tw / Math.max(1, th);
            const dw = ia > ba ? th * ia : tw;
            const dh = ia > ba ? th : tw / ia;
            sctx.drawImage(src, -dw / 2, -dh / 2, dw, dh);
            sctx.restore();
          }
          if (vigExp > 0) {
            const rad = Math.hypot(stampW, stampH) * 0.56;
            const vg = sctx.createRadialGradient(stampW / 2, stampH / 2, rad * 0.36, stampW / 2, stampH / 2, rad);
            vg.addColorStop(0, 'rgba(0,0,0,0)');
            vg.addColorStop(1, `rgba(0,0,0,${((vigExp / 100) * 0.85).toFixed(3)})`);
            sctx.fillStyle = vg;
            sctx.fillRect(0, 0, stampW, stampH);
          }
          stamps.set(sig, stamp);
        }
        ctx.drawImage(stamp, x, y, cellW, cellH);
      } else if (isSimple) {
        const crop = computeCoverCrop(dims.w, dims.h, cellW, cellH);
        ctx.drawImage(src, crop.sx, crop.sy, crop.sw, crop.sh, x, y, cellW, cellH);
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
        if (filterStr) ctx.filter = filterStr;
        ctx.translate(x + cellW / 2, y + cellH / 2);
        if (photo.rotation) ctx.rotate((photo.rotation * Math.PI) / 180);
        if (photo.flipH || photo.flipV) ctx.scale(photo.flipH ? -1 : 1, photo.flipV ? -1 : 1);

        const rot90 = photo.rotation === 90 || photo.rotation === 270;
        const tw = rot90 ? cellH : cellW;
        const th = rot90 ? cellW : cellH;
        const ia = dims.w / Math.max(1, dims.h);
        const ba = tw / Math.max(1, th);
        const dw = ia > ba ? th * ia : tw;
        const dh = ia > ba ? th : tw / ia;

        ctx.drawImage(src, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();

        if (vigExp > 0) {
          ctx.save();
          if (radPx > 0) {
            drawRoundedRect(ctx, x, y, cellW, cellH, radPx);
            ctx.clip();
          }
          const rad = Math.hypot(cellW, cellH) * 0.56;
          const vg = ctx.createRadialGradient(x + cellW / 2, y + cellH / 2, rad * 0.36, x + cellW / 2, y + cellH / 2, rad);
          vg.addColorStop(0, 'rgba(0,0,0,0)');
          vg.addColorStop(1, `rgba(0,0,0,${((vigExp / 100) * 0.85).toFixed(3)})`);
          ctx.fillStyle = vg;
          ctx.fillRect(x, y, cellW, cellH);
          ctx.restore();
        }
      }

      const b = parseBorderStyle(photo.borderStyle);
      if (b.widthPt > 0) {
        const lw = b.widthPt * ptToPx;
        if (radPx <= 0 && b.line === 'solid') {
          ctx.strokeStyle = b.color;
          ctx.lineWidth = lw;
          ctx.strokeRect(x + lw / 2, y + lw / 2, cellW - lw, cellH - lw);
        } else {
          ctx.save();
          drawRoundedRect(ctx, x + lw / 2, y + lw / 2, cellW - lw, cellH - lw, radPx);
          ctx.strokeStyle = b.color;
          ctx.lineWidth = lw;
          if (b.line === 'dashed') ctx.setLineDash([lw * 4, lw * 2.5]);
          else if (b.line === 'dotted') ctx.setLineDash([lw, lw * 1.8]);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (cutLines) cutLines.push(x, y, cellW, cellH);
    }

    stamps.forEach((sc) => { sc.width = 0; sc.height = 0; });
    stamps.clear();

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
      ctx.strokeStyle = sanitizeHexColor(state.cutMarkColor, '#0f172a');
      ctx.lineWidth = Math.max(1, 0.18 * pxPerMm);
      ctx.stroke();
    }

    if (state.showCalibrationRuler) {
      const rw = 50 * pxPerMm;
      const rx = (canvas.width - rw) / 2;
      const ry = canvas.height - 6.5 * pxPerMm;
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
      ctx.fillText('50 mm Print Scale Check', canvas.width / 2, ry + 2.8 * pxPerMm);
    }

    if (state.sheetLabel.trim()) {
      ctx.font = `600 ${Math.round(2.6 * pxPerMm)}px sans-serif`;
      ctx.fillStyle = isColorDark(paperBg) ? 'rgba(241,245,249,0.85)' : 'rgba(51,65,85,0.82)';
      ctx.textAlign = 'center';
      const text = totalPages > 1 ? `${state.sheetLabel.trim()}  •  Page ${p + 1}/${totalPages}` : state.sheetLabel.trim();
      ctx.fillText(text, canvas.width / 2, canvas.height - 2 * pxPerMm);
    }

    return canvas;
  }

  async function renderSheetToBlob(p, totalPages, m, mime, quality, cache, dpiOverride) {
    const canvas = drawSheetToCanvas(p, totalPages, m, cache, dpiOverride);
    if (!canvas) return null;
    const blob = await new Promise((res) => canvas.toBlob(res, mime, quality));
    canvas.width = 0;
    canvas.height = 0;
    return blob;
  }

  async function renderAndDownloadSheet(p, totalPages, format, cache, qProfile) {
    const m = getMetrics();
    const q = qProfile || getQualityProfile();
    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const ext = format === 'png' ? 'png' : 'jpg';
    const blob = await renderSheetToBlob(p, totalPages, m, mime, q.saveQuality, cache, q.dpi);
    if (blob) {
      triggerBlobDownload(blob, `photosheet-page-${p + 1}-${Math.round(m.paperW)}x${Math.round(m.paperH)}mm-${q.dpi}dpi.${ext}`);
      return true;
    }
    return false;
  }

  function triggerBlobDownload(blob, filename) {
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = dlUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(dlUrl), 4000);
  }

  async function buildImageCache(urls) {
    const cache = new Map();
    await Promise.all(
      Array.from(new Set(urls))
        .filter(isSafeImageUrl)
        .map(
          (url) =>
            new Promise((resolve) => {
              const img = new Image();
              if (!url.startsWith('blob:') && !url.startsWith('data:')) {
                img.crossOrigin = 'anonymous';
              }
              img.onload = () => { cache.set(url, img); resolve(); };
              img.onerror = resolve;
              img.src = url;
            })
        )
    );
    return cache;
  }

  async function exportSheetByIndex(pageIndex, format) {
    if (state.isExporting) return;
    state.isExporting = true;
    renderSheets();
    try {
      const m = getMetrics();
      const q = getQualityProfile();
      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const ext = format === 'png' ? 'png' : 'jpg';
      const totalPages = Math.max(1, Math.ceil(state.slots.length / m.perPage));
      let saved = false;
      if (supportsPrintWorkers()) {
        const res = await renderPagesViaWorkers([pageIndex], totalPages, m, { dpi: q.dpi, quality: q.saveQuality, smoothing: q.smoothing }, null, mime);
        if (res && res[0]) {
          triggerBlobDownload(res[0], `photosheet-page-${pageIndex + 1}-${Math.round(m.paperW)}x${Math.round(m.paperH)}mm-${q.dpi}dpi.${ext}`);
          saved = true;
        }
      }
      if (!saved) {
        const items = state.slots.slice(pageIndex * m.perPage, (pageIndex + 1) * m.perPage).filter(Boolean);
        const cache = await buildImageCache(items.map((x) => x.url));
        saved = await renderAndDownloadSheet(pageIndex, totalPages, format, cache, q);
      }
      if (saved) showToast(`Saved Page ${pageIndex + 1} (${format.toUpperCase()} ${q.dpi} DPI · ${q.label})!`, 'success');
    } catch {
      showToast('Export failed.', 'warning');
    } finally {
      state.isExporting = false;
      renderSheets();
    }
  }

  async function exportAllSheets(format) {
    const hasAny = state.slots.some(Boolean);
    if (!hasAny || state.isExporting) return;
    state.isExporting = true;
    renderSheets();
    try {
      const m = getMetrics();
      const q = getQualityProfile();
      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const ext = format === 'png' ? 'png' : 'jpg';
      const totalPages = Math.max(1, Math.ceil(state.slots.length / m.perPage));
      const activePages = [];
      for (let p = 0; p < totalPages; p += 1) {
        if (state.slots.slice(p * m.perPage, (p + 1) * m.perPage).some(Boolean)) activePages.push(p);
      }
      let exported = 0;
      if (supportsPrintWorkers() && activePages.length > 0) {
        const blobs = await renderPagesViaWorkers(activePages, totalPages, m, { dpi: q.dpi, quality: q.saveQuality, smoothing: q.smoothing }, null, mime);
        if (blobs) {
          for (let i = 0; i < blobs.length; i += 1) {
            if (!blobs[i]) continue;
            triggerBlobDownload(blobs[i], `photosheet-page-${activePages[i] + 1}-${Math.round(m.paperW)}x${Math.round(m.paperH)}mm-${q.dpi}dpi.${ext}`);
            exported += 1;
          }
        }
      }
      if (exported === 0) {
        for (let a = 0; a < activePages.length; a += 1) {
          const p = activePages[a];
          const items = state.slots.slice(p * m.perPage, (p + 1) * m.perPage).filter(Boolean);
          const cache = await buildImageCache(items.map((x) => x.url));
          const ok = await renderAndDownloadSheet(p, totalPages, format, cache, q);
          cache.clear();
          if (ok) exported += 1;
        }
      }
      showToast(`Exported ${exported.toLocaleString()} ${q.dpi} DPI ${q.label} ${format.toUpperCase()} sheet(s)!`, 'success');
    } catch {
      showToast('Failed to export sheet image.', 'warning');
    } finally {
      state.isExporting = false;
      renderSheets();
    }
  }

  async function exportFastPdf() {
    if (!window.PdfSheetWriter || state.isExporting) return;
    const m = getMetrics();
    const { totalPages, activePages } = getActivePrintPages(m);
    if (activePages.length === 0) return;

    state.isExporting = true;
    const pdfBtn = dom['export-pdf-btn'];
    const prevLabel = pdfBtn ? pdfBtn.textContent : '';
    if (pdfBtn) pdfBtn.textContent = 'Building PDF…';
    renderSheets();

    try {
      const q = getQualityProfile();
      const tileResult = await ensurePrintCellTiles(activePages, m, q, (done, total) => {
        if (pdfBtn && done < total) pdfBtn.textContent = `Building PDF (${done}/${total})…`;
      });

      const cw = m.photoW;
      const ch = m.photoH;
      const gap = m.gap;
      const showRuler = Boolean(state.showCalibrationRuler);
      const labelText = state.sheetLabel.trim();
      const footerReserve = showRuler ? 9 : labelText ? 6 : 0;
      const availH = Math.max(m.totalGridH, m.printableH - footerReserve);
      const offsetX = state.autoCenter
        ? state.margins.left + (m.printableW - m.totalGridW) / 2
        : state.margins.left;
      const offsetY = state.autoCenter
        ? state.margins.top + (availH - m.totalGridH) / 2
        : state.margins.top;

      const xMm = new Array(m.cols);
      const yMm = new Array(m.rows);
      for (let c = 0; c < m.cols; c += 1) xMm[c] = offsetX + c * (cw + gap);
      for (let r = 0; r < m.rows; r += 1) yMm[r] = offsetY + r * (ch + gap);

      // Load raw JPEG bytes ONCE per unique XObject
      const imageList = [];
      const seenKeys = new Set();
      for (const [key, entry] of tileResult.resolved.entries()) {
        if (seenKeys.has(key) || !entry || !entry.blob) continue;
        if (!entry.bytes) {
          entry.bytes = new Uint8Array(await entry.blob.arrayBuffer());
        }
        seenKeys.add(key);
        imageList.push({ key, bytes: entry.bytes, width: entry.width, height: entry.height });
      }

      const pages = [];
      for (let a = 0; a < activePages.length; a += 1) {
        const p = activePages[a];
        const start = p * m.perPage;
        const end = Math.min(state.slots.length, start + m.perPage);
        const items = [];
        for (let i = start; i < end; i += 1) {
          const photo = state.slots[i];
          if (!photo || !isSafeImageUrl(photo.url)) continue;
          const spec = buildCellTileSpec(photo, tileResult.cellW, tileResult.cellH, q, tileResult.paperBg, tileResult.radPx);
          if (!tileResult.resolved.has(spec.key)) continue;
          const slotOffset = i - start;
          const col = slotOffset % m.cols;
          const row = (slotOffset / m.cols) | 0;
          items.push({
            key: spec.key,
            xMm: xMm[col],
            yMm: yMm[row],
            wMm: cw,
            hMm: ch,
            border: parseBorderStyle(photo.borderStyle),
          });
        }
        if (items.length > 0) pages.push({ pageIndex: p, items });
      }

      if (pages.length === 0) {
        showToast('Could not prepare photos for PDF export.', 'warning');
        return;
      }

      const pdfBlob = window.PdfSheetWriter.buildPhotoSheetPdf({
        paperWmm: m.paperW,
        paperHmm: m.paperH,
        paperColor: state.paperColor || '#ffffff',
        images: imageList,
        pages,
        options: {
          showCutMarks: Boolean(state.showCutMarks),
          cutMarkColor: sanitizeHexColor(state.cutMarkColor, '#0f172a'),
          showCalibrationRuler: showRuler,
          sheetLabel: labelText,
          totalPages,
        },
      });

      const sizeMb = pdfBlob.size >= 1048576
        ? `${(pdfBlob.size / 1048576).toFixed(1)} MB`
        : `${Math.max(1, Math.round(pdfBlob.size / 1024))} KB`;
      triggerBlobDownload(
        pdfBlob,
        `photosheet-${pages.length}pages-${Math.round(m.paperW)}x${Math.round(m.paperH)}mm-${q.dpi}dpi.pdf`
      );
      showToast(`Saved ${pages.length}-page ${q.dpi} DPI PDF (${sizeMb}) — ready for instant printing!`, 'success');
    } catch {
      showToast('Failed to build instant PDF.', 'warning');
    } finally {
      state.isExporting = false;
      if (pdfBtn) pdfBtn.textContent = prevLabel || 'Instant Print PDF (Best for 100+ Sheets)';
      renderSheets();
    }
  }

  // Particle Canvas Background
  const ParticleBg = {
    raf: null,
    particles: [],
    mouse: { x: -999, y: -999 },

    start() {
      const canvas = dom['bg-particles'];
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      let w = 0, h = 0;

      const resize = () => {
        w = canvas.width = window.innerWidth;
        h = canvas.height = window.innerHeight;
        const count = Math.min(44, Math.max(18, Math.floor((w * h) / 36000)));
        this.particles = Array.from({ length: count }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          r: Math.random() * 1.8 + 0.8,
        }));
      };
      resize();
      window.addEventListener('resize', resize, { passive: true });
      const lightEl = dom['cursor-light'];
      window.addEventListener('pointermove', (e) => {
        this.mouse.x = e.clientX;
        this.mouse.y = e.clientY;
        const animOn = window.AppSettings.get('animations') && !window.AppSettings.get('performanceMode');
        if (dom['aurora-parallax'] && animOn) {
          dom['aurora-parallax'].style.transform = `translate3d(${(e.clientX / w - 0.5) * -18}px, ${(e.clientY / h - 0.5) * -14}px, 0)`;
        }
        if (lightEl && animOn) {
          lightEl.style.opacity = '1';
          lightEl.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
        }
        const card = e.target && e.target.closest ? e.target.closest('.section-card') : null;
        if (card && animOn) {
          const r = card.getBoundingClientRect();
          card.style.setProperty('--mx', `${e.clientX - r.left}px`);
          card.style.setProperty('--my', `${e.clientY - r.top}px`);
        }
      }, { passive: true });
      window.addEventListener('mouseleave', () => {
        if (lightEl) lightEl.style.opacity = '0';
      }, { passive: true });

      const tick = () => {
        const enabled =
          window.AppSettings.get('animations') &&
          !window.AppSettings.get('performanceMode') &&
          document.body.getAttribute('data-bg-mode') !== 'solar' &&
          !document.hidden;

        if (enabled) {
          ctx.clearRect(0, 0, w, h);
          const isLight = document.documentElement.getAttribute('data-theme') === 'light';
          const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent-1').trim() || '#e5be3b';
          ctx.fillStyle = accent;
          ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.14)';
          ctx.lineWidth = 0.8;

          for (let i = 0; i < this.particles.length; i += 1) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            if (p.x < 0 || p.x > w) p.vx *= -1;
            if (p.y < 0 || p.y > h) p.vy *= -1;

            ctx.globalAlpha = isLight ? 0.25 : 0.48;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();

            for (let j = i + 1; j < this.particles.length; j += 1) {
              const q = this.particles[j];
              const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
              if (d < 14500) {
                ctx.globalAlpha = (1 - d / 14500) * (isLight ? 0.14 : 0.22);
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(q.x, q.y);
                ctx.stroke();
              }
            }

            const md = (p.x - this.mouse.x) ** 2 + (p.y - this.mouse.y) ** 2;
            if (md < 22000) {
              ctx.globalAlpha = (1 - md / 22000) * 0.35;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(this.mouse.x, this.mouse.y);
              ctx.stroke();
            }
          }
          ctx.globalAlpha = 1;
        } else {
          ctx.clearRect(0, 0, w, h);
        }
        this.raf = window.requestAnimationFrame(tick);
      };
      this.raf = window.requestAnimationFrame(tick);
    },
  };

  function syncSettingsModal() {
    const s = window.AppSettings.current;
    dom['set-theme-dark'].classList.toggle('active', s.theme === 'dark');
    dom['set-theme-light'].classList.toggle('active', s.theme === 'light');
    dom['set-animations'].checked = Boolean(s.animations);
    dom['set-performance'].checked = Boolean(s.performanceMode);
    dom['set-sidebar-open'].checked = Boolean(s.sidebarDefaultOpen);
    dom['set-dpi-warnings'].checked = Boolean(s.showDpiWarnings);
    dom['set-default-paper'].value = s.defaultPaperSize;
    dom['set-default-photo'].value = s.defaultPhotoSize;
    dom['set-default-dup'].value = String(s.defaultDuplicateCount);
    document.querySelectorAll('[data-accent-choice]').forEach((el) =>
      el.classList.toggle('active', el.getAttribute('data-accent-choice') === s.accent)
    );
    if (dom['bg-label']) dom['bg-label'].textContent = BG_LABELS[s.backgroundMode] || 'Solar System';
  }

  function bindEvents() {
    // Tabs
    document.querySelectorAll('[data-tab-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab-target');
        document.querySelectorAll('[data-tab-target]').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(`tab-${target}`)?.classList.add('active');
      });
    });

    // Quick Layout Templates
    document.querySelectorAll('[data-layout-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => applyTemplate(btn.getAttribute('data-layout-tpl')));
    });

    // Sidebar toggle
    dom['sidebar-close-btn'].addEventListener('click', () => setSidebarOpen(false));
    dom['sidebar-open-fab'].addEventListener('click', () => setSidebarOpen(true));
    dom['sidebar-backdrop'].addEventListener('click', () => setSidebarOpen(false));

    // Topbar
    dom['undo-btn'].addEventListener('click', undo);
    dom['redo-btn'].addEventListener('click', redo);
    dom['top-print-btn'].addEventListener('click', triggerFastPrint);
    dom['print-btn'].addEventListener('click', triggerFastPrint);
    dom['hidden-print-btn'].addEventListener('click', triggerFastPrint);
    dom['toggle-bg-btn'].addEventListener('click', () => {
      const curr = window.AppSettings.get('backgroundMode') || 'solar';
      const next = BG_MODES[(BG_MODES.indexOf(curr) + 1) % BG_MODES.length];
      window.AppSettings.update({ backgroundMode: next });
      dom['bg-label'].textContent = BG_LABELS[next];
    });

    // Visibility
    dom['togglePaperBtn'].addEventListener('click', () => setPaperVisible(!state.showPaper));
    dom['top-toggle-paper-btn'].addEventListener('click', () => setPaperVisible(!state.showPaper));
    dom['hidden-show-paper-btn'].addEventListener('click', () => setPaperVisible(true));

    // Orientations
    document.querySelectorAll('[data-paper-ori]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.paperOrientation = btn.getAttribute('data-paper-ori') === 'landscape' ? 'landscape' : 'portrait';
        document.querySelectorAll('[data-paper-ori]').forEach((b) => b.classList.toggle('active', b === btn));
        persistWorkspaceSettings();
        compactPhotos();
        renderSheets();
        updateFitScale();
      });
    });
    document.querySelectorAll('[data-photo-ori]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.photoOrientation = btn.getAttribute('data-photo-ori') === 'landscape' ? 'landscape' : 'portrait';
        document.querySelectorAll('[data-photo-ori]').forEach((b) => b.classList.toggle('active', b === btn));
        persistWorkspaceSettings();
        compactPhotos();
        renderSheets();
      });
    });

    // Paper size & color
    dom['paper-size-select'].addEventListener('change', (e) => {
      if (PAPER_SIZES[e.target.value]) state.paperSize = e.target.value;
      persistWorkspaceSettings();
      compactPhotos();
      renderSheets();
      updateFitScale();
    });
    dom['paper-color-picker'].addEventListener('input', (e) => applyPaperColor(e.target.value, false));
    dom['paper-color-picker'].addEventListener('change', (e) => applyPaperColor(e.target.value, true));
    dom['paper-color-reset'].addEventListener('click', () => applyPaperColor('#ffffff', true));
    document.querySelectorAll('.paper-swatch').forEach((sw) => {
      sw.addEventListener('click', () => applyPaperColor(sw.getAttribute('data-paper-color'), true));
    });
    dom['sheet-rulers-checkbox'].addEventListener('change', (e) => {
      state.showSheetRulers = e.target.checked;
      persistWorkspaceSettings();
      renderSheets();
    });
    dom['solar-speed-slider'].addEventListener('input', (e) => {
      if (window.SolarSystem) window.SolarSystem.setSpeed(parseFloat(e.target.value) || 1);
    });
    dom['solar-pause-btn'].addEventListener('click', () => {
      if (!window.SolarSystem) return;
      const paused = window.SolarSystem.togglePause();
      dom['solar-pause-btn'].textContent = paused ? 'Play' : 'Pause';
    });
    dom['solar-orbits-btn'].addEventListener('click', () => {
      if (!window.SolarSystem) return;
      const next = !window.SolarSystem.showOrbits;
      window.SolarSystem.setOrbits(next);
      dom['solar-orbits-btn'].textContent = next ? 'Orbits On' : 'Orbits Off';
    });
    dom['solar-labels-btn'].addEventListener('click', () => {
      if (!window.SolarSystem) return;
      const next = !window.SolarSystem.showLabels;
      window.SolarSystem.setLabels(next);
      dom['solar-labels-btn'].textContent = next ? 'Labels On' : 'Labels Off';
    });
    dom['solar-zoom-in-btn'].addEventListener('click', () => {
      if (window.SolarSystem) window.SolarSystem.zoomBy(1.25);
    });
    dom['solar-zoom-out-btn'].addEventListener('click', () => {
      if (window.SolarSystem) window.SolarSystem.zoomBy(0.8);
    });
    dom['solar-zoom-readout'].addEventListener('click', () => {
      if (window.SolarSystem) window.SolarSystem.resetView();
    });
    dom['solar-reset-btn'].addEventListener('click', () => {
      if (window.SolarSystem) window.SolarSystem.resetView();
    });
    dom['solar-planet-close'].addEventListener('click', () => {
      if (window.SolarSystem) window.SolarSystem.clearSelection();
    });
    ['top', 'bottom', 'left', 'right'].forEach((side) => {
      dom[`margin-${side}`].addEventListener('input', (e) => {
        state.margins[side] = clampNum(e.target.value, 0, 100, 0);
        persistWorkspaceSettings();
        compactPhotos();
        renderSheets();
      });
    });
    dom['photo-size-select'].addEventListener('change', (e) => {
      if (PHOTO_SIZES[e.target.value] || e.target.value === 'custom') state.photoSize = e.target.value;
      dom['custom-photo-size-wrap'].classList.toggle('hidden', state.photoSize !== 'custom');
      persistWorkspaceSettings();
      compactPhotos();
      renderSheets();
    });
    dom['custom-photo-w'].addEventListener('input', (e) => {
      state.customPhotoW = clampNum(e.target.value, 5, 300, 35);
      persistWorkspaceSettings();
      compactPhotos();
      renderSheets();
    });
    dom['custom-photo-h'].addEventListener('input', (e) => {
      state.customPhotoH = clampNum(e.target.value, 5, 300, 45);
      persistWorkspaceSettings();
      compactPhotos();
      renderSheets();
    });
    dom['gap-slider'].addEventListener('input', (e) => {
      state.gapMm = clampNum(e.target.value, 0, 20, 0);
      dom['gap-val'].textContent = `${state.gapMm.toFixed(1)} mm`;
      persistWorkspaceSettings();
      compactPhotos();
      renderSheets();
    });
    dom['layout-select'].addEventListener('change', (e) => {
      state.layoutMode = e.target.value === 'custom' ? 'custom' : 'normal';
      dom['custom-layout-options'].classList.toggle('hidden', state.layoutMode !== 'custom');
      persistWorkspaceSettings();
      compactPhotos();
      renderSheets();
    });
    dom['custom-cols'].addEventListener('input', (e) => {
      state.customCols = clampInt(e.target.value, 1, 50, 1);
      persistWorkspaceSettings();
      compactPhotos();
      renderSheets();
    });
    dom['custom-rows'].addEventListener('input', (e) => {
      state.customRows = clampInt(e.target.value, 1, 50, 1);
      persistWorkspaceSettings();
      compactPhotos();
      renderSheets();
    });
    dom['auto-center-checkbox'].addEventListener('change', (e) => {
      state.autoCenter = e.target.checked;
      persistWorkspaceSettings();
      renderSheets();
    });
    dom['apply-layout-btn'].addEventListener('click', () => {
      persistWorkspaceSettings();
      compactPhotos();
      renderSheets();
      updateFitScale();
      showToast('Layout, paper & photo grid applied.', 'success');
    });

    // Borders & Finishing
    dom['selection-mode-checkbox'].addEventListener('change', (e) => { state.selectionMode = e.target.checked; renderSheets(); });
    const applyBordersLive = () => {
      const border = computeBorderStyle();
      state.userBorderStyle = border;
      document.body.style.setProperty('--print-border-style', border);
      clearLastPrintCache();

      const updateAll = state.applyToAll || state.selectedIds.size === 0;
      const cssBorder = border === NO_BORDER ? '' : border;

      for (let i = 0; i < state.slots.length; i += 1) {
        const it = state.slots[i];
        if (!it) continue;
        if (updateAll || state.selectedIds.has(it.id)) {
          it.borderStyle = border;
        }
      }

      // Fast direct DOM sync on visible photo boxes (zero full re-render lag)
      const scaler = dom['pages-scaler'];
      if (scaler) {
        const boxes = scaler.querySelectorAll('.box[data-has-photo="true"]');
        for (let i = 0; i < boxes.length; i += 1) {
          const box = boxes[i];
          const slotIdx = parseInt(box.dataset.slotIndex, 10);
          const ph = Number.isFinite(slotIdx) ? state.slots[slotIdx] : null;
          if (!ph) continue;
          if (updateAll || state.selectedIds.has(ph.id)) {
            box.style.border = cssBorder;
          }
        }
      }
      persistWorkspaceSettings();
    };

    dom['show-border-checkbox'].addEventListener('change', (e) => {
      state.showBorderOnSelect = e.target.checked;
      applyBordersLive();
    });
    dom['apply-to-all-checkbox'].addEventListener('change', (e) => {
      state.applyToAll = e.target.checked;
      if (state.showBorderOnSelect) applyBordersLive();
    });
    dom['border-color-picker'].addEventListener('input', (e) => {
      state.borderColor = sanitizeHexColor(e.target.value, '#000000');
      dom['border-color-hex'].textContent = state.borderColor.toUpperCase();
      applyBordersLive();
    });
    dom['border-width-input'].addEventListener('input', (e) => {
      state.borderWidth = clampNum(e.target.value, 0, 10, 0);
      applyBordersLive();
    });
    dom['border-width-input'].addEventListener('change', (e) => {
      state.borderWidth = clampNum(e.target.value, 0, 10, 0);
      applyBordersLive();
    });
    dom['border-style-select'].addEventListener('change', (e) => {
      state.borderStyleType = sanitizeBorderStyleType(e.target.value);
      applyBordersLive();
    });
    dom['apply-border-btn'].addEventListener('click', () => {
      persistWorkspaceSettings();
      applyBorders();
    });

    dom['select-all-btn'].addEventListener('click', () => { state.selectedIds.clear(); state.slots.forEach((p) => { if (p) state.selectedIds.add(p.id); }); renderSheets(); });
    dom['clear-selection-btn'].addEventListener('click', () => { state.selectedIds.clear(); renderSheets(); });

    dom['corner-radius-slider'].addEventListener('input', (e) => { state.cornerRadiusMm = clampNum(e.target.value, 0, 10, 0); dom['corner-radius-val'].textContent = `${state.cornerRadiusMm.toFixed(1)} mm`; persistWorkspaceSettings(); renderSheets(); });
    dom['cut-marks-checkbox'].addEventListener('change', (e) => { state.showCutMarks = e.target.checked; persistWorkspaceSettings(); renderSheets(); });
    dom['cut-mark-color'].addEventListener('change', (e) => { state.cutMarkColor = sanitizeHexColor(e.target.value, '#0f172a'); persistWorkspaceSettings(); renderSheets(); });
    dom['calibration-ruler-checkbox'].addEventListener('change', (e) => { state.showCalibrationRuler = e.target.checked; persistWorkspaceSettings(); renderSheets(); });
    dom['sheet-label-input'].addEventListener('input', (e) => { state.sheetLabel = sanitizeLabel(e.target.value); persistWorkspaceSettings(); renderSheets(); });

    // Upload & Camera
    dom['duplicate-count'].addEventListener('change', (e) => {
      state.duplicateCount = clampInt(e.target.value, 1, 12, 1);
      dom['drop-portal-sub'].textContent = `Creates ${state.duplicateCount} copies per image serially`;
      dom['multi-upload-btn'].querySelector('span').textContent = `Choose Photos (${state.duplicateCount}× each)`;
      persistWorkspaceSettings();
    });
    dom['multi-upload-btn'].addEventListener('click', () => dom['multi-file-input'].click());
    dom['single-upload-btn'].addEventListener('click', () => dom['single-file-input'].click());
    dom['open-camera-btn'].addEventListener('click', openCamera);
    dom['camera-close-x'].addEventListener('click', closeCamera);
    dom['camera-modal'].addEventListener('click', (e) => { if (e.target === dom['camera-modal']) closeCamera(); });
    dom['camera-mirror-btn'].addEventListener('click', () => {
      state.camMirrored = !state.camMirrored;
      dom['camera-video'].style.transform = state.camMirrored ? 'scaleX(-1)' : 'none';
    });
    dom['camera-capture-btn'].addEventListener('click', captureWebcamPhoto);

    dom['multi-file-input'].addEventListener('change', (e) => { processFilesSerially(e.target.files); e.target.value = ''; });
    dom['single-file-input'].addEventListener('change', (e) => { processFilesSerially(e.target.files); e.target.value = ''; });
    dom['quick-fill-btn'].addEventListener('click', fillRemainingSheet);

    // Selection Dock
    dom['dock-rotate-btn'].addEventListener('click', rotateSelected);
    dom['dock-dup-btn'].addEventListener('click', duplicateSelected);
    dom['dock-del-btn'].addEventListener('click', deleteSelected);
    dom['dock-clear-btn'].addEventListener('click', () => { state.selectedIds.clear(); renderSheets(); });

    // Export & Quality (synced between Upload tab & Export tab)
    const onQualityChange = (e) => {
      const val = e.target.value;
      if (PRINT_QUALITY_PROFILES[val]) {
        state.printQuality = val;
        clearLastPrintCache();
        syncQualityUi();
        persistWorkspaceSettings();
        const q = getQualityProfile();
        showToast(`Print & save quality set to ${q.label} (${q.dpi} DPI).`, 'success');
      }
    };
    if (dom['print-quality-select']) dom['print-quality-select'].addEventListener('change', onQualityChange);
    if (dom['upload-quality-select']) dom['upload-quality-select'].addEventListener('change', onQualityChange);
    if (dom['export-pdf-btn']) dom['export-pdf-btn'].addEventListener('click', exportFastPdf);
    dom['export-jpg-btn'].addEventListener('click', () => exportAllSheets('jpeg'));
    dom['export-png-btn'].addEventListener('click', () => exportAllSheets('png'));

    // Zoom
    dom['zoom-out-btn'].addEventListener('click', () => {
      const curr = state.zoomMode === 'manual' ? state.manualScale : state.fitScale;
      applyManualZoomPct(Math.round((curr - 0.1) * 100), true);
    });
    dom['zoom-in-btn'].addEventListener('click', () => {
      const curr = state.zoomMode === 'manual' ? state.manualScale : state.fitScale;
      applyManualZoomPct(Math.round((curr + 0.1) * 100), true);
    });
    dom['paper-zoom-slider'].addEventListener('input', (e) => applyManualZoomPct(e.target.value, false));
    dom['paper-zoom-slider'].addEventListener('change', (e) => applyManualZoomPct(e.target.value, true));
    dom['set-paper-zoom-slider'].addEventListener('input', (e) => applyManualZoomPct(e.target.value, false));
    dom['set-paper-zoom-slider'].addEventListener('change', (e) => applyManualZoomPct(e.target.value, true));
    dom['set-paper-zoom-auto'].addEventListener('click', () => {
      state.zoomMode = 'width';
      window.AppSettings.update({ paperViewZoom: 0 });
      updateFitScale();
    });
    dom['zoom-fit-btn'].addEventListener('click', () => {
      state.zoomMode = 'width';
      window.AppSettings.update({ paperViewZoom: 0 });
      updateFitScale();
    });
    dom['zoom-page-btn'].addEventListener('click', () => {
      state.zoomMode = 'fit';
      window.AppSettings.update({ paperViewZoom: 0 });
      updateFitScale();
    });
    dom['zoom-readout'].addEventListener('click', () => {
      state.zoomMode = 'width';
      window.AppSettings.update({ paperViewZoom: 0 });
      updateFitScale();
    });

    // Clear & Reset Helpers
    const clearAllPhotos = () => {
      state.slots = [];
      state.past = [];
      state.future = [];
      state.selectedIds.clear();
      clearLastPrintCache();
      clearPrintCellCache();
      terminatePrintWorkers();
      blobSourceMap.clear();
      state.allocatedUrls.forEach((url) => { if (url.startsWith('blob:')) URL.revokeObjectURL(url); });
      state.allocatedUrls.clear();
    };

    const resetWorkspaceSettings = () => {
      const def = window.AppSettings.reset();
      state.paperSize = def.defaultPaperSize;
      state.paperOrientation = def.paperOrientation;
      state.margins = Object.assign({}, def.margins);
      state.photoSize = def.defaultPhotoSize;
      state.photoOrientation = def.photoOrientation;
      state.customPhotoW = def.customPhotoW;
      state.customPhotoH = def.customPhotoH;
      state.gapMm = def.gapMm;
      state.layoutMode = def.layoutMode;
      state.customCols = def.customCols;
      state.customRows = def.customRows;
      state.autoCenter = def.autoCenter;
      state.duplicateCount = def.defaultDuplicateCount;
      state.borderColor = def.borderColor;
      state.borderWidth = def.borderWidth;
      state.borderStyleType = def.borderStyleType;
      state.showBorderOnSelect = def.showBorderOnSelect;
      state.cornerRadiusMm = def.cornerRadiusMm;
      state.showCutMarks = def.showCutMarks;
      state.cutMarkColor = def.cutMarkColor;
      state.showCalibrationRuler = def.showCalibrationRuler;
      state.showSheetRulers = def.showSheetRulers;
      state.paperColor = def.paperColor;
      state.sheetLabel = def.sheetLabel;
      state.printQuality = def.printQuality || 'better';
      clearLastPrintCache();
      state.userBorderStyle = computeBorderStyle();
      state.zoomMode = 'width';
      dom['show-border-checkbox'].checked = state.showBorderOnSelect;
      dom['drop-portal-sub'].textContent = `Creates ${state.duplicateCount} copies per image serially`;
      dom['multi-upload-btn'].querySelector('span').textContent = `Choose Photos (${state.duplicateCount}× each)`;
      syncLayoutInputs();
      syncSettingsModal();
      compactPhotos();
    };

    // Clear Photos / Reset Settings Modal
    const openClear = () => dom['clear-modal'].classList.remove('hidden');
    const closeClear = () => dom['clear-modal'].classList.add('hidden');
    dom['clear-all-btn'].addEventListener('click', openClear);
    if (dom['open-clear-menu-btn']) dom['open-clear-menu-btn'].addEventListener('click', openClear);
    dom['clear-cancel-btn'].addEventListener('click', closeClear);
    dom['clear-close-x'].addEventListener('click', closeClear);
    dom['clear-modal'].addEventListener('click', (e) => { if (e.target === dom['clear-modal']) closeClear(); });
    dom['clear-confirm-btn'].addEventListener('click', () => {
      clearAllPhotos();
      closeClear();
      renderSheets();
      showToast('All photos cleared. Your settings are saved.', 'info');
    });
    if (dom['clear-settings-btn']) {
      dom['clear-settings-btn'].addEventListener('click', () => {
        resetWorkspaceSettings();
        closeClear();
        renderSheets();
        updateFitScale();
        showToast('Settings reset to default. Your photos are safe.', 'success');
      });
    }
    if (dom['clear-everything-btn']) {
      dom['clear-everything-btn'].addEventListener('click', () => {
        clearAllPhotos();
        resetWorkspaceSettings();
        closeClear();
        renderSheets();
        updateFitScale();
        showToast('All photos and saved settings cleared.', 'info');
      });
    }

    // Shortcuts Modal
    const openShortcuts = () => dom['shortcuts-modal'].classList.remove('hidden');
    const closeShortcuts = () => dom['shortcuts-modal'].classList.add('hidden');
    dom['open-shortcuts-btn'].addEventListener('click', openShortcuts);
    dom['shortcuts-close-x'].addEventListener('click', closeShortcuts);
    dom['shortcuts-done-btn'].addEventListener('click', closeShortcuts);
    dom['shortcuts-modal'].addEventListener('click', (e) => { if (e.target === dom['shortcuts-modal']) closeShortcuts(); });

    // Settings Modal
    const openSettings = () => { syncSettingsModal(); dom['settings-modal'].classList.remove('hidden'); };
    const closeSettings = () => dom['settings-modal'].classList.add('hidden');
    dom['open-settings-btn'].addEventListener('click', openSettings);
    dom['settings-close-x'].addEventListener('click', closeSettings);
    dom['settings-done-btn'].addEventListener('click', closeSettings);
    dom['settings-modal'].addEventListener('click', (e) => { if (e.target === dom['settings-modal']) closeSettings(); });

    dom['set-theme-dark'].addEventListener('click', () => { window.AppSettings.update({ theme: 'dark' }); syncSettingsModal(); });
    dom['set-theme-light'].addEventListener('click', () => { window.AppSettings.update({ theme: 'light' }); syncSettingsModal(); });
    document.querySelectorAll('[data-accent-choice]').forEach((btn) => {
      btn.addEventListener('click', () => { window.AppSettings.update({ accent: btn.getAttribute('data-accent-choice') }); syncSettingsModal(); });
    });
    dom['set-animations'].addEventListener('change', (e) => window.AppSettings.update({ animations: e.target.checked }));
    dom['set-performance'].addEventListener('change', (e) => window.AppSettings.update({ performanceMode: e.target.checked }));
    dom['set-sidebar-open'].addEventListener('change', (e) => window.AppSettings.update({ sidebarDefaultOpen: e.target.checked }));
    dom['set-dpi-warnings'].addEventListener('change', (e) => { window.AppSettings.update({ showDpiWarnings: e.target.checked }); renderSheets(); });
    dom['set-default-paper'].addEventListener('change', (e) => window.AppSettings.update({ defaultPaperSize: e.target.value }));
    dom['set-default-photo'].addEventListener('change', (e) => window.AppSettings.update({ defaultPhotoSize: e.target.value }));
    dom['set-default-dup'].addEventListener('change', (e) => window.AppSettings.update({ defaultDuplicateCount: clampInt(e.target.value, 1, 12, 2) }));
    dom['settings-reset-btn'].addEventListener('click', () => {
      resetWorkspaceSettings();
      renderSheets();
      updateFitScale();
      showToast('Settings restored to default.', 'success');
    });

    // Paste
    window.addEventListener('paste', (e) => {
      if (window.PhotoEditor && window.PhotoEditor.isOpen && window.PhotoEditor.isOpen()) return;
      if (!e.clipboardData?.items) return;
      const files = [];
      for (let i = 0; i < e.clipboardData.items.length; i += 1) {
        if (e.clipboardData.items[i].type.indexOf('image') !== -1) {
          const f = e.clipboardData.items[i].getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length > 0) { e.preventDefault(); processFilesSerially(files); }
    });

    // Global Drop
    const isFileDrag = (e) => e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
    window.addEventListener('dragenter', (e) => { if (!isFileDrag(e)) return; e.preventDefault(); state.dragFileDepth += 1; dom['drop-portal'].classList.remove('hidden'); });
    window.addEventListener('dragover', (e) => { if (!isFileDrag(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    window.addEventListener('dragleave', (e) => { if (!isFileDrag(e)) return; e.preventDefault(); state.dragFileDepth = Math.max(0, state.dragFileDepth - 1); if (state.dragFileDepth === 0) dom['drop-portal'].classList.add('hidden'); });
    window.addEventListener('drop', (e) => { if (!isFileDrag(e)) return; e.preventDefault(); state.dragFileDepth = 0; dom['drop-portal'].classList.add('hidden'); if (e.dataTransfer.files?.length > 0) processFilesSerially(e.dataTransfer.files); });

    // Shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeSettings();
        closeClear();
        closeShortcuts();
        closeCamera();
        return;
      }
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '?') { e.preventDefault(); openShortcuts(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') { e.preventDefault(); triggerFastPrint(); }
      else if (e.key === 'Delete' && state.selectedIds.size > 0) { e.preventDefault(); deleteSelected(); }
    });

    window.addEventListener('beforeprint', hydrateAllPagesForPrint);
    window.addEventListener('afterprint', restoreAfterPrint);
    window.addEventListener('beforeunload', () => { state.allocatedUrls.forEach((u) => { if (u.startsWith('blob:')) URL.revokeObjectURL(u); }); });
    let lastIsDesktop = window.innerWidth > 1024;
    window.addEventListener('resize', () => {
      updateFitScale();
      const nowDesktop = window.innerWidth > 1024;
      if (nowDesktop !== lastIsDesktop) {
        lastIsDesktop = nowDesktop;
        setSidebarOpen(state.sidebarOpen);
      }
    }, { passive: true });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const saved = window.AppSettings.init();
    cacheDom();

    state.paperSize = PAPER_SIZES[saved.defaultPaperSize] ? saved.defaultPaperSize : 'a4';
    state.paperOrientation = saved.paperOrientation === 'landscape' ? 'landscape' : 'portrait';
    state.margins = saved.margins ? {
      top: clampNum(saved.margins.top, 0, 100, 0),
      bottom: clampNum(saved.margins.bottom, 0, 100, 0),
      left: clampNum(saved.margins.left, 0, 100, 0),
      right: clampNum(saved.margins.right, 0, 100, 0),
    } : { top: 0, bottom: 0, left: 0, right: 0 };
    state.photoSize = PHOTO_SIZES[saved.defaultPhotoSize] || saved.defaultPhotoSize === 'custom' ? saved.defaultPhotoSize : '35x45';
    state.photoOrientation = saved.photoOrientation === 'landscape' ? 'landscape' : 'portrait';
    state.customPhotoW = clampNum(saved.customPhotoW, 5, 300, 35);
    state.customPhotoH = clampNum(saved.customPhotoH, 5, 300, 45);
    state.gapMm = clampNum(saved.gapMm, 0, 20, 0.5);
    state.layoutMode = saved.layoutMode === 'custom' ? 'custom' : 'normal';
    state.customCols = clampInt(saved.customCols, 1, 50, 6);
    state.customRows = clampInt(saved.customRows, 1, 50, 8);
    state.autoCenter = Boolean(saved.autoCenter);
    state.duplicateCount = clampInt(saved.defaultDuplicateCount, 1, 12, 2);
    state.borderColor = sanitizeHexColor(saved.borderColor, '#000000');
    state.borderWidth = clampNum(saved.borderWidth, 0, 10, 1);
    state.borderStyleType = sanitizeBorderStyleType(saved.borderStyleType);
    state.showBorderOnSelect = Boolean(saved.showBorderOnSelect);
    state.cornerRadiusMm = clampNum(saved.cornerRadiusMm, 0, 10, 0);
    state.showCutMarks = Boolean(saved.showCutMarks);
    state.cutMarkColor = sanitizeHexColor(saved.cutMarkColor, '#0f172a');
    state.showCalibrationRuler = Boolean(saved.showCalibrationRuler);
    state.showSheetRulers = Boolean(saved.showSheetRulers);
    state.paperColor = sanitizeHexColor(saved.paperColor, '#ffffff');
    state.sheetLabel = sanitizeLabel(saved.sheetLabel);
    state.printQuality = PRINT_QUALITY_PROFILES[saved.printQuality] ? saved.printQuality : 'better';
    state.userBorderStyle = computeBorderStyle();
    if (dom['show-border-checkbox']) dom['show-border-checkbox'].checked = state.showBorderOnSelect;
    if (saved.paperViewZoom >= 25) {
      state.zoomMode = 'manual';
      state.manualScale = Math.max(0.25, Math.min(1.8, Number(saved.paperViewZoom) / 100));
    }
    syncLayoutInputs();
    if (window.SolarSystem) {
      window.SolarSystem.init(dom['solar-canvas'], {
        onZoomChange: (pct) => {
          if (dom['solar-zoom-readout']) dom['solar-zoom-readout'].textContent = `${pct}%`;
        },
        onPlanetSelect: (pl) => {
          const card = dom['solar-planet-info'];
          if (!card) return;
          if (!pl) {
            card.classList.add('hidden');
            return;
          }
          dom['solar-planet-name'].textContent = pl.name;
          dom['solar-planet-stats'].textContent = pl.info;
          card.classList.remove('hidden');
        },
      });
      window.SolarSystem.attachInteractionTarget(dom['canvas-viewport']);
      window.SolarSystem.setMode(false);
      window.SolarSystem.start();
    }
    dom['drop-portal-sub'].textContent = `Creates ${state.duplicateCount} copies per image serially`;
    dom['multi-upload-btn'].querySelector('span').textContent = `Choose Photos (${state.duplicateCount}× each)`;
    dom['bg-label'].textContent = BG_LABELS[saved.backgroundMode] || 'Solar System';

    dom['open-editor-direct-btn'].addEventListener('click', () => {
      const m = getMetrics();
      window.PhotoEditor.openStandalone(m.photoW, m.photoH, state.duplicateCount);
    });

    window.PhotoEditor.init({
      getDuplicateCount: () => state.duplicateCount,
      onSave: (slotIndex, newUrl) => {
        state.allocatedUrls.add(newUrl);
        mutateSlots(
          (prev) =>
            prev.map((it, idx) =>
              idx === slotIndex
                ? Object.assign({}, it, { url: newUrl, filters: cloneFilters(DEFAULT_FILTERS), rotation: 0, flipH: false, flipV: false })
                : it
            ),
          { gc: true }
        );
        showToast('Saved edited photo at 300 DPI!', 'success');
      },
      onAddNew: (newUrl, name) => {
        state.allocatedUrls.add(newUrl);
        const copies = Math.max(1, parseInt(state.duplicateCount, 10) || 2);
        const added = Array.from({ length: copies }, () => ({
          id: nextId(),
          url: newUrl,
          borderStyle: computeBorderStyle(),
          rotation: 0,
          flipH: false,
          flipV: false,
          filters: cloneFilters(DEFAULT_FILTERS),
          sourceName: name || 'edited-photo',
        }));
        mutateSlots((prev) => prev.concat(added));
        showToast(`Added ${copies} edited copy/copies to sheet!`, 'success');
      },
      onApplyFiltersAll: (filters) => {
        const count = state.slots.filter(Boolean).length;
        if (count === 0) {
          showToast('Upload photos to the sheet first.', 'warning');
          return;
        }
        mutateSlots((prev) => prev.map((it) => (it ? Object.assign({}, it, { filters: cloneFilters(filters) }) : null)));
        showToast(`Applied light & color to all ${count} photo(s)!`, 'success');
      },
      onDelete: (slotIndex) => {
        mutateSlots((prev) => {
          const t = prev[slotIndex];
          if (!t) return null;
          state.selectedIds.delete(t.id);
          prev[slotIndex] = null;
          return prev;
        }, { gc: true });
        showToast('Photo removed from slot.', 'info');
      },
      onReplace: (slotIndex, file) => {
        if (!isImageFile(file)) return;
        const url = URL.createObjectURL(file);
        state.allocatedUrls.add(url);
        blobSourceMap.set(url, file);
        mutateSlots(
          (prev) => prev.map((it, idx) => (idx === slotIndex ? Object.assign({}, it, { url, sourceName: file.name || it.sourceName }) : it)),
          { gc: true }
        );
        showToast('Photo replaced.', 'success');
      },
      onInfo: (msg) => showToast(msg, 'success'),
      onError: (msg) => showToast(msg, 'warning'),
    });

    bindEvents();
    bindSheetDelegation();
    syncSettingsModal();

    setSidebarOpen(window.innerWidth > 1024 ? Boolean(saved.sidebarDefaultOpen) : false);
    setPaperVisible(true);
    updateFitScale();

    if (window.ResizeObserver && dom['canvas-viewport']) {
      new ResizeObserver(updateFitScale).observe(dom['canvas-viewport']);
    }

    // 24-hour stability shield: prevent unexpected errors from interrupting a long session
    window.addEventListener('unhandledrejection', (ev) => {
      ev.preventDefault();
    });
    window.addEventListener('error', () => {
      // Errors are kept non-fatal so ongoing work on the sheet stays safe
    });

    ParticleBg.start();
  });
})();

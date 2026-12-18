/**
 * PhotoSheet Pro — Core Sheet Layout & Print Engine
 * Pure Vanilla JavaScript | Offline-Ready | Zero Dependencies | Exact 300 DPI Output
 */
(function () {
  'use strict';

  const PRINT_DPI = 300;
  const NO_BORDER = '0pt solid black';
  const MAX_HISTORY = 25;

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

  const BG_MODES = ['aurora', 'gradient', 'minimal'];
  const BG_LABELS = {
    aurora: 'Aurora',
    gradient: 'Gradient',
    minimal: 'Clean Grid',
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
      'toggle-bg-btn', 'bg-label', 'open-shortcuts-btn', 'open-settings-btn', 'top-print-btn',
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
      'single-file-input', 'preset-file-input', 'multi-upload-btn', 'single-upload-btn',
      'open-camera-btn', 'open-editor-direct-btn', 'quick-fill-btn', 'print-btn', 'export-jpg-btn', 'export-png-btn',
      'save-preset-btn', 'load-preset-btn', 'clear-all-btn', 'selection-dock', 'dock-count',
      'dock-rotate-btn', 'dock-dup-btn', 'dock-del-btn', 'dock-clear-btn', 'zoom-out-btn',
      'zoom-in-btn', 'zoom-fit-btn', 'zoom-page-btn', 'zoom-readout', 'paper-zoom-slider', 'paper-zoom-val',
      'drop-portal', 'drop-portal-sub',
      'toast-container', 'clear-modal', 'clear-cancel-btn', 'clear-confirm-btn', 'clear-close-x',
      'settings-modal', 'settings-close-x', 'settings-done-btn', 'settings-reset-btn',
      'set-theme-dark', 'set-theme-light', 'set-animations', 'set-performance',
      'set-sidebar-open', 'set-dpi-warnings', 'set-paper-zoom-slider', 'set-paper-zoom-val', 'set-paper-zoom-auto',
      'set-default-paper', 'set-default-photo',
      'set-default-dup', 'shortcuts-modal', 'shortcuts-close-x', 'shortcuts-done-btn',
      'camera-modal', 'camera-close-x', 'camera-video', 'camera-mirror-btn', 'camera-capture-btn',
      'camera-error',
    ];
    ids.forEach((id) => {
      dom[id] = document.getElementById(id);
    });
  }

  function mmToPx(mm) { return (mm * 96) / 25.4; }
  function nextId() { state.idSeq += 1; return `ph-${Date.now().toString(36)}-${state.idSeq}`; }
  function cloneFilters(f) { return Object.assign({}, DEFAULT_FILTERS, f || {}); }

  function formatFilterCss(f) {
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
    const width = Math.max(0, Math.min(10, parseFloat(state.borderWidth) || 0));
    if (state.showBorderOnSelect && width > 0) {
      return `${width}pt ${state.borderStyleType || 'solid'} ${state.borderColor || '#000000'}`;
    }
    return NO_BORDER;
  }

  function parseBorderStyle(style) {
    if (!style || style === NO_BORDER) return { widthPt: 0, line: 'solid', color: '#000000' };
    const m = style.match(/^([\d.]+)pt\s+(solid|dashed|dotted)\s+(.+)$/i);
    if (!m) return { widthPt: 0, line: 'solid', color: '#000000' };
    return { widthPt: parseFloat(m[1]) || 0, line: m[2].toLowerCase(), color: m[3].trim() };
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
    const gap = Math.max(0, state.gapMm);

    let cols, rows;
    if (state.layoutMode === 'custom') {
      cols = Math.max(1, parseInt(state.customCols, 10) || 1);
      rows = Math.max(1, parseInt(state.customRows, 10) || 1);
    } else {
      cols = Math.max(1, Math.floor((printableW + gap) / (photoW + gap)));
      rows = Math.max(1, Math.floor((printableH + gap) / (photoH + gap)));
    }

    const totalGridW = cols * photoW + (cols - 1) * gap;
    const totalGridH = rows * photoH + (rows - 1) * gap;

    return { paperW, paperH, photoW, photoH, gap, printableW, printableH, cols, rows, totalGridW, totalGridH, perPage: cols * rows };
  }

  function gcUnusedBlobUrls() {
    if (state.allocatedUrls.size < 40) return;
    const active = new Set();
    const scan = (arr) => {
      for (let i = 0; i < arr.length; i += 1) {
        if (arr[i] && arr[i].url) active.add(arr[i].url);
      }
    };
    scan(state.slots);
    state.past.forEach(scan);
    state.future.forEach(scan);
    state.allocatedUrls.forEach((url) => {
      if (url.startsWith('blob:') && !active.has(url)) {
        try { URL.revokeObjectURL(url); } catch { /* ignore */ }
        state.allocatedUrls.delete(url);
      }
    });
  }

  function pushHistory(snapshot) {
    state.past.push(snapshot.slice());
    if (state.past.length > MAX_HISTORY) state.past.shift();
    state.future = [];
    gcUnusedBlobUrls();
    updateHistoryButtons();
  }

  function mutateSlots(fn) {
    const prev = state.slots.slice();
    const next = fn(prev);
    if (!next) return;
    pushHistory(prev);
    state.slots = next;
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
    dom['duplicate-count'].value = String(state.duplicateCount);
    document.querySelectorAll('[data-paper-ori]').forEach((b) =>
      b.classList.toggle('active', b.getAttribute('data-paper-ori') === state.paperOrientation)
    );
    document.querySelectorAll('[data-photo-ori]').forEach((b) =>
      b.classList.toggle('active', b.getAttribute('data-photo-ori') === state.photoOrientation)
    );
  }

  // Project JSON Preset Export / Import
  function savePresetJson() {
    const data = {
      version: 1,
      app: 'PhotoSheet Pro',
      paperSize: state.paperSize,
      paperOrientation: state.paperOrientation,
      margins: state.margins,
      photoSize: state.photoSize,
      photoOrientation: state.photoOrientation,
      customPhotoW: state.customPhotoW,
      customPhotoH: state.customPhotoH,
      gapMm: state.gapMm,
      layoutMode: state.layoutMode,
      customCols: state.customCols,
      customRows: state.customRows,
      autoCenter: state.autoCenter,
      duplicateCount: state.duplicateCount,
      borderColor: state.borderColor,
      borderWidth: state.borderWidth,
      borderStyleType: state.borderStyleType,
      showBorderOnSelect: state.showBorderOnSelect,
      cornerRadiusMm: state.cornerRadiusMm,
      showCutMarks: state.showCutMarks,
      cutMarkColor: state.cutMarkColor,
      showCalibrationRuler: state.showCalibrationRuler,
      showSheetRulers: state.showSheetRulers,
      paperColor: state.paperColor,
      sheetLabel: state.sheetLabel,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `photosheet-preset-${state.paperSize}-${state.photoSize}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast('Saved layout preset (.json).', 'success');
  }

  function loadPresetJson(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const d = JSON.parse(String(e.target.result));
        if (d.paperSize && PAPER_SIZES[d.paperSize]) state.paperSize = d.paperSize;
        if (d.paperOrientation === 'portrait' || d.paperOrientation === 'landscape') state.paperOrientation = d.paperOrientation;
        if (d.margins) {
          state.margins = {
            top: Math.max(0, Number(d.margins.top) || 0),
            bottom: Math.max(0, Number(d.margins.bottom) || 0),
            left: Math.max(0, Number(d.margins.left) || 0),
            right: Math.max(0, Number(d.margins.right) || 0),
          };
        }
        if (d.photoSize && (PHOTO_SIZES[d.photoSize] || d.photoSize === 'custom')) state.photoSize = d.photoSize;
        if (d.photoOrientation === 'portrait' || d.photoOrientation === 'landscape') state.photoOrientation = d.photoOrientation;
        if (d.customPhotoW) state.customPhotoW = Math.max(5, Number(d.customPhotoW) || 35);
        if (d.customPhotoH) state.customPhotoH = Math.max(5, Number(d.customPhotoH) || 45);
        if (d.gapMm !== undefined) state.gapMm = Math.max(0, Number(d.gapMm) || 0);
        if (d.layoutMode === 'normal' || d.layoutMode === 'custom') state.layoutMode = d.layoutMode;
        if (d.customCols) state.customCols = Math.max(1, parseInt(d.customCols, 10) || 1);
        if (d.customRows) state.customRows = Math.max(1, parseInt(d.customRows, 10) || 1);
        if (typeof d.autoCenter === 'boolean') state.autoCenter = d.autoCenter;
        if (d.duplicateCount) state.duplicateCount = Math.max(1, parseInt(d.duplicateCount, 10) || 2);
        if (d.borderColor) state.borderColor = String(d.borderColor);
        if (d.borderWidth !== undefined) state.borderWidth = Math.max(0, Math.min(10, Number(d.borderWidth) || 0));
        if (d.borderStyleType) state.borderStyleType = d.borderStyleType;
        if (typeof d.showBorderOnSelect === 'boolean') state.showBorderOnSelect = d.showBorderOnSelect;
        if (d.cornerRadiusMm !== undefined) state.cornerRadiusMm = Math.max(0, Math.min(10, Number(d.cornerRadiusMm) || 0));
        if (typeof d.showCutMarks === 'boolean') state.showCutMarks = d.showCutMarks;
        if (d.cutMarkColor) state.cutMarkColor = String(d.cutMarkColor);
        if (typeof d.showCalibrationRuler === 'boolean') state.showCalibrationRuler = d.showCalibrationRuler;
        if (typeof d.showSheetRulers === 'boolean') state.showSheetRulers = d.showSheetRulers;
        if (typeof d.paperColor === 'string' && /^#[0-9a-f]{6}$/i.test(d.paperColor)) state.paperColor = d.paperColor;
        if (typeof d.sheetLabel === 'string') state.sheetLabel = d.sheetLabel;

        state.userBorderStyle = computeBorderStyle();
        dom['show-border-checkbox'].checked = state.showBorderOnSelect;
        syncLayoutInputs();
        compactPhotos();
        renderSheets();
        updateFitScale();
        showToast('Loaded layout preset!', 'success');
      } catch {
        showToast('Invalid preset JSON file.', 'warning');
      }
    };
    reader.readAsText(file);
  }

  // Exact print borders stylesheet
  function preparePrintStyles() {
    const existing = document.getElementById('print-box-borders');
    if (existing) existing.remove();
    const rules = [];
    const metrics = getMetrics();
    const totalPages = Math.max(1, Math.ceil(state.slots.length / metrics.perPage));
    for (let p = 0; p < totalPages; p += 1) {
      for (let i = 0; i < metrics.perPage; i += 1) {
        const photo = state.slots[p * metrics.perPage + i];
        if (photo && photo.borderStyle && photo.borderStyle !== NO_BORDER) {
          rules.push(`#box-${p}-${i + 1} { border: ${photo.borderStyle} !important; }`);
        }
      }
    }
    if (rules.length > 0) {
      const styleEl = document.createElement('style');
      styleEl.id = 'print-box-borders';
      styleEl.textContent = rules.join('\n');
      document.head.appendChild(styleEl);
    }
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
  }

  function applyZoomTransform() {
    const scale = state.zoomMode === 'manual' ? state.manualScale : state.fitScale;
    const pct = Math.round(scale * 100);
    const metrics = getMetrics();
    const pagesCount = Math.max(1, Math.ceil(state.slots.length / metrics.perPage));
    const scaler = dom['pages-scaler'];
    if (scaler) {
      scaler.style.transform = `scale(${scale})`;
      const baseH = scaler.offsetHeight || (pagesCount * (mmToPx(metrics.paperH) + 56));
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
    mutateSlots((prev) => {
      const next = prev.slice();
      next.splice(start, m.perPage);
      return next;
    });
    state.selectedIds.clear();
    showToast(`Removed Page ${pageIndex + 1}.`, 'info');
  }

  function buildCalibrationRulerEl() {
    const wrap = document.createElement('div');
    wrap.className = 'calibration-ruler';
    let ticks = '';
    for (let mm = 0; mm <= 50; mm += 5) {
      const major = mm % 10 === 0;
      ticks += `<span class="cr-tick ${major ? 'major' : ''}" style="left:${mm}mm"></span>`;
    }
    wrap.innerHTML = `<div class="cr-bar">${ticks}</div><div class="cr-label">50 mm Print Scale Check</div>`;
    return wrap;
  }

  // Main Sheet Renderer
  function renderSheets() {
    const metrics = getMetrics();
    const totalPhotos = state.slots.reduce((acc, s) => acc + (s ? 1 : 0), 0);
    const totalPages = Math.max(1, Math.ceil(state.slots.length / metrics.perPage));
    const paperMeta = PAPER_SIZES[state.paperSize];
    const photoLabel = state.photoSize === 'custom' ? `${metrics.photoW}×${metrics.photoH} mm` : PHOTO_SIZES[state.photoSize].short;
    const showDpi = Boolean(window.AppSettings.get('showDpiWarnings'));

    if (dom['status-strip']) {
      dom['status-strip'].innerHTML =
        `<strong>${paperMeta.short}</strong><span class="sep">·</span>` +
        `<span>${photoLabel}</span><span class="sep">·</span>` +
        `<span>${metrics.cols}×${metrics.rows} (${metrics.perPage}/sheet)</span><span class="sep">·</span>` +
        `<strong>${totalPhotos} photo${totalPhotos === 1 ? '' : 's'}</strong><span class="sep">·</span>` +
        `<span>${totalPages} page${totalPages === 1 ? '' : 's'}</span>`;
    }
    if (dom['printable-readout']) dom['printable-readout'].textContent = `${Math.round(metrics.printableW)}×${Math.round(metrics.printableH)} mm`;
    if (dom['hidden-summary']) dom['hidden-summary'].textContent = `${totalPhotos} photo${totalPhotos === 1 ? '' : 's'} across ${totalPages} sheet${totalPages === 1 ? '' : 's'} ready to print.`;
    if (dom['selected-count-badge']) dom['selected-count-badge'].textContent = state.selectedIds.size > 0 ? `${state.selectedIds.size} selected` : '';

    if (dom['selection-dock']) {
      dom['selection-dock'].classList.toggle('hidden', !(state.selectedIds.size > 0 && state.showPaper));
      if (dom['dock-count']) dom['dock-count'].textContent = `${state.selectedIds.size} selected`;
    }

    if (dom['clear-all-btn']) dom['clear-all-btn'].disabled = totalPhotos === 0;
    if (dom['quick-fill-btn']) dom['quick-fill-btn'].disabled = totalPhotos === 0;
    if (dom['export-jpg-btn']) dom['export-jpg-btn'].disabled = totalPhotos === 0 || state.isExporting;
    if (dom['export-png-btn']) dom['export-png-btn'].disabled = totalPhotos === 0 || state.isExporting;

    const scaler = dom['pages-scaler'];
    const frag = document.createDocumentFragment();

    for (let p = 0; p < totalPages; p += 1) {
      const pageItems = state.slots.slice(p * metrics.perPage, (p + 1) * metrics.perPage);
      const pageHasAny = pageItems.some(Boolean);

      const block = document.createElement('div');
      block.className = 'sheet-block';

      const caption = document.createElement('div');
      caption.className = 'sheet-caption';
      const capLeft = document.createElement('span');
      capLeft.textContent = `Page ${p + 1}/${totalPages} · ${paperMeta.short} (${metrics.paperW}×${metrics.paperH} mm) · ${metrics.cols}×${metrics.rows}`;
      caption.appendChild(capLeft);

      if (pageHasAny) {
        const capActions = document.createElement('div');
        capActions.className = 'sheet-caption-actions';

        const mkBtn = (text, title, onClick) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mini-action-btn';
          b.textContent = text;
          b.title = title;
          b.addEventListener('click', onClick);
          return b;
        };

        capActions.appendChild(mkBtn('Duplicate', 'Duplicate this sheet', () => duplicatePage(p)));
        capActions.appendChild(mkBtn('JPG', 'Export this sheet as 300 DPI JPG', () => exportSheetByIndex(p, 'jpeg')));
        capActions.appendChild(mkBtn('PNG', 'Export this sheet as 300 DPI PNG', () => exportSheetByIndex(p, 'png')));
        if (totalPages > 1) {
          const delB = mkBtn('Delete', 'Remove this sheet', () => deletePage(p));
          delB.classList.add('danger');
          capActions.appendChild(delB);
        }
        caption.appendChild(capActions);
      }
      block.appendChild(caption);

      const sheet = document.createElement('div');
      sheet.id = `page-${p}`;
      sheet.className = isColorDark(state.paperColor) ? 'paper-sheet dark-paper' : 'paper-sheet';
      sheet.style.width = `${metrics.paperW}mm`;
      sheet.style.minHeight = `${metrics.paperH}mm`;
      sheet.style.backgroundColor = state.paperColor || '#ffffff';
      sheet.style.padding = `${state.margins.top}mm ${state.margins.right}mm ${state.margins.bottom}mm ${state.margins.left}mm`;
      if (state.autoCenter) {
        sheet.style.display = 'flex';
        sheet.style.alignItems = 'center';
        sheet.style.justifyContent = 'center';
      }
      if (state.showSheetRulers) {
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
        sheet.appendChild(rTop);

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
        sheet.appendChild(rLeft);
      }

      const grid = document.createElement('div');
      grid.className = 'grid-container';
      grid.id = `grid-${p}`;
      grid.style.gap = `${metrics.gap}mm`;
      grid.style.gridTemplateColumns = `repeat(${metrics.cols}, ${metrics.photoW}mm)`;
      grid.style.gridTemplateRows = `repeat(${metrics.rows}, ${metrics.photoH}mm)`;
      if (state.autoCenter) grid.style.width = 'auto';

      for (let i = 0; i < metrics.perPage; i += 1) {
        const slotIndex = p * metrics.perPage + i;
        const photo = slotIndex < state.slots.length ? state.slots[slotIndex] : null;

        const box = document.createElement('div');
        box.id = `box-${p}-${i + 1}`;
        box.className = 'box';
        box.dataset.slotIndex = String(slotIndex);
        box.style.width = `${metrics.photoW}mm`;
        box.style.height = `${metrics.photoH}mm`;
        if (state.cornerRadiusMm > 0) box.style.borderRadius = `${state.cornerRadiusMm}mm`;

        if (photo) {
          box.classList.add('has-photo');
          box.dataset.hasPhoto = 'true';
          box.draggable = true;

          const isSelected = state.selectedIds.has(photo.id);
          if (isSelected) box.classList.add('selected');

          const borderToShow =
            isSelected && state.selectionMode && state.showBorderOnSelect && state.userBorderStyle !== NO_BORDER
              ? state.userBorderStyle
              : photo.borderStyle || NO_BORDER;
          box.style.border = borderToShow;

          const img = document.createElement('img');
          img.className = 'box-image';
          img.src = photo.url;
          img.alt = photo.sourceName || `Photo ${i + 1}`;
          img.loading = 'lazy';
          img.draggable = false;
          img.style.filter = formatFilterCss(photo.filters);
          img.style.transform = formatTransformCss(photo.rotation, photo.flipH, photo.flipV);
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

          // Low-DPI live quality check badge (screen only)
          if (showDpi) {
            img.onload = () => {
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

          if (state.showCutMarks) {
            const cm = document.createElement('div');
            cm.className = 'cut-marks';
            const c = state.cutMarkColor || '#0f172a';
            cm.innerHTML =
              `<span class="cm-tl-v" style="background:${c}"></span><span class="cm-tl-h" style="background:${c}"></span>` +
              `<span class="cm-tr-v" style="background:${c}"></span><span class="cm-tr-h" style="background:${c}"></span>` +
              `<span class="cm-bl-v" style="background:${c}"></span><span class="cm-bl-h" style="background:${c}"></span>` +
              `<span class="cm-br-v" style="background:${c}"></span><span class="cm-br-h" style="background:${c}"></span>`;
            box.appendChild(cm);
          }

          const badge = document.createElement('div');
          badge.className = 'select-badge';
          badge.textContent = '✓';
          box.appendChild(badge);
        } else {
          box.dataset.hasPhoto = 'false';
          const num = document.createElement('span');
          num.className = 'box-number';
          num.textContent = String(i + 1);
          box.appendChild(num);
        }

        box.addEventListener('click', () => handleBoxClick(slotIndex));
        box.addEventListener('dblclick', (e) => {
          e.stopPropagation();
          handleBoxDoubleClick(slotIndex);
        });

        if (photo) {
          box.addEventListener('dragstart', () => { state.dragFromSlot = slotIndex; });
          box.addEventListener('dragend', () => {
            state.dragFromSlot = null;
            document.querySelectorAll('.box.drag-target').forEach((el) => el.classList.remove('drag-target'));
          });
        }
        box.addEventListener('dragover', (e) => {
          if (state.dragFromSlot !== null && state.dragFromSlot !== slotIndex) {
            e.preventDefault();
            box.classList.add('drag-target');
          }
        });
        box.addEventListener('dragleave', () => box.classList.remove('drag-target'));
        box.addEventListener('drop', (e) => {
          if (state.dragFromSlot !== null && state.dragFromSlot !== slotIndex) {
            e.preventDefault();
            e.stopPropagation();
            const from = state.dragFromSlot;
            state.dragFromSlot = null;
            swapSlots(from, slotIndex);
          }
          box.classList.remove('drag-target');
        });

        grid.appendChild(box);
      }

      sheet.appendChild(grid);

      if (state.showCalibrationRuler) {
        sheet.appendChild(buildCalibrationRulerEl());
      }

      if (state.sheetLabel.trim()) {
        const lbl = document.createElement('div');
        lbl.className = 'sheet-footer-label';
        lbl.textContent = totalPages > 1 ? `${state.sheetLabel.trim()}  •  Page ${p + 1}/${totalPages}` : state.sheetLabel.trim();
        sheet.appendChild(lbl);
      }

      if (p === 0 && !pageHasAny) {
        const cta = document.createElement('div');
        cta.className = 'sheet-empty-cta no-print';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'empty-drop-card';
        btn.innerHTML =
          '<div class="empty-icon-circle">' +
          '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>' +
          '</div>' +
          '<div style="font-weight:800;font-size:15px;">Drop photos, paste (Ctrl+V), or click to upload</div>' +
          '<div style="font-size:12px;color:#64748b;font-family:var(--font-mono);">Unlimited · Live camera · 300 DPI editing & printing</div>';
        btn.addEventListener('click', () => dom['multi-file-input'].click());
        cta.appendChild(btn);
        sheet.appendChild(cta);
      }

      block.appendChild(sheet);
      frag.appendChild(block);
    }

    scaler.innerHTML = '';
    scaler.appendChild(frag);
    preparePrintStyles();
    applyZoomTransform();
    updateHistoryButtons();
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
      renderSheets();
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
    const files = Array.from(fileList || []).filter((f) => f.type && f.type.startsWith('image/'));
    if (files.length === 0) return;
    const copies = Math.max(1, parseInt(state.duplicateCount, 10) || 1);
    const borderForNew = state.userBorderStyle || NO_BORDER;
    const added = [];
    for (const file of files) {
      const url = URL.createObjectURL(file);
      state.allocatedUrls.add(url);
      for (let i = 0; i < copies; i += 1) {
        added.push({
          id: nextId(),
          url,
          sourceName: file.name || 'Captured photo',
          filters: cloneFilters(DEFAULT_FILTERS),
          rotation: 0,
          flipH: false,
          flipV: false,
          borderStyle: borderForNew,
        });
      }
    }
    mutateSlots((prev) => prev.concat(added));
    setPaperVisible(true);
    showToast(`Added ${files.length} photo${files.length === 1 ? '' : 's'} (${added.length} copies).`, 'success');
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
    const count = state.selectedIds.size;
    mutateSlots((prev) => prev.map((it) => (it && state.selectedIds.has(it.id) ? null : it)));
    state.selectedIds.clear();
    renderSheets();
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

  async function renderAndDownloadSheet(p, totalPages, format, cache) {
    const m = getMetrics();
    const items = state.slots.slice(p * m.perPage, (p + 1) * m.perPage);
    if (!items.some(Boolean)) return false;

    const pxPerMm = PRINT_DPI / 25.4;
    const ptToPx = PRINT_DPI / 72;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(m.paperW * pxPerMm);
    canvas.height = Math.round(m.paperH * pxPerMm);
    const ctx = canvas.getContext('2d');
    const paperBg = state.paperColor || '#ffffff';
    const exportInk = isColorDark(paperBg) ? '#f1f5f9' : '#0f172a';
    ctx.fillStyle = paperBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cellW = m.photoW * pxPerMm;
    const cellH = m.photoH * pxPerMm;
    const gapPx = m.gap * pxPerMm;
    const radPx = state.cornerRadiusMm * pxPerMm;

    const offsetX = state.autoCenter ? (state.margins.left + (m.printableW - m.totalGridW) / 2) * pxPerMm : state.margins.left * pxPerMm;
    const offsetY = state.autoCenter ? (state.margins.top + (m.printableH - m.totalGridH) / 2) * pxPerMm : state.margins.top * pxPerMm;

    for (let i = 0; i < m.perPage; i += 1) {
      const photo = items[i];
      if (!photo) continue;
      const img = cache.get(photo.url);
      if (!img) continue;

      const col = i % m.cols;
      const row = Math.floor(i / m.cols);
      const x = offsetX + col * (cellW + gapPx);
      const y = offsetY + row * (cellH + gapPx);

      ctx.save();
      drawRoundedRect(ctx, x, y, cellW, cellH, radPx);
      ctx.clip();
      ctx.filter = formatFilterCss(photo.filters);
      ctx.translate(x + cellW / 2, y + cellH / 2);
      if (photo.rotation) ctx.rotate((photo.rotation * Math.PI) / 180);
      ctx.scale(photo.flipH ? -1 : 1, photo.flipV ? -1 : 1);

      const rot90 = photo.rotation === 90 || photo.rotation === 270;
      const tw = rot90 ? cellH : cellW;
      const th = rot90 ? cellW : cellH;
      const ia = img.naturalWidth / Math.max(1, img.naturalHeight);
      const ba = tw / Math.max(1, th);
      const dw = ia > ba ? th * ia : tw;
      const dh = ia > ba ? th : tw / ia;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();

      const vigExp = (photo.filters && photo.filters.vignette) || 0;
      if (vigExp > 0) {
        ctx.save();
        drawRoundedRect(ctx, x, y, cellW, cellH, radPx);
        ctx.clip();
        const rad = Math.hypot(cellW, cellH) * 0.56;
        const vg = ctx.createRadialGradient(x + cellW / 2, y + cellH / 2, rad * 0.36, x + cellW / 2, y + cellH / 2, rad);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, `rgba(0,0,0,${((vigExp / 100) * 0.85).toFixed(3)})`);
        ctx.fillStyle = vg;
        ctx.fillRect(x, y, cellW, cellH);
        ctx.restore();
      }

      const b = parseBorderStyle(photo.borderStyle);
      if (b.widthPt > 0) {
        const lw = b.widthPt * ptToPx;
        ctx.save();
        drawRoundedRect(ctx, x + lw / 2, y + lw / 2, cellW - lw, cellH - lw, radPx);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = lw;
        if (b.line === 'dashed') ctx.setLineDash([lw * 4, lw * 2.5]);
        else if (b.line === 'dotted') ctx.setLineDash([lw, lw * 1.8]);
        ctx.stroke();
        ctx.restore();
      }

      if (state.showCutMarks) {
        const len = Math.min(2.2 * pxPerMm, cellW * 0.14);
        ctx.save();
        ctx.strokeStyle = state.cutMarkColor || '#0f172a';
        ctx.lineWidth = Math.max(1, 0.18 * pxPerMm);
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + len, y);
        ctx.moveTo(x, y); ctx.lineTo(x, y + len);
        ctx.moveTo(x + cellW, y); ctx.lineTo(x + cellW - len, y);
        ctx.moveTo(x + cellW, y); ctx.lineTo(x + cellW, y + len);
        ctx.moveTo(x, y + cellH); ctx.lineTo(x + len, y + cellH);
        ctx.moveTo(x, y + cellH); ctx.lineTo(x, y + cellH - len);
        ctx.moveTo(x + cellW, y + cellH); ctx.lineTo(x + cellW - len, y + cellH);
        ctx.moveTo(x + cellW, y + cellH); ctx.lineTo(x + cellW, y + cellH - len);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (state.showCalibrationRuler) {
      const rw = 50 * pxPerMm;
      const rx = (canvas.width - rw) / 2;
      const ry = canvas.height - 6.5 * pxPerMm;
      ctx.save();
      ctx.strokeStyle = exportInk;
      ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + rw, ry);
      for (let mm = 0; mm <= 50; mm += 5) {
        const tx = rx + mm * pxPerMm;
        const th = mm % 10 === 0 ? 2.4 * pxPerMm : 1.3 * pxPerMm;
        ctx.moveTo(tx, ry);
        ctx.lineTo(tx, ry - th);
      }
      ctx.stroke();
      ctx.font = `600 ${Math.round(2.1 * pxPerMm)}px monospace`;
      ctx.fillStyle = exportInk;
      ctx.textAlign = 'center';
      ctx.fillText('50 mm Print Scale Check', canvas.width / 2, ry + 2.8 * pxPerMm);
      ctx.restore();
    }

    if (state.sheetLabel.trim()) {
      ctx.save();
      ctx.font = `600 ${Math.round(2.6 * pxPerMm)}px sans-serif`;
      ctx.fillStyle = isColorDark(paperBg) ? 'rgba(241,245,249,0.85)' : 'rgba(51,65,85,0.82)';
      ctx.textAlign = 'center';
      const text = totalPages > 1 ? `${state.sheetLabel.trim()}  •  Page ${p + 1}/${totalPages}` : state.sheetLabel.trim();
      ctx.fillText(text, canvas.width / 2, canvas.height - 2 * pxPerMm);
      ctx.restore();
    }

    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const ext = format === 'png' ? 'png' : 'jpg';
    const blob = await new Promise((res) => canvas.toBlob(res, mime, 0.98));
    if (blob) {
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `photosheet-page-${p + 1}-${Math.round(m.paperW)}x${Math.round(m.paperH)}mm-300dpi.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(dlUrl), 4000);
      return true;
    }
    return false;
  }

  async function buildImageCache(urls) {
    const cache = new Map();
    await Promise.all(
      Array.from(new Set(urls)).map(
        (url) =>
          new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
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
      const totalPages = Math.max(1, Math.ceil(state.slots.length / m.perPage));
      const items = state.slots.slice(pageIndex * m.perPage, (pageIndex + 1) * m.perPage).filter(Boolean);
      const cache = await buildImageCache(items.map((x) => x.url));
      const ok = await renderAndDownloadSheet(pageIndex, totalPages, format, cache);
      if (ok) showToast(`Saved Page ${pageIndex + 1} (${format.toUpperCase()} 300 DPI)!`, 'success');
    } catch {
      showToast('Export failed.', 'warning');
    } finally {
      state.isExporting = false;
      renderSheets();
    }
  }

  async function exportAllSheets(format) {
    const valid = state.slots.filter(Boolean);
    if (valid.length === 0 || state.isExporting) return;
    state.isExporting = true;
    renderSheets();
    try {
      const m = getMetrics();
      const totalPages = Math.max(1, Math.ceil(state.slots.length / m.perPage));
      const cache = await buildImageCache(valid.map((x) => x.url));
      for (let p = 0; p < totalPages; p += 1) {
        await renderAndDownloadSheet(p, totalPages, format, cache);
      }
      showToast(`Exported 300 DPI ${format.toUpperCase()} sheet(s)!`, 'success');
    } catch {
      showToast('Failed to export sheet image.', 'warning');
    } finally {
      state.isExporting = false;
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
          document.body.getAttribute('data-bg-mode') !== 'minimal' &&
          !document.hidden;

        if (enabled) {
          ctx.clearRect(0, 0, w, h);
          const isLight = document.documentElement.getAttribute('data-theme') === 'light';
          const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent-1').trim() || '#06b6d4';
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
    if (dom['bg-label']) dom['bg-label'].textContent = BG_LABELS[s.backgroundMode] || 'Aurora';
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
    dom['top-print-btn'].addEventListener('click', () => window.print());
    dom['print-btn'].addEventListener('click', () => window.print());
    dom['hidden-print-btn'].addEventListener('click', () => window.print());
    dom['toggle-bg-btn'].addEventListener('click', () => {
      const curr = window.AppSettings.get('backgroundMode') || 'aurora';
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
        state.paperOrientation = btn.getAttribute('data-paper-ori');
        document.querySelectorAll('[data-paper-ori]').forEach((b) => b.classList.toggle('active', b === btn));
        compactPhotos();
        renderSheets();
        updateFitScale();
      });
    });
    document.querySelectorAll('[data-photo-ori]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.photoOrientation = btn.getAttribute('data-photo-ori');
        document.querySelectorAll('[data-photo-ori]').forEach((b) => b.classList.toggle('active', b === btn));
        compactPhotos();
        renderSheets();
      });
    });

    // Paper size & color
    dom['paper-size-select'].addEventListener('change', (e) => {
      state.paperSize = e.target.value;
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
        state.margins[side] = Math.max(0, parseFloat(e.target.value) || 0);
        compactPhotos();
        renderSheets();
      });
    });
    dom['photo-size-select'].addEventListener('change', (e) => {
      state.photoSize = e.target.value;
      dom['custom-photo-size-wrap'].classList.toggle('hidden', state.photoSize !== 'custom');
      compactPhotos();
      renderSheets();
    });
    dom['custom-photo-w'].addEventListener('input', (e) => {
      state.customPhotoW = Math.max(5, parseFloat(e.target.value) || 35);
      compactPhotos();
      renderSheets();
    });
    dom['custom-photo-h'].addEventListener('input', (e) => {
      state.customPhotoH = Math.max(5, parseFloat(e.target.value) || 45);
      compactPhotos();
      renderSheets();
    });
    dom['gap-slider'].addEventListener('input', (e) => {
      state.gapMm = parseFloat(e.target.value) || 0;
      dom['gap-val'].textContent = `${state.gapMm.toFixed(1)} mm`;
      compactPhotos();
      renderSheets();
    });
    dom['layout-select'].addEventListener('change', (e) => {
      state.layoutMode = e.target.value;
      dom['custom-layout-options'].classList.toggle('hidden', state.layoutMode !== 'custom');
      compactPhotos();
      renderSheets();
    });
    dom['custom-cols'].addEventListener('input', (e) => {
      state.customCols = Math.max(1, parseInt(e.target.value, 10) || 1);
      compactPhotos();
      renderSheets();
    });
    dom['custom-rows'].addEventListener('input', (e) => {
      state.customRows = Math.max(1, parseInt(e.target.value, 10) || 1);
      compactPhotos();
      renderSheets();
    });
    dom['auto-center-checkbox'].addEventListener('change', (e) => {
      state.autoCenter = e.target.checked;
      renderSheets();
    });
    dom['apply-layout-btn'].addEventListener('click', () => {
      compactPhotos();
      renderSheets();
      updateFitScale();
      showToast('Layout, paper & photo grid applied.', 'success');
    });

    // Borders & Finishing
    dom['selection-mode-checkbox'].addEventListener('change', (e) => { state.selectionMode = e.target.checked; renderSheets(); });
    dom['show-border-checkbox'].addEventListener('change', (e) => { state.showBorderOnSelect = e.target.checked; state.userBorderStyle = computeBorderStyle(); renderSheets(); });
    dom['apply-to-all-checkbox'].addEventListener('change', (e) => { state.applyToAll = e.target.checked; });
    dom['border-color-picker'].addEventListener('input', (e) => { state.borderColor = e.target.value; dom['border-color-hex'].textContent = state.borderColor.toUpperCase(); state.userBorderStyle = computeBorderStyle(); renderSheets(); });
    dom['border-width-input'].addEventListener('input', (e) => { state.borderWidth = Math.max(0, Math.min(10, parseFloat(e.target.value) || 0)); state.userBorderStyle = computeBorderStyle(); renderSheets(); });
    dom['border-style-select'].addEventListener('change', (e) => { state.borderStyleType = e.target.value; state.userBorderStyle = computeBorderStyle(); renderSheets(); });
    dom['apply-border-btn'].addEventListener('click', applyBorders);

    dom['select-all-btn'].addEventListener('click', () => { state.selectedIds.clear(); state.slots.forEach((p) => { if (p) state.selectedIds.add(p.id); }); renderSheets(); });
    dom['clear-selection-btn'].addEventListener('click', () => { state.selectedIds.clear(); renderSheets(); });

    dom['corner-radius-slider'].addEventListener('input', (e) => { state.cornerRadiusMm = parseFloat(e.target.value) || 0; dom['corner-radius-val'].textContent = `${state.cornerRadiusMm.toFixed(1)} mm`; renderSheets(); });
    dom['cut-marks-checkbox'].addEventListener('change', (e) => { state.showCutMarks = e.target.checked; renderSheets(); });
    dom['cut-mark-color'].addEventListener('change', (e) => { state.cutMarkColor = e.target.value; renderSheets(); });
    dom['calibration-ruler-checkbox'].addEventListener('change', (e) => { state.showCalibrationRuler = e.target.checked; renderSheets(); });
    dom['sheet-label-input'].addEventListener('input', (e) => { state.sheetLabel = e.target.value; renderSheets(); });

    // Upload & Camera
    dom['duplicate-count'].addEventListener('change', (e) => {
      state.duplicateCount = Math.max(1, parseInt(e.target.value, 10) || 1);
      dom['drop-portal-sub'].textContent = `Creates ${state.duplicateCount} copies per image serially`;
      dom['multi-upload-btn'].querySelector('span').textContent = `Choose Photos (${state.duplicateCount}× each)`;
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

    // Preset JSON save / load
    dom['save-preset-btn'].addEventListener('click', savePresetJson);
    dom['load-preset-btn'].addEventListener('click', () => dom['preset-file-input'].click());
    dom['preset-file-input'].addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) loadPresetJson(f);
      e.target.value = '';
    });

    // Selection Dock
    dom['dock-rotate-btn'].addEventListener('click', rotateSelected);
    dom['dock-dup-btn'].addEventListener('click', duplicateSelected);
    dom['dock-del-btn'].addEventListener('click', deleteSelected);
    dom['dock-clear-btn'].addEventListener('click', () => { state.selectedIds.clear(); renderSheets(); });

    // Export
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

    // Clear All Modal
    const closeClear = () => dom['clear-modal'].classList.add('hidden');
    dom['clear-all-btn'].addEventListener('click', () => dom['clear-modal'].classList.remove('hidden'));
    dom['clear-cancel-btn'].addEventListener('click', closeClear);
    dom['clear-close-x'].addEventListener('click', closeClear);
    dom['clear-modal'].addEventListener('click', (e) => { if (e.target === dom['clear-modal']) closeClear(); });
    dom['clear-confirm-btn'].addEventListener('click', () => {
      state.slots = [];
      state.past = [];
      state.future = [];
      state.selectedIds.clear();
      state.allocatedUrls.forEach((url) => { if (url.startsWith('blob:')) URL.revokeObjectURL(url); });
      state.allocatedUrls.clear();
      closeClear();
      renderSheets();
      showToast('All photos cleared.', 'info');
    });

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
    dom['set-default-dup'].addEventListener('change', (e) => window.AppSettings.update({ defaultDuplicateCount: parseInt(e.target.value, 10) || 2 }));
    dom['settings-reset-btn'].addEventListener('click', () => {
      window.AppSettings.reset();
      state.zoomMode = 'width';
      state.paperColor = '#ffffff';
      syncLayoutInputs();
      syncSettingsModal();
      renderSheets();
      updateFitScale();
      showToast('Settings restored to default.', 'success');
    });

    // Paste
    window.addEventListener('paste', (e) => {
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
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); savePresetJson(); }
      else if (e.key === 'Delete' && state.selectedIds.size > 0) { e.preventDefault(); deleteSelected(); }
    });

    window.addEventListener('beforeprint', preparePrintStyles);
    window.addEventListener('afterprint', () => { document.getElementById('print-box-borders')?.remove(); });
    window.addEventListener('beforeunload', () => { state.allocatedUrls.forEach((u) => { if (u.startsWith('blob:')) URL.revokeObjectURL(u); }); });
    window.addEventListener('resize', () => { updateFitScale(); setSidebarOpen(state.sidebarOpen); }, { passive: true });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const saved = window.AppSettings.init();
    cacheDom();

    state.paperSize = saved.defaultPaperSize || 'a4';
    state.photoSize = saved.defaultPhotoSize || '35x45';
    state.duplicateCount = parseInt(saved.defaultDuplicateCount, 10) || 2;
    state.paperColor = saved.paperColor || '#ffffff';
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
    dom['bg-label'].textContent = BG_LABELS[saved.backgroundMode] || 'Aurora';

    dom['open-editor-direct-btn'].addEventListener('click', () => {
      const m = getMetrics();
      window.PhotoEditor.openStandalone(m.photoW, m.photoH, state.duplicateCount);
    });

    window.PhotoEditor.init({
      getDuplicateCount: () => state.duplicateCount,
      onSave: (slotIndex, newUrl) => {
        state.allocatedUrls.add(newUrl);
        mutateSlots((prev) =>
          prev.map((it, idx) =>
            idx === slotIndex
              ? Object.assign({}, it, { url: newUrl, filters: cloneFilters(DEFAULT_FILTERS), rotation: 0, flipH: false, flipV: false })
              : it
          )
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
        });
        showToast('Photo removed from slot.', 'info');
      },
      onReplace: (slotIndex, file) => {
        if (!file.type.startsWith('image/')) return;
        const url = URL.createObjectURL(file);
        state.allocatedUrls.add(url);
        mutateSlots((prev) =>
          prev.map((it, idx) => (idx === slotIndex ? Object.assign({}, it, { url, sourceName: file.name || it.sourceName }) : it))
        );
        showToast('Photo replaced.', 'success');
      },
      onInfo: (msg) => showToast(msg, 'success'),
      onError: (msg) => showToast(msg, 'warning'),
    });

    bindEvents();
    syncSettingsModal();

    setSidebarOpen(window.innerWidth > 1024 ? Boolean(saved.sidebarDefaultOpen) : false);
    setPaperVisible(true);
    renderSheets();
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

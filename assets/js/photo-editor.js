/**
 * PhotoSheet Pro — 300 DPI Precision Photo Editor
 * 100% client-side, zero API calls, zero expiry, unlimited offline use.
 * Supports direct photo picking, pan/drag (mouse & touch), zoom (slider & wheel),
 * 90° rotate, fine straighten (-45° to +45°), flip H/V, one-click Auto Enhance,
 * full light & color controls (brightness, contrast, saturation, warmth, hue tint,
 * grayscale, vignette), 9 color presets, biometric guide, hold-to-compare original,
 * clipboard copy, direct JPG/PNG download, apply light/color to all, replace, delete,
 * and 300 DPI save/add-to-sheet.
 */
(function (window) {
  'use strict';

  const PRINT_DPI = 300;
  const MAX_OFFSCREEN_SIDE = 4096;
  const IMAGE_EXT_RE = /\.(jpe?g|jfif|pjpeg|pjp|png|webp|gif|bmp|avif|svg|ico|tiff?|heic|heif)$/i;

  function isImageFile(file) {
    if (!file) return false;
    if (file.type && file.type.startsWith('image/')) return true;
    return Boolean(file.name && IMAGE_EXT_RE.test(file.name));
  }

  function isSafeImageUrl(url) {
    if (typeof url !== 'string' || !url) return false;
    return (
      url.startsWith('blob:') ||
      /^data:image\/(jpeg|jpg|png|webp|gif|bmp|avif|tiff?|x-icon|svg\+xml);/i.test(url) ||
      url.startsWith('./')
    );
  }

  function sanitizeFilenamePart(name) {
    return String(name || '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'edited-photo';
  }

  const DEFAULT_FILTERS = {
    brightness: 100,
    contrast: 100,
    saturation: 100,
    warmth: 0,
    hue: 0,
    grayscale: 0,
    vignette: 0,
  };

  const PRESETS = {
    original: Object.assign({}, DEFAULT_FILTERS),
    crisp:    { brightness: 106, contrast: 112, saturation: 112, warmth: 0,  hue: 0,   grayscale: 0,   vignette: 0 },
    passport: { brightness: 112, contrast: 108, saturation: 94,  warmth: 0,  hue: 0,   grayscale: 0,   vignette: 0 },
    warm:     { brightness: 105, contrast: 106, saturation: 108, warmth: 24, hue: 0,   grayscale: 0,   vignette: 8 },
    cool:     { brightness: 104, contrast: 108, saturation: 102, warmth: 0,  hue: -18, grayscale: 0,   vignette: 0 },
    vivid:    { brightness: 104, contrast: 116, saturation: 142, warmth: 0,  hue: 0,   grayscale: 0,   vignette: 6 },
    soft:     { brightness: 108, contrast: 92,  saturation: 92,  warmth: 10, hue: 0,   grayscale: 0,   vignette: 0 },
    cinema:   { brightness: 98,  contrast: 122, saturation: 88,  warmth: 18, hue: -8,  grayscale: 0,   vignette: 36 },
    bw:       { brightness: 105, contrast: 122, saturation: 100, warmth: 0,  hue: 0,   grayscale: 100, vignette: 12 },
  };

  function normalizeFilters(f) {
    return Object.assign({}, DEFAULT_FILTERS, f || {});
  }

  function buildFilterString(f) {
    const x = normalizeFilters(f);
    const parts = [
      `brightness(${x.brightness}%)`,
      `contrast(${x.contrast}%)`,
      `saturate(${x.saturation}%)`,
    ];
    if (x.warmth > 0) parts.push(`sepia(${x.warmth}%)`);
    if (x.hue !== 0) parts.push(`hue-rotate(${x.hue}deg)`);
    if (x.grayscale > 0) parts.push(`grayscale(${x.grayscale}%)`);
    return parts.join(' ');
  }

  function buildTransformString(rot, fineAngle, fh, fv) {
    const totalAngle = rot + fineAngle;
    const sx = fh ? -1 : 1;
    const sy = fv ? -1 : 1;
    if (totalAngle === 0 && sx === 1 && sy === 1) return 'none';
    return `rotate(${totalAngle}deg) scale(${sx}, ${sy})`;
  }

  const PhotoEditor = {
    callbacks: null,
    activeSlotIndex: null,
    standaloneUrl: null,
    sourceName: 'edited-photo',
    photoUrl: '',
    photoW: 35,
    photoH: 45,
    frameW: 240,
    frameH: 308,
    naturalW: 0,
    naturalH: 0,
    baseScale: 1,
    scale: 1,
    posX: 0,
    posY: 0,
    rotation: 0,
    fineAngle: 0,
    flipH: false,
    flipV: false,
    comparing: false,
    hasImage: false,
    filters: Object.assign({}, DEFAULT_FILTERS),
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    originX: 0,
    originY: 0,
    els: {},

    init(callbacks) {
      this.callbacks = callbacks;
      this.els = {
        modal: document.getElementById('edit-modal'),
        sub: document.getElementById('editor-sub'),
        frame: document.getElementById('editor-frame'),
        emptyPrompt: document.getElementById('editor-empty-prompt'),
        img: document.getElementById('editor-img'),
        vignetteLayer: document.getElementById('editor-vignette'),
        bioGuide: document.getElementById('editor-bio-guide'),
        bioToggle: document.getElementById('ed-bio-toggle'),
        compareBtn: document.getElementById('ed-compare-btn'),
        copyBtn: document.getElementById('ed-copy-btn'),
        autoBtn: document.getElementById('ed-auto-btn'),
        chooseBtn: document.getElementById('ed-choose-file-btn'),
        directInput: document.getElementById('editor-direct-file-input'),
        dlJpgBtn: document.getElementById('ed-download-jpg'),
        dlPngBtn: document.getElementById('ed-download-png'),
        applyAllBtn: document.getElementById('ed-apply-all-btn'),
        zoomSlider: document.getElementById('zoom-range'),
        zoomVal: document.getElementById('zoom-val'),
        angleSlider: document.getElementById('angle-range'),
        angleVal: document.getElementById('angle-val'),
        brightSlider: document.getElementById('brightness-slider'),
        brightVal: document.getElementById('bright-val'),
        contrastSlider: document.getElementById('contrast-slider'),
        contrastVal: document.getElementById('contrast-val'),
        satSlider: document.getElementById('saturation-slider'),
        satVal: document.getElementById('sat-val'),
        warmSlider: document.getElementById('warmth-slider'),
        warmVal: document.getElementById('warm-val'),
        hueSlider: document.getElementById('hue-slider'),
        hueVal: document.getElementById('hue-val'),
        graySlider: document.getElementById('grayscale-slider'),
        grayVal: document.getElementById('gray-val'),
        vigSlider: document.getElementById('vignette-slider'),
        vigVal: document.getElementById('vig-val'),
        rotLeftBtn: document.getElementById('ed-rot-left'),
        rotRightBtn: document.getElementById('ed-rot-right'),
        flipHBtn: document.getElementById('ed-flip-h'),
        flipVBtn: document.getElementById('ed-flip-v'),
        resetBtn: document.getElementById('ed-reset'),
        saveBtn: document.getElementById('save-edit-btn'),
        replaceBtn: document.getElementById('replace-btn'),
        deleteBtn: document.getElementById('delete-btn'),
        closeBtn: document.getElementById('close-modal-btn'),
        closeXBtn: document.getElementById('editor-close-x'),
        replaceInput: document.getElementById('replace-file-input'),
        presetBtns: document.querySelectorAll('[data-editor-preset]'),
      };

      this.bindEvents();
    },

    bindEvents() {
      const e = this.els;
      if (!e.modal) return;

      const close = () => this.close();
      e.closeBtn.addEventListener('click', close);
      e.closeXBtn.addEventListener('click', close);
      e.modal.addEventListener('click', (ev) => {
        if (ev.target === e.modal) close();
      });

      // Direct Choose Photo inside Editor
      if (e.chooseBtn && e.directInput) {
        e.chooseBtn.addEventListener('click', () => e.directInput.click());
        e.directInput.addEventListener('change', (ev) => {
          const file = ev.target.files && ev.target.files[0];
          ev.target.value = '';
          if (file) this.loadLocalFile(file);
        });
      }
      if (e.emptyPrompt && e.directInput) {
        e.emptyPrompt.addEventListener('click', () => e.directInput.click());
      }

      // Zoom slider & mouse wheel
      e.zoomSlider.addEventListener('input', () => {
        this.applyZoomPercent(Number(e.zoomSlider.value));
      });
      e.frame.addEventListener(
        'wheel',
        (ev) => {
          if (!this.hasImage) return;
          ev.preventDefault();
          const currentPct = Number(e.zoomSlider.value) || 100;
          const nextPct = Math.max(50, Math.min(300, currentPct + (ev.deltaY < 0 ? 10 : -10)));
          e.zoomSlider.value = String(nextPct);
          this.applyZoomPercent(nextPct);
        },
        { passive: false }
      );

      // Fine straighten angle slider
      e.angleSlider.addEventListener('input', () => {
        this.fineAngle = Number(e.angleSlider.value) || 0;
        e.angleVal.textContent = `${this.fineAngle > 0 ? '+' : ''}${this.fineAngle}°`;
        this.renderTransform();
      });

      // Pointer drag (mouse, trackpad, touch, stylus)
      e.img.addEventListener('pointerdown', (ev) => {
        if (!this.hasImage) return;
        ev.preventDefault();
        try { e.img.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
        this.dragging = true;
        e.img.style.cursor = 'grabbing';
        this.dragStartX = ev.clientX;
        this.dragStartY = ev.clientY;
        this.originX = this.posX;
        this.originY = this.posY;
      });
      e.img.addEventListener('pointermove', (ev) => {
        if (!this.dragging) return;
        this.posX = this.originX + (ev.clientX - this.dragStartX);
        this.posY = this.originY + (ev.clientY - this.dragStartY);
        this.renderTransform();
      });
      const stopDrag = () => {
        this.dragging = false;
        e.img.style.cursor = 'grab';
      };
      e.img.addEventListener('pointerup', stopDrag);
      e.img.addEventListener('pointercancel', stopDrag);

      // Sliders (Light & Color)
      const bindSlider = (el, key, valEl, unit) => {
        if (!el || !valEl) return;
        el.addEventListener('input', () => {
          const val = Number(el.value);
          this.filters[key] = val;
          valEl.textContent = unit === '°' ? `${val > 0 ? '+' : ''}${val}°` : `${val}${unit}`;
          this.renderTransform();
        });
      };
      bindSlider(e.brightSlider, 'brightness', e.brightVal, '%');
      bindSlider(e.contrastSlider, 'contrast', e.contrastVal, '%');
      bindSlider(e.satSlider, 'saturation', e.satVal, '%');
      bindSlider(e.warmSlider, 'warmth', e.warmVal, '%');
      bindSlider(e.hueSlider, 'hue', e.hueVal, '°');
      bindSlider(e.graySlider, 'grayscale', e.grayVal, '%');
      bindSlider(e.vigSlider, 'vignette', e.vigVal, '%');

      // Rotate & Flip
      e.rotLeftBtn.addEventListener('click', () => {
        this.rotation = (this.rotation + 270) % 360;
        this.renderTransform();
      });
      e.rotRightBtn.addEventListener('click', () => {
        this.rotation = (this.rotation + 90) % 360;
        this.renderTransform();
      });
      e.flipHBtn.addEventListener('click', () => {
        this.flipH = !this.flipH;
        this.renderTransform();
      });
      e.flipVBtn.addEventListener('click', () => {
        this.flipV = !this.flipV;
        this.renderTransform();
      });

      // One-Click Smart Auto Enhance (pure local canvas analysis)
      if (e.autoBtn) {
        e.autoBtn.addEventListener('click', () => this.autoEnhance());
      }

      // Biometric Passport Guide Toggle
      e.bioToggle.addEventListener('click', () => {
        const isHidden = e.bioGuide.classList.toggle('hidden');
        e.bioToggle.classList.toggle('btn-primary', !isHidden);
      });

      // Hold-to-Compare Original
      const startCompare = () => {
        this.comparing = true;
        this.renderTransform();
      };
      const endCompare = () => {
        this.comparing = false;
        this.renderTransform();
      };
      e.compareBtn.addEventListener('pointerdown', startCompare);
      e.compareBtn.addEventListener('pointerup', endCompare);
      e.compareBtn.addEventListener('pointerleave', endCompare);
      e.compareBtn.addEventListener('pointercancel', endCompare);

      // Copy edited photo to clipboard
      e.copyBtn.addEventListener('click', () => this.copyToClipboard());

      // Direct Download JPG / PNG
      if (e.dlJpgBtn) e.dlJpgBtn.addEventListener('click', () => this.downloadDirect('jpeg'));
      if (e.dlPngBtn) e.dlPngBtn.addEventListener('click', () => this.downloadDirect('png'));

      // Apply light & color to ALL photos on sheet
      if (e.applyAllBtn) {
        e.applyAllBtn.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onApplyFiltersAll) {
            this.callbacks.onApplyFiltersAll(Object.assign({}, this.filters));
          }
        });
      }

      e.resetBtn.addEventListener('click', () => {
        this.rotation = 0;
        this.fineAngle = 0;
        this.flipH = false;
        this.flipV = false;
        this.filters = Object.assign({}, DEFAULT_FILTERS);
        this.syncSliderUi();
        if (this.hasImage) this.fitToFrame();
        this.renderTransform();
      });

      // Color presets
      e.presetBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-editor-preset');
          if (id && PRESETS[id]) {
            this.filters = Object.assign({}, PRESETS[id]);
            this.syncSliderUi();
            this.renderTransform();
          }
        });
      });

      // Save / Delete / Replace
      e.saveBtn.addEventListener('click', () => this.save());
      e.deleteBtn.addEventListener('click', () => {
        if (this.activeSlotIndex === null) return;
        const idx = this.activeSlotIndex;
        this.close();
        if (this.callbacks && this.callbacks.onDelete) this.callbacks.onDelete(idx);
      });
      e.replaceBtn.addEventListener('click', () => e.replaceInput.click());
      e.replaceInput.addEventListener('change', (ev) => {
        const file = ev.target.files && ev.target.files[0];
        ev.target.value = '';
        if (!file) return;
        if (this.activeSlotIndex === null) {
          this.loadLocalFile(file);
          return;
        }
        const idx = this.activeSlotIndex;
        this.close();
        if (this.callbacks && this.callbacks.onReplace) this.callbacks.onReplace(idx, file);
      });

      window.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && this.isOpen()) this.close();
      });
    },

    isOpen() {
      return this.els.modal && !this.els.modal.classList.contains('hidden');
    },

    releaseStandaloneUrl() {
      if (this.standaloneUrl && this.standaloneUrl.startsWith('blob:')) {
        try { URL.revokeObjectURL(this.standaloneUrl); } catch { /* ignore */ }
      }
      this.standaloneUrl = null;
    },

    updateActionButtons(duplicateCount) {
      const e = this.els;
      const isSlot = this.activeSlotIndex !== null;
      e.saveBtn.textContent = isSlot ? 'Save 300 DPI' : `Add to Sheet (${duplicateCount || 2}×)`;
      e.saveBtn.disabled = !this.hasImage;
      if (e.dlJpgBtn) e.dlJpgBtn.disabled = !this.hasImage;
      if (e.dlPngBtn) e.dlPngBtn.disabled = !this.hasImage;
      if (e.autoBtn) e.autoBtn.disabled = !this.hasImage;
      if (e.copyBtn) e.copyBtn.disabled = !this.hasImage;
      e.replaceBtn.classList.toggle('hidden', !isSlot);
      e.deleteBtn.classList.toggle('hidden', !isSlot);
    },

    configureFrame(photoWidthMm, photoHeightMm) {
      const maxSide = 290;
      const aspect = photoWidthMm / Math.max(1, photoHeightMm);
      this.frameW = aspect >= 1 ? maxSide : Math.round(maxSide * aspect);
      this.frameH = aspect >= 1 ? Math.round(maxSide / aspect) : maxSide;
      this.els.frame.style.width = `${this.frameW}px`;
      this.els.frame.style.height = `${this.frameH}px`;
    },

    open(slotIndex, photoItem, photoWidthMm, photoHeightMm, duplicateCount) {
      const e = this.els;
      this.releaseStandaloneUrl();
      this.activeSlotIndex = slotIndex;
      this.sourceName = (photoItem && photoItem.sourceName) || 'edited-photo';
      this.photoUrl = photoItem.url;
      this.photoW = photoWidthMm;
      this.photoH = photoHeightMm;
      this.rotation = photoItem.rotation || 0;
      this.fineAngle = 0;
      this.flipH = Boolean(photoItem.flipH);
      this.flipV = Boolean(photoItem.flipV);
      this.comparing = false;
      this.hasImage = false;
      this.filters = normalizeFilters(photoItem.filters);

      this.configureFrame(photoWidthMm, photoHeightMm);
      if (e.emptyPrompt) e.emptyPrompt.classList.add('hidden');
      e.sub.textContent = `Output ${photoWidthMm} × ${photoHeightMm} mm · 300 DPI Max Quality`;
      this.syncSliderUi();
      this.updateActionButtons(duplicateCount);
      this.loadImageElement(photoItem.url);

      e.modal.classList.remove('hidden');
      e.modal.setAttribute('aria-hidden', 'false');
    },

    openStandalone(photoWidthMm, photoHeightMm, duplicateCount) {
      const e = this.els;
      this.releaseStandaloneUrl();
      this.activeSlotIndex = null;
      this.sourceName = 'edited-photo';
      this.photoUrl = '';
      this.photoW = photoWidthMm;
      this.photoH = photoHeightMm;
      this.rotation = 0;
      this.fineAngle = 0;
      this.flipH = false;
      this.flipV = false;
      this.comparing = false;
      this.hasImage = false;
      this.naturalW = 0;
      this.naturalH = 0;
      this.filters = Object.assign({}, DEFAULT_FILTERS);

      this.configureFrame(photoWidthMm, photoHeightMm);
      e.img.style.visibility = 'hidden';
      e.img.removeAttribute('src');
      if (e.emptyPrompt) e.emptyPrompt.classList.remove('hidden');
      e.sub.textContent = `Choose any photo to adjust light, color & crop (${photoWidthMm} × ${photoHeightMm} mm)`;
      this.syncSliderUi();
      this.updateActionButtons(duplicateCount);

      e.modal.classList.remove('hidden');
      e.modal.setAttribute('aria-hidden', 'false');
    },

    loadLocalFile(file) {
      if (!isImageFile(file)) {
        if (this.callbacks && this.callbacks.onError) {
          this.callbacks.onError('Please choose a valid image file (JPG, PNG, WebP).');
        }
        return;
      }
      try {
        this.releaseStandaloneUrl();
        const url = URL.createObjectURL(file);
        this.standaloneUrl = url;
        this.photoUrl = url;
        this.sourceName = file.name.replace(/\.[^.]+$/, '') || 'edited-photo';
        this.rotation = 0;
        this.fineAngle = 0;
        this.flipH = false;
        this.flipV = false;
        this.filters = Object.assign({}, DEFAULT_FILTERS);
        this.syncSliderUi();
        if (this.els.emptyPrompt) this.els.emptyPrompt.classList.add('hidden');
        this.loadImageElement(url);
      } catch {
        if (this.callbacks && this.callbacks.onError) {
          this.callbacks.onError('Could not load that image file.');
        }
      }
    },

    loadImageElement(url) {
      const e = this.els;
      if (!isSafeImageUrl(url)) {
        this.hasImage = false;
        if (e.emptyPrompt) e.emptyPrompt.classList.remove('hidden');
        e.sub.textContent = 'Unsupported image source.';
        if (this.callbacks && this.callbacks.onError) {
          this.callbacks.onError('Blocked unsupported image source.');
        }
        return;
      }
      e.img.style.visibility = 'hidden';
      e.img.onload = () => {
        this.naturalW = e.img.naturalWidth || 1;
        this.naturalH = e.img.naturalHeight || 1;
        this.hasImage = true;
        const effDpiX = Math.round(this.naturalW / (this.photoW / 25.4));
        const effDpiY = Math.round(this.naturalH / (this.photoH / 25.4));
        const effDpi = Math.min(effDpiX, effDpiY);
        e.sub.textContent = `Output ${this.photoW} × ${this.photoH} mm · Source ~${effDpi} DPI · ${this.naturalW}×${this.naturalH} px`;
        this.fitToFrame();
        this.renderTransform();
        e.img.style.visibility = 'visible';
        const dupCount = this.callbacks && this.callbacks.getDuplicateCount ? this.callbacks.getDuplicateCount() : 2;
        this.updateActionButtons(dupCount);
      };
      e.img.onerror = () => {
        this.hasImage = false;
        if (e.emptyPrompt) e.emptyPrompt.classList.remove('hidden');
        e.sub.textContent = 'Could not decode image. Please try another file.';
        const dupCount = this.callbacks && this.callbacks.getDuplicateCount ? this.callbacks.getDuplicateCount() : 2;
        this.updateActionButtons(dupCount);
        if (this.callbacks && this.callbacks.onError) {
          this.callbacks.onError('Unsupported or damaged image file.');
        }
      };
      e.img.src = url;
    },

    close() {
      if (!this.els.modal) return;
      this.els.modal.classList.add('hidden');
      this.els.modal.setAttribute('aria-hidden', 'true');
      this.releaseStandaloneUrl();
      this.activeSlotIndex = null;
      this.dragging = false;
      this.comparing = false;
    },

    syncSliderUi() {
      const e = this.els;
      const f = this.filters;
      e.angleSlider.value = String(this.fineAngle);
      e.angleVal.textContent = `${this.fineAngle > 0 ? '+' : ''}${this.fineAngle}°`;
      e.brightSlider.value = String(f.brightness);
      e.brightVal.textContent = `${f.brightness}%`;
      e.contrastSlider.value = String(f.contrast);
      e.contrastVal.textContent = `${f.contrast}%`;
      e.satSlider.value = String(f.saturation);
      e.satVal.textContent = `${f.saturation}%`;
      e.warmSlider.value = String(f.warmth);
      e.warmVal.textContent = `${f.warmth}%`;
      if (e.hueSlider && e.hueVal) {
        e.hueSlider.value = String(f.hue);
        e.hueVal.textContent = `${f.hue > 0 ? '+' : ''}${f.hue}°`;
      }
      if (e.graySlider && e.grayVal) {
        e.graySlider.value = String(f.grayscale);
        e.grayVal.textContent = `${f.grayscale}%`;
      }
      if (e.vigSlider && e.vigVal) {
        e.vigSlider.value = String(f.vignette);
        e.vigVal.textContent = `${f.vignette}%`;
      }
    },

    autoEnhance() {
      if (!this.hasImage || !this.els.img) return;
      try {
        const sample = document.createElement('canvas');
        sample.width = 64;
        sample.height = 64;
        const sctx = sample.getContext('2d', { willReadFrequently: true });
        sctx.drawImage(this.els.img, 0, 0, 64, 64);
        const data = sctx.getImageData(0, 0, 64, 64).data;
        let sumL = 0;
        let sumL2 = 0;
        let sumSat = 0;
        const n = 64 * 64;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const l = 0.299 * r + 0.587 * g + 0.114 * b;
          sumL += l;
          sumL2 += l * l;
          const mx = Math.max(r, g, b);
          const mn = Math.min(r, g, b);
          sumSat += mx > 0 ? (mx - mn) / mx : 0;
        }
        const meanL = sumL / n;
        const stdL = Math.sqrt(Math.max(0, sumL2 / n - meanL * meanL));
        const meanSat = sumSat / n;

        const targetBright = Math.round(Math.max(88, Math.min(132, 100 + (136 - meanL) * 0.42)));
        const targetContrast = Math.round(Math.max(98, Math.min(128, 100 + (62 - stdL) * 0.48)));
        const targetSat = Math.round(Math.max(100, Math.min(136, 100 + (0.38 - meanSat) * 85)));

        sample.width = 0;
        sample.height = 0;
        this.filters = Object.assign({}, DEFAULT_FILTERS, {
          brightness: targetBright,
          contrast: targetContrast,
          saturation: targetSat,
          warmth: 4,
          hue: 0,
          grayscale: 0,
          vignette: 0,
        });
        this.syncSliderUi();
        this.renderTransform();
        if (this.callbacks && this.callbacks.onInfo) {
          this.callbacks.onInfo('Auto-enhanced light & color!');
        }
      } catch {
        this.filters = Object.assign({}, PRESETS.crisp);
        this.syncSliderUi();
        this.renderTransform();
      }
    },

    fitToFrame() {
      const sx = this.frameW / Math.max(1, this.naturalW);
      const sy = this.frameH / Math.max(1, this.naturalH);
      this.baseScale = Math.max(sx, sy);
      this.scale = this.baseScale;
      this.posX = (this.frameW - this.naturalW * this.baseScale) / 2;
      this.posY = (this.frameH - this.naturalH * this.baseScale) / 2;
      this.els.zoomSlider.value = '100';
      this.els.zoomVal.textContent = '100%';
    },

    applyZoomPercent(pct) {
      if (!this.hasImage) return;
      const clamped = Math.max(50, Math.min(300, Math.round(pct)));
      const newScale = this.baseScale * (clamped / 100);
      const cx = this.frameW / 2;
      const cy = this.frameH / 2;
      const imgCx = (cx - this.posX) / (this.scale || 1);
      const imgCy = (cy - this.posY) / (this.scale || 1);
      this.posX = cx - imgCx * newScale;
      this.posY = cy - imgCy * newScale;
      this.scale = newScale;
      this.els.zoomVal.textContent = `${clamped}%`;
      this.renderTransform();
    },

    renderTransform() {
      const img = this.els.img;
      const vig = this.els.vignetteLayer;
      if (this.hasImage) {
        img.style.width = `${this.naturalW * this.scale}px`;
        img.style.height = `${this.naturalH * this.scale}px`;
        img.style.left = `${this.posX}px`;
        img.style.top = `${this.posY}px`;
      }
      if (this.comparing) {
        img.style.filter = 'none';
        img.style.transform = 'none';
        if (vig) vig.style.background = 'none';
      } else {
        img.style.filter = buildFilterString(this.filters);
        img.style.transform = buildTransformString(this.rotation, this.fineAngle, this.flipH, this.flipV);
        if (vig) {
          const v = (this.filters.vignette || 0) / 100;
          vig.style.background =
            v > 0
              ? `radial-gradient(ellipse at center, transparent 42%, rgba(0, 0, 0, ${(v * 0.85).toFixed(3)}) 100%)`
              : 'none';
        }
      }
    },

    async renderCanvas(mime, quality) {
      if (!isSafeImageUrl(this.photoUrl)) {
        throw new Error('Unsupported image source');
      }
      const pxPerMm = PRINT_DPI / 25.4;
      const targetW = Math.max(1, Math.min(MAX_OFFSCREEN_SIDE, Math.round(this.photoW * pxPerMm)));
      const targetH = Math.max(1, Math.min(MAX_OFFSCREEN_SIDE, Math.round(this.photoH * pxPerMm)));

      const srcImg = new Image();
      if (!this.photoUrl.startsWith('blob:') && !this.photoUrl.startsWith('data:')) {
        srcImg.crossOrigin = 'anonymous';
      }
      await new Promise((resolve, reject) => {
        srcImg.onload = resolve;
        srcImg.onerror = reject;
        srcImg.src = this.photoUrl;
      });

      const out = document.createElement('canvas');
      out.width = targetW;
      out.height = targetH;
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);

      // Exact 1:1 transform match to the editor preview (zero clipping on 90°/270° or straighten angles)
      const ratioX = targetW / Math.max(1, this.frameW);
      const ratioY = targetH / Math.max(1, this.frameH);
      const drawW = this.naturalW * this.scale * ratioX;
      const drawH = this.naturalH * this.scale * ratioY;
      const cx = (this.posX + (this.naturalW * this.scale) / 2) * ratioX;
      const cy = (this.posY + (this.naturalH * this.scale) / 2) * ratioY;
      const totalAngle = this.rotation + this.fineAngle;

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.filter = buildFilterString(this.filters) || 'none';
      ctx.translate(cx, cy);
      if (totalAngle !== 0) ctx.rotate((totalAngle * Math.PI) / 180);
      ctx.scale(this.flipH ? -1 : 1, this.flipV ? -1 : 1);
      ctx.drawImage(srcImg, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      // Bake Vignette overlay into exported image
      const vigStrength = (this.filters.vignette || 0) / 100;
      if (vigStrength > 0) {
        const rad = Math.hypot(targetW, targetH) * 0.56;
        const vg = ctx.createRadialGradient(targetW / 2, targetH / 2, rad * 0.36, targetW / 2, targetH / 2, rad);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, `rgba(0,0,0,${(vigStrength * 0.85).toFixed(3)})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, targetW, targetH);
      }

      const blob = await new Promise((res) => out.toBlob(res, mime, quality));
      out.width = 0; out.height = 0;
      return blob;
    },

    async downloadDirect(format) {
      if (!this.hasImage) return;
      try {
        const mime = format === 'png' ? 'image/png' : 'image/jpeg';
        const ext = format === 'png' ? 'png' : 'jpg';
        const blob = await this.renderCanvas(mime, 0.98);
        if (!blob) throw new Error('Render failed');
        const dlUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = dlUrl;
        const safeName = sanitizeFilenamePart(this.sourceName);
        a.download = `${safeName}-${Math.round(this.photoW)}x${Math.round(this.photoH)}mm-300dpi.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => {
          try { URL.revokeObjectURL(dlUrl); } catch { /* ignore */ }
        }, 4000);
        if (this.callbacks && this.callbacks.onInfo) {
          this.callbacks.onInfo(`Downloaded edited photo (${ext.toUpperCase()})!`);
        }
      } catch {
        if (this.callbacks && this.callbacks.onError) {
          this.callbacks.onError('Could not download edited image.');
        }
      }
    },

    async copyToClipboard() {
      if (!navigator.clipboard || !window.ClipboardItem || !this.hasImage) {
        if (this.callbacks && this.callbacks.onError) {
          this.callbacks.onError('Clipboard image copy is not supported in this browser.');
        }
        return;
      }
      try {
        const blob = await this.renderCanvas('image/png', 1.0);
        if (!blob) throw new Error('Render failed');
        await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
        if (this.callbacks && this.callbacks.onInfo) {
          this.callbacks.onInfo('Edited photo copied to clipboard!');
        }
      } catch {
        if (this.callbacks && this.callbacks.onError) {
          this.callbacks.onError('Could not copy image to clipboard.');
        }
      }
    },

    async save() {
      if (!this.hasImage) return;
      const btn = this.els.saveBtn;
      const origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Saving…';

      try {
        const blob = await this.renderCanvas('image/jpeg', 0.98);
        if (!blob) throw new Error('Export failed');
        const newUrl = URL.createObjectURL(blob);
        const idx = this.activeSlotIndex;
        const name = this.sourceName;
        this.close();
        if (idx === null) {
          if (this.callbacks && this.callbacks.onAddNew) this.callbacks.onAddNew(newUrl, name);
        } else if (this.callbacks && this.callbacks.onSave) {
          this.callbacks.onSave(idx, newUrl);
        }
      } catch {
        if (this.callbacks && this.callbacks.onError) {
          this.callbacks.onError('Could not save edited image.');
        }
      } finally {
        btn.disabled = false;
        btn.textContent = origText;
      }
    },
  };

  window.PhotoEditor = PhotoEditor;
})(window);

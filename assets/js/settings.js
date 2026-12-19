/**
 * PhotoSheet Pro — Preferences & Persistence Manager
 * Stores theme, accent palette, motion, performance, and layout defaults in localStorage.
 */
(function (window) {
  'use strict';

  const STORAGE_KEY = 'photosheet_pro_settings_v4';

  const ALLOWED_THEMES = new Set(['dark', 'light']);
  const ALLOWED_ACCENTS = new Set(['gold', 'amber', 'slate', 'emerald', 'blue', 'rose', 'cyan', 'violet']);
  const ALLOWED_BG_MODES = new Set(['solar', 'aurora', 'gradient']);
  const ALLOWED_PAPER_SIZES = new Set(['a4', 'us-letter', 'a5', 'a6']);
  const ALLOWED_PHOTO_SIZES = new Set(['4x6', '5x7', '9x13', '30x40', '35x50', '35x45', '4.5', 'custom']);
  const ALLOWED_ORIENTATIONS = new Set(['portrait', 'landscape']);
  const ALLOWED_LAYOUT_MODES = new Set(['normal', 'custom']);
  const ALLOWED_BORDER_STYLES = new Set(['solid', 'dashed', 'dotted']);
  const ALLOWED_PRINT_QUALITIES = new Set(['standard', 'better', 'ultra', 'max']);
  const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

  const DEFAULT_MARGINS = { top: 0, bottom: 0, left: 0, right: 0 };

  const DEFAULT_SETTINGS = {
    theme: 'dark', // 'dark' | 'light'
    accent: 'gold', // 'gold' | 'amber' | 'slate' | 'emerald' | 'blue' | 'rose'
    animations: true,
    performanceMode: false,
    sidebarDefaultOpen: true,
    defaultPaperSize: 'a4',
    defaultPhotoSize: '35x45',
    defaultDuplicateCount: 2,
    backgroundMode: 'solar', // 'solar' | 'aurora' | 'gradient'
    showDpiWarnings: true,
    paperViewZoom: 0, // 0 = Auto Fit Width, 25..180 = manual screen zoom %
    paperColor: '#ffffff',
    // Full workspace layout & style persistence
    paperOrientation: 'portrait',
    photoOrientation: 'portrait',
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    customPhotoW: 35,
    customPhotoH: 45,
    gapMm: 0.5,
    layoutMode: 'normal',
    customCols: 6,
    customRows: 8,
    autoCenter: false,
    borderColor: '#000000',
    borderWidth: 1,
    borderStyleType: 'solid',
    showBorderOnSelect: false,
    cornerRadiusMm: 0,
    showCutMarks: false,
    cutMarkColor: '#0f172a',
    showCalibrationRuler: false,
    showSheetRulers: false,
    sheetLabel: '',
    printQuality: 'better', // 'standard' | 'better' | 'ultra' | 'max'
  };

  function cloneDefaults() {
    return Object.assign({}, DEFAULT_SETTINGS, {
      margins: Object.assign({}, DEFAULT_MARGINS),
    });
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function clampNumber(val, min, max, fallback) {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(min, Math.min(max, num));
  }

  function clampInt(val, min, max, fallback) {
    const num = parseInt(val, 10);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(min, Math.min(max, num));
  }

  function sanitizeHex(val, fallback) {
    return typeof val === 'string' && HEX_COLOR_RE.test(val) ? val.toLowerCase() : fallback;
  }

  function sanitizeLabel(val) {
    if (typeof val !== 'string') return '';
    return val.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 160);
  }

  function sanitizeMargins(raw, fallback) {
    const base = fallback && typeof fallback === 'object' ? fallback : DEFAULT_MARGINS;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return {
        top: clampNumber(base.top, 0, 100, 0),
        bottom: clampNumber(base.bottom, 0, 100, 0),
        left: clampNumber(base.left, 0, 100, 0),
        right: clampNumber(base.right, 0, 100, 0),
      };
    }
    return {
      top: hasOwn(raw, 'top') ? clampNumber(raw.top, 0, 100, 0) : clampNumber(base.top, 0, 100, 0),
      bottom: hasOwn(raw, 'bottom') ? clampNumber(raw.bottom, 0, 100, 0) : clampNumber(base.bottom, 0, 100, 0),
      left: hasOwn(raw, 'left') ? clampNumber(raw.left, 0, 100, 0) : clampNumber(base.left, 0, 100, 0),
      right: hasOwn(raw, 'right') ? clampNumber(raw.right, 0, 100, 0) : clampNumber(base.right, 0, 100, 0),
    };
  }

  /**
   * Strict allowlist sanitizer: copies only known keys with validated types/ranges.
   * Blocks unknown properties, prototype pollution keys, and tampered storage values.
   */
  function sanitizeSettings(raw, base) {
    const out = base ? Object.assign({}, cloneDefaults(), base, { margins: Object.assign({}, DEFAULT_MARGINS, base.margins) }) : cloneDefaults();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

    if (hasOwn(raw, 'theme') && ALLOWED_THEMES.has(raw.theme)) out.theme = raw.theme;
    if (hasOwn(raw, 'accent') && ALLOWED_ACCENTS.has(raw.accent)) out.accent = raw.accent;
    if (hasOwn(raw, 'animations') && typeof raw.animations === 'boolean') out.animations = raw.animations;
    if (hasOwn(raw, 'performanceMode') && typeof raw.performanceMode === 'boolean') out.performanceMode = raw.performanceMode;
    if (hasOwn(raw, 'sidebarDefaultOpen') && typeof raw.sidebarDefaultOpen === 'boolean') out.sidebarDefaultOpen = raw.sidebarDefaultOpen;
    if (hasOwn(raw, 'defaultPaperSize') && ALLOWED_PAPER_SIZES.has(raw.defaultPaperSize)) out.defaultPaperSize = raw.defaultPaperSize;
    if (hasOwn(raw, 'defaultPhotoSize') && ALLOWED_PHOTO_SIZES.has(raw.defaultPhotoSize)) out.defaultPhotoSize = raw.defaultPhotoSize;
    if (hasOwn(raw, 'defaultDuplicateCount')) out.defaultDuplicateCount = clampInt(raw.defaultDuplicateCount, 1, 12, out.defaultDuplicateCount);
    if (hasOwn(raw, 'backgroundMode')) {
      if (raw.backgroundMode === 'minimal') out.backgroundMode = 'solar';
      else if (ALLOWED_BG_MODES.has(raw.backgroundMode)) out.backgroundMode = raw.backgroundMode;
    }
    if (hasOwn(raw, 'showDpiWarnings') && typeof raw.showDpiWarnings === 'boolean') out.showDpiWarnings = raw.showDpiWarnings;
    if (hasOwn(raw, 'paperViewZoom')) {
      const z = clampInt(raw.paperViewZoom, 0, 180, 0);
      out.paperViewZoom = z >= 25 ? z : 0;
    }
    if (hasOwn(raw, 'paperColor')) out.paperColor = sanitizeHex(raw.paperColor, out.paperColor);

    if (hasOwn(raw, 'paperOrientation') && ALLOWED_ORIENTATIONS.has(raw.paperOrientation)) out.paperOrientation = raw.paperOrientation;
    if (hasOwn(raw, 'photoOrientation') && ALLOWED_ORIENTATIONS.has(raw.photoOrientation)) out.photoOrientation = raw.photoOrientation;
    if (hasOwn(raw, 'margins')) out.margins = sanitizeMargins(raw.margins, out.margins);
    if (hasOwn(raw, 'customPhotoW')) out.customPhotoW = clampNumber(raw.customPhotoW, 5, 300, out.customPhotoW);
    if (hasOwn(raw, 'customPhotoH')) out.customPhotoH = clampNumber(raw.customPhotoH, 5, 300, out.customPhotoH);
    if (hasOwn(raw, 'gapMm')) out.gapMm = clampNumber(raw.gapMm, 0, 20, out.gapMm);
    if (hasOwn(raw, 'layoutMode') && ALLOWED_LAYOUT_MODES.has(raw.layoutMode)) out.layoutMode = raw.layoutMode;
    if (hasOwn(raw, 'customCols')) out.customCols = clampInt(raw.customCols, 1, 50, out.customCols);
    if (hasOwn(raw, 'customRows')) out.customRows = clampInt(raw.customRows, 1, 50, out.customRows);
    if (hasOwn(raw, 'autoCenter') && typeof raw.autoCenter === 'boolean') out.autoCenter = raw.autoCenter;
    if (hasOwn(raw, 'borderColor')) out.borderColor = sanitizeHex(raw.borderColor, out.borderColor);
    if (hasOwn(raw, 'borderWidth')) out.borderWidth = clampNumber(raw.borderWidth, 0, 10, out.borderWidth);
    if (hasOwn(raw, 'borderStyleType') && ALLOWED_BORDER_STYLES.has(raw.borderStyleType)) out.borderStyleType = raw.borderStyleType;
    if (hasOwn(raw, 'showBorderOnSelect') && typeof raw.showBorderOnSelect === 'boolean') out.showBorderOnSelect = raw.showBorderOnSelect;
    if (hasOwn(raw, 'cornerRadiusMm')) out.cornerRadiusMm = clampNumber(raw.cornerRadiusMm, 0, 10, out.cornerRadiusMm);
    if (hasOwn(raw, 'showCutMarks') && typeof raw.showCutMarks === 'boolean') out.showCutMarks = raw.showCutMarks;
    if (hasOwn(raw, 'cutMarkColor')) out.cutMarkColor = sanitizeHex(raw.cutMarkColor, out.cutMarkColor);
    if (hasOwn(raw, 'showCalibrationRuler') && typeof raw.showCalibrationRuler === 'boolean') out.showCalibrationRuler = raw.showCalibrationRuler;
    if (hasOwn(raw, 'showSheetRulers') && typeof raw.showSheetRulers === 'boolean') out.showSheetRulers = raw.showSheetRulers;
    if (hasOwn(raw, 'sheetLabel')) out.sheetLabel = sanitizeLabel(raw.sheetLabel);
    if (hasOwn(raw, 'printQuality') && ALLOWED_PRINT_QUALITIES.has(raw.printQuality)) out.printQuality = raw.printQuality;

    return out;
  }

  const DEFAULT_UPGRADE_FLAG = 'photosheet_pro_solar_cursor_v1';

  function loadSettings() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        window.localStorage.setItem(DEFAULT_UPGRADE_FLAG, '1');
        return cloneDefaults();
      }
      const parsed = JSON.parse(raw);
      const cleaned = sanitizeSettings(parsed);
      if (cleaned.accent === 'cyan' || cleaned.accent === 'violet') {
        cleaned.accent = 'gold';
      }
      // One-time upgrade so returning users immediately get the Solar System background & animated cursor by default
      if (!window.localStorage.getItem(DEFAULT_UPGRADE_FLAG)) {
        cleaned.backgroundMode = 'solar';
        cleaned.animations = true;
        cleaned.performanceMode = false;
        window.localStorage.setItem(DEFAULT_UPGRADE_FLAG, '1');
        saveSettings(cleaned);
      }
      return cleaned;
    } catch {
      return cloneDefaults();
    }
  }

  function saveSettings(settings) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizeSettings(settings)));
    } catch {
      // Ignore storage quota or private browsing errors cleanly
    }
  }

  function applySettingsToDom(settings) {
    const html = document.documentElement;
    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    html.setAttribute('data-theme', settings.theme === 'light' ? 'light' : 'dark');
    html.setAttribute('data-accent', ALLOWED_ACCENTS.has(settings.accent) ? settings.accent : 'gold');
    html.setAttribute('data-animations', settings.animations && !prefersReduced ? 'on' : 'off');
    html.setAttribute('data-performance', settings.performanceMode ? 'on' : 'off');
    if (document.body) {
      document.body.setAttribute('data-bg-mode', ALLOWED_BG_MODES.has(settings.backgroundMode) ? settings.backgroundMode : 'solar');
    }
  }

  const SettingsManager = {
    defaults: DEFAULT_SETTINGS,
    current: loadSettings(),

    init() {
      this.current = loadSettings();
      applySettingsToDom(this.current);
      return this.current;
    },

    get(key) {
      return hasOwn(this.current, key) ? this.current[key] : undefined;
    },

    update(partial) {
      this.current = sanitizeSettings(partial, this.current);
      saveSettings(this.current);
      applySettingsToDom(this.current);
      window.dispatchEvent(new CustomEvent('photosheet:settings-changed', { detail: this.current }));
      return this.current;
    },

    reset() {
      this.current = cloneDefaults();
      saveSettings(this.current);
      applySettingsToDom(this.current);
      window.dispatchEvent(new CustomEvent('photosheet:settings-changed', { detail: this.current }));
      return this.current;
    },

    sanitize: sanitizeSettings,
  };

  window.AppSettings = SettingsManager;
})(window);

/**
 * PhotoSheet Pro — Preferences & Persistence Manager
 * Stores theme, accent palette, motion, performance, and layout defaults in localStorage.
 */
(function (window) {
  'use strict';

  const STORAGE_KEY = 'photosheet_pro_settings_v4';

  const DEFAULT_SETTINGS = {
    theme: 'dark', // 'dark' | 'light'
    accent: 'cyan', // 'cyan' | 'violet' | 'blue' | 'emerald' | 'rose' | 'amber'
    animations: true,
    performanceMode: false,
    sidebarDefaultOpen: true,
    defaultPaperSize: 'a4',
    defaultPhotoSize: '35x45',
    defaultDuplicateCount: 2,
    backgroundMode: 'aurora', // 'aurora' | 'gradient' | 'minimal'
    showDpiWarnings: true,
    paperViewZoom: 0, // 0 = Auto Fit Width, 25..180 = manual screen zoom %
    paperColor: '#ffffff',
  };

  function loadSettings() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, DEFAULT_SETTINGS);
      const parsed = JSON.parse(raw);
      return Object.assign({}, DEFAULT_SETTINGS, parsed);
    } catch {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  function saveSettings(settings) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota or private browsing errors cleanly
    }
  }

  function applySettingsToDom(settings) {
    const html = document.documentElement;
    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    html.setAttribute('data-theme', settings.theme === 'light' ? 'light' : 'dark');
    html.setAttribute('data-accent', settings.accent || 'cyan');
    html.setAttribute('data-animations', settings.animations && !prefersReduced ? 'on' : 'off');
    html.setAttribute('data-performance', settings.performanceMode ? 'on' : 'off');
    if (document.body) {
      document.body.setAttribute('data-bg-mode', settings.backgroundMode || 'aurora');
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
      return this.current[key];
    },

    update(partial) {
      this.current = Object.assign({}, this.current, partial);
      saveSettings(this.current);
      applySettingsToDom(this.current);
      window.dispatchEvent(new CustomEvent('photosheet:settings-changed', { detail: this.current }));
      return this.current;
    },

    reset() {
      this.current = Object.assign({}, DEFAULT_SETTINGS);
      saveSettings(this.current);
      applySettingsToDom(this.current);
      window.dispatchEvent(new CustomEvent('photosheet:settings-changed', { detail: this.current }));
      return this.current;
    },
  };

  window.AppSettings = SettingsManager;
})(window);

export type PaperSizeKey = 'a4' | 'us-letter' | 'a5' | 'a6';

export type PhotoSizeKey =
  | '4x6'
  | '5x7'
  | '9x13'
  | '30x40'
  | '35x50'
  | '35x45'
  | '4.5'
  | 'custom';

export type LayoutMode = 'normal' | 'custom';

export type Orientation = 'portrait' | 'landscape';

export type BackdropMode = 'aurora' | 'cyber' | 'prism' | 'light';

export type PanelTab = 'upload' | 'layout' | 'style' | 'export';

export interface Margins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface PhotoFilters {
  brightness: number; // 50 - 200 (%)
  contrast: number; // 50 - 200 (%)
  saturation: number; // 0 - 200 (%)
  warmth: number; // 0 - 100 (sepia %)
  grayscale: number; // 0 - 100 (%)
}

export interface PhotoItem {
  id: string;
  url: string;
  sourceName: string;
  filters: PhotoFilters;
  rotation: number; // 0, 90, 180, 270
  flipH: boolean;
  flipV: boolean;
  borderStyle: string; // e.g. '0pt solid black' or '1pt solid #000000'
  createdAt: number;
}

export interface GridMetrics {
  paperW: number;
  paperH: number;
  photoW: number;
  photoH: number;
  gapMm: number;
  printableW: number;
  printableH: number;
  cols: number;
  rows: number;
  photosPerPage: number;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning';
}

export interface FilterPreset {
  id: string;
  label: string;
  filters: PhotoFilters;
  swatch: string;
}

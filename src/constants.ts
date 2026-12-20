import { BackdropMode, FilterPreset, PaperSizeKey, PhotoFilters, PhotoSizeKey } from './types';

export const DEFAULT_GAP_MM = 0.5;
export const PRINT_DPI = 300;
export const NO_BORDER_STYLE = '0pt solid black';

export const DEFAULT_FILTERS: PhotoFilters = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  grayscale: 0,
};

export const PAPER_SIZES: Record<
  PaperSizeKey,
  { w: number; h: number; label: string; shortLabel: string }
> = {
  a4: {
    w: 210,
    h: 297,
    label: 'A4 (210 × 297 mm)',
    shortLabel: 'A4',
  },
  'us-letter': {
    w: 215.9,
    h: 279.4,
    label: 'US Letter (8.5 × 11 in)',
    shortLabel: 'US Letter',
  },
  a5: {
    w: 148,
    h: 210,
    label: 'A5 (148 × 210 mm)',
    shortLabel: 'A5',
  },
  a6: {
    w: 105,
    h: 148,
    label: 'A6 (105 × 148 mm)',
    shortLabel: 'A6',
  },
};

export const PHOTO_SIZES: Record<
  Exclude<PhotoSizeKey, 'custom'>,
  { w: number; h: number; label: string; shortLabel: string }
> = {
  '4x6': { w: 102, h: 152, label: '4×6 in (102×152 mm)', shortLabel: '4×6 in' },
  '5x7': { w: 127, h: 178, label: '5×7 in (127×178 mm)', shortLabel: '5×7 in' },
  '9x13': { w: 90, h: 130, label: '3.5×5 in (90×130 mm)', shortLabel: '3.5×5 in' },
  '30x40': { w: 30, h: 40, label: '30×40 mm (Passport)', shortLabel: '30×40 mm' },
  '35x50': { w: 35, h: 50, label: '35×50 mm (ID/Visa)', shortLabel: '35×50 mm' },
  '35x45': { w: 35, h: 45, label: '35×45 mm (ID/Visa)', shortLabel: '35×45 mm' },
  '4.5': { w: 45, h: 45, label: 'Default (45×45 mm)', shortLabel: '45×45 mm' },
};

export const DUPLICATE_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 1, label: '1 (Original only)' },
  { value: 2, label: '2 (Original +1)' },
  { value: 3, label: '3 copies' },
  { value: 4, label: '4 copies' },
  { value: 5, label: '5 copies' },
  { value: 6, label: '6 copies' },
  { value: 8, label: '8 copies' },
  { value: 10, label: '10 copies' },
  { value: 12, label: '12 copies' },
  { value: 16, label: '16 copies' },
  { value: 20, label: '20 copies' },
];

export const FILTER_PRESETS: FilterPreset[] = [
  {
    id: 'original',
    label: 'Original',
    filters: { brightness: 100, contrast: 100, saturation: 100, warmth: 0, grayscale: 0 },
    swatch: 'from-slate-400 to-slate-600',
  },
  {
    id: 'crisp',
    label: 'Crisp Portrait',
    filters: { brightness: 106, contrast: 112, saturation: 112, warmth: 0, grayscale: 0 },
    swatch: 'from-cyan-400 to-blue-600',
  },
  {
    id: 'passport',
    label: 'Passport Clean',
    filters: { brightness: 112, contrast: 108, saturation: 94, warmth: 0, grayscale: 0 },
    swatch: 'from-emerald-400 to-teal-600',
  },
  {
    id: 'warm',
    label: 'Warm Portrait',
    filters: { brightness: 105, contrast: 106, saturation: 108, warmth: 24, grayscale: 0 },
    swatch: 'from-amber-400 to-orange-600',
  },
  {
    id: 'vivid',
    label: 'Vivid Color',
    filters: { brightness: 104, contrast: 114, saturation: 138, warmth: 0, grayscale: 0 },
    swatch: 'from-fuchsia-500 to-violet-600',
  },
  {
    id: 'bw',
    label: 'B&W Print',
    filters: { brightness: 105, contrast: 120, saturation: 100, warmth: 0, grayscale: 100 },
    swatch: 'from-zinc-200 to-zinc-700',
  },
];

export const BACKDROP_OPTIONS: Array<{
  id: BackdropMode;
  label: string;
  swatch: string;
}> = [
  { id: 'aurora', label: 'Aurora Motion', swatch: 'from-indigo-500 via-fuchsia-500 to-cyan-400' },
  { id: 'cyber', label: 'Cyber Grid', swatch: 'from-blue-600 via-cyan-500 to-emerald-400' },
  { id: 'prism', label: 'Sunset Prism', swatch: 'from-rose-500 via-amber-400 to-violet-600' },
  { id: 'light', label: 'Bright Desk', swatch: 'from-sky-200 via-white to-indigo-200' },
];

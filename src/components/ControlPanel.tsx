import React, { useState } from 'react';
import {
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  LayoutGrid,
  Palette,
  Printer,
  RefreshCw,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { BACKDROP_OPTIONS, DUPLICATE_OPTIONS, PAPER_SIZES, PHOTO_SIZES } from '../constants';
import {
  BackdropMode,
  GridMetrics,
  LayoutMode,
  Margins,
  Orientation,
  PanelTab,
  PaperSizeKey,
  PhotoSizeKey,
} from '../types';

interface ControlPanelProps {
  isOpen: boolean;
  activeTab: PanelTab;
  showPaper: boolean;
  backdropMode: BackdropMode;
  paperSize: PaperSizeKey;
  paperOrientation: Orientation;
  margins: Margins;
  photoSize: PhotoSizeKey;
  photoOrientation: Orientation;
  customPhotoW: number;
  customPhotoH: number;
  gapMm: number;
  layoutMode: LayoutMode;
  customCols: number;
  customRows: number;
  metrics: GridMetrics;
  selectionMode: boolean;
  showBorderOnSelect: boolean;
  applyToAll: boolean;
  borderColor: string;
  borderWidth: number;
  cornerRadiusMm: number;
  showCutMarks: boolean;
  sheetLabel: string;
  duplicateCount: number;
  selectedCount: number;
  totalPhotos: number;
  totalPages: number;
  isExporting: boolean;
  onTabChange: (tab: PanelTab) => void;
  onToggleOpen: () => void;
  onTogglePaper: () => void;
  onBackdropChange: (mode: BackdropMode) => void;
  onPaperSizeChange: (size: PaperSizeKey) => void;
  onPaperOrientationChange: (ori: Orientation) => void;
  onMarginChange: (side: keyof Margins, value: number) => void;
  onPhotoSizeChange: (size: PhotoSizeKey) => void;
  onPhotoOrientationChange: (ori: Orientation) => void;
  onCustomPhotoWChange: (w: number) => void;
  onCustomPhotoHChange: (h: number) => void;
  onGapMmChange: (gap: number) => void;
  onLayoutModeChange: (mode: LayoutMode) => void;
  onCustomColsChange: (cols: number) => void;
  onCustomRowsChange: (rows: number) => void;
  onApplyLayout: () => void;
  onSelectionModeChange: (enabled: boolean) => void;
  onShowBorderOnSelectChange: (enabled: boolean) => void;
  onApplyToAllChange: (enabled: boolean) => void;
  onBorderColorChange: (color: string) => void;
  onBorderWidthChange: (width: number) => void;
  onCornerRadiusChange: (r: number) => void;
  onShowCutMarksChange: (enabled: boolean) => void;
  onSheetLabelChange: (label: string) => void;
  onApplyBorder: () => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onDuplicateSelected: () => void;
  onRotateSelected: () => void;
  onDeleteSelected: () => void;
  onFillRemainingSheet: () => void;
  onDuplicateCountChange: (count: number) => void;
  onMultiUploadClick: () => void;
  onSingleUploadClick: () => void;
  onPrint: () => void;
  onExportSheet: (format: 'jpeg' | 'png') => void;
  onClearAllPhotos: () => void;
}

const TABS: Array<{
  id: PanelTab;
  label: string;
  icon: React.FC<{ className?: string }>;
  activeClass: string;
}> = [
  {
    id: 'upload',
    label: 'Upload',
    icon: Upload,
    activeClass: 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/25',
  },
  {
    id: 'layout',
    label: 'Layout',
    icon: LayoutGrid,
    activeClass: 'bg-gradient-to-r from-violet-500 to-indigo-500 text-white shadow-lg shadow-violet-500/25',
  },
  {
    id: 'style',
    label: 'Style',
    icon: Palette,
    activeClass: 'bg-gradient-to-r from-fuchsia-500 to-rose-500 text-white shadow-lg shadow-fuchsia-500/25',
  },
  {
    id: 'export',
    label: 'Export',
    icon: Download,
    activeClass: 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/25',
  },
];

export const ControlPanel: React.FC<ControlPanelProps> = (props) => {
  const {
    isOpen,
    activeTab,
    showPaper,
    backdropMode,
    paperSize,
    paperOrientation,
    margins,
    photoSize,
    photoOrientation,
    customPhotoW,
    customPhotoH,
    gapMm,
    layoutMode,
    customCols,
    customRows,
    metrics,
    selectionMode,
    showBorderOnSelect,
    applyToAll,
    borderColor,
    borderWidth,
    cornerRadiusMm,
    showCutMarks,
    sheetLabel,
    duplicateCount,
    selectedCount,
    totalPhotos,
    totalPages,
    isExporting,
  } = props;

  const [confirmClear, setConfirmClear] = useState(false);

  const parseNum = (raw: string, fallback = 0) => {
    const val = parseFloat(raw);
    return Number.isFinite(val) && val >= 0 ? val : fallback;
  };

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 3500);
      return;
    }
    setConfirmClear(false);
    props.onClearAllPhotos();
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={props.onToggleOpen}
          className="no-print btn-shimmer fixed top-[74px] right-4 z-30 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-4 py-2.5 text-xs font-bold text-white shadow-[0_10px_30px_rgba(99,102,241,0.45)] transition-transform hover:scale-105 cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Control Panel
        </button>
      )}

      {isOpen && (
        <div
          onClick={props.onToggleOpen}
          className="no-print fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        aria-label="App controls"
        className={`no-print glass-panel fixed top-14 right-0 bottom-0 z-40 flex w-[348px] max-w-[92vw] flex-col border-l border-white/12 transition-transform duration-250 ease-out lg:relative lg:top-0 lg:z-20 ${
          isOpen ? 'translate-x-0' : 'translate-x-full lg:hidden'
        }`}
      >
        {/* Colorful Tab Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5">
          <div className="grid flex-1 grid-cols-4 gap-1 rounded-xl bg-white/5 p-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => props.onTabChange(tab.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-bold transition-all duration-150 whitespace-nowrap cursor-pointer ${
                    active ? tab.activeClass : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={props.onToggleOpen}
            aria-label="Hide panel"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Body */}
        <div key={activeTab} className="pro-scroll animate-tab-fade flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* ==================== UPLOAD TAB ==================== */}
          {activeTab === 'upload' && (
            <>
              <div className="rounded-xl border border-emerald-400/20 bg-gradient-to-br from-emerald-500/12 via-cyan-500/8 to-transparent p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-200">Quick Upload</span>
                  <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
                    {totalPhotos} placed · {totalPages} sheet{totalPages === 1 ? '' : 's'}
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="duplicate-count"
                    className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-300"
                  >
                    <Copy className="h-3.5 w-3.5 text-cyan-400" />
                    Duplicates (N total copies per photo)
                  </label>
                  <select
                    id="duplicate-count"
                    value={duplicateCount}
                    onChange={(e) => props.onDuplicateCountChange(Number(e.target.value) || 1)}
                    className="pro-select w-full rounded-lg border border-cyan-400/30 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-white outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/25"
                  >
                    {DUPLICATE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={props.onMultiUploadClick}
                  className="btn-shimmer flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/25 transition-transform hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  Choose Photos ({duplicateCount}× each)
                </button>

                <button
                  type="button"
                  onClick={props.onSingleUploadClick}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600/85 to-violet-600/85 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-indigo-500/20 transition-transform hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
                >
                  <ImagePlus className="h-4 w-4 shrink-0" />
                  Add Single Photo
                </button>
              </div>

              {/* Smart Fill Action */}
              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="text-xs font-bold text-slate-200">Smart Batch Tools</div>
                <button
                  type="button"
                  onClick={props.onFillRemainingSheet}
                  disabled={totalPhotos === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-gradient-to-r from-amber-500/20 to-orange-500/20 px-3.5 py-2.5 text-xs font-bold text-amber-200 transition-all hover:from-amber-500/30 hover:to-orange-500/30 disabled:opacity-40 cursor-pointer"
                >
                  <Wand2 className="h-4 w-4 text-amber-300" />
                  Auto-Fill Empty Sheet Slots
                </button>
                <p className="text-[11px] leading-relaxed text-slate-400">
                  Duplicates the selected (or last) photo to pack the current sheet instantly.
                </p>
              </div>

              <div className="space-y-1.5 border-t border-white/10 pt-3 text-[11px] text-slate-400">
                <div className="font-semibold text-slate-200">Pro Speed Shortcuts</div>
                <div className="flex justify-between">
                  <span>Paste multiple images</span>
                  <kbd className="font-mono text-cyan-300">Ctrl + V</kbd>
                </div>
                <div className="flex justify-between">
                  <span>Undo / Redo</span>
                  <kbd className="font-mono text-cyan-300">Ctrl + Z / Y</kbd>
                </div>
                <div className="flex justify-between">
                  <span>Reorder photos</span>
                  <span className="text-violet-300">Drag & Drop slot</span>
                </div>
                <div className="flex justify-between">
                  <span>Edit photo (300 DPI)</span>
                  <span className="text-emerald-300">Click / Dbl-click</span>
                </div>
              </div>
            </>
          )}

          {/* ==================== LAYOUT TAB ==================== */}
          {activeTab === 'layout' && (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="paper-size-select" className="text-xs font-bold text-violet-200">
                    Paper Size
                  </label>
                  <div className="flex rounded-lg bg-white/5 p-0.5">
                    {(['portrait', 'landscape'] as const).map((ori) => (
                      <button
                        key={ori}
                        type="button"
                        onClick={() => props.onPaperOrientationChange(ori)}
                        className={`rounded-md px-2 py-1 text-[10px] font-bold capitalize transition-all cursor-pointer ${
                          paperOrientation === ori
                            ? 'bg-violet-500 text-white shadow'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {ori}
                      </button>
                    ))}
                  </div>
                </div>

                <select
                  id="paper-size-select"
                  value={paperSize}
                  onChange={(e) => props.onPaperSizeChange(e.target.value as PaperSizeKey)}
                  className="pro-select w-full rounded-lg border border-violet-400/35 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-white outline-none focus:border-violet-400"
                >
                  {(Object.keys(PAPER_SIZES) as PaperSizeKey[]).map((key) => (
                    <option key={key} value={key}>
                      {PAPER_SIZES[key].label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Paper Margins */}
              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">Paper Margins (mm)</span>
                  <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
                    {Math.round(metrics.printableW)} × {Math.round(metrics.printableH)} mm
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
                    <label key={side} className="block">
                      <span className="mb-0.5 block text-[10px] font-medium capitalize text-slate-400">
                        {side === 'top' ? 'Up (Top)' : side}
                      </span>
                      <input
                        id={`margin-${side}`}
                        type="number"
                        min={0}
                        step={0.5}
                        value={margins[side]}
                        onChange={(e) => props.onMarginChange(side, parseNum(e.target.value))}
                        className="w-full rounded-lg border border-white/12 bg-slate-900/80 px-2.5 py-1.5 font-mono text-xs text-white tabular-nums outline-none focus:border-cyan-400"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Photo Size */}
              <div className="space-y-2.5 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="photo-size-select" className="text-xs font-bold text-cyan-200">
                    Photo Size
                  </label>
                  <div className="flex rounded-lg bg-white/5 p-0.5">
                    {(['portrait', 'landscape'] as const).map((ori) => (
                      <button
                        key={ori}
                        type="button"
                        onClick={() => props.onPhotoOrientationChange(ori)}
                        className={`rounded-md px-2 py-1 text-[10px] font-bold capitalize transition-all cursor-pointer ${
                          photoOrientation === ori
                            ? 'bg-cyan-500 text-slate-950 shadow'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {ori}
                      </button>
                    ))}
                  </div>
                </div>

                <select
                  id="photo-size-select"
                  value={photoSize}
                  onChange={(e) => props.onPhotoSizeChange(e.target.value as PhotoSizeKey)}
                  className="pro-select w-full rounded-lg border border-cyan-400/35 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-white outline-none focus:border-cyan-400"
                >
                  {(Object.keys(PHOTO_SIZES) as Array<Exclude<PhotoSizeKey, 'custom'>>).map((key) => (
                    <option key={key} value={key}>
                      {PHOTO_SIZES[key].label}
                    </option>
                  ))}
                  <option value="custom">Custom Size (mm)</option>
                </select>

                {photoSize === 'custom' && (
                  <div className="grid grid-cols-2 gap-2 animate-tab-fade">
                    <label>
                      <span className="mb-0.5 block text-[10px] text-slate-400">Width (mm)</span>
                      <input
                        type="number"
                        min={5}
                        max={300}
                        step={0.5}
                        value={customPhotoW}
                        onChange={(e) => props.onCustomPhotoWChange(Math.max(5, parseNum(e.target.value, 35)))}
                        className="w-full rounded-lg border border-cyan-400/35 bg-slate-900/80 px-2.5 py-1.5 font-mono text-xs text-white tabular-nums outline-none"
                      />
                    </label>
                    <label>
                      <span className="mb-0.5 block text-[10px] text-slate-400">Height (mm)</span>
                      <input
                        type="number"
                        min={5}
                        max={300}
                        step={0.5}
                        value={customPhotoH}
                        onChange={(e) => props.onCustomPhotoHChange(Math.max(5, parseNum(e.target.value, 45)))}
                        className="w-full rounded-lg border border-cyan-400/35 bg-slate-900/80 px-2.5 py-1.5 font-mono text-xs text-white tabular-nums outline-none"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Gap Spacing & Grid Mode */}
              <div className="space-y-3 border-t border-white/10 pt-3">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">Gap Spacing</span>
                    <span className="font-mono text-emerald-300 tabular-nums">{gapMm.toFixed(1)} mm</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={8}
                    step={0.5}
                    value={gapMm}
                    onChange={(e) => props.onGapMmChange(parseFloat(e.target.value))}
                    className="pro-slider w-full"
                  />
                </div>

                <div>
                  <label htmlFor="layout-select" className="mb-1 block text-xs font-medium text-slate-300">
                    Grid Layout
                  </label>
                  <select
                    id="layout-select"
                    value={layoutMode}
                    onChange={(e) => props.onLayoutModeChange(e.target.value as LayoutMode)}
                    className="pro-select w-full rounded-lg border border-indigo-400/35 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-white outline-none focus:border-indigo-400"
                  >
                    <option value="normal">Normal (Auto-Fit Max)</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>

                {layoutMode === 'custom' && (
                  <div className="grid grid-cols-2 gap-2 animate-tab-fade">
                    <label>
                      <span className="mb-0.5 block text-[10px] text-slate-400">Columns</span>
                      <input
                        id="custom-cols"
                        type="number"
                        min={1}
                        value={customCols}
                        onChange={(e) => props.onCustomColsChange(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        className="w-full rounded-lg border border-amber-400/40 bg-slate-900/80 px-2.5 py-1.5 font-mono text-xs text-white tabular-nums outline-none"
                      />
                    </label>
                    <label>
                      <span className="mb-0.5 block text-[10px] text-slate-400">Rows</span>
                      <input
                        id="custom-rows"
                        type="number"
                        min={1}
                        value={customRows}
                        onChange={(e) => props.onCustomRowsChange(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        className="w-full rounded-lg border border-amber-400/40 bg-slate-900/80 px-2.5 py-1.5 font-mono text-xs text-white tabular-nums outline-none"
                      />
                    </label>
                  </div>
                )}

                <button
                  type="button"
                  onClick={props.onApplyLayout}
                  className="btn-shimmer flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-violet-500/25 transition-transform hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Apply Layout / Paper / Photo
                </button>
              </div>
            </>
          )}

          {/* ==================== STYLE TAB ==================== */}
          {activeTab === 'style' && (
            <>
              {/* Selection Controls */}
              <div className="space-y-2.5 rounded-xl border border-fuchsia-400/20 bg-gradient-to-br from-fuchsia-500/12 via-violet-500/6 to-transparent p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-fuchsia-200">Selection & Borders</span>
                  {selectedCount > 0 && (
                    <span className="font-mono text-[11px] font-bold text-cyan-300 tabular-nums">
                      {selectedCount} selected
                    </span>
                  )}
                </div>

                <div className="space-y-2 text-xs text-slate-200">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      id="selection-mode-checkbox"
                      type="checkbox"
                      checked={selectionMode}
                      onChange={(e) => props.onSelectionModeChange(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-500 bg-slate-900 accent-fuchsia-500"
                    />
                    <span>Selection mode (click to select)</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      id="show-border-checkbox"
                      type="checkbox"
                      checked={showBorderOnSelect}
                      onChange={(e) => props.onShowBorderOnSelectChange(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-500 bg-slate-900 accent-cyan-400"
                    />
                    <span>Show Image Border on Select</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      id="apply-to-all-checkbox"
                      type="checkbox"
                      checked={applyToAll}
                      onChange={(e) => props.onApplyToAllChange(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-500 bg-slate-900 accent-amber-400"
                    />
                    <span>Apply to all photos (overwrite)</span>
                  </label>
                </div>

                {totalPhotos > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={props.onSelectAll}
                      className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={props.onClearSelection}
                      className="rounded-lg bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/15 cursor-pointer"
                    >
                      Clear
                    </button>
                    {selectedCount > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={props.onRotateSelected}
                          className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
                        >
                          <RotateCw className="h-3 w-3" /> Rotate
                        </button>
                        <button
                          type="button"
                          onClick={props.onDuplicateSelected}
                          className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                        >
                          + Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={props.onDeleteSelected}
                          className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30 cursor-pointer"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="block">
                    <span className="mb-0.5 block text-[10px] text-slate-400">Border Color</span>
                    <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-slate-900/80 px-2 py-1">
                      <input
                        id="border-color-picker"
                        type="color"
                        value={borderColor}
                        onChange={(e) => props.onBorderColorChange(e.target.value)}
                        className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <span className="font-mono text-[11px] uppercase text-slate-300 tabular-nums">
                        {borderColor}
                      </span>
                    </div>
                  </label>
                  <label className="block">
                    <span className="mb-0.5 block text-[10px] text-slate-400">Width (pt)</span>
                    <input
                      id="border-width-input"
                      type="number"
                      step={0.1}
                      min={0}
                      max={10}
                      value={borderWidth}
                      onChange={(e) => props.onBorderWidthChange(Math.min(10, parseNum(e.target.value, 0)))}
                      className="w-full rounded-lg border border-white/15 bg-slate-900/80 px-2.5 py-1.5 font-mono text-xs text-white tabular-nums outline-none focus:border-fuchsia-400"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={props.onApplyBorder}
                  className="btn-shimmer w-full rounded-xl bg-gradient-to-r from-fuchsia-500 via-pink-500 to-rose-500 px-3 py-2.5 text-xs font-bold text-white shadow-lg shadow-fuchsia-500/25 transition-transform hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
                >
                  Apply Border / Save for Print
                </button>
              </div>

              {/* Pro Print Finishing */}
              <div className="space-y-3 border-t border-white/10 pt-3">
                <div className="text-xs font-bold text-slate-200">Print Lab Finishing</div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Rounded Corners</span>
                    <span className="font-mono text-cyan-300 tabular-nums">{cornerRadiusMm.toFixed(1)} mm</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={0.5}
                    value={cornerRadiusMm}
                    onChange={(e) => props.onCornerRadiusChange(parseFloat(e.target.value))}
                    className="pro-slider w-full"
                  />
                </div>

                <label className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-slate-200 cursor-pointer">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <Scissors className="h-3.5 w-3.5 text-amber-400" />
                    Scissor Cut Marks
                  </span>
                  <input
                    type="checkbox"
                    checked={showCutMarks}
                    onChange={(e) => props.onShowCutMarksChange(e.target.checked)}
                    className="h-4 w-4 accent-amber-400"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-slate-300">
                    Sheet Footer Label (optional)
                  </span>
                  <input
                    type="text"
                    value={sheetLabel}
                    onChange={(e) => props.onSheetLabelChange(e.target.value)}
                    placeholder="e.g. Passport Set — Dec 2026"
                    className="w-full rounded-lg border border-white/12 bg-slate-900/80 px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                  />
                </label>
              </div>
            </>
          )}

          {/* ==================== EXPORT TAB ==================== */}
          {activeTab === 'export' && (
            <>
              {/* Animated Theme Selector */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                  Live Motion Backdrop
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {BACKDROP_OPTIONS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => props.onBackdropChange(bg.id)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[11px] font-bold transition-all cursor-pointer ${
                        backdropMode === bg.id
                          ? 'border-cyan-400 bg-white/12 text-white shadow-lg shadow-cyan-500/15'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span className={`h-4 w-4 shrink-0 rounded-full bg-gradient-to-br ${bg.swatch} ring-1 ring-white/40`} />
                      <span className="truncate">{bg.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Screen Paper Toggle */}
              <div className="border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={props.onTogglePaper}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                    showPaper
                      ? 'border-white/15 bg-white/8 text-slate-200 hover:bg-white/15'
                      : 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30'
                  }`}
                >
                  {showPaper ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {showPaper ? 'Hide Screen Paper' : 'Show Screen Paper'}
                </button>
              </div>

              {/* High-Res 300 DPI Sheet Download */}
              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="text-xs font-bold text-amber-200">Download 300 DPI Sheet</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={totalPhotos === 0 || isExporting}
                    onClick={() => props.onExportSheet('jpeg')}
                    className="btn-shimmer flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 disabled:opacity-40 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {isExporting ? 'Exporting…' : 'Save JPG'}
                  </button>
                  <button
                    type="button"
                    disabled={totalPhotos === 0 || isExporting}
                    onClick={() => props.onExportSheet('png')}
                    className="btn-shimmer flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-3 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-cyan-500/20 disabled:opacity-40 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {isExporting ? 'Exporting…' : 'Save PNG'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Exports all sheets at true 300 DPI with borders, rounded corners, filters, and cut marks.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Always-Visible Primary Print & Clear Footer */}
        <div className="border-t border-white/10 bg-slate-950/60 px-4 py-3.5 space-y-2">
          <button
            type="button"
            onClick={props.onPrint}
            className="btn-shimmer flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 via-indigo-500 to-fuchsia-500 px-4 py-3 text-sm font-extrabold text-white shadow-[0_10px_28px_rgba(99,102,241,0.4)] transition-transform hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Print All Photo Sheets
          </button>

          {totalPhotos > 0 && (
            <button
              type="button"
              onClick={handleClearClick}
              className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                confirmClear
                  ? 'bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/25'
                  : 'text-slate-400 hover:bg-rose-500/15 hover:text-rose-300'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {confirmClear ? 'Click again to clear all photos' : 'Clear all photos'}
            </button>
          )}
        </div>
      </aside>
    </>
  );
};

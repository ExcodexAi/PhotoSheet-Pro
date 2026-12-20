import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Eye,
  Maximize2,
  Minus,
  Plus,
  Printer,
  RotateCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { NO_BORDER_STYLE, PAPER_SIZES } from '../constants';
import { BackdropMode, GridMetrics, Margins, PaperSizeKey, PhotoItem } from '../types';
import { formatFilterCss, formatTransformCss, mmToPx } from '../utils/image';

interface SheetCanvasProps {
  paperSize: PaperSizeKey;
  margins: Margins;
  metrics: GridMetrics;
  slots: Array<PhotoItem | null>;
  showPaper: boolean;
  backdropMode: BackdropMode;
  selectionMode: boolean;
  showBorderOnSelect: boolean;
  pendingBorderStyle: string;
  cornerRadiusMm: number;
  showCutMarks: boolean;
  sheetLabel: string;
  selectedIds: Set<string>;
  panelOpen: boolean;
  onTogglePaper: () => void;
  onOpenUpload: () => void;
  onBoxClick: (slotIndex: number, photo: PhotoItem | null) => void;
  onBoxDoubleClick: (slotIndex: number, photo: PhotoItem | null) => void;
  onSwapSlots: (fromIndex: number, toIndex: number) => void;
  onRotateSelected: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onClearSelection: () => void;
}

export const SheetCanvas: React.FC<SheetCanvasProps> = ({
  paperSize,
  margins,
  metrics,
  slots,
  showPaper,
  backdropMode,
  selectionMode,
  showBorderOnSelect,
  pendingBorderStyle,
  cornerRadiusMm,
  showCutMarks,
  sheetLabel,
  selectedIds,
  panelOpen,
  onTogglePaper,
  onOpenUpload,
  onBoxClick,
  onBoxDoubleClick,
  onSwapSlots,
  onRotateSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onClearSelection,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
  const [manualScale, setManualScale] = useState(0.75);
  const [fitScale, setFitScale] = useState(0.75);
  const [dragFromSlot, setDragFromSlot] = useState<number | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);

  const paperDef = PAPER_SIZES[paperSize];
  const isLight = backdropMode === 'light';

  const pages = useMemo(() => {
    const perPage = Math.max(1, metrics.photosPerPage);
    const totalPages = Math.max(1, Math.ceil(slots.length / perPage));
    const list: Array<{ pageIndex: number; items: Array<{ slotIndex: number; photo: PhotoItem | null }> }> = [];

    for (let p = 0; p < totalPages; p += 1) {
      const items: Array<{ slotIndex: number; photo: PhotoItem | null }> = [];
      const start = p * perPage;
      for (let i = 0; i < perPage; i += 1) {
        const idx = start + i;
        items.push({
          slotIndex: idx,
          photo: idx < slots.length ? slots[idx] : null,
        });
      }
      list.push({ pageIndex: p, items });
    }
    return list;
  }, [slots, metrics.photosPerPage]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateFit = () => {
      const availW = Math.max(240, el.clientWidth - 64);
      const availH = Math.max(240, el.clientHeight - 128);
      const sheetW = mmToPx(metrics.paperW);
      const sheetH = mmToPx(metrics.paperH);
      const nextFit = Math.max(0.26, Math.min(1.15, Math.min(availW / sheetW, availH / sheetH)));
      setFitScale(Number(nextFit.toFixed(3)));
    };

    updateFit();
    const ro = new ResizeObserver(updateFit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [metrics.paperW, metrics.paperH, panelOpen]);

  const activeScale = zoomMode === 'fit' ? fitScale : manualScale;
  const zoomPercent = Math.round(activeScale * 100);

  const totalPhotosCount = useMemo(
    () => slots.reduce((acc, s) => acc + (s ? 1 : 0), 0),
    [slots]
  );

  // Video-like ambient motion orb colors per backdrop theme
  const orbTheme =
    backdropMode === 'cyber'
      ? {
          base: 'bg-[#040914]',
          a: 'bg-cyan-500/35',
          b: 'bg-blue-600/40',
          c: 'bg-emerald-500/30',
          showGrid: true,
        }
      : backdropMode === 'prism'
        ? {
            base: 'bg-[#0e0614]',
            a: 'bg-fuchsia-500/38',
            b: 'bg-amber-500/32',
            c: 'bg-violet-600/40',
            showGrid: false,
          }
        : backdropMode === 'light'
          ? {
              base: 'bg-gradient-to-br from-sky-100 via-slate-50 to-indigo-100',
              a: 'bg-cyan-300/30',
              b: 'bg-indigo-300/25',
              c: 'bg-pink-300/25',
              showGrid: false,
            }
          : {
              base: 'bg-[#060916]',
              a: 'bg-indigo-600/42',
              b: 'bg-fuchsia-600/32',
              c: 'bg-cyan-400/30',
              showGrid: true,
            };

  return (
    <div
      ref={scrollContainerRef}
      className={`print-scroll-reset pro-scroll relative flex-1 overflow-auto ${orbTheme.base}`}
    >
      {/* 60fps Video-Like Kinetic Lightfield Backdrop (hidden completely in print) */}
      <div className="no-print pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className={`aurora-blob-a absolute -top-32 -left-24 h-[520px] w-[520px] rounded-full blur-[120px] ${orbTheme.a}`}
        />
        <div
          className={`aurora-blob-b absolute -right-24 -bottom-24 h-[560px] w-[560px] rounded-full blur-[130px] ${orbTheme.b}`}
        />
        <div
          className={`aurora-blob-c absolute top-1/3 left-1/3 h-[420px] w-[420px] rounded-full blur-[110px] ${orbTheme.c}`}
        />
        {orbTheme.showGrid && (
          <>
            <div className="animated-grid-layer absolute -inset-12 opacity-45" />
            <div className="scan-beam-layer absolute inset-x-0 h-44 bg-gradient-to-b from-transparent via-cyan-400/12 to-transparent" />
          </>
        )}
      </div>

      {/* Hidden-paper state card */}
      {!showPaper && (
        <div className="no-print absolute inset-0 z-10 flex items-center justify-center p-6">
          <div className="glass-panel max-w-sm rounded-2xl border border-cyan-400/25 p-8 text-center shadow-2xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white shadow-lg shadow-cyan-500/30">
              <Eye className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-white">Screen paper preview hidden</h2>
            <p className="mt-2 text-xs text-slate-300">
              {totalPhotosCount} photo{totalPhotosCount === 1 ? '' : 's'} across {pages.length} sheet
              {pages.length === 1 ? '' : 's'} remain loaded and ready for instant printing.
            </p>
            <div className="mt-6 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onTogglePaper}
                className="btn-shimmer inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
              >
                <Eye className="h-4 w-4" /> Show Paper
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/8 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
              >
                <Printer className="h-4 w-4" /> Print
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Physical Paper Sheets (always mounted so window.print() always outputs every page) */}
      <div
        className={`relative z-10 flex min-h-full flex-col items-center px-6 pt-6 pb-28 transition-opacity duration-200 ${
          !showPaper
            ? 'opacity-0 pointer-events-none h-0 overflow-hidden p-0 print:opacity-100 print:h-auto print:overflow-visible'
            : 'opacity-100'
        }`}
      >
        <div
          className="print-scale-reset flex flex-col items-center gap-8 origin-top transition-transform duration-150 ease-out"
          style={{
            transform: `scale(${activeScale})`,
            marginBottom: `${Math.round((activeScale - 1) * (pages.length * (mmToPx(metrics.paperH) + 56)))}px`,
          }}
        >
          {pages.map(({ pageIndex, items }) => {
            const pageHasPhotos = items.some((it) => it.photo !== null);
            return (
              <div
                key={`page-${pageIndex}`}
                className="print-sheet-wrapper flex flex-col items-center animate-sheet-enter"
              >
                <div
                  className={`no-print mb-2 flex w-full items-center justify-between px-1 font-mono text-xs tabular-nums ${
                    isLight ? 'text-slate-600' : 'text-cyan-200/80'
                  }`}
                >
                  <span>
                    Page {pageIndex + 1} / {pages.length} · {paperDef.shortLabel} ({metrics.paperW} × {metrics.paperH} mm)
                  </span>
                  <span>
                    {metrics.cols}×{metrics.rows} grid · {metrics.gapMm} mm gap
                  </span>
                </div>

                {/* Sheet Surface */}
                <div
                  id={`page-${pageIndex}`}
                  className={`print-sheet relative bg-white ${
                    isLight
                      ? 'shadow-[0_18px_55px_rgba(15,23,42,0.16)] ring-1 ring-slate-900/5'
                      : 'shadow-[0_24px_80px_rgba(0,0,0,0.55),0_0_0_1px_rgba(148,163,184,0.22)]'
                  }`}
                  style={{
                    width: `${metrics.paperW}mm`,
                    minHeight: `${metrics.paperH}mm`,
                    padding: `${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm`,
                    boxSizing: 'border-box',
                  }}
                >
                  <div
                    id={`grid-${pageIndex}`}
                    className="print-grid grid"
                    style={{
                      gap: `${metrics.gapMm}mm`,
                      gridTemplateColumns: `repeat(${metrics.cols}, ${metrics.photoW}mm)`,
                      gridTemplateRows: `repeat(${metrics.rows}, ${metrics.photoH}mm)`,
                    }}
                  >
                    {items.map(({ slotIndex, photo }, idxInPage) => {
                      const isSelected = photo ? selectedIds.has(photo.id) : false;
                      const isDropTarget = dragOverSlot === slotIndex && dragFromSlot !== slotIndex;
                      const boxNumber = idxInPage + 1;

                      const savedBorder = photo?.borderStyle ?? NO_BORDER_STYLE;
                      const screenBorder =
                        photo &&
                        isSelected &&
                        selectionMode &&
                        showBorderOnSelect &&
                        pendingBorderStyle !== NO_BORDER_STYLE
                          ? pendingBorderStyle
                          : savedBorder;

                      return (
                        <div
                          key={photo ? photo.id : `empty-${pageIndex}-${boxNumber}`}
                          id={`box-${pageIndex}-${boxNumber}`}
                          data-has-photo={photo ? 'true' : 'false'}
                          draggable={Boolean(photo)}
                          onDragStart={() => {
                            if (photo) setDragFromSlot(slotIndex);
                          }}
                          onDragEnd={() => {
                            setDragFromSlot(null);
                            setDragOverSlot(null);
                          }}
                          onDragOver={(e) => {
                            if (dragFromSlot !== null && dragFromSlot !== slotIndex) {
                              e.preventDefault();
                              setDragOverSlot(slotIndex);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverSlot === slotIndex) setDragOverSlot(null);
                          }}
                          onDrop={(e) => {
                            if (dragFromSlot !== null && dragFromSlot !== slotIndex) {
                              e.preventDefault();
                              e.stopPropagation();
                              onSwapSlots(dragFromSlot, slotIndex);
                            }
                            setDragFromSlot(null);
                            setDragOverSlot(null);
                          }}
                          onClick={() => onBoxClick(slotIndex, photo)}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            onBoxDoubleClick(slotIndex, photo);
                          }}
                          style={{
                            width: `${metrics.photoW}mm`,
                            height: `${metrics.photoH}mm`,
                            borderRadius: `${cornerRadiusMm}mm`,
                            ...(photo ? { border: screenBorder } : {}),
                          }}
                          className={`print-box group relative flex items-center justify-center overflow-hidden box-border select-none transition-transform duration-150 ${
                            photo
                              ? 'bg-white cursor-pointer hover:z-10'
                              : 'bg-slate-50/90 border border-dashed border-slate-300 text-slate-400 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/60 hover:text-indigo-600'
                          } ${
                            isSelected
                              ? 'z-20 outline outline-2 outline-fuchsia-500 ring-2 ring-cyan-400/60'
                              : ''
                          } ${
                            isDropTarget ? 'z-30 outline outline-2 outline-emerald-500 scale-[1.03]' : ''
                          }`}
                        >
                          {photo ? (
                            <>
                              <img
                                src={photo.url}
                                alt={photo.sourceName || `Photo ${boxNumber}`}
                                referrerPolicy="no-referrer"
                                draggable={false}
                                className="print-photo-img animate-photo-pop absolute inset-0 h-full w-full object-cover"
                                style={{
                                  filter: formatFilterCss(photo.filters),
                                  transform: formatTransformCss(photo.rotation, photo.flipH, photo.flipV),
                                }}
                              />

                              {/* Precision Cut Marks (visible in both preview & print) */}
                              {showCutMarks && (
                                <div className="pointer-events-none absolute inset-0">
                                  <span className="absolute top-0 left-0 h-[2mm] w-[0.2mm] bg-slate-900/55" />
                                  <span className="absolute top-0 left-0 h-[0.2mm] w-[2mm] bg-slate-900/55" />
                                  <span className="absolute top-0 right-0 h-[2mm] w-[0.2mm] bg-slate-900/55" />
                                  <span className="absolute top-0 right-0 h-[0.2mm] w-[2mm] bg-slate-900/55" />
                                  <span className="absolute bottom-0 left-0 h-[2mm] w-[0.2mm] bg-slate-900/55" />
                                  <span className="absolute bottom-0 left-0 h-[0.2mm] w-[2mm] bg-slate-900/55" />
                                  <span className="absolute bottom-0 right-0 h-[2mm] w-[0.2mm] bg-slate-900/55" />
                                  <span className="absolute bottom-0 right-0 h-[0.2mm] w-[2mm] bg-slate-900/55" />
                                </div>
                              )}

                              {isSelected && (
                                <div className="no-print pointer-events-none absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 to-cyan-400 text-[10px] font-extrabold text-white shadow">
                                  ✓
                                </div>
                              )}
                            </>
                          ) : (
                            <span className="print-box-empty-label font-mono text-[10px] tabular-nums">
                              {boxNumber}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Optional sheet footer label */}
                  {sheetLabel.trim() && (
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-1.5 text-center font-sans text-[8pt] font-semibold tracking-wide text-slate-600/80"
                    >
                      {pages.length > 1
                        ? `${sheetLabel.trim()}  •  Page ${pageIndex + 1}/${pages.length}`
                        : sheetLabel.trim()}
                    </div>
                  )}

                  {/* Vibrant Interactive Empty Sheet Launchpad */}
                  {pageIndex === 0 && !pageHasPhotos && (
                    <div className="no-print pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                      <button
                        type="button"
                        onClick={onOpenUpload}
                        className="btn-shimmer pointer-events-auto flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-indigo-400/70 bg-white/95 px-10 py-8 text-center shadow-[0_20px_50px_rgba(99,102,241,0.22)] transition-transform duration-150 hover:scale-[1.03] cursor-pointer"
                      >
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/35">
                          <Upload className="h-7 w-7" />
                        </div>
                        <div>
                          <div className="font-display text-base font-extrabold text-slate-900">
                            Drop photos, paste (Ctrl+V), or click to upload
                          </div>
                          <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                            Instant duplicates · Drag to reorder · 300 DPI print & export
                          </div>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Selection Quick-Action Dock */}
      {selectedIds.size > 0 && showPaper && (
        <div
          className="no-print pointer-events-none fixed bottom-20 left-0 right-0 z-30 flex justify-center px-4"
          style={{ paddingRight: panelOpen ? '364px' : '16px' }}
        >
          <div className="glass-panel animate-toast-in pointer-events-auto inline-flex items-center gap-1.5 rounded-2xl border border-fuchsia-400/40 px-2.5 py-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
            <span className="px-2 font-mono text-xs font-bold text-cyan-300 tabular-nums">
              {selectedIds.size} selected
            </span>
            <button
              type="button"
              onClick={onRotateSelected}
              className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 px-2.5 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" /> Rotate
            </button>
            <button
              type="button"
              onClick={onDuplicateSelected}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-500/25 px-2.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/35 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Clear selection"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Floating Zoom Dock */}
      {showPaper && (
        <div
          className="no-print pointer-events-none fixed bottom-5 left-0 right-0 z-20 flex justify-center px-4"
          style={{ paddingRight: panelOpen ? '364px' : '16px' }}
        >
          <div className="glass-panel pointer-events-auto inline-flex items-center gap-1 rounded-2xl border border-white/15 px-1.5 py-1 shadow-[0_10px_30px_rgba(0,0,0,0.4)]">
            <button
              type="button"
              onClick={() => {
                setManualScale(Math.max(0.25, Math.round((activeScale - 0.1) * 100) / 100));
                setZoomMode('manual');
              }}
              aria-label="Zoom out"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoomMode('fit')}
              className="min-w-[60px] rounded-xl px-2 py-1 font-mono text-xs font-bold text-cyan-300 tabular-nums hover:bg-white/10 cursor-pointer"
            >
              {zoomPercent}%
            </button>
            <button
              type="button"
              onClick={() => {
                setManualScale(Math.min(1.75, Math.round((activeScale + 0.1) * 100) / 100));
                setZoomMode('manual');
              }}
              aria-label="Zoom in"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
            <div className="mx-0.5 h-4 w-px bg-white/15" />
            <button
              type="button"
              onClick={() => setZoomMode('fit')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                zoomMode === 'fit'
                  ? 'bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Maximize2 className="h-3.5 w-3.5" /> Fit
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

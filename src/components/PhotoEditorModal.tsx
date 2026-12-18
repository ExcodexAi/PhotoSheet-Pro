import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlipHorizontal2,
  FlipVertical2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { DEFAULT_FILTERS, FILTER_PRESETS } from '../constants';
import { PhotoFilters, PhotoItem } from '../types';
import { cloneFilters, formatFilterCss, formatTransformCss, renderEditedPhotoToUrl } from '../utils/image';

interface PhotoEditorModalProps {
  photo: PhotoItem | null;
  photoWidthMm: number;
  photoHeightMm: number;
  onClose: () => void;
  onSave: (newUrl: string) => void;
  onDelete: () => void;
  onReplace: (file: File) => void;
}

export const PhotoEditorModal: React.FC<PhotoEditorModalProps> = ({
  photo,
  photoWidthMm,
  photoHeightMm,
  onClose,
  onSave,
  onDelete,
  onReplace,
}) => {
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [baseScale, setBaseScale] = useState(1);
  const [scale, setScale] = useState(1);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [filters, setFilters] = useState<PhotoFilters>(cloneFilters());
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const maxFrameSide = 310;
  const aspect = photoWidthMm / Math.max(1, photoHeightMm);
  const frameW = aspect >= 1 ? maxFrameSide : Math.round(maxFrameSide * aspect);
  const frameH = aspect >= 1 ? Math.round(maxFrameSide / aspect) : maxFrameSide;

  useEffect(() => {
    if (!photo) return;
    setFilters(cloneFilters(photo.filters));
    setRotation(photo.rotation || 0);
    setFlipH(Boolean(photo.flipH));
    setFlipV(Boolean(photo.flipV));
    setNaturalSize({ w: 0, h: 0 });
    setZoomPercent(100);
    setErrorMsg(null);
    setIsSaving(false);
  }, [photo?.id, photo?.url]);

  useEffect(() => {
    if (!photo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photo, onClose]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const iw = img.naturalWidth || 1;
    const ih = img.naturalHeight || 1;
    const nextBase = Math.max(frameW / iw, frameH / ih);

    setNaturalSize({ w: iw, h: ih });
    setBaseScale(nextBase);
    setScale(nextBase);
    setZoomPercent(100);
    setPos({
      x: (frameW - iw * nextBase) / 2,
      y: (frameH - ih * nextBase) / 2,
    });
  };

  const applyZoom = useCallback(
    (nextPercent: number) => {
      const clamped = Math.max(50, Math.min(300, Math.round(nextPercent)));
      const newScale = baseScale * (clamped / 100);
      const centerX = frameW / 2;
      const centerY = frameH / 2;

      setPos((prev) => {
        const imgCenterX = (centerX - prev.x) / (scale || 1);
        const imgCenterY = (centerY - prev.y) / (scale || 1);
        return {
          x: centerX - imgCenterX * newScale,
          y: centerY - imgCenterY * newScale,
        };
      });
      setScale(newScale);
      setZoomPercent(clamped);
    },
    [baseScale, frameW, frameH, scale]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLImageElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLImageElement>) => {
    if (!dragRef.current.active) return;
    setPos({
      x: dragRef.current.originX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.originY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
    setIsDragging(false);
  };

  const handleResetAll = () => {
    if (naturalSize.w > 0) {
      setScale(baseScale);
      setZoomPercent(100);
      setPos({
        x: (frameW - naturalSize.w * baseScale) / 2,
        y: (frameH - naturalSize.h * baseScale) / 2,
      });
    }
    setFilters(cloneFilters(DEFAULT_FILTERS));
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
  };

  const handleSave = async () => {
    if (!photo || naturalSize.w === 0 || isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const url = await renderEditedPhotoToUrl({
        imageSrc: photo.url,
        naturalWidth: naturalSize.w,
        naturalHeight: naturalSize.h,
        frameWidth: frameW,
        frameHeight: frameH,
        posX: pos.x,
        posY: pos.y,
        scale,
        filters,
        rotation,
        flipH,
        flipV,
        targetPhotoWidthMm: photoWidthMm,
        targetPhotoHeightMm: photoHeightMm,
      });
      onSave(url);
    } catch (err) {
      console.error(err);
      setErrorMsg('Could not render edited image. Try replacing this photo.');
      setIsSaving(false);
    }
  };

  if (!photo) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-title"
    >
      <div
        className="glass-panel animate-modal-in w-full max-w-3xl overflow-hidden rounded-2xl border border-indigo-400/25 shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Vibrant Top Accent Line */}
        <div className="h-1 w-full bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white shadow-lg shadow-indigo-500/30">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h3 id="editor-title" className="font-display text-base font-bold text-white">
                Pro 300 DPI Photo Editor
              </h3>
              <p className="font-mono text-[11px] text-cyan-300/90 tabular-nums">
                Output {photoWidthMm} × {photoHeightMm} mm · Max JPEG Quality
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="grid gap-6 p-6 md:grid-cols-[auto_1fr] md:items-start">
          {/* Interactive Preview Frame */}
          <div className="flex flex-col items-center gap-3">
            <div
              onWheel={(e) => {
                e.preventDefault();
                applyZoom(zoomPercent + (e.deltaY < 0 ? 10 : -10));
              }}
              className="relative overflow-hidden rounded-xl border border-cyan-400/35 bg-slate-900 shadow-[0_0_30px_rgba(34,211,238,0.12)] touch-none"
              style={{ width: `${frameW}px`, height: `${frameH}px` }}
            >
              <img
                src={photo.url}
                alt="Edit preview"
                draggable={false}
                onLoad={handleImageLoad}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="absolute max-w-none select-none"
                style={{
                  width: naturalSize.w > 0 ? `${naturalSize.w * scale}px` : 'auto',
                  height: naturalSize.h > 0 ? `${naturalSize.h * scale}px` : 'auto',
                  left: `${pos.x}px`,
                  top: `${pos.y}px`,
                  visibility: naturalSize.w > 0 ? 'visible' : 'hidden',
                  cursor: isDragging ? 'grabbing' : 'grab',
                  filter: formatFilterCss(filters),
                  transform: formatTransformCss(rotation, flipH, flipV),
                  transformOrigin: 'center center',
                }}
              />

              {/* Subtle rule-of-thirds overlay */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-30">
                <div className="border-r border-b border-cyan-200" />
                <div className="border-r border-b border-cyan-200" />
                <div className="border-b border-cyan-200" />
                <div className="border-r border-b border-cyan-200" />
                <div className="border-r border-b border-cyan-200" />
                <div className="border-b border-cyan-200" />
                <div className="border-r border-cyan-200" />
                <div className="border-r border-cyan-200" />
                <div />
              </div>
            </div>

            {/* Rotate & Flip Bar */}
            <div className="flex w-full items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 270) % 360)}
                title="Rotate Left 90°"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-cyan-300 transition-all hover:border-cyan-400/50 hover:bg-cyan-500/15 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                title="Rotate Right 90°"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-cyan-300 transition-all hover:border-cyan-400/50 hover:bg-cyan-500/15 cursor-pointer"
              >
                <RotateCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setFlipH((v) => !v)}
                title="Flip Horizontal"
                className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-all cursor-pointer ${
                  flipH
                    ? 'border-violet-400 bg-violet-500/25 text-white'
                    : 'border-white/10 bg-white/5 text-violet-300 hover:bg-violet-500/15'
                }`}
              >
                <FlipHorizontal2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setFlipV((v) => !v)}
                title="Flip Vertical"
                className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-all cursor-pointer ${
                  flipV
                    ? 'border-violet-400 bg-violet-500/25 text-white'
                    : 'border-white/10 bg-white/5 text-violet-300 hover:bg-violet-500/15'
                }`}
              >
                <FlipVertical2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleResetAll}
                className="ml-1 inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 text-xs font-medium text-slate-300 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
              >
                Reset
              </button>
            </div>
            <span className="text-[11px] text-slate-400">Drag to move · Scroll to zoom</span>
          </div>

          {/* Right Grading & Actions */}
          <div className="flex flex-col gap-4">
            {/* One-Click Filter Presets */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-200">Quick Color Presets</div>
              <div className="grid grid-cols-3 gap-2">
                {FILTER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setFilters(cloneFilters(preset.filters))}
                    className="group flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-left text-[11px] font-medium text-slate-200 transition-all hover:border-cyan-400/50 hover:bg-white/10 cursor-pointer"
                  >
                    <span className={`h-3.5 w-3.5 shrink-0 rounded-full bg-gradient-to-br ${preset.swatch} ring-1 ring-white/30`} />
                    <span className="truncate">{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Sliders */}
            <div className="space-y-3 border-t border-white/10 pt-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label htmlFor="zoom-range" className="inline-flex items-center gap-1.5 font-medium text-cyan-200">
                    <ZoomIn className="h-3.5 w-3.5" /> Zoom
                  </label>
                  <span className="font-mono text-cyan-300 tabular-nums">{zoomPercent}%</span>
                </div>
                <input
                  id="zoom-range"
                  type="range"
                  min={50}
                  max={300}
                  value={zoomPercent}
                  onChange={(e) => applyZoom(Number(e.target.value))}
                  className="pro-slider w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="brightness-slider" className="text-slate-300">Brightness</label>
                    <span className="font-mono text-amber-300 tabular-nums">{filters.brightness}%</span>
                  </div>
                  <input
                    id="brightness-slider"
                    type="range"
                    min={50}
                    max={200}
                    value={filters.brightness}
                    onChange={(e) => setFilters((f) => ({ ...f, brightness: Number(e.target.value) }))}
                    className="pro-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="contrast-slider" className="text-slate-300">Contrast</label>
                    <span className="font-mono text-violet-300 tabular-nums">{filters.contrast}%</span>
                  </div>
                  <input
                    id="contrast-slider"
                    type="range"
                    min={50}
                    max={200}
                    value={filters.contrast}
                    onChange={(e) => setFilters((f) => ({ ...f, contrast: Number(e.target.value) }))}
                    className="pro-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="saturation-slider" className="text-slate-300">Saturation</label>
                    <span className="font-mono text-fuchsia-300 tabular-nums">{filters.saturation}%</span>
                  </div>
                  <input
                    id="saturation-slider"
                    type="range"
                    min={0}
                    max={200}
                    value={filters.saturation}
                    onChange={(e) => setFilters((f) => ({ ...f, saturation: Number(e.target.value) }))}
                    className="pro-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="warmth-slider" className="text-slate-300">Warmth</label>
                    <span className="font-mono text-orange-300 tabular-nums">{filters.warmth}%</span>
                  </div>
                  <input
                    id="warmth-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={filters.warmth}
                    onChange={(e) => setFilters((f) => ({ ...f, warmth: Number(e.target.value) }))}
                    className="pro-slider w-full"
                  />
                </div>
              </div>
            </div>

            {errorMsg && (
              <p className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {errorMsg}
              </p>
            )}

            {/* Action Buttons */}
            <div className="mt-1 flex flex-wrap gap-2 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving || naturalSize.w === 0}
                className="btn-shimmer inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition-transform hover:scale-[1.01] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {isSaving ? 'Rendering 300 DPI…' : 'Save 300 DPI'}
              </button>
              <button
                type="button"
                onClick={() => replaceInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition-transform hover:scale-[1.02] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Replace
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-rose-500/20 transition-transform hover:scale-[1.02] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
              <input
                ref={replaceInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onReplace(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

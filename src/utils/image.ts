import { DEFAULT_FILTERS, NO_BORDER_STYLE, PAPER_SIZES, PHOTO_SIZES, PRINT_DPI } from '../constants';
import {
  GridMetrics,
  LayoutMode,
  Margins,
  Orientation,
  PaperSizeKey,
  PhotoFilters,
  PhotoItem,
  PhotoSizeKey,
} from '../types';

let idCounter = 0;

export function nextPhotoId(): string {
  idCounter += 1;
  return `photo-${Date.now().toString(36)}-${idCounter}`;
}

export function cloneFilters(f?: Partial<PhotoFilters>): PhotoFilters {
  return {
    brightness: f?.brightness ?? DEFAULT_FILTERS.brightness,
    contrast: f?.contrast ?? DEFAULT_FILTERS.contrast,
    saturation: f?.saturation ?? DEFAULT_FILTERS.saturation,
    warmth: f?.warmth ?? DEFAULT_FILTERS.warmth,
    grayscale: f?.grayscale ?? DEFAULT_FILTERS.grayscale,
  };
}

export function buildBorderStyle(showBorder: boolean, widthPt: number, color: string): string {
  const safeWidth = Number.isFinite(widthPt) ? Math.max(0, Math.min(10, widthPt)) : 0;
  if (showBorder && safeWidth > 0) {
    return `${safeWidth}pt solid ${color}`;
  }
  return NO_BORDER_STYLE;
}

export function parseBorderStyle(style: string): { widthPt: number; color: string } {
  if (!style || style === NO_BORDER_STYLE) return { widthPt: 0, color: '#000000' };
  const match = style.match(/^([\d.]+)pt\s+solid\s+(.+)$/i);
  if (!match) return { widthPt: 0, color: '#000000' };
  return { widthPt: parseFloat(match[1]) || 0, color: match[2].trim() };
}

export function formatFilterCss(filters: PhotoFilters): string {
  const parts = [
    `brightness(${filters.brightness}%)`,
    `contrast(${filters.contrast}%)`,
    `saturate(${filters.saturation}%)`,
  ];
  if (filters.warmth > 0) parts.push(`sepia(${filters.warmth}%)`);
  if (filters.grayscale > 0) parts.push(`grayscale(${filters.grayscale}%)`);
  return parts.join(' ');
}

export function formatTransformCss(rotation: number, flipH: boolean, flipV: boolean): string {
  const sx = flipH ? -1 : 1;
  const sy = flipV ? -1 : 1;
  if (rotation === 0 && sx === 1 && sy === 1) return 'none';
  return `rotate(${rotation}deg) scale(${sx}, ${sy})`;
}

export function calculateGridMetrics(
  paperSize: PaperSizeKey,
  paperOrientation: Orientation,
  photoSize: PhotoSizeKey,
  photoOrientation: Orientation,
  customPhotoW: number,
  customPhotoH: number,
  layoutMode: LayoutMode,
  margins: Margins,
  gapMm: number,
  customCols: number,
  customRows: number
): GridMetrics {
  const basePaper = PAPER_SIZES[paperSize];
  const paperW = paperOrientation === 'landscape' ? Math.max(basePaper.w, basePaper.h) : Math.min(basePaper.w, basePaper.h);
  const paperH = paperOrientation === 'landscape' ? Math.min(basePaper.w, basePaper.h) : Math.max(basePaper.w, basePaper.h);

  const rawPhotoW = photoSize === 'custom' ? Math.max(5, customPhotoW || 35) : PHOTO_SIZES[photoSize].w;
  const rawPhotoH = photoSize === 'custom' ? Math.max(5, customPhotoH || 45) : PHOTO_SIZES[photoSize].h;

  const isSquare = Math.abs(rawPhotoW - rawPhotoH) < 0.01;
  const photoW = isSquare
    ? rawPhotoW
    : photoOrientation === 'landscape'
      ? Math.max(rawPhotoW, rawPhotoH)
      : Math.min(rawPhotoW, rawPhotoH);
  const photoH = isSquare
    ? rawPhotoH
    : photoOrientation === 'landscape'
      ? Math.min(rawPhotoW, rawPhotoH)
      : Math.max(rawPhotoW, rawPhotoH);

  const safeGap = Math.max(0, Number.isFinite(gapMm) ? gapMm : 0.5);
  const printableW = Math.max(0, paperW - margins.left - margins.right);
  const printableH = Math.max(0, paperH - margins.top - margins.bottom);

  let cols: number;
  let rows: number;

  if (layoutMode === 'custom') {
    cols = Math.max(1, Math.floor(Number.isFinite(customCols) ? customCols : 1));
    rows = Math.max(1, Math.floor(Number.isFinite(customRows) ? customRows : 1));
  } else {
    cols = Math.floor((printableW + safeGap) / (photoW + safeGap));
    rows = Math.floor((printableH + safeGap) / (photoH + safeGap));
    cols = Math.max(1, cols);
    rows = Math.max(1, rows);
  }

  return {
    paperW,
    paperH,
    photoW,
    photoH,
    gapMm: safeGap,
    printableW,
    printableH,
    cols,
    rows,
    photosPerPage: cols * rows,
  };
}

export function createFastImageUrl(file: File | Blob): string {
  return URL.createObjectURL(file);
}

export function revokeUnusedUrls(removedUrls: string[], remainingPhotos: PhotoItem[]): void {
  const activeSet = new Set(remainingPhotos.map((p) => p.url));
  const uniqueRemoved = new Set(removedUrls);
  uniqueRemoved.forEach((url) => {
    if (url.startsWith('blob:') && !activeSet.has(url)) {
      URL.revokeObjectURL(url);
    }
  });
}

export function mmToPx(mm: number): number {
  return (mm * 96) / 25.4;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

export interface CropRenderParams {
  imageSrc: string;
  naturalWidth: number;
  naturalHeight: number;
  frameWidth: number;
  frameHeight: number;
  posX: number;
  posY: number;
  scale: number;
  filters: PhotoFilters;
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  targetPhotoWidthMm: number;
  targetPhotoHeightMm: number;
}

/**
 * Exports a single cropped, rotated, flipped, color-graded photo at 300 DPI max JPEG quality.
 */
export async function renderEditedPhotoToUrl(params: CropRenderParams): Promise<string> {
  const {
    imageSrc,
    naturalWidth,
    naturalHeight,
    frameWidth,
    frameHeight,
    posX,
    posY,
    scale,
    filters,
    rotation,
    flipH,
    flipV,
    targetPhotoWidthMm,
    targetPhotoHeightMm,
  } = params;

  const pxPerMm = PRINT_DPI / 25.4;
  const targetW = Math.max(1, Math.round(targetPhotoWidthMm * pxPerMm));
  const targetH = Math.max(1, Math.round(targetPhotoHeightMm * pxPerMm));

  const img = await loadHtmlImage(imageSrc);

  // First draw rotated/flipped/filtered full source to an offscreen canvas
  const off = document.createElement('canvas');
  off.width = Math.max(1, naturalWidth);
  off.height = Math.max(1, naturalHeight);
  const offCtx = off.getContext('2d');
  if (!offCtx) throw new Error('Offscreen canvas context unavailable');

  offCtx.filter = formatFilterCss(filters);
  offCtx.save();
  offCtx.translate(off.width / 2, off.height / 2);
  if (rotation !== 0) offCtx.rotate((rotation * Math.PI) / 180);
  offCtx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  offCtx.drawImage(img, -off.width / 2, -off.height / 2, off.width, off.height);
  offCtx.restore();

  // Crop from the offscreen canvas into exact 300 DPI output dimensions
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);

  const imageX0 = (0 - posX) / scale;
  const imageY0 = (0 - posY) / scale;
  const imageW = frameWidth / scale;
  const imageH = frameHeight / scale;

  const sx = Math.max(0, imageX0);
  const sy = Math.max(0, imageY0);
  const sWidth = Math.max(1, Math.min(off.width - sx, imageW - (sx - imageX0)));
  const sHeight = Math.max(1, Math.min(off.height - sy, imageH - (sy - imageY0)));

  const dx = Math.max(0, ((sx - imageX0) / imageW) * targetW);
  const dy = Math.max(0, ((sy - imageY0) / imageH) * targetH);
  const dWidth = Math.max(1, (sWidth / imageW) * targetW);
  const dHeight = Math.max(1, (sHeight / imageH) * targetH);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(off, sx, sy, sWidth, sHeight, dx, dy, dWidth, dHeight);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((res) => resolve(res), 'image/jpeg', 1.0)
  );
  if (blob) return URL.createObjectURL(blob);
  return canvas.toDataURL('image/jpeg', 1.0);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export interface SheetExportParams {
  pageItems: Array<PhotoItem | null>;
  pageNumber: number;
  totalPages: number;
  metrics: GridMetrics;
  margins: Margins;
  cornerRadiusMm: number;
  showCutMarks: boolean;
  sheetLabel: string;
  format: 'jpeg' | 'png';
}

/**
 * Renders an entire print sheet at crisp 300 DPI and triggers an instant browser download.
 */
export async function exportSheetAsImage(params: SheetExportParams): Promise<void> {
  const {
    pageItems,
    pageNumber,
    totalPages,
    metrics,
    margins,
    cornerRadiusMm,
    showCutMarks,
    sheetLabel,
    format,
  } = params;

  const pxPerMm = PRINT_DPI / 25.4;
  const ptToPx = PRINT_DPI / 72;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(metrics.paperW * pxPerMm);
  canvas.height = Math.round(metrics.paperH * pxPerMm);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Cache decoded images so duplicates decode only once (ultra fast!)
  const imageCache = new Map<string, HTMLImageElement>();
  const uniqueUrls = Array.from(
    new Set(pageItems.filter((p): p is PhotoItem => p !== null).map((p) => p.url))
  );
  await Promise.all(
    uniqueUrls.map(async (url) => {
      try {
        imageCache.set(url, await loadHtmlImage(url));
      } catch {
        // skip broken source
      }
    })
  );

  const cellW = metrics.photoW * pxPerMm;
  const cellH = metrics.photoH * pxPerMm;
  const gapPx = metrics.gapMm * pxPerMm;
  const radiusPx = cornerRadiusMm * pxPerMm;

  for (let i = 0; i < metrics.photosPerPage; i += 1) {
    const photo = pageItems[i] ?? null;
    if (!photo) continue;
    const img = imageCache.get(photo.url);
    if (!img) continue;

    const col = i % metrics.cols;
    const row = Math.floor(i / metrics.cols);
    const x = margins.left * pxPerMm + col * (cellW + gapPx);
    const y = margins.top * pxPerMm + row * (cellH + gapPx);

    // Draw photo cover-fitted inside rounded rect
    ctx.save();
    drawRoundedRectPath(ctx, x, y, cellW, cellH, radiusPx);
    ctx.clip();

    ctx.filter = formatFilterCss(photo.filters);
    ctx.translate(x + cellW / 2, y + cellH / 2);
    if (photo.rotation !== 0) ctx.rotate((photo.rotation * Math.PI) / 180);
    ctx.scale(photo.flipH ? -1 : 1, photo.flipV ? -1 : 1);

    const rot90 = photo.rotation === 90 || photo.rotation === 270;
    const targetW = rot90 ? cellH : cellW;
    const targetH = rot90 ? cellW : cellH;
    const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const boxAspect = targetW / Math.max(1, targetH);

    let drawW = targetW;
    let drawH = targetH;
    if (imgAspect > boxAspect) {
      drawH = targetH;
      drawW = targetH * imgAspect;
    } else {
      drawW = targetW;
      drawH = targetW / imgAspect;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Draw user border if enabled
    const border = parseBorderStyle(photo.borderStyle);
    if (border.widthPt > 0) {
      const lw = border.widthPt * ptToPx;
      ctx.save();
      drawRoundedRectPath(ctx, x + lw / 2, y + lw / 2, cellW - lw, cellH - lw, radiusPx);
      ctx.strokeStyle = border.color;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.restore();
    }

    // Draw precision scissor cut marks around photo corners
    if (showCutMarks) {
      const markLen = Math.min(2.2 * pxPerMm, cellW * 0.14);
      const offset = 0.25 * pxPerMm;
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
      ctx.lineWidth = Math.max(1, 0.15 * pxPerMm);
      ctx.beginPath();
      // TL
      ctx.moveTo(x - offset, y);
      ctx.lineTo(x + markLen, y);
      ctx.moveTo(x, y - offset);
      ctx.lineTo(x, y + markLen);
      // TR
      ctx.moveTo(x + cellW + offset, y);
      ctx.lineTo(x + cellW - markLen, y);
      ctx.moveTo(x + cellW, y - offset);
      ctx.lineTo(x + cellW, y + markLen);
      // BL
      ctx.moveTo(x - offset, y + cellH);
      ctx.lineTo(x + markLen, y + cellH);
      ctx.moveTo(x, y + cellH + offset);
      ctx.lineTo(x, y + cellH - markLen);
      // BR
      ctx.moveTo(x + cellW + offset, y + cellH);
      ctx.lineTo(x + cellW - markLen, y + cellH);
      ctx.moveTo(x + cellW, y + cellH + offset);
      ctx.lineTo(x + cellW, y + cellH - markLen);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Optional sheet label in bottom margin
  if (sheetLabel.trim()) {
    ctx.save();
    ctx.font = `600 ${Math.round(2.8 * pxPerMm)}px sans-serif`;
    ctx.fillStyle = 'rgba(51, 65, 85, 0.78)';
    ctx.textAlign = 'center';
    const labelText = totalPages > 1 ? `${sheetLabel.trim()}  •  Page ${pageNumber}/${totalPages}` : sheetLabel.trim();
    ctx.fillText(labelText, canvas.width / 2, canvas.height - Math.max(2.5 * pxPerMm, margins.bottom * pxPerMm * 0.4));
    ctx.restore();
  }

  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const ext = format === 'png' ? 'png' : 'jpg';
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((res) => resolve(res), mime, 0.98)
  );
  if (!blob) throw new Error('Failed to generate sheet image');

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `photosheet-page-${pageNumber}-${Math.round(metrics.paperW)}x${Math.round(metrics.paperH)}mm-300dpi.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Info,
  Printer,
  Redo2,
  Sparkles,
  Undo2,
  Upload,
} from 'lucide-react';
import { ControlPanel } from './components/ControlPanel';
import { PhotoEditorModal } from './components/PhotoEditorModal';
import { SheetCanvas } from './components/SheetCanvas';
import {
  BACKDROP_OPTIONS,
  DEFAULT_FILTERS,
  DEFAULT_GAP_MM,
  NO_BORDER_STYLE,
  PAPER_SIZES,
  PHOTO_SIZES,
} from './constants';
import {
  BackdropMode,
  LayoutMode,
  Margins,
  Orientation,
  PanelTab,
  PaperSizeKey,
  PhotoItem,
  PhotoSizeKey,
  ToastMessage,
} from './types';
import {
  buildBorderStyle,
  calculateGridMetrics,
  cloneFilters,
  createFastImageUrl,
  exportSheetAsImage,
  nextPhotoId,
} from './utils/image';

const MAX_HISTORY = 25;

export default function App() {
  // Paper & Layout settings
  const [paperSize, setPaperSize] = useState<PaperSizeKey>('a4');
  const [paperOrientation, setPaperOrientation] = useState<Orientation>('portrait');
  const [margins, setMargins] = useState<Margins>({ top: 0, bottom: 0, left: 0, right: 0 });
  const [photoSize, setPhotoSize] = useState<PhotoSizeKey>('35x45');
  const [photoOrientation, setPhotoOrientation] = useState<Orientation>('portrait');
  const [customPhotoW, setCustomPhotoW] = useState<number>(35);
  const [customPhotoH, setCustomPhotoH] = useState<number>(45);
  const [gapMm, setGapMm] = useState<number>(DEFAULT_GAP_MM);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('normal');
  const [customCols, setCustomCols] = useState<number>(6);
  const [customRows, setCustomRows] = useState<number>(8);

  // Borders, Finishing & Selection
  const [selectionMode, setSelectionMode] = useState<boolean>(false);
  const [showBorderOnSelect, setShowBorderOnSelect] = useState<boolean>(false);
  const [applyToAll, setApplyToAll] = useState<boolean>(false);
  const [borderColor, setBorderColor] = useState<string>('#000000');
  const [borderWidth, setBorderWidth] = useState<number>(1);
  const [cornerRadiusMm, setCornerRadiusMm] = useState<number>(0);
  const [showCutMarks, setShowCutMarks] = useState<boolean>(false);
  const [sheetLabel, setSheetLabel] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Upload & Copy settings
  const [duplicateCount, setDuplicateCount] = useState<number>(2);

  // UI Chrome state
  const [activeTab, setActiveTab] = useState<PanelTab>('upload');
  const [showPaper, setShowPaper] = useState<boolean>(true);
  const [backdropMode, setBackdropMode] = useState<BackdropMode>('aurora');
  const [panelOpen, setPanelOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isDraggingFiles, setIsDraggingFiles] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const dragDepthRef = useRef<number>(0);

  // Photo slots + Undo/Redo History
  const [slots, setSlots] = useState<Array<PhotoItem | null>>([]);
  const [past, setPast] = useState<Array<Array<PhotoItem | null>>>([]);
  const [future, setFuture] = useState<Array<Array<PhotoItem | null>>>([]);
  const allocatedUrlsRef = useRef<Set<string>>(new Set());

  // Editor modal
  const [editingSlotIndex, setEditingSlotIndex] = useState<number | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(0);

  // Hidden file inputs
  const multiInputRef = useRef<HTMLInputElement>(null);
  const singleInputRef = useRef<HTMLInputElement>(null);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  // Commit slot mutation with instant shallow Undo snapshot
  const commitSlots = useCallback(
    (updater: (prev: Array<PhotoItem | null>) => Array<PhotoItem | null>) => {
      setSlots((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setPast((h) => [...h.slice(-(MAX_HISTORY - 1)), prev]);
        setFuture([]);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setSlots((curr) => {
        setFuture((f) => [curr, ...f.slice(0, MAX_HISTORY - 1)]);
        return previous;
      });
      setSelectedIds(new Set());
      pushToast('Undid last change.', 'info');
      return prevPast.slice(0, -1);
    });
  }, [pushToast]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const nextState = prevFuture[0];
      setSlots((curr) => {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), curr]);
        return nextState;
      });
      setSelectedIds(new Set());
      pushToast('Redid change.', 'info');
      return prevFuture.slice(1);
    });
  }, [pushToast]);

  // Global keyboard shortcuts (Ctrl+Z / Ctrl+Y / Cmd+Shift+Z)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  // Cleanup all allocated blob URLs on unmount
  useEffect(() => {
    return () => {
      allocatedUrlsRef.current.forEach((url) => {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url);
      });
      allocatedUrlsRef.current.clear();
    };
  }, []);

  const metrics = useMemo(
    () =>
      calculateGridMetrics(
        paperSize,
        paperOrientation,
        photoSize,
        photoOrientation,
        customPhotoW,
        customPhotoH,
        layoutMode,
        margins,
        gapMm,
        customCols,
        customRows
      ),
    [
      paperSize,
      paperOrientation,
      photoSize,
      photoOrientation,
      customPhotoW,
      customPhotoH,
      layoutMode,
      margins,
      gapMm,
      customCols,
      customRows,
    ]
  );

  const pendingBorderStyle = useMemo(
    () => buildBorderStyle(showBorderOnSelect, borderWidth, borderColor),
    [showBorderOnSelect, borderWidth, borderColor]
  );

  const uploadPrefsRef = useRef({ duplicateCount, pendingBorderStyle });
  uploadPrefsRef.current = { duplicateCount, pendingBorderStyle };

  const totalPhotos = useMemo(() => slots.reduce((acc, s) => acc + (s ? 1 : 0), 0), [slots]);
  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(slots.length / Math.max(1, metrics.photosPerPage))),
    [slots.length, metrics.photosPerPage]
  );

  const compactPhotos = useCallback(() => {
    setSlots((prev) => {
      const compacted = prev.filter((item): item is PhotoItem => item !== null);
      return compacted.length === prev.length ? prev : compacted;
    });
    setSelectedIds(new Set());
  }, []);

  // Fast serial image upload using shared blob URLs per file
  const processFilesSerially = useCallback(
    (files: File[] | FileList) => {
      const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length === 0) return;

      const copies = Math.max(1, uploadPrefsRef.current.duplicateCount);
      const borderForNew = uploadPrefsRef.current.pendingBorderStyle;
      const newItems: PhotoItem[] = [];
      const now = Date.now();

      for (const file of imageFiles) {
        const fastUrl = createFastImageUrl(file);
        allocatedUrlsRef.current.add(fastUrl);
        for (let i = 0; i < copies; i += 1) {
          newItems.push({
            id: nextPhotoId(),
            url: fastUrl,
            sourceName: file.name || 'Pasted photo',
            filters: cloneFilters(DEFAULT_FILTERS),
            rotation: 0,
            flipH: false,
            flipV: false,
            borderStyle: borderForNew,
            createdAt: now,
          });
        }
      }

      commitSlots((prev) => [...prev, ...newItems]);
      setShowPaper(true);
      pushToast(
        `Added ${imageFiles.length} photo${imageFiles.length === 1 ? '' : 's'} (${newItems.length} copies).`,
        'success'
      );
    },
    [commitSlots, pushToast]
  );

  // Global paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (!e.clipboardData?.items) return;
      const files: File[] = [];
      for (let i = 0; i < e.clipboardData.items.length; i += 1) {
        const item = e.clipboardData.items[i];
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        processFilesSerially(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [processFilesSerially]);

  // Global file drag-and-drop (ignores internal slot reordering drags)
  useEffect(() => {
    const isFileDrag = (e: DragEvent) =>
      Boolean(e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files'));

    const onDragEnter = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsDraggingFiles(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };
    const onDragLeave = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setIsDraggingFiles(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsDraggingFiles(false);
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        processFilesSerially(e.dataTransfer.files);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [processFilesSerially]);

  // Border application
  const handleApplyBorder = useCallback(() => {
    const styleToApply = buildBorderStyle(showBorderOnSelect, borderWidth, borderColor);
    const hasAnyPhotos = slots.some((s) => s !== null);

    if (applyToAll) {
      if (!hasAnyPhotos) {
        pushToast('No photo uploaded yet. Border preference saved.', 'info');
        return;
      }
      commitSlots((prev) =>
        prev.map((item) => (item ? { ...item, borderStyle: styleToApply } : null))
      );
      pushToast(
        styleToApply === NO_BORDER_STYLE
          ? 'Removed borders from all photos.'
          : `Applied ${borderWidth}pt border to all photos.`,
        'success'
      );
      return;
    }

    if (selectedIds.size === 0) {
      pushToast('No photo selected. Border preference saved for future uploads.', 'info');
      return;
    }

    commitSlots((prev) =>
      prev.map((item) =>
        item && selectedIds.has(item.id) ? { ...item, borderStyle: styleToApply } : item
      )
    );
    pushToast(
      styleToApply === NO_BORDER_STYLE
        ? `Cleared border from ${selectedIds.size} selected photo${selectedIds.size === 1 ? '' : 's'}.`
        : `Applied ${borderWidth}pt border to ${selectedIds.size} photo${selectedIds.size === 1 ? '' : 's'}.`,
      'success'
    );
  }, [showBorderOnSelect, borderWidth, borderColor, applyToAll, slots, selectedIds, commitSlots, pushToast]);

  // Slot reorder / swap
  const handleSwapSlots = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) return;
      commitSlots((prev) => {
        const next = [...prev];
        while (next.length <= Math.max(fromIndex, toIndex)) next.push(null);
        const temp = next[fromIndex];
        next[fromIndex] = next[toIndex];
        next[toIndex] = temp;
        return next;
      });
    },
    [commitSlots]
  );

  // Quick-fill empty slots on the current sheet
  const handleFillRemainingSheet = useCallback(() => {
    const validPhotos = slots.filter((s): s is PhotoItem => s !== null);
    if (validPhotos.length === 0) return;

    const selectedSource =
      selectedIds.size > 0
        ? validPhotos.find((p) => selectedIds.has(p.id))
        : validPhotos[validPhotos.length - 1];
    const source = selectedSource || validPhotos[validPhotos.length - 1];

    const perPage = Math.max(1, metrics.photosPerPage);
    const currentTotalPages = Math.max(1, Math.ceil(slots.length / perPage));
    const targetLength = currentTotalPages * perPage;

    const additions = targetLength - slots.length;
    const fillCount = slots.some((s, i) => i < targetLength && s === null) ? -1 : additions;

    if (fillCount === 0) {
      pushToast('Current sheet is already full!', 'info');
      return;
    }

    const now = Date.now();
    commitSlots((prev) => {
      const next = [...prev];
      while (next.length < targetLength) next.push(null);
      let added = 0;
      for (let i = 0; i < targetLength; i += 1) {
        if (next[i] === null) {
          next[i] = {
            ...source,
            id: nextPhotoId(),
            filters: cloneFilters(source.filters),
            createdAt: now,
          };
          added += 1;
        }
      }
      if (added > 0) {
        pushToast(`Filled ${added} empty slot${added === 1 ? '' : 's'}!`, 'success');
      }
      return next;
    });
  }, [slots, selectedIds, metrics.photosPerPage, commitSlots, pushToast]);

  // Selected batch actions
  const handleRotateSelected = useCallback(() => {
    if (selectedIds.size === 0) return;
    commitSlots((prev) =>
      prev.map((item) =>
        item && selectedIds.has(item.id)
          ? { ...item, rotation: (item.rotation + 90) % 360 }
          : item
      )
    );
    pushToast(`Rotated ${selectedIds.size} photo${selectedIds.size === 1 ? '' : 's'} 90°.`, 'success');
  }, [selectedIds, commitSlots, pushToast]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIds.size === 0) return;
    const copies: PhotoItem[] = [];
    const now = Date.now();
    slots.forEach((item) => {
      if (item && selectedIds.has(item.id)) {
        copies.push({
          ...item,
          id: nextPhotoId(),
          filters: cloneFilters(item.filters),
          createdAt: now,
        });
      }
    });
    if (copies.length > 0) {
      commitSlots((prev) => [...prev, ...copies]);
      pushToast(`Duplicated ${copies.length} photo${copies.length === 1 ? '' : 's'}.`, 'success');
    }
  }, [selectedIds, slots, commitSlots, pushToast]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.size === 0) return;
    const count = selectedIds.size;
    commitSlots((prev) =>
      prev.map((item) => (item && selectedIds.has(item.id) ? null : item))
    );
    setSelectedIds(new Set());
    pushToast(`Deleted ${count} photo${count === 1 ? '' : 's'}.`, 'info');
  }, [selectedIds, commitSlots, pushToast]);

  // Box clicks
  const handleBoxClick = useCallback(
    (slotIndex: number, photo: PhotoItem | null) => {
      if (!photo) {
        if (!selectionMode) singleInputRef.current?.click();
        return;
      }
      if (selectionMode) {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          if (next.has(photo.id)) next.delete(photo.id);
          else next.add(photo.id);
          return next;
        });
      } else {
        setEditingSlotIndex(slotIndex);
      }
    },
    [selectionMode]
  );

  const handleBoxDoubleClick = useCallback((slotIndex: number, photo: PhotoItem | null) => {
    if (!photo) return;
    setEditingSlotIndex(slotIndex);
  }, []);

  // Editor modal actions
  const editingPhoto = editingSlotIndex !== null ? slots[editingSlotIndex] ?? null : null;

  const handleEditorSave = useCallback(
    (newUrl: string) => {
      if (editingSlotIndex === null) return;
      allocatedUrlsRef.current.add(newUrl);
      commitSlots((prev) =>
        prev.map((item, idx) =>
          idx === editingSlotIndex
            ? {
                ...item!,
                url: newUrl,
                filters: cloneFilters(DEFAULT_FILTERS),
                rotation: 0,
                flipH: false,
                flipV: false,
              }
            : item
        )
      );
      setEditingSlotIndex(null);
      pushToast('Saved edited photo at 300 DPI!', 'success');
    },
    [editingSlotIndex, commitSlots, pushToast]
  );

  const handleEditorDelete = useCallback(() => {
    if (editingSlotIndex === null) return;
    commitSlots((prev) => {
      const target = prev[editingSlotIndex];
      if (!target) return prev;
      const next = [...prev];
      next[editingSlotIndex] = null;
      setSelectedIds((sel) => {
        const copy = new Set(sel);
        copy.delete(target.id);
        return copy;
      });
      return next;
    });
    setEditingSlotIndex(null);
    pushToast('Removed photo from slot.', 'info');
  }, [editingSlotIndex, commitSlots, pushToast]);

  const handleEditorReplace = useCallback(
    (file: File) => {
      if (editingSlotIndex === null || !file.type.startsWith('image/')) return;
      const newUrl = createFastImageUrl(file);
      allocatedUrlsRef.current.add(newUrl);
      commitSlots((prev) =>
        prev.map((item, idx) =>
          idx === editingSlotIndex
            ? { ...item!, url: newUrl, sourceName: file.name || item!.sourceName }
            : item
        )
      );
      setEditingSlotIndex(null);
      pushToast('Photo replaced.', 'success');
    },
    [editingSlotIndex, commitSlots, pushToast]
  );

  // High-res 300 DPI sheet download (all pages!)
  const handleExportSheet = useCallback(
    async (format: 'jpeg' | 'png') => {
      if (totalPhotos === 0 || isExporting) return;
      setIsExporting(true);
      try {
        const perPage = Math.max(1, metrics.photosPerPage);
        const pagesCount = Math.max(1, Math.ceil(slots.length / perPage));
        for (let p = 0; p < pagesCount; p += 1) {
          const pageItems = slots.slice(p * perPage, p * perPage + perPage);
          if (!pageItems.some((it) => it !== null)) continue;
          await exportSheetAsImage({
            pageItems,
            pageNumber: p + 1,
            totalPages: pagesCount,
            metrics,
            margins,
            cornerRadiusMm,
            showCutMarks,
            sheetLabel,
            format,
          });
        }
        pushToast(`Downloaded 300 DPI ${format.toUpperCase()} sheet!`, 'success');
      } catch (err) {
        console.error(err);
        pushToast('Failed to export sheet image.', 'warning');
      } finally {
        setIsExporting(false);
      }
    },
    [totalPhotos, isExporting, metrics, slots, margins, cornerRadiusMm, showCutMarks, sheetLabel, pushToast]
  );

  const handleClearAllPhotos = useCallback(() => {
    setSlots([]);
    setPast([]);
    setFuture([]);
    setSelectedIds(new Set());
    allocatedUrlsRef.current.forEach((url) => {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    });
    allocatedUrlsRef.current.clear();
    pushToast('Workspace cleared.', 'info');
  }, [pushToast]);

  const cycleBackdrop = useCallback(() => {
    setBackdropMode((prev) => {
      const idx = BACKDROP_OPTIONS.findIndex((o) => o.id === prev);
      return BACKDROP_OPTIONS[(idx + 1) % BACKDROP_OPTIONS.length].id;
    });
  }, []);

  const paperDef = PAPER_SIZES[paperSize];
  const photoShort =
    photoSize === 'custom'
      ? `${customPhotoW}×${customPhotoH} mm`
      : PHOTO_SIZES[photoSize].shortLabel;
  const activeBackdrop = BACKDROP_OPTIONS.find((b) => b.id === backdropMode) ?? BACKDROP_OPTIONS[0];

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#070a14] text-slate-100">
      {/* Hidden File Inputs */}
      <input
        ref={multiInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) processFilesSerially(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={singleInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) processFilesSerially([e.target.files[0]]);
          e.target.value = '';
        }}
      />

      {/* High-Tech Vibrant Top Header */}
      <header className="no-print glass-bar relative z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/10 px-4 sm:px-5">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-fuchsia-500 text-white shadow-[0_0_20px_rgba(99,102,241,0.5)]">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="font-display text-base font-extrabold tracking-tight bg-gradient-to-r from-white via-cyan-100 to-violet-200 bg-clip-text text-transparent whitespace-nowrap">
            PhotoSheet Pro
          </span>
        </div>

        {/* Clean Unboxed Live Metadata */}
        <div className="hidden lg:flex items-center gap-2 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
          <span className="text-violet-300">{paperDef.shortLabel}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-cyan-300">{photoShort}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            {metrics.cols}×{metrics.rows} ({metrics.photosPerPage}/sheet)
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-emerald-300">
            {totalPhotos} photo{totalPhotos === 1 ? '' : 's'}
          </span>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center rounded-xl border border-white/10 bg-white/5 p-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={past.length === 0}
              title="Undo (Ctrl+Z)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              title="Redo (Ctrl+Y)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={cycleBackdrop}
            title="Switch live motion backdrop"
            className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/6 px-3 py-1.5 text-xs font-semibold text-slate-100 transition-all hover:border-cyan-400/40 hover:bg-white/12 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className={`h-3 w-3 rounded-full bg-gradient-to-br ${activeBackdrop.swatch}`} />
            <span className="hidden md:inline">{activeBackdrop.label}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="btn-shimmer inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-[0_0_20px_rgba(56,189,248,0.35)] transition-transform hover:scale-[1.03] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>

        {/* Bottom razor gradient accent line */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent" />
      </header>

      {/* Main Workspace Area */}
      <main className="relative flex flex-1 overflow-hidden">
        <SheetCanvas
          paperSize={paperSize}
          margins={margins}
          metrics={metrics}
          slots={slots}
          showPaper={showPaper}
          backdropMode={backdropMode}
          selectionMode={selectionMode}
          showBorderOnSelect={showBorderOnSelect}
          pendingBorderStyle={pendingBorderStyle}
          cornerRadiusMm={cornerRadiusMm}
          showCutMarks={showCutMarks}
          sheetLabel={sheetLabel}
          selectedIds={selectedIds}
          panelOpen={panelOpen}
          onTogglePaper={() => setShowPaper((v) => !v)}
          onOpenUpload={() => multiInputRef.current?.click()}
          onBoxClick={handleBoxClick}
          onBoxDoubleClick={handleBoxDoubleClick}
          onSwapSlots={handleSwapSlots}
          onRotateSelected={handleRotateSelected}
          onDuplicateSelected={handleDuplicateSelected}
          onDeleteSelected={handleDeleteSelected}
          onClearSelection={() => setSelectedIds(new Set())}
        />

        <ControlPanel
          isOpen={panelOpen}
          activeTab={activeTab}
          showPaper={showPaper}
          backdropMode={backdropMode}
          paperSize={paperSize}
          paperOrientation={paperOrientation}
          margins={margins}
          photoSize={photoSize}
          photoOrientation={photoOrientation}
          customPhotoW={customPhotoW}
          customPhotoH={customPhotoH}
          gapMm={gapMm}
          layoutMode={layoutMode}
          customCols={customCols}
          customRows={customRows}
          metrics={metrics}
          selectionMode={selectionMode}
          showBorderOnSelect={showBorderOnSelect}
          applyToAll={applyToAll}
          borderColor={borderColor}
          borderWidth={borderWidth}
          cornerRadiusMm={cornerRadiusMm}
          showCutMarks={showCutMarks}
          sheetLabel={sheetLabel}
          duplicateCount={duplicateCount}
          selectedCount={selectedIds.size}
          totalPhotos={totalPhotos}
          totalPages={totalPages}
          isExporting={isExporting}
          onTabChange={setActiveTab}
          onToggleOpen={() => setPanelOpen((v) => !v)}
          onTogglePaper={() => setShowPaper((v) => !v)}
          onBackdropChange={setBackdropMode}
          onPaperSizeChange={(s) => {
            setPaperSize(s);
            compactPhotos();
          }}
          onPaperOrientationChange={(o) => {
            setPaperOrientation(o);
            compactPhotos();
          }}
          onMarginChange={(side, val) => {
            setMargins((prev) => ({ ...prev, [side]: val }));
            compactPhotos();
          }}
          onPhotoSizeChange={(s) => {
            setPhotoSize(s);
            compactPhotos();
          }}
          onPhotoOrientationChange={(o) => {
            setPhotoOrientation(o);
            compactPhotos();
          }}
          onCustomPhotoWChange={(w) => {
            setCustomPhotoW(w);
            compactPhotos();
          }}
          onCustomPhotoHChange={(h) => {
            setCustomPhotoH(h);
            compactPhotos();
          }}
          onGapMmChange={(g) => {
            setGapMm(g);
            compactPhotos();
          }}
          onLayoutModeChange={(m) => {
            setLayoutMode(m);
            compactPhotos();
          }}
          onCustomColsChange={(c) => {
            setCustomCols(c);
            compactPhotos();
          }}
          onCustomRowsChange={(r) => {
            setCustomRows(r);
            compactPhotos();
          }}
          onApplyLayout={() => {
            compactPhotos();
            pushToast('Layout, paper & photo grid refreshed!', 'success');
          }}
          onSelectionModeChange={setSelectionMode}
          onShowBorderOnSelectChange={setShowBorderOnSelect}
          onApplyToAllChange={setApplyToAll}
          onBorderColorChange={setBorderColor}
          onBorderWidthChange={setBorderWidth}
          onCornerRadiusChange={setCornerRadiusMm}
          onShowCutMarksChange={setShowCutMarks}
          onSheetLabelChange={setSheetLabel}
          onApplyBorder={handleApplyBorder}
          onSelectAll={() => {
            const next = new Set<string>();
            slots.forEach((item) => {
              if (item) next.add(item.id);
            });
            setSelectedIds(next);
          }}
          onClearSelection={() => setSelectedIds(new Set())}
          onDuplicateSelected={handleDuplicateSelected}
          onRotateSelected={handleRotateSelected}
          onDeleteSelected={handleDeleteSelected}
          onFillRemainingSheet={handleFillRemainingSheet}
          onDuplicateCountChange={setDuplicateCount}
          onMultiUploadClick={() => multiInputRef.current?.click()}
          onSingleUploadClick={() => singleInputRef.current?.click()}
          onPrint={() => window.print()}
          onExportSheet={handleExportSheet}
          onClearAllPhotos={handleClearAllPhotos}
        />
      </main>

      {/* Animated Drag-and-Drop Portal */}
      {isDraggingFiles && (
        <div className="no-print pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/65 backdrop-blur-md">
          <div className="animate-drop-pulse flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-cyan-400 bg-slate-950/90 px-12 py-10 shadow-[0_0_60px_rgba(34,211,238,0.4)]">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-fuchsia-500 text-white shadow-xl">
              <Upload className="h-8 w-8" />
            </div>
            <p className="font-display text-xl font-extrabold text-white">
              Drop photos to add {duplicateCount}× each
            </p>
            <p className="text-xs text-cyan-300">
              Processed serially at maximum speed · Free & unlimited
            </p>
          </div>
        </div>
      )}

      {/* 300 DPI Pro Editor */}
      <PhotoEditorModal
        photo={editingPhoto}
        photoWidthMm={metrics.photoW}
        photoHeightMm={metrics.photoH}
        onClose={() => setEditingSlotIndex(null)}
        onSave={handleEditorSave}
        onDelete={handleEditorDelete}
        onReplace={handleEditorReplace}
      />

      {/* Glowing Toasts */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="no-print pointer-events-none fixed bottom-20 left-5 z-50 flex flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="glass-panel animate-toast-in flex items-center gap-2 rounded-xl border border-cyan-400/30 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_10px_30px_rgba(0,0,0,0.45)]"
            >
              {toast.tone === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : (
                <Info className="h-4 w-4 text-cyan-400 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

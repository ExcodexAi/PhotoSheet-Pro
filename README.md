# PhotoSheet Pro

A fast, free, unlimited, offline-capable passport, ID, and photo print sheet maker built with **pure vanilla HTML, CSS, and JavaScript** — zero build command, zero external APIs, zero server required.

## File Structure (GitHub Pages Ready)

```text
├── index.html
├── assets/
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── settings.js
│       ├── photo-editor.js
│       └── app.js
└── README.md
```

## Deploy to GitHub Pages (No Build Required)

1. Upload `index.html`, `assets/`, and `README.md` to your GitHub repository.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`.
4. Click **Save** to go live immediately.

## Features

- **Paper Sizes & Orientation:** A4 (210 × 297 mm), US Letter (8.5 × 11 in), A5 (148 × 210 mm), A6 (105 × 148 mm) + Portrait/Landscape toggle
- **Photo Sizes & Templates:** 4×6 in, 5×7 in, 3.5×5 in, 30×40 mm, 35×50 mm, 35×45 mm (default), 45×45 mm, Custom mm size + 6 one-click templates (Passport, US Visa, ID Card, Stamp, Square, 4×6 Sheet)
- **Precision Layout:** Live Top/Bottom/Left/Right margins (mm), adjustable gap spacing (0–8 mm), Normal (Auto-Fit Max) & Custom grid, Auto-Center Grid toggle
- **Upload & Live Camera:** Serial multi-photo upload, single upload, live webcam capture with biometric oval guide, drag-and-drop anywhere, clipboard multi-paste (`Ctrl+V`), duplicates (1–12×), and Auto-Fill Empty Slots
- **Photo Management:** Undo/Redo (`Ctrl+Z` / `Ctrl+Y`), drag-to-swap slot reordering, per-sheet actions (Duplicate, JPG, PNG, Delete), multi-select mode, floating selection dock, low-DPI resolution warnings, Clear All confirmation modal
- **Borders & Print Finishing:** Custom color, width (`pt`), line style (`solid`, `dashed`, `dotted`), rounded corners, colored precision scissor cut marks, 50 mm print calibration ruler, optional sheet footer label
- **300 DPI Photo Editor:** Pan/drag (mouse & touch), zoom (slider & scroll wheel), 90° rotate, fine straighten (`-45°` to `+45°`), flip H/V, brightness, contrast, saturation, warmth, 6 presets, biometric face guide overlay, hold-to-compare original, clipboard image copy, replace, delete, and 300 DPI JPEG save
- **Export & Presets:** Download individual or all sheets as 300 DPI PNG/JPG, save/load reusable `.json` layout presets (`Ctrl+S`), or print exact physical millimeter dimensions via `window.print()`
- **Preferences (`localStorage`):** Dark Navy / Light Mode, 6 accent color palettes, animation toggle, performance mode, DPI warning toggle, sidebar launch preference, default paper/photo/duplicate values, and restore defaults

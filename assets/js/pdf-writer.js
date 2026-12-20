/**
 * PhotoSheet Pro — Zero-Dependency Binary PDF 1.4 Writer
 * Generates exact-millimeter, print-ready multi-page PDFs directly in memory
 * with JPEG XObject deduplication (100+ sheets in milliseconds, tiny file size,
 * infinite-DPI vector borders, cut marks, calibration ruler, and page labels).
 */
(function () {
  'use strict';

  const MM_TO_PT = 72 / 25.4;
  const ENC = new TextEncoder();

  function hexToPdfRgb(hex) {
    const clean = /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#000000';
    const r = (parseInt(clean.slice(1, 3), 16) / 255).toFixed(3);
    const g = (parseInt(clean.slice(3, 5), 16) / 255).toFixed(3);
    const b = (parseInt(clean.slice(5, 7), 16) / 255).toFixed(3);
    return `${r} ${g} ${b}`;
  }

  function isColorDark(hex) {
    if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return false;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return 0.299 * r + 0.587 * g + 0.114 * b < 140;
  }

  // Safe PDF literal string escaping for standard Helvetica / Courier WinAnsi text
  function pdfTextEscape(str) {
    const s = String(str || '').replace(/\u2022/g, '-').replace(/[^\x20-\x7E]/g, ' ');
    return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  }

  function estimateTextWidthPt(str, fontSize, mono) {
    const charW = mono ? 0.6 : 0.52;
    return String(str || '').length * fontSize * charW;
  }

  /**
   * Builds a multi-page PDF Blob from deduplicated JPEG XObjects.
   *
   * @param {Object} spec
   * @param {number} spec.paperWmm
   * @param {number} spec.paperHmm
   * @param {string} spec.paperColor
   * @param {Array<{ key: string, bytes: Uint8Array, width: number, height: number }>} spec.images
   * @param {Array<Object>} spec.pages
   * @param {Object} spec.options
   * @returns {Blob}
   */
  function buildPhotoSheetPdf(spec) {
    const paperW = spec.paperWmm * MM_TO_PT;
    const paperH = spec.paperHmm * MM_TO_PT;
    const paperBg = spec.paperColor || '#ffffff';
    const isDark = isColorDark(paperBg);
    const bgRgb = hexToPdfRgb(paperBg);
    const inkRgb = isDark ? '0.945 0.961 0.976' : '0.059 0.090 0.165';
    const footerRgb = isDark ? '0.880 0.910 0.940' : '0.200 0.255 0.333';
    const cutRgb = hexToPdfRgb(spec.options.cutMarkColor || '#0f172a');
    const showCut = Boolean(spec.options.showCutMarks);
    const showRuler = Boolean(spec.options.showCalibrationRuler);
    const labelText = (spec.options.sheetLabel || '').trim();
    const totalPages = spec.options.totalPages || spec.pages.length;

    const parts = [];
    let byteOffset = 0;
    const offsets = [0]; // object 0 is always free

    const pushBytes = (u8) => {
      parts.push(u8);
      byteOffset += u8.byteLength;
    };
    const pushStr = (str) => {
      pushBytes(ENC.encode(str));
    };

    const startObj = (id) => {
      offsets[id] = byteOffset;
      pushStr(`${id} 0 obj\n`);
    };
    const endObj = () => {
      pushStr('endobj\n');
    };

    // PDF 1.4 binary header
    pushBytes(new Uint8Array([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a,
      0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a,
    ]));

    // Object ID layout:
    // 1 = Catalog
    // 2 = Pages
    // 3 = Helvetica font
    // 4 = Courier-Bold font
    // 5..5+N-1 = deduplicated JPEG Image XObjects
    // Next: Page + Content pairs
    let nextId = 5;
    const imgKeyToId = new Map();
    const imgKeyToName = new Map();
    const xObjRefs = [];

    for (let i = 0; i < spec.images.length; i += 1) {
      const img = spec.images[i];
      if (!img || !img.bytes || img.bytes.byteLength === 0) continue;
      if (imgKeyToId.has(img.key)) continue;
      const objId = nextId;
      nextId += 1;
      const name = `Im${i}`;
      imgKeyToId.set(img.key, objId);
      imgKeyToName.set(img.key, name);
      xObjRefs.push(`/${name} ${objId} 0 R`);

      startObj(objId);
      pushStr(
        `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.byteLength} >>\nstream\n`
      );
      pushBytes(img.bytes);
      pushStr('\nendstream\n');
      endObj();
    }

    const xObjDict = xObjRefs.length > 0 ? `/XObject << ${xObjRefs.join(' ')} >>` : '';
    const fontDict = `/Font << /F1 3 0 R /F2 4 0 R >>`;

    // Precompute shared 50 mm calibration ruler command string
    let rulerCmd = '';
    if (showRuler) {
      const rw = 50 * MM_TO_PT;
      const rx = (paperW - rw) / 2;
      const ry = 6.5 * MM_TO_PT;
      rulerCmd += `q ${inkRgb} RG 0.708 w ${rx.toFixed(2)} ${ry.toFixed(2)} m ${(rx + rw).toFixed(2)} ${ry.toFixed(2)} l `;
      for (let mm = 0; mm <= 50; mm += 5) {
        const tx = rx + mm * MM_TO_PT;
        const th = (mm % 10 === 0 ? 2.4 : 1.3) * MM_TO_PT;
        rulerCmd += `${tx.toFixed(2)} ${ry.toFixed(2)} m ${tx.toFixed(2)} ${(ry + th).toFixed(2)} l `;
      }
      rulerCmd += 'S Q\n';
      const rTxt = '50 mm Print Scale Check';
      const rFs = 2.0 * MM_TO_PT;
      const rTx = (paperW - estimateTextWidthPt(rTxt, rFs, true)) / 2;
      const rTy = 3.6 * MM_TO_PT;
      rulerCmd += `q ${inkRgb} rg BT /F2 ${rFs.toFixed(2)} Tf ${rTx.toFixed(2)} ${rTy.toFixed(2)} Td (${pdfTextEscape(rTxt)}) Tj ET Q\n`;
    }

    const pageIds = [];
    const needBgFill = paperBg.toLowerCase() !== '#ffffff';

    for (let p = 0; p < spec.pages.length; p += 1) {
      const page = spec.pages[p];
      const cmds = [];

      if (needBgFill) {
        cmds.push(`q ${bgRgb} rg 0 0 ${paperW.toFixed(2)} ${paperH.toFixed(2)} re f Q\n`);
      }

      const cutSegs = showCut ? [] : null;
      const items = page.items;
      for (let i = 0; i < items.length; i += 1) {
        const it = items[i];
        const imName = imgKeyToName.get(it.key);
        if (!imName) continue;

        const wPt = it.wMm * MM_TO_PT;
        const hPt = it.hMm * MM_TO_PT;
        const xPt = it.xMm * MM_TO_PT;
        const yPt = (spec.paperHmm - it.yMm - it.hMm) * MM_TO_PT;

        cmds.push(`q ${wPt.toFixed(2)} 0 0 ${hPt.toFixed(2)} ${xPt.toFixed(2)} ${yPt.toFixed(2)} cm /${imName} Do Q\n`);

        if (it.border && it.border.widthPt > 0) {
          const lw = it.border.widthPt;
          const half = lw * 0.5;
          const bRgb = hexToPdfRgb(it.border.color);
          let dash = '';
          if (it.border.line === 'dashed') dash = `[${(lw * 4).toFixed(2)} ${(lw * 2.5).toFixed(2)}] 0 d `;
          else if (it.border.line === 'dotted') dash = `[${lw.toFixed(2)} ${(lw * 1.8).toFixed(2)}] 0 d `;
          cmds.push(
            `q ${bRgb} RG ${lw.toFixed(2)} w ${dash}` +
            `${(xPt + half).toFixed(2)} ${(yPt + half).toFixed(2)} ${(wPt - lw).toFixed(2)} ${(hPt - lw).toFixed(2)} re S Q\n`
          );
        }

        if (cutSegs) {
          const cl = Math.min(2.2, it.wMm * 0.14) * MM_TO_PT;
          const x2 = xPt + wPt;
          const y2 = yPt + hPt;
          cutSegs.push(
            `${xPt.toFixed(2)} ${(y2 - cl).toFixed(2)} m ${xPt.toFixed(2)} ${y2.toFixed(2)} l ${(xPt + cl).toFixed(2)} ${y2.toFixed(2)} l ` +
            `${(x2 - cl).toFixed(2)} ${y2.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l ${x2.toFixed(2)} ${(y2 - cl).toFixed(2)} l ` +
            `${xPt.toFixed(2)} ${(yPt + cl).toFixed(2)} m ${xPt.toFixed(2)} ${yPt.toFixed(2)} l ${(xPt + cl).toFixed(2)} ${yPt.toFixed(2)} l ` +
            `${(x2 - cl).toFixed(2)} ${yPt.toFixed(2)} m ${x2.toFixed(2)} ${yPt.toFixed(2)} l ${x2.toFixed(2)} ${(yPt + cl).toFixed(2)} l `
          );
        }
      }

      if (cutSegs && cutSegs.length > 0) {
        cmds.push(`q ${cutRgb} RG 0.51 w ${cutSegs.join('')}S Q\n`);
      }

      if (rulerCmd) cmds.push(rulerCmd);

      if (labelText) {
        const txt = totalPages > 1 ? `${labelText}  -  Page ${page.pageIndex + 1}/${totalPages}` : labelText;
        const fs = 2.5 * MM_TO_PT;
        const tx = (paperW - estimateTextWidthPt(txt, fs, false)) / 2;
        const ty = 1.8 * MM_TO_PT;
        cmds.push(`q ${footerRgb} rg BT /F1 ${fs.toFixed(2)} Tf ${tx.toFixed(2)} ${ty.toFixed(2)} Td (${pdfTextEscape(txt)}) Tj ET Q\n`);
      }

      const contentBytes = ENC.encode(cmds.join(''));
      const contentId = nextId;
      nextId += 1;
      const pageId = nextId;
      nextId += 1;
      pageIds.push(pageId);

      startObj(contentId);
      pushStr(`<< /Length ${contentBytes.byteLength} >>\nstream\n`);
      pushBytes(contentBytes);
      pushStr('\nendstream\n');
      endObj();

      startObj(pageId);
      pushStr(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${paperW.toFixed(2)} ${paperH.toFixed(2)}] ` +
        `/Resources << ${fontDict} ${xObjDict} >> /Contents ${contentId} 0 R >>\n`
      );
      endObj();
    }

    // Core catalog, pages, and standard built-in fonts (no font embedding overhead)
    startObj(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>\n');
    endObj();

    startObj(2);
    pushStr(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>\n`);
    endObj();

    startObj(3);
    pushStr('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\n');
    endObj();

    startObj(4);
    pushStr('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>\n');
    endObj();

    // Cross-reference table
    const xrefOffset = byteOffset;
    const totalObjs = nextId;
    let xref = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`;
    for (let i = 1; i < totalObjs; i += 1) {
      const off = offsets[i] || 0;
      xref += `${String(off).padStart(10, '0')} 00000 n \n`;
    }
    xref += `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    pushStr(xref);

    return new Blob(parts, { type: 'application/pdf' });
  }

  window.PdfSheetWriter = { buildPhotoSheetPdf };
})();

import { PDFDocument } from 'pdf-lib';
import { toJpeg } from 'html-to-image';
import JSZip from 'jszip';

const A4_PT_W = 595.28;
const A4_PT_H = 841.89;

function sanitizeSlug(name, fallback = 'exam-paper') {
  return (
    String(name || '')
      .trim()
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || fallback
  );
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

/**
 * Render an array of A4 DOM sheets into a crisp multi-page PDF Uint8Array.
 * Temporarily mounts sheets into a visible-to-layout offscreen container so fonts,
 * KaTeX fractions, Devanagari shaping, and diagrams capture identically to preview.
 */
export async function renderSheetsToPdfBytes(sheets, { onProgress, pixelRatio = 2 } = {}) {
  const mount = document.createElement('div');
  mount.style.cssText = 'position:fixed;left:-10000px;top:0;background:#fff;z-index:-1;';
  document.body.appendChild(mount);

  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }

    const pdf = await PDFDocument.create();

    for (let i = 0; i < sheets.length; i += 1) {
      const sheetClone = sheets[i].cloneNode(true);
      mount.innerHTML = '';
      mount.appendChild(sheetClone);

      // Wait one animation frame for images/layout to flush
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      const dataUrl = await toJpeg(sheetClone, {
        quality: 0.94,
        pixelRatio,
        backgroundColor: '#FFFFFF',
        cacheBust: false,
      });

      const res = await fetch(dataUrl);
      const jpgBytes = new Uint8Array(await res.arrayBuffer());
      const embedded = await pdf.embedJpg(jpgBytes);
      const page = pdf.addPage([A4_PT_W, A4_PT_H]);
      page.drawImage(embedded, { x: 0, y: 0, width: A4_PT_W, height: A4_PT_H });

      if (onProgress) onProgress(i + 1, sheets.length);
    }

    return await pdf.save();
  } finally {
    mount.remove();
  }
}

export async function exportSinglePdf(sheets, filename, opts = {}) {
  const bytes = await renderSheetsToPdfBytes(sheets, opts);
  const safe = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  downloadBlob(new Blob([bytes], { type: 'application/pdf' }), safe);
}

/**
 * Export multiple sets (question papers + combined or separate answer keys + optional solutions + OMR)
 * bundled cleanly in one downloadable ZIP archive.
 */
export async function exportMultiSetZip({
  paper,
  allSets,
  buildPaperPages,
  buildSingleAnswerKeyPages,
  buildCombinedAnswerKeyPages,
  buildSolutionPages,
  buildOmrPages,
  onStatus,
}) {
  const zip = new JSZip();
  const baseSlug = sanitizeSlug(paper.meta.examTitle, 'exam-paper');
  const totalSteps =
    allSets.length +
    (paper.sets.answerKeyMode === 'separate' ? allSets.length : 1) +
    (paper.sets.includeSolutions ? allSets.length : 0) +
    (paper.sets.includeOmr ? 1 : 0);
  let done = 0;

  // 1. Question Paper PDFs (one per Paper Code)
  for (const variant of allSets) {
    done += 1;
    onStatus?.(`Rendering Paper ${variant.code} (${done}/${totalSteps})…`);
    const sheets = buildPaperPages(paper, variant);
    const pdfBytes = await renderSheetsToPdfBytes(sheets);
    zip.file(`${baseSlug}-Code-${sanitizeSlug(variant.code)}.pdf`, pdfBytes);
  }

  // 2. Answer Keys (combined in 1 PDF OR separate PDF per code)
  if (paper.sets.answerKeyMode === 'separate') {
    for (const variant of allSets) {
      done += 1;
      onStatus?.(`Rendering Answer Key ${variant.code} (${done}/${totalSteps})…`);
      const sheets = buildSingleAnswerKeyPages(paper, variant);
      const pdfBytes = await renderSheetsToPdfBytes(sheets);
      zip.file(`AnswerKeys/${baseSlug}-AnswerKey-${sanitizeSlug(variant.code)}.pdf`, pdfBytes);
    }
  } else {
    done += 1;
    onStatus?.(`Rendering Master Answer Key (${done}/${totalSteps})…`);
    const sheets = buildCombinedAnswerKeyPages(paper, allSets);
    const pdfBytes = await renderSheetsToPdfBytes(sheets);
    zip.file(`${baseSlug}-MASTER-AnswerKey-AllSets.pdf`, pdfBytes);
  }

  // 3. Optional Solutions PDFs per code
  if (paper.sets.includeSolutions) {
    for (const variant of allSets) {
      done += 1;
      onStatus?.(`Rendering Solutions ${variant.code} (${done}/${totalSteps})…`);
      const sheets = buildSolutionPages(paper, variant);
      const pdfBytes = await renderSheetsToPdfBytes(sheets);
      zip.file(`Solutions/${baseSlug}-Solutions-${sanitizeSlug(variant.code)}.pdf`, pdfBytes);
    }
  }

  // 4. Optional OMR Sheet PDF
  if (paper.sets.includeOmr) {
    done += 1;
    onStatus?.(`Rendering OMR Sheet (${done}/${totalSteps})…`);
    const sheets = buildOmrPages(paper, allSets, '');
    const pdfBytes = await renderSheetsToPdfBytes(sheets);
    zip.file(`${baseSlug}-OMR-Sheet.pdf`, pdfBytes);
  }

  onStatus?.('Packing ZIP archive…');
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 5 } });
  downloadBlob(blob, `${baseSlug}-${allSets.length}-Sets-Pack.zip`);
}

export function printSheetsVector(sheets) {
  const container = document.getElementById('print-root') || (() => {
    const el = document.createElement('div');
    el.id = 'print-root';
    document.body.appendChild(el);
    return el;
  })();
  container.innerHTML = '';
  sheets.forEach((s) => container.appendChild(s.cloneNode(true)));
  setTimeout(() => {
    window.print();
  }, 150);
}

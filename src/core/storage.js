import { createDefaultPaper, normalizePaper } from './schema.js';

const STORAGE_KEY = 'papercraft_draft_v1';

export function loadSavedPaper() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultPaper();
    return normalizePaper(JSON.parse(raw));
  } catch {
    return createDefaultPaper();
  }
}

export function savePaperDraft(paper) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(paper));
    return { ok: true, at: new Date() };
  } catch (err) {
    console.warn('Auto-save skipped (storage quota?):', err);
    return { ok: false, error: err?.message || 'Storage full' };
  }
}

export function exportPaperJson(paper) {
  const safeName = (paper.meta?.examTitle || 'exam-paper')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'exam-paper';
  const blob = new Blob([JSON.stringify(paper, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}-papercraft.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export async function importPaperJson(file) {
  const text = await file.text();
  return normalizePaper(JSON.parse(text));
}

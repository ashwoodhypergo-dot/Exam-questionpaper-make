import { createQuestion, QUESTION_TYPES } from './schema.js';

/**
 * Smart bulk text parser supporting formats like:
 *
 * Q1. What is 2 + 2?
 * A) 2
 * B) 3
 * C) 4
 * D) 5
 * Ans: C
 * Sol: 2 + 2 = 4.
 *
 * Also supports inline options: "(A) 2  (B) 3  (C) 4  (D) 5"
 * Multiple answers: "Ans: A, C" -> auto-sets type = 'multiple'
 * Numerical questions: no options + "Ans: 42" -> auto-sets type = 'numerical'
 */
export function parseBulkQuestions(rawText, { sectionId, defaultType = 'auto', marks, negative } = {}) {
  const text = String(rawText ?? '').trim();
  if (!text) return [];

  // Split blocks starting at Q1., Q.1, 1., 1), प्र.1, etc.
  const lines = text.split(/\r?\n/);
  const blocks = [];
  let current = null;

  const qStartRe = /^\s*(?:Q\.?\s*\d+[\.\):\-]|प्र\.?\s*\d+[\.\):\-]|\d{1,3}[\.\)])\s*(.*)$/i;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (current) current.push('');
      continue;
    }
    const qMatch = line.match(qStartRe);
    if (qMatch && (current === null || current.some((l) => l.trim() !== ''))) {
      // Avoid splitting option lines like "1)" only if line actually looks like a new question
      if (current) blocks.push(current);
      current = [qMatch[1]];
    } else {
      if (!current) current = [];
      current.push(line);
    }
  }
  if (current) blocks.push(current);

  const parsed = [];
  for (const block of blocks) {
    const stemLines = [];
    const optMap = {};
    let answerRaw = '';
    const solLines = [];
    let mode = 'stem';

    for (const rawLine of block) {
      const line = rawLine.trim();
      if (!line) {
        if (mode === 'stem' && stemLines.length) stemLines.push('');
        continue;
      }

      // Check Solution line
      const solMatch = line.match(/^(?:Sol(?:ution)?|Exp(?:lanation)?|Hint|हल)\s*[:\-]\s*(.*)$/i);
      if (solMatch) {
        mode = 'sol';
        if (solMatch[1]) solLines.push(solMatch[1].trim());
        continue;
      }

      // Check Answer line
      const ansMatch = line.match(/^(?:Ans(?:wer)?|Correct|Key|उत्तर)\s*[:\-]\s*(.*)$/i);
      if (ansMatch) {
        mode = 'ans';
        answerRaw = ansMatch[1].trim();
        continue;
      }

      // Check inline multiple options on a single line, e.g. "(A) 1 (B) 2 (C) 3 (D) 4"
      const inlineMatches = [...line.matchAll(/(?:^|\s)(?:\(([A-D])\)|\[([A-D])\]|([A-D])[\)\.])\s+/gi)];
      if (inlineMatches.length >= 2) {
        mode = 'opt';
        for (let k = 0; k < inlineMatches.length; k += 1) {
          const m = inlineMatches[k];
          const letter = (m[1] || m[2] || m[3]).toUpperCase();
          const start = m.index + m[0].length;
          const end = k + 1 < inlineMatches.length ? inlineMatches[k + 1].index : line.length;
          optMap[letter] = line.slice(start, end).trim();
        }
        continue;
      }

      // Check single option line: "A) ...", "(B) ...", "c. ..."
      const singleOpt = line.match(/^(?:\(([A-D])\)|\[([A-D])\]|([A-D])[\)\.])\s*(.+)$/i);
      if (singleOpt && mode !== 'sol') {
        mode = 'opt';
        const letter = (singleOpt[1] || singleOpt[2] || singleOpt[3]).toUpperCase();
        optMap[letter] = singleOpt[4].trim();
        continue;
      }

      if (mode === 'sol') solLines.push(line);
      else if (mode === 'stem') stemLines.push(line);
    }

    const questionText = stemLines.join('\n').trim();
    if (!questionText) continue;

    const hasOpts = Object.keys(optMap).length >= 2;
    const options = hasOpts ? ['A', 'B', 'C', 'D'].map((L) => optMap[L] || '') : [];

    // Resolve type & answer
    let type = defaultType;
    let correct = '';
    const cleanAns = answerRaw.replace(/[()\[\]\s]/g, '').toUpperCase();

    if (type === 'auto') {
      if (hasOpts) {
        const letters = cleanAns
          .split(/[,;&]+/)
          .map((x) => x.trim())
          .filter((x) => /^[A-D]$/.test(x));
        if (letters.length > 1) {
          type = 'multiple';
          correct = letters;
        } else {
          type = 'mcq';
          correct = letters[0] || 'A';
        }
      } else if (/^(TRUE|FALSE|T|F|सत्य|असत्य)$/i.test(cleanAns)) {
        type = 'truefalse';
        correct = /^(TRUE|T|सत्य)$/i.test(cleanAns) ? 'True' : 'False';
      } else if (cleanAns && /^-?\d+(\.\d+)?$/.test(cleanAns)) {
        type = 'numerical';
        correct = answerRaw.trim();
      } else {
        type = 'short';
        correct = answerRaw.trim();
      }
    } else if (type === 'multiple') {
      correct = cleanAns
        .split(/[,;&]+/)
        .map((x) => x.trim())
        .filter((x) => /^[A-D]$/.test(x));
      if (!correct.length) correct = ['A'];
    } else if (type === 'mcq' || type === 'assertion') {
      const letter = cleanAns.match(/[A-D]/)?.[0] || 'A';
      correct = letter;
    } else {
      correct = answerRaw.trim();
    }

    const meta = QUESTION_TYPES[type] || QUESTION_TYPES.mcq;
    parsed.push(
      createQuestion({
        sectionId,
        type,
        text: questionText,
        options: meta.hasOptions ? (options.length ? options : ['', '', '', '']) : [],
        correct,
        marks: marks ?? meta.defaultMarks,
        negative: negative ?? meta.defaultNegative,
        solution: solLines.join(' ').trim(),
      })
    );
  }

  return parsed;
}

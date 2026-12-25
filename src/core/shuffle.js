import { TYPE_ORDER, QUESTION_TYPES } from './schema.js';

const LETTERS = ['A', 'B', 'C', 'D'];

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Prevent shuffling options when text references positional choices like
 * "All of the above", "None of these", "Both A and B", "उपर्युक्त सभी".
 */
function shouldLockOptions(question) {
  if (question.lockOptions) return true;
  if (question.type === 'assertion' || question.type === 'truefalse') return true;
  if (!Array.isArray(question.options) || question.options.length < 2) return true;
  const positionalRe = /\b(all of the above|none of the above|none of these|all of these|both\s*\(?[a-d]\)?\s*and\s*\(?[a-d]\)?|neither\s*\(?[a-d]\)?|only\s*\(?[a-d]\)?)\b|उपर्युक्त सभी|इनमें से कोई नहीं|दोनों\s*[a-d]/i;
  return question.options.some((opt) => positionalRe.test(String(opt || '')));
}

export function resolveSetCodes(setsConfig) {
  const count = Math.max(1, Math.min(26, Number.parseInt(setsConfig.count, 10) || 1));
  if (setsConfig.codeMode === 'custom') {
    const parsed = String(setsConfig.customCodes || '')
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsed.length > 0) return parsed.slice(0, count);
  }
  const prefix = String(setsConfig.prefix ?? '').trim();
  if (setsConfig.codeMode === 'numeric') {
    const start = Number.parseInt(setsConfig.numericStart, 10) || 101;
    return Array.from({ length: count }, (_, i) => `${prefix}${start + i}`);
  }
  return Array.from({ length: count }, (_, i) => `${prefix}${String.fromCharCode(65 + i)}`);
}

/**
 * Generate a single deterministic shuffled paper variant for a given paper code.
 */
export function buildSetVariant(paper, code, setIndex = 0) {
  const setsCfg = paper.sets || {};
  const rng = mulberry32(hashString(`${setsCfg.seed || 2026}:${code}:${setIndex}`));

  let sectionOrder = [...paper.sections];
  if (setIndex > 0 && setsCfg.shuffleSections) {
    sectionOrder = seededShuffle(sectionOrder, rng);
  }

  let runningNum = 1;
  const flatQuestions = [];
  const sectionsOut = [];

  for (const sec of sectionOrder) {
    const secQuestions = paper.questions.filter((q) => q.sectionId === sec.id);
    if (secQuestions.length === 0) continue;

    const groups = [];
    for (const typeId of TYPE_ORDER) {
      const groupItems = secQuestions.filter((q) => q.type === typeId);
      if (groupItems.length === 0) continue;

      const orderedItems =
        setIndex > 0 && setsCfg.shuffleQuestions ? seededShuffle(groupItems, rng) : [...groupItems];

      const resolvedQuestions = orderedItems.map((q) => {
        let options = Array.isArray(q.options) ? [...q.options] : [];
        let answerDisplay = '';
        let answerKeys = [];

        if (q.type === 'mcq' || q.type === 'multiple' || q.type === 'assertion') {
          const origCorrectList =
            q.type === 'multiple'
              ? (Array.isArray(q.correct) ? q.correct : [q.correct]).map((x) => String(x).toUpperCase())
              : [String(q.correct || 'A').toUpperCase()];

          if (setIndex > 0 && setsCfg.shuffleOptions && !shouldLockOptions(q)) {
            const indexed = options.map((text, idx) => ({ text, origLetter: LETTERS[idx] }));
            const shuffledOpts = seededShuffle(indexed, rng);
            options = shuffledOpts.map((item) => item.text);
            answerKeys = shuffledOpts
              .map((item, newIdx) => (origCorrectList.includes(item.origLetter) ? LETTERS[newIdx] : null))
              .filter(Boolean)
              .sort();
          } else {
            answerKeys = origCorrectList.filter((l) => LETTERS.includes(l)).sort();
          }
          answerDisplay = answerKeys.join(', ') || '—';
        } else if (q.type === 'numerical') {
          answerDisplay = String(q.correct ?? '').trim() || '—';
        } else if (q.type === 'truefalse') {
          answerDisplay = String(q.correct || 'True');
        } else {
          answerDisplay = String(q.correct || '').trim() || 'Subjective';
        }

        const item = {
          displayNum: runningNum++,
          sourceId: q.id,
          sectionId: sec.id,
          sectionName: sec.name,
          type: q.type,
          text: q.text,
          options,
          answerDisplay,
          answerKeys,
          marks: Number(q.marks) || 0,
          negative: Number(q.negative) || 0,
          solution: q.solution || '',
          imageDataUrl: q.imageDataUrl || '',
          linesCount: q.linesCount || 3,
        };
        flatQuestions.push(item);
        return item;
      });

      const meta = QUESTION_TYPES[typeId];
      const override = sec.typeOverrides?.[typeId] || {};
      const sampleQ = resolvedQuestions[0];
      groups.push({
        type: typeId,
        heading:
          override.heading ||
          (paper.meta.showHindiHeadings ? meta.defaultHeadingHi : meta.defaultHeading),
        description:
          override.description ||
          (paper.meta.showHindiHeadings ? meta.defaultDescHi : meta.defaultDesc),
        marks: sampleQ?.marks ?? meta.defaultMarks,
        negative: sampleQ?.negative ?? meta.defaultNegative,
        questions: resolvedQuestions,
      });
    }

    sectionsOut.push({
      id: sec.id,
      name: sec.name,
      subtitle: sec.subtitle || '',
      groups,
      totalMarks: groups.reduce((s, g) => s + g.questions.reduce((qs, q) => qs + q.marks, 0), 0),
    });
  }

  // Catch any orphaned questions whose section was deleted
  const usedIds = new Set(flatQuestions.map((q) => q.sourceId));
  const orphaned = paper.questions.filter((q) => !usedIds.has(q.id));
  if (orphaned.length) {
    const resolved = orphaned.map((q) => {
      const item = {
        displayNum: runningNum++,
        sourceId: q.id,
        sectionId: 'other',
        sectionName: 'General',
        type: q.type,
        text: q.text,
        options: Array.isArray(q.options) ? [...q.options] : [],
        answerDisplay: Array.isArray(q.correct) ? q.correct.join(', ') : String(q.correct || '—'),
        answerKeys: Array.isArray(q.correct) ? q.correct : [String(q.correct || '')],
        marks: Number(q.marks) || 0,
        negative: Number(q.negative) || 0,
        solution: q.solution || '',
        imageDataUrl: q.imageDataUrl || '',
        linesCount: q.linesCount || 3,
      };
      flatQuestions.push(item);
      return item;
    });
    sectionsOut.push({
      id: 'other',
      name: 'General',
      subtitle: '',
      totalMarks: resolved.reduce((s, q) => s + q.marks, 0),
      groups: [{ type: 'mixed', heading: 'Additional Questions', description: '', marks: 0, negative: 0, questions: resolved }],
    });
  }

  return {
    code,
    setIndex,
    sections: sectionsOut,
    questions: flatQuestions,
    totalQuestions: flatQuestions.length,
    totalMarks: flatQuestions.reduce((s, q) => s + q.marks, 0),
  };
}

export function generateAllSets(paper) {
  const codes = resolveSetCodes(paper.sets || {});
  return codes.map((code, idx) => buildSetVariant(paper, code, idx));
}

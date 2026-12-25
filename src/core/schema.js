export const QUESTION_TYPES = {
  mcq: {
    id: 'mcq',
    shortLabel: 'MCQ',
    defaultHeading: 'Single Correct Choice (MCQ)',
    defaultHeadingHi: 'एकल सही विकल्प प्रश्न (MCQ)',
    defaultDesc: 'Each question has four options (A–D). Only ONE option is correct.',
    defaultDescHi: 'प्रत्येक प्रश्न में चार विकल्प (A–D) हैं। केवल एक विकल्प सही है।',
    defaultMarks: 4,
    defaultNegative: 1,
    hasOptions: true,
    multiSelect: false,
    color: '#1E3A5F',
  },
  multiple: {
    id: 'multiple',
    shortLabel: 'Multi-Correct',
    defaultHeading: 'One or More Than One Correct',
    defaultHeadingHi: 'एक या एक से अधिक सही विकल्प',
    defaultDesc: 'One or more options among (A–D) may be correct. No partial marks unless stated.',
    defaultDescHi: 'विकल्पों (A–D) में से एक या अधिक सही हो सकते हैं।',
    defaultMarks: 4,
    defaultNegative: 2,
    hasOptions: true,
    multiSelect: true,
    color: '#0F766E',
  },
  assertion: {
    id: 'assertion',
    shortLabel: 'Assertion-Reason',
    defaultHeading: 'Assertion & Reason Type',
    defaultHeadingHi: 'कथन और कारण आधारित प्रश्न',
    defaultDesc: 'Choose the correct relationship between Assertion (A) and Reason (R).',
    defaultDescHi: 'कथन (A) और कारण (R) के बीच सही संबंध चुनें।',
    defaultMarks: 4,
    defaultNegative: 1,
    hasOptions: true,
    multiSelect: false,
    color: '#9A3412',
  },
  numerical: {
    id: 'numerical',
    shortLabel: 'Numerical',
    defaultHeading: 'Numerical / Integer Value Type',
    defaultHeadingHi: 'संख्यात्मक / पूर्णांक उत्तर प्रश्न',
    defaultDesc: 'Write the exact numerical answer in the box provided. No negative marking.',
    defaultDescHi: 'दिए गए बॉक्स में सटीक संख्यात्मक उत्तर लिखें। नकारात्मक अंक नहीं।',
    defaultMarks: 4,
    defaultNegative: 0,
    hasOptions: false,
    multiSelect: false,
    color: '#6D28D9',
  },
  truefalse: {
    id: 'truefalse',
    shortLabel: 'True / False',
    defaultHeading: 'True or False',
    defaultHeadingHi: 'सत्य या असत्य',
    defaultDesc: 'State whether each statement is True or False.',
    defaultDescHi: 'बताएँ कि प्रत्येक कथन सत्य है या असत्य।',
    defaultMarks: 2,
    defaultNegative: 0,
    hasOptions: false,
    multiSelect: false,
    color: '#0369A1',
  },
  short: {
    id: 'short',
    shortLabel: 'Short Answer',
    defaultHeading: 'Short Answer Questions',
    defaultHeadingHi: 'लघु उत्तरीय प्रश्न',
    defaultDesc: 'Write brief, clear answers in the space provided.',
    defaultDescHi: 'दिए गए स्थान में संक्षिप्त और स्पष्ट उत्तर लिखें।',
    defaultMarks: 5,
    defaultNegative: 0,
    hasOptions: false,
    multiSelect: false,
    color: '#3F6212',
  },
};

export const TYPE_ORDER = ['mcq', 'multiple', 'assertion', 'numerical', 'truefalse', 'short'];

export const ASSERTION_OPTIONS = [
  'Both (A) and (R) are true, and (R) is the correct explanation of (A).',
  'Both (A) and (R) are true, but (R) is NOT the correct explanation of (A).',
  '(A) is true, but (R) is false.',
  '(A) is false, but (R) is true.',
];

let uidCounter = 100;
export function genId(prefix = 'id') {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter}`;
}

export function createQuestion(overrides = {}) {
  const type = overrides.type || 'mcq';
  const meta = QUESTION_TYPES[type] || QUESTION_TYPES.mcq;
  return {
    id: overrides.id || genId('q'),
    sectionId: overrides.sectionId || '',
    type,
    text: overrides.text || '',
    options:
      overrides.options ||
      (type === 'assertion'
        ? [...ASSERTION_OPTIONS]
        : meta.hasOptions
          ? ['', '', '', '']
          : []),
    correct:
      overrides.correct ??
      (type === 'multiple' ? ['A'] : type === 'truefalse' ? 'True' : type === 'mcq' || type === 'assertion' ? 'A' : ''),
    marks: overrides.marks ?? meta.defaultMarks,
    negative: overrides.negative ?? meta.defaultNegative,
    solution: overrides.solution || '',
    imageDataUrl: overrides.imageDataUrl || '',
    linesCount: overrides.linesCount ?? 3,
    lockOptions: overrides.lockOptions ?? false,
  };
}

export function createSection(name = 'New Section', overrides = {}) {
  return {
    id: overrides.id || genId('sec'),
    name,
    subtitle: overrides.subtitle || '',
    typeOverrides: overrides.typeOverrides || {},
  };
}

export function createDefaultPaper() {
  const secPhy = createSection('Physics', { id: 'sec-phy', subtitle: 'Section I · Mechanics & Optics' });
  const secChem = createSection('Chemistry', { id: 'sec-chem', subtitle: 'Section II · Physical & Organic' });
  const secMath = createSection('Mathematics', { id: 'sec-math', subtitle: 'Section III · Calculus & Algebra' });

  return {
    meta: {
      institute: 'Apex Science Academy',
      examTitle: 'All-India Mock Test — 2026',
      subtitle: 'Class XII / JEE Main & Advanced Pattern',
      duration: '90 Minutes',
      date: '25 Dec 2026',
      logoDataUrl: '',
      instructions: [
        'Attempt all questions across Physics, Chemistry, and Mathematics.',
        'Check your Paper Code carefully and bubble the matching code on the OMR sheet.',
        'Use blue or black ballpoint pen only. Mobile phones & calculators are not allowed.',
        'Single Correct MCQ: +4 / −1 | Multiple Correct: +4 / −2 | Numerical: +4 / 0.',
      ],
      headerStyle: 'classic', // 'classic' | 'modern' | 'minimal'
      showRollBox: true,
      showWatermark: true,
      watermarkText: 'APEX ACADEMY',
      columns: 2, // 1 | 2
      optionLayout: 'auto', // 'auto' | 'row' | 'grid' | 'stack'
      fontSize: 11, // 9.5 | 10.5 | 11 | 12 | 13
      pageMarginMm: 10,
      showMarksTag: true,
      includePaperCodeHeader: true,
      showPageNumbers: true,
      answerLinesDefault: 3,
      showHindiHeadings: false,
    },
    sets: {
      count: 4,
      codeMode: 'alpha', // 'alpha' | 'numeric' | 'custom'
      prefix: 'PC-',
      numericStart: 101,
      customCodes: 'SET-A, SET-B, SET-C, SET-D',
      shuffleQuestions: true,
      shuffleOptions: true,
      shuffleSections: false,
      seed: 202612,
      answerKeyMode: 'combined', // 'combined' | 'separate'
      includeSolutions: true,
      includeOmr: true,
    },
    sections: [secPhy, secChem, secMath],
    questions: [
      createQuestion({
        id: 'q-1',
        sectionId: secPhy.id,
        type: 'mcq',
        text: 'A particle moves with constant acceleration $a$ from rest. The distance travelled in time $t$ is given by:',
        options: ['$s = at$', '$s = \\frac{1}{2}at^2$', '$s = at^2$', '$s = 2at$'],
        correct: 'B',
        marks: 4,
        negative: 1,
        solution: 'Using the kinematic equation $s = ut + \\frac{1}{2}at^2$ with initial velocity $u = 0$, we get $s = \\frac{1}{2}at^2$.',
      }),
      createQuestion({
        id: 'q-2',
        sectionId: secPhy.id,
        type: 'mcq',
        text: 'SI इकाई (SI Unit) के अनुसार **विद्युत प्रतिरोध (Electrical Resistance)** का मात्रक क्या है?',
        options: ['ओम (Ohm, $\\Omega$)', 'वोल्ट (Volt, V)', 'एम्पियर (Ampere, A)', 'वाट (Watt, W)'],
        correct: 'A',
        marks: 4,
        negative: 1,
        solution: 'ओम के नियम $V = IR$ से प्रतिरोध $R = V/I$ का SI मात्रक ओम ($\\Omega$) होता है।',
      }),
      createQuestion({
        id: 'q-3',
        sectionId: secPhy.id,
        type: 'multiple',
        text: 'Which of the following physical quantities are **vector** quantities?',
        options: ['Displacement ($\\vec{s}$)', 'Speed ($v$)', 'Force ($\\vec{F}$)', 'Kinetic Energy ($K$)'],
        correct: ['A', 'C'],
        marks: 4,
        negative: 2,
        solution: 'Displacement and Force have both magnitude and direction. Speed and Kinetic Energy are scalar quantities.',
      }),
      createQuestion({
        id: 'q-4',
        sectionId: secPhy.id,
        type: 'numerical',
        text: 'A body of mass $m = 3\\text{ kg}$ moves with velocity $v = 4\\text{ m/s}$. Find its kinetic energy (in Joules).',
        options: [],
        correct: '24',
        marks: 4,
        negative: 0,
        solution: '$K = \\frac{1}{2}mv^2 = \\frac{1}{2} \\times 3 \\times 4^2 = 24\\text{ J}$.',
      }),
      createQuestion({
        id: 'q-5',
        sectionId: secChem.id,
        type: 'mcq',
        text: 'What is the approximate pH value of a neutral aqueous solution at $25^\\circ\\text{C}$?',
        options: ['5', '7', '9', '14'],
        correct: 'B',
        marks: 4,
        negative: 1,
        solution: 'At $25^\\circ\\text{C}$, $K_w = 10^{-14}$, so $[H^+] = 10^{-7}\\text{ M}$ giving $\\text{pH} = 7$.',
      }),
      createQuestion({
        id: 'q-6',
        sectionId: secChem.id,
        type: 'assertion',
        text: '**Assertion (A):** Sodium chloride ($\\text{NaCl}$) conducts electricity in molten state.\n**Reason (R):** In molten state, free ions ($\\text{Na}^+$ and $\\text{Cl}^-$) are available to carry charge.',
        options: [...ASSERTION_OPTIONS],
        correct: 'A',
        marks: 4,
        negative: 1,
        solution: 'Both statements are true, and mobility of free ions explains electrical conductivity in molten NaCl.',
      }),
      createQuestion({
        id: 'q-7',
        sectionId: secChem.id,
        type: 'numerical',
        text: 'Calculate the molar mass of sulfuric acid ($\\text{H}_2\\text{SO}_4$) in $\\text{g/mol}$. (Given: H=1, S=32, O=16)',
        options: [],
        correct: '98',
        marks: 4,
        negative: 0,
        solution: '$2(1) + 32 + 4(16) = 2 + 32 + 64 = 98\\text{ g/mol}$.',
      }),
      createQuestion({
        id: 'q-8',
        sectionId: secMath.id,
        type: 'mcq',
        text: 'Evaluate the definite integral $\\int_0^1 3x^2 \\, dx$:',
        options: ['$0$', '$1$', '$2$', '$3$'],
        correct: 'B',
        marks: 4,
        negative: 1,
        solution: '$\\left[x^3\\right]_0^1 = 1^3 - 0^3 = 1$.',
      }),
      createQuestion({
        id: 'q-9',
        sectionId: secMath.id,
        type: 'multiple',
        text: 'Which of the following numbers are roots of the equation $x^2 - 5x + 6 = 0$?',
        options: ['$x = 1$', '$x = 2$', '$x = 3$', '$x = 6$'],
        correct: ['B', 'C'],
        marks: 4,
        negative: 2,
        solution: 'Factoring gives $(x - 2)(x - 3) = 0$, so roots are $x = 2$ and $x = 3$.',
      }),
      createQuestion({
        id: 'q-10',
        sectionId: secMath.id,
        type: 'numerical',
        text: 'If $\\log_{10}(x) = 2$, find the value of $x$.',
        options: [],
        correct: '100',
        marks: 4,
        negative: 0,
        solution: 'Converting to exponential form: $x = 10^2 = 100$.',
      }),
    ],
  };
}

export function normalizePaper(raw) {
  const base = createDefaultPaper();
  if (!raw || typeof raw !== 'object') return base;
  return {
    meta: { ...base.meta, ...(raw.meta || {}) },
    sets: { ...base.sets, ...(raw.sets || {}) },
    sections: Array.isArray(raw.sections) && raw.sections.length ? raw.sections : base.sections,
    questions: Array.isArray(raw.questions) ? raw.questions.map((q) => createQuestion(q)) : base.questions,
  };
}

export function computePaperStats(paper) {
  const totalQuestions = paper.questions.length;
  const totalMarks = paper.questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
  const byType = {};
  for (const q of paper.questions) {
    byType[q.type] = (byType[q.type] || 0) + 1;
  }
  return { totalQuestions, totalMarks, byType };
}

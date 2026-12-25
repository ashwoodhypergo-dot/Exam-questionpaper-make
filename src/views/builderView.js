import { QUESTION_TYPES, TYPE_ORDER, ASSERTION_OPTIONS, createQuestion, createSection, computePaperStats } from '../core/schema.js';
import { renderMathHtml } from '../core/mathRender.js';
import { parseBulkQuestions } from '../core/bulkParser.js';
import { exportPaperJson, importPaperJson } from '../core/storage.js';
import { h, iconEl, openModal, showToast } from '../core/ui.js';
import { t } from '../i18n.js';

const MATH_SNIPPETS = [
  { label: 'a/b', tex: '$\\frac{a}{b}$' },
  { label: '√x', tex: '$\\sqrt{x}$' },
  { label: 'x²', tex: '$x^2$' },
  { label: '∫', tex: '$\\int_0^1 f(x)\\,dx$' },
  { label: '→v', tex: '$\\vec{v}$' },
  { label: '°C', tex: '$^\\circ\\text{C}$' },
  { label: 'Ω', tex: '$\\Omega$' },
  { label: 'H₂O', tex: '$\\text{H}_2\\text{O}$' },
];

const LETTERS = ['A', 'B', 'C', 'D'];

export function createBuilderView({ getPaper, commitPaper }) {
  const ui = {
    activeSectionId: '',
    typeFilter: 'all',
  };
  let root = null;

  function ensureActiveSection(paper) {
    if (!paper.sections.some((s) => s.id === ui.activeSectionId)) {
      ui.activeSectionId = paper.sections[0]?.id || '';
    }
  }

  function openSectionModal(paper, existing = null) {
    const nameInput = h('input', { class: 'input', value: existing?.name || '', placeholder: 'e.g. Biology, Reasoning, Hindi Grammar' });
    const subInput = h('input', { class: 'input', value: existing?.subtitle || '', placeholder: 'Optional subtitle (e.g. Section IV · 20 Marks)' });

    openModal({
      title: existing ? 'Edit Section' : 'Add Subject Section',
      body: h(
        'div',
        { class: 'stack' },
        h('div', { class: 'field' }, h('label', { class: 'label' }, 'Section / Subject Name'), nameInput),
        h('div', { class: 'field' }, h('label', { class: 'label' }, 'Subtitle (Optional)'), subInput),
        existing && paper.sections.length > 1
          ? h(
              'button',
              {
                type: 'button',
                class: 'btn btn-danger-ghost btn-sm',
                style: { alignSelf: 'flex-start' },
                onClick: (e) => {
                  const modal = e.target.closest('.modal-backdrop');
                  if (!confirm(`Delete "${existing.name}" and move its questions to the first remaining section?`)) return;
                  paper.sections = paper.sections.filter((s) => s.id !== existing.id);
                  const fallbackId = paper.sections[0].id;
                  paper.questions.forEach((q) => {
                    if (q.sectionId === existing.id) q.sectionId = fallbackId;
                  });
                  ui.activeSectionId = fallbackId;
                  commitPaper('Section deleted');
                  modal?.remove();
                  render();
                },
              },
              iconEl('trash', 14),
              'Delete Section'
            )
          : null
      ),
      footer: (close) => [
        h('button', { type: 'button', class: 'btn', onClick: close }, 'Cancel'),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-primary',
            onClick: () => {
              const name = nameInput.value.trim();
              if (!name) {
                showToast('Enter a section name.', 'error');
                return;
              }
              if (existing) {
                existing.name = name;
                existing.subtitle = subInput.value.trim();
              } else {
                const sec = createSection(name, { subtitle: subInput.value.trim() });
                paper.sections.push(sec);
                ui.activeSectionId = sec.id;
              }
              commitPaper(existing ? 'Section updated' : 'Section added');
              close();
              render();
            },
          },
          existing ? 'Save Section' : 'Add Section'
        ),
      ],
    });
  }

  function openQuestionModal(paper, existing = null) {
    const draft = existing
      ? JSON.parse(JSON.stringify(existing))
      : createQuestion({
          sectionId: ui.activeSectionId || paper.sections[0]?.id,
          type: ui.typeFilter !== 'all' ? ui.typeFilter : 'mcq',
        });

    let bodyHost = null;
    const renderBody = () => {
      if (!bodyHost) return;
      bodyHost.innerHTML = '';
      const meta = QUESTION_TYPES[draft.type] || QUESTION_TYPES.mcq;

      const stemTa = h(
        'textarea',
        {
          id: 'qm-stem',
          class: 'textarea',
          rows: '3',
          placeholder: 'Type question here in English or हिंदी. Use $x^2$ for math formulas and **bold** for emphasis.',
          onInput: (e) => {
            draft.text = e.target.value;
            previewDiv.innerHTML = renderMathHtml(draft.text) || '<span class="hint">Live preview appears here…</span>';
          },
        },
        draft.text
      );

      const previewDiv = h('div', {
        class: 'panel',
        style: { padding: '8px 10px', background: 'var(--surface-subtle)', fontSize: '13px', minHeight: '34px' },
        html: renderMathHtml(draft.text) || '<span class="hint">Live preview appears here…</span>',
      });

      const mathBar = h(
        'div',
        { class: 'row', style: { gap: '4px' } },
        h('span', { class: 'hint', style: { marginRight: '2px' } }, 'Insert Math:'),
        MATH_SNIPPETS.map((sn) =>
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm',
              style: { padding: '2px 7px', fontSize: '11.5px' },
              onClick: () => {
                draft.text = `${draft.text}${draft.text ? ' ' : ''}${sn.tex}`;
                stemTa.value = draft.text;
                previewDiv.innerHTML = renderMathHtml(draft.text);
              },
            },
            sn.label
          )
        )
      );

      const optsSection = h('div', { class: 'stack-sm' });
      if (meta.hasOptions) {
        if (!Array.isArray(draft.options) || draft.options.length < 4) {
          draft.options = draft.type === 'assertion' ? [...ASSERTION_OPTIONS] : ['', '', '', ''];
        }
        optsSection.append(h('div', { class: 'label' }, meta.multiSelect ? 'Options (check ALL correct answers)' : 'Options (select the ONE correct answer)'));
        draft.options.forEach((optVal, idx) => {
          const L = LETTERS[idx];
          const isChecked = meta.multiSelect
            ? Array.isArray(draft.correct) && draft.correct.includes(L)
            : String(draft.correct).toUpperCase() === L;

          optsSection.append(
            h(
              'div',
              { class: 'row', style: { flexWrap: 'nowrap', gap: '8px' } },
              h(
                'label',
                {
                  style: {
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontWeight: 700,
                    minWidth: '42px',
                    cursor: 'pointer',
                  },
                  title: 'Mark correct',
                },
                h('input', {
                  type: meta.multiSelect ? 'checkbox' : 'radio',
                  name: 'qm-correct-opt',
                  checked: isChecked,
                  onChange: (e) => {
                    if (meta.multiSelect) {
                      const set = new Set(Array.isArray(draft.correct) ? draft.correct : []);
                      if (e.target.checked) set.add(L);
                      else set.delete(L);
                      draft.correct = Array.from(set).sort();
                    } else {
                      draft.correct = L;
                    }
                  },
                }),
                L
              ),
              h('input', {
                type: 'text',
                class: 'input',
                value: optVal,
                placeholder: `Option ${L}`,
                onInput: (e) => {
                  draft.options[idx] = e.target.value;
                },
              })
            )
          );
        });
        if (draft.type !== 'assertion') {
          optsSection.append(
            h(
              'label',
              { class: 'checkbox-row' },
              h('input', {
                type: 'checkbox',
                checked: Boolean(draft.lockOptions),
                onChange: (e) => (draft.lockOptions = e.target.checked),
              }),
              'Lock option order during shuffling (e.g. for "All/None of the above")'
            )
          );
        }
      } else if (draft.type === 'numerical') {
        optsSection.append(
          h(
            'div',
            { class: 'field' },
            h('label', { class: 'label' }, 'Correct Numerical / Integer Answer'),
            h('input', {
              type: 'text',
              class: 'input mono',
              value: String(draft.correct ?? ''),
              placeholder: 'e.g. 24 or 3.14',
              onInput: (e) => (draft.correct = e.target.value),
            })
          )
        );
      } else if (draft.type === 'truefalse') {
        optsSection.append(
          h(
            'div',
            { class: 'field' },
            h('label', { class: 'label' }, 'Correct Answer'),
            h(
              'select',
              {
                class: 'select',
                onChange: (e) => (draft.correct = e.target.value),
              },
              h('option', { value: 'True', selected: draft.correct !== 'False' }, 'True'),
              h('option', { value: 'False', selected: draft.correct === 'False' }, 'False')
            )
          )
        );
      } else if (draft.type === 'short') {
        optsSection.append(
          h(
            'div',
            { class: 'field-row' },
            h(
              'div',
              { class: 'field' },
              h('label', { class: 'label' }, 'Answer Key / Brief Answer'),
              h('input', {
                type: 'text',
                class: 'input',
                value: String(draft.correct ?? ''),
                placeholder: 'Key points or short answer',
                onInput: (e) => (draft.correct = e.target.value),
              })
            ),
            h(
              'div',
              { class: 'field' },
              h('label', { class: 'label' }, 'Blank Lines on Paper'),
              h('input', {
                type: 'number',
                class: 'input mono',
                min: '1',
                max: '8',
                value: String(draft.linesCount ?? 3),
                onInput: (e) => (draft.linesCount = Number(e.target.value) || 3),
              })
            )
          )
        );
      }

      const imgInput = h('input', {
        type: 'file',
        accept: 'image/png,image/jpeg,image/webp',
        class: 'sr-only',
        onChange: (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            draft.imageDataUrl = reader.result;
            renderBody();
          };
          reader.readAsDataURL(f);
        },
      });

      bodyHost.append(
        h(
          'div',
          { class: 'field-row-3' },
          h(
            'div',
            { class: 'field' },
            h('label', { class: 'label' }, 'Section / Subject'),
            h(
              'select',
              {
                class: 'select',
                onChange: (e) => (draft.sectionId = e.target.value),
              },
              paper.sections.map((s) => h('option', { value: s.id, selected: s.id === draft.sectionId }, s.name))
            )
          ),
          h(
            'div',
            { class: 'field' },
            h('label', { class: 'label' }, 'Question Type'),
            h(
              'select',
              {
                class: 'select',
                onChange: (e) => {
                  const nextType = e.target.value;
                  const nextMeta = QUESTION_TYPES[nextType];
                  draft.type = nextType;
                  draft.marks = nextMeta.defaultMarks;
                  draft.negative = nextMeta.defaultNegative;
                  if (nextType === 'assertion') draft.options = [...ASSERTION_OPTIONS];
                  else if (nextMeta.hasOptions && (!draft.options || draft.options.length < 4)) draft.options = ['', '', '', ''];
                  if (nextType === 'multiple') draft.correct = ['A'];
                  else if (nextType === 'truefalse') draft.correct = 'True';
                  else if (nextType === 'mcq' || nextType === 'assertion') draft.correct = 'A';
                  else draft.correct = '';
                  renderBody();
                },
              },
              TYPE_ORDER.map((tid) => h('option', { value: tid, selected: draft.type === tid }, QUESTION_TYPES[tid].shortLabel))
            )
          ),
          h(
            'div',
            { class: 'field-row' },
            h(
              'div',
              { class: 'field' },
              h('label', { class: 'label' }, 'Marks'),
              h('input', {
                type: 'number',
                class: 'input mono',
                value: String(draft.marks),
                onInput: (e) => (draft.marks = Number(e.target.value) || 0),
              })
            ),
            h(
              'div',
              { class: 'field' },
              h('label', { class: 'label' }, '−Neg'),
              h('input', {
                type: 'number',
                class: 'input mono',
                value: String(draft.negative),
                onInput: (e) => (draft.negative = Number(e.target.value) || 0),
              })
            )
          )
        ),
        h('div', { class: 'field' }, h('label', { class: 'label', for: 'qm-stem' }, 'Question Text'), stemTa, mathBar, previewDiv),
        optsSection,
        h(
          'div',
          { class: 'field' },
          h('label', { class: 'label' }, 'Solution / Explanation (Optional)'),
          h(
            'textarea',
            {
              class: 'textarea',
              rows: '2',
              placeholder: 'Step-by-step explanation shown in Solutions PDF…',
              onInput: (e) => (draft.solution = e.target.value),
            },
            draft.solution
          )
        ),
        h(
          'div',
          { class: 'row' },
          imgInput,
          h('button', { type: 'button', class: 'btn btn-sm', onClick: () => imgInput.click() }, iconEl('image', 13), draft.imageDataUrl ? 'Change Diagram' : 'Attach Diagram / Image'),
          draft.imageDataUrl
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-sm btn-danger-ghost',
                  onClick: () => {
                    draft.imageDataUrl = '';
                    renderBody();
                  },
                },
                'Remove Image'
              )
            : null,
          draft.imageDataUrl ? h('img', { src: draft.imageDataUrl, alt: 'Attached', style: { height: '38px', borderRadius: '4px', border: '1px solid var(--border)' } }) : null
        )
      );
    };

    bodyHost = h('div', { class: 'stack' });
    renderBody();

    openModal({
      title: existing ? 'Edit Question' : 'Add New Question',
      wide: true,
      body: bodyHost,
      footer: (close) => [
        h('button', { type: 'button', class: 'btn', onClick: close }, 'Cancel'),
        h(
          'button',
          {
            type: 'button',
            id: 'qm-save-btn',
            class: 'btn btn-primary',
            onClick: () => {
              if (!draft.text.trim()) {
                showToast('Please enter the question text.', 'error');
                return;
              }
              if (existing) {
                const idx = paper.questions.findIndex((q) => q.id === existing.id);
                if (idx >= 0) paper.questions[idx] = draft;
              } else {
                paper.questions.push(draft);
              }
              ui.activeSectionId = draft.sectionId;
              commitPaper(existing ? 'Question updated' : 'Question added');
              close();
              render();
            },
          },
          existing ? 'Save Changes' : 'Add Question'
        ),
      ],
    });
  }

  function openBulkPasteModal(paper) {
    const sample = `Q1. Which gas is most abundant in Earth's atmosphere?
A) Oxygen
B) Nitrogen
C) Carbon dioxide
D) Argon
Ans: B
Sol: Nitrogen makes up roughly 78% of Earth's atmosphere.

Q2. Which of the following are prime numbers?
(A) 2  (B) 4  (C) 5  (D) 9
Ans: A, C

Q3. What is the square root of 144?
Ans: 12`;

    const secSel = h(
      'select',
      { id: 'bp-section', class: 'select' },
      paper.sections.map((s) => h('option', { value: s.id, selected: s.id === ui.activeSectionId }, s.name))
    );
    const typeSel = h(
      'select',
      { id: 'bp-type', class: 'select' },
      h('option', { value: 'auto' }, 'Auto-detect (MCQ / Multi / Numerical / T-F)'),
      TYPE_ORDER.map((tid) => h('option', { value: tid }, QUESTION_TYPES[tid].shortLabel))
    );
    const countEl = h('span', { class: 'pill', id: 'bp-count' }, 'Detected: 0 questions');
    const ta = h('textarea', {
      id: 'bp-textarea',
      class: 'textarea mono',
      rows: '11',
      style: { fontSize: '12px' },
      placeholder: sample,
      onInput: () => {
        const list = parseBulkQuestions(ta.value, { sectionId: secSel.value, defaultType: typeSel.value });
        countEl.textContent = `Detected: ${list.length} question(s)`;
      },
    });

    openModal({
      title: 'Bulk Paste Questions from Text',
      wide: true,
      body: h(
        'div',
        { class: 'stack' },
        h(
          'div',
          { class: 'field-row' },
          h('div', { class: 'field' }, h('label', { class: 'label' }, 'Target Section / Subject'), secSel),
          h('div', { class: 'field' }, h('label', { class: 'label' }, 'Question Type'), typeSel)
        ),
        ta,
        h(
          'div',
          { class: 'row-between' },
          countEl,
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm btn-soft',
              onClick: () => {
                ta.value = sample;
                ta.dispatchEvent(new Event('input'));
              },
            },
            'Insert Format Example'
          )
        ),
        h('div', { class: 'hint' }, 'Supports Q1./1./प्र.1, A)-D) or inline (A)...(B)..., Ans: B or A,C or 12, and optional Sol: lines. Math like $x^2$ and Hindi text work automatically.')
      ),
      footer: (close) => [
        h('button', { type: 'button', class: 'btn', onClick: close }, 'Cancel'),
        h(
          'button',
          {
            type: 'button',
            id: 'bp-import-btn',
            class: 'btn btn-primary',
            onClick: () => {
              const items = parseBulkQuestions(ta.value, { sectionId: secSel.value, defaultType: typeSel.value });
              if (items.length === 0) {
                showToast('No questions detected. Check numbering (e.g. Q1. ...).', 'error');
                return;
              }
              paper.questions.push(...items);
              ui.activeSectionId = secSel.value;
              commitPaper(`Imported ${items.length} question(s)`);
              close();
              render();
            },
          },
          'Import Questions'
        ),
      ],
    });
  }

  function render() {
    if (!root) return;
    const paper = getPaper();
    ensureActiveSection(paper);
    root.innerHTML = '';

    const activeSec = paper.sections.find((s) => s.id === ui.activeSectionId) || paper.sections[0];
    const secQuestions = paper.questions.filter((q) => q.sectionId === activeSec?.id);
    const filtered = ui.typeFilter === 'all' ? secQuestions : secQuestions.filter((q) => q.type === ui.typeFilter);
    const stats = computePaperStats(paper);

    // Subject Section Tabs Strip
    const secStrip = h(
      'div',
      { class: 'section-strip' },
      paper.sections.map((s) => {
        const cnt = paper.questions.filter((q) => q.sectionId === s.id).length;
        return h(
          'button',
          {
            type: 'button',
            class: `sec-pill ${s.id === activeSec?.id ? 'is-active' : ''}`,
            onClick: () => {
              ui.activeSectionId = s.id;
              render();
            },
          },
          s.name,
          h('span', { class: 'sec-count' }, String(cnt))
        );
      }),
      h(
        'button',
        { type: 'button', id: 'add-section-btn', class: 'btn btn-sm', onClick: () => openSectionModal(paper, null) },
        iconEl('plus', 13),
        t('addSection')
      )
    );

    // Type filter bar
    const filterBar = h(
      'div',
      { class: 'type-filter-bar' },
      h(
        'button',
        {
          type: 'button',
          class: `type-chip ${ui.typeFilter === 'all' ? 'is-active' : ''}`,
          onClick: () => {
            ui.typeFilter = 'all';
            render();
          },
        },
        `All (${secQuestions.length})`
      ),
      TYPE_ORDER.map((tid) => {
        const cnt = secQuestions.filter((q) => q.type === tid).length;
        const meta = QUESTION_TYPES[tid];
        return h(
          'button',
          {
            type: 'button',
            class: `type-chip ${ui.typeFilter === tid ? 'is-active' : ''}`,
            onClick: () => {
              ui.typeFilter = tid;
              render();
            },
          },
          h('span', { class: 'type-dot', style: { background: meta.color } }),
          `${meta.shortLabel}${cnt ? ` (${cnt})` : ''}`
        );
      })
    );

    // Action row
    const actionBar = h(
      'div',
      { class: 'row-between' },
      h(
        'div',
        { class: 'row' },
        h('strong', { style: { fontSize: '15px' } }, activeSec ? activeSec.name : 'Questions'),
        activeSec
          ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onClick: () => openSectionModal(paper, activeSec) }, iconEl('edit', 13), 'Edit Section')
          : null
      ),
      h(
        'div',
        { class: 'row' },
        h('button', { type: 'button', id: 'bulk-paste-btn', class: 'btn btn-soft btn-sm', onClick: () => openBulkPasteModal(paper) }, iconEl('paste', 14), t('bulkPaste')),
        h('button', { type: 'button', id: 'add-question-btn', class: 'btn btn-primary btn-sm', onClick: () => openQuestionModal(paper, null) }, iconEl('plus', 14), t('addQuestion'))
      )
    );

    // Group questions visually under their automatic Type Headings!
    const qList = h('div', { class: 'q-list', id: 'builder-q-list' });
    if (filtered.length === 0) {
      qList.append(
        h(
          'div',
          { class: 'panel panel-body', style: { textAlign: 'center', color: 'var(--ink-muted)', padding: '32px' } },
          'No questions in this view yet. Click "Add Question" or "Bulk Paste Text" to add questions.'
        )
      );
    } else {
      const groupedTypes = ui.typeFilter === 'all' ? TYPE_ORDER : [ui.typeFilter];
      let localIdx = 1;
      for (const tid of groupedTypes) {
        const items = filtered.filter((q) => q.type === tid);
        if (!items.length) continue;
        const meta = QUESTION_TYPES[tid];

        qList.append(
          h(
            'div',
            { class: 'row-between', style: { marginTop: '6px', padding: '5px 10px', background: 'var(--surface-sunken)', borderRadius: '6px', borderLeft: `3px solid ${meta.color}` } },
            h('span', { style: { fontSize: '12px', fontWeight: 700, color: 'var(--ink)' } }, paper.meta.showHindiHeadings ? meta.defaultHeadingHi : meta.defaultHeading),
            h('span', { class: 'hint' }, `${items.length} question(s) · Auto-Heading on PDF`)
          )
        );

        items.forEach((q) => {
          const globalPos = paper.questions.findIndex((x) => x.id === q.id);
          const correctSet = new Set(Array.isArray(q.correct) ? q.correct.map(String) : [String(q.correct)]);

          qList.append(
            h(
              'div',
              { class: 'q-card' },
              h(
                'div',
                { class: 'q-card-head' },
                h(
                  'div',
                  { class: 'q-badges' },
                  h('span', { class: 'q-num-pill' }, `Q${localIdx++}`),
                  h('span', { class: 'q-type-tag', style: { background: meta.color } }, meta.shortLabel),
                  h('span', { class: 'q-marks-pill' }, `+${q.marks}${q.negative > 0 ? ` / −${q.negative}` : ''}`),
                  q.imageDataUrl ? h('span', { class: 'pill' }, 'Diagram') : null,
                  q.lockOptions ? h('span', { class: 'pill' }, 'Options Locked') : null
                ),
                h(
                  'div',
                  { class: 'row', style: { gap: '4px' } },
                  h(
                    'button',
                    {
                      type: 'button',
                      class: 'icon-btn',
                      title: 'Move up',
                      disabled: globalPos <= 0,
                      onClick: () => {
                        const tmp = paper.questions[globalPos - 1];
                        paper.questions[globalPos - 1] = paper.questions[globalPos];
                        paper.questions[globalPos] = tmp;
                        commitPaper('Order updated');
                        render();
                      },
                    },
                    iconEl('up', 13)
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      class: 'icon-btn',
                      title: 'Move down',
                      disabled: globalPos >= paper.questions.length - 1,
                      onClick: () => {
                        const tmp = paper.questions[globalPos + 1];
                        paper.questions[globalPos + 1] = paper.questions[globalPos];
                        paper.questions[globalPos] = tmp;
                        commitPaper('Order updated');
                        render();
                      },
                    },
                    iconEl('down', 13)
                  ),
                  h('button', { type: 'button', class: 'icon-btn', title: 'Edit', onClick: () => openQuestionModal(paper, q) }, iconEl('edit', 13)),
                  h(
                    'button',
                    {
                      type: 'button',
                      class: 'icon-btn',
                      title: 'Delete',
                      style: { color: 'var(--danger)' },
                      onClick: () => {
                        paper.questions = paper.questions.filter((x) => x.id !== q.id);
                        commitPaper('Question deleted');
                        render();
                      },
                    },
                    iconEl('trash', 13)
                  )
                )
              ),
              h('div', { class: 'q-stem-preview', html: renderMathHtml(q.text) }),
              meta.hasOptions
                ? h(
                    'div',
                    { class: 'q-opts-preview' },
                    q.options.map((o, idx) =>
                      h(
                        'div',
                        { class: `q-opt-prev ${correctSet.has(LETTERS[idx]) ? 'is-correct' : ''}` },
                        h('strong', {}, `(${LETTERS[idx]})`),
                        h('span', { html: renderMathHtml(o || '—') })
                      )
                    )
                  )
                : h('div', { class: 'hint' }, h('strong', {}, 'Answer: '), String(q.correct || '—'))
            )
          );
        });
      }
    }

    // Right panel: Stats + Paper Header Info + Backup JSON
    const logoInput = h('input', {
      type: 'file',
      accept: 'image/png,image/jpeg,image/webp',
      class: 'sr-only',
      onChange: (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          paper.meta.logoDataUrl = r.result;
          commitPaper('Logo updated');
          render();
        };
        r.readAsDataURL(f);
      },
    });

    const jsonInput = h('input', {
      type: 'file',
      accept: '.json,application/json',
      class: 'sr-only',
      onChange: async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try {
          const loaded = await importPaperJson(f);
          Object.assign(paper, loaded);
          commitPaper('JSON backup loaded');
          render();
        } catch {
          showToast('Invalid PaperCraft JSON file.', 'error');
        }
      },
    });

    const rightPanel = h(
      'div',
      { class: 'panel sticky-col' },
      h('div', { class: 'panel-head' }, h('h2', { class: 'panel-title' }, t('paperSettings'))),
      h(
        'div',
        { class: 'panel-body stack' },
        h(
          'div',
          { class: 'stat-row' },
          h('div', { class: 'stat-tile' }, h('div', { class: 'stat-lbl' }, 'Sections'), h('div', { class: 'stat-val' }, String(paper.sections.length))),
          h('div', { class: 'stat-tile' }, h('div', { class: 'stat-lbl' }, 'Questions'), h('div', { class: 'stat-val' }, String(stats.totalQuestions))),
          h('div', { class: 'stat-tile' }, h('div', { class: 'stat-lbl' }, 'Marks'), h('div', { class: 'stat-val' }, String(stats.totalMarks)))
        ),
        h(
          'div',
          { class: 'field' },
          h('label', { class: 'label' }, 'School / Coaching Name'),
          h('input', { class: 'input', value: paper.meta.institute, onInput: (e) => { paper.meta.institute = e.target.value; commitPaper(); } })
        ),
        h(
          'div',
          { class: 'field' },
          h('label', { class: 'label' }, 'Exam / Test Title'),
          h('input', { class: 'input', value: paper.meta.examTitle, onInput: (e) => { paper.meta.examTitle = e.target.value; commitPaper(); } })
        ),
        h(
          'div',
          { class: 'field' },
          h('label', { class: 'label' }, 'Subtitle / Class / Pattern'),
          h('input', { class: 'input', value: paper.meta.subtitle, onInput: (e) => { paper.meta.subtitle = e.target.value; commitPaper(); } })
        ),
        h(
          'div',
          { class: 'field-row' },
          h('div', { class: 'field' }, h('label', { class: 'label' }, 'Time'), h('input', { class: 'input', value: paper.meta.duration, onInput: (e) => { paper.meta.duration = e.target.value; commitPaper(); } })),
          h('div', { class: 'field' }, h('label', { class: 'label' }, 'Date'), h('input', { class: 'input', value: paper.meta.date, onInput: (e) => { paper.meta.date = e.target.value; commitPaper(); } }))
        ),
        h(
          'div',
          { class: 'field' },
          h('label', { class: 'label' }, 'Instructions (one per line)'),
          h(
            'textarea',
            {
              class: 'textarea',
              rows: '4',
              style: { fontSize: '12px' },
              onInput: (e) => {
                paper.meta.instructions = e.target.value.split(/\r?\n/);
                commitPaper();
              },
            },
            (paper.meta.instructions || []).join('\n')
          )
        ),
        h(
          'label',
          { class: 'checkbox-row' },
          h('input', {
            type: 'checkbox',
            checked: Boolean(paper.meta.showHindiHeadings),
            onChange: (e) => {
              paper.meta.showHindiHeadings = e.target.checked;
              commitPaper('Heading language updated');
              render();
            },
          }),
          'Use Hindi Section Headings on PDF'
        ),
        h(
          'div',
          { class: 'row' },
          logoInput,
          h('button', { type: 'button', class: 'btn btn-sm', onClick: () => logoInput.click() }, iconEl('image', 13), paper.meta.logoDataUrl ? 'Change Logo' : 'Upload Logo'),
          paper.meta.logoDataUrl
            ? h('button', { type: 'button', class: 'btn btn-sm btn-danger-ghost', onClick: () => { paper.meta.logoDataUrl = ''; commitPaper('Logo removed'); render(); } }, 'Remove')
            : null
        ),
        h('hr', { class: 'divider' }),
        h(
          'div',
          { class: 'field-row' },
          h('button', { type: 'button', class: 'btn btn-sm', onClick: () => exportPaperJson(paper) }, iconEl('save', 13), t('backupJson')),
          jsonInput,
          h('button', { type: 'button', class: 'btn btn-sm', onClick: () => jsonInput.click() }, iconEl('upload', 13), t('importJson'))
        )
      )
    );

    const leftCol = h('div', { class: 'stack' }, secStrip, filterBar, actionBar, qList);
    root.append(h('div', { class: 'builder-grid' }, leftCol, rightPanel));
  }

  return {
    mount(container) {
      root = container;
      render();
    },
    rerender: render,
  };
}

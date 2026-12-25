import { generateAllSets } from '../core/shuffle.js';
import {
  buildPaperPages,
  buildSingleAnswerKeyPages,
  buildCombinedAnswerKeyPages,
  buildSolutionPages,
  buildOmrPages,
} from '../core/paginator.js';
import { exportSinglePdf, exportMultiSetZip } from '../core/pdfExporter.js';
import { h, iconEl, showToast, setBusy, withBusy } from '../core/ui.js';
import { t } from '../i18n.js';

export function createSetsExportView({ getPaper, commitPaper }) {
  let root = null;

  async function handleExportZip() {
    const paper = getPaper();
    const allSets = generateAllSets(paper);
    if (!paper.questions.length) {
      showToast('Add at least one question before exporting.', 'error');
      return;
    }

    setBusy(true, 'Preparing Multi-Set PDF Pack…');
    try {
      await exportMultiSetZip({
        paper,
        allSets,
        buildPaperPages,
        buildSingleAnswerKeyPages,
        buildCombinedAnswerKeyPages,
        buildSolutionPages,
        buildOmrPages,
        onStatus: (msg) => setBusy(true, msg),
      });
      showToast(`Exported ${allSets.length} shuffled set(s) + answer keys in ZIP!`, 'success', 4200);
    } catch (err) {
      console.error(err);
      showToast(`Export failed: ${err?.message || 'unknown error'}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  function render() {
    if (!root) return;
    const paper = getPaper();
    const sCfg = paper.sets;
    const allSets = generateAllSets(paper);
    const maxQ = Math.max(0, ...allSets.map((s) => s.questions.length));
    root.innerHTML = '';

    // Left: Multi-Set & Paper Code Config
    const configPanel = h(
      'div',
      { class: 'panel sticky-col' },
      h(
        'div',
        { class: 'panel-head' },
        h('h2', { class: 'panel-title' }, 'Multi-Set & Paper Code Setup'),
        h('span', { class: 'pill', id: 'sets-total-badge' }, `${allSets.length} Set(s)`)
      ),
      h(
        'div',
        { class: 'panel-body stack' },
        h(
          'div',
          { class: 'field-row' },
          h(
            'div',
            { class: 'field' },
            h('label', { class: 'label', for: 'sets-count-input' }, 'Number of Sets (1–26)'),
            h('input', {
              id: 'sets-count-input',
              type: 'number',
              class: 'input mono',
              min: '1',
              max: '26',
              value: String(sCfg.count),
              onInput: (e) => {
                sCfg.count = Math.max(1, Math.min(26, Number(e.target.value) || 1));
                commitPaper();
                render();
              },
            })
          ),
          h(
            'div',
            { class: 'field' },
            h('label', { class: 'label' }, 'Code Format'),
            h(
              'select',
              {
                id: 'sets-code-mode',
                class: 'select',
                onChange: (e) => {
                  sCfg.codeMode = e.target.value;
                  commitPaper();
                  render();
                },
              },
              h('option', { value: 'alpha', selected: sCfg.codeMode === 'alpha' }, 'Letters (A, B, C…)'),
              h('option', { value: 'numeric', selected: sCfg.codeMode === 'numeric' }, 'Numbers (101, 102…)'),
              h('option', { value: 'custom', selected: sCfg.codeMode === 'custom' }, 'Custom Codes')
            )
          )
        ),
        sCfg.codeMode === 'custom'
          ? h(
              'div',
              { class: 'field' },
              h('label', { class: 'label' }, 'Custom Paper Codes (comma-separated)'),
              h(
                'textarea',
                {
                  class: 'textarea mono',
                  rows: '2',
                  value: sCfg.customCodes,
                  onInput: (e) => {
                    sCfg.customCodes = e.target.value;
                    commitPaper();
                    render();
                  },
                },
                sCfg.customCodes
              )
            )
          : h(
              'div',
              { class: 'field-row' },
              h(
                'div',
                { class: 'field' },
                h('label', { class: 'label' }, 'Code Prefix'),
                h('input', {
                  class: 'input mono',
                  value: sCfg.prefix,
                  placeholder: 'e.g. PC- or SET-',
                  onInput: (e) => {
                    sCfg.prefix = e.target.value;
                    commitPaper();
                    render();
                  },
                })
              ),
              sCfg.codeMode === 'numeric'
                ? h(
                    'div',
                    { class: 'field' },
                    h('label', { class: 'label' }, 'Start Number'),
                    h('input', {
                      type: 'number',
                      class: 'input mono',
                      value: String(sCfg.numericStart || 101),
                      onInput: (e) => {
                        sCfg.numericStart = Number(e.target.value) || 101;
                        commitPaper();
                        render();
                      },
                    })
                  )
                : h('div')
            ),
        h('hr', { class: 'divider' }),
        h('div', { class: 'label' }, 'Shuffle Rules'),
        h(
          'label',
          { class: 'checkbox-row' },
          h('input', {
            type: 'checkbox',
            checked: Boolean(sCfg.shuffleQuestions),
            onChange: (e) => {
              sCfg.shuffleQuestions = e.target.checked;
              commitPaper();
              render();
            },
          }),
          'Shuffle questions inside each section & type'
        ),
        h(
          'label',
          { class: 'checkbox-row' },
          h('input', {
            type: 'checkbox',
            checked: Boolean(sCfg.shuffleOptions),
            onChange: (e) => {
              sCfg.shuffleOptions = e.target.checked;
              commitPaper();
              render();
            },
          }),
          'Shuffle MCQ options & auto-remap Answer Key'
        ),
        h(
          'label',
          { class: 'checkbox-row' },
          h('input', {
            type: 'checkbox',
            checked: Boolean(sCfg.shuffleSections),
            onChange: (e) => {
              sCfg.shuffleSections = e.target.checked;
              commitPaper();
              render();
            },
          }),
          'Shuffle subject section order across sets'
        ),
        h(
          'button',
          {
            type: 'button',
            id: 'sets-reshuffle-btn',
            class: 'btn btn-soft btn-sm',
            onClick: () => {
              sCfg.seed = Math.floor(Math.random() * 900000) + 100000;
              commitPaper('Generated fresh shuffle');
              render();
            },
          },
          iconEl('shuffle', 14),
          `Re-Shuffle Order (Seed: ${sCfg.seed})`
        ),
        h('hr', { class: 'divider' }),
        h('div', { class: 'label' }, 'Answer Key Export Mode'),
        h(
          'div',
          { class: 'radio-cards' },
          h(
            'button',
            {
              type: 'button',
              id: 'ak-mode-combined',
              class: `radio-card ${sCfg.answerKeyMode === 'combined' ? 'is-active' : ''}`,
              onClick: () => {
                sCfg.answerKeyMode = 'combined';
                commitPaper();
                render();
              },
            },
            h('strong', {}, 'Combined in 1 PDF'),
            h('span', {}, 'Master matrix for all paper codes side-by-side')
          ),
          h(
            'button',
            {
              type: 'button',
              id: 'ak-mode-separate',
              class: `radio-card ${sCfg.answerKeyMode === 'separate' ? 'is-active' : ''}`,
              onClick: () => {
                sCfg.answerKeyMode = 'separate';
                commitPaper();
                render();
              },
            },
            h('strong', {}, 'Separate PDFs'),
            h('span', {}, '1 individual Answer Key PDF per code')
          )
        ),
        h(
          'label',
          { class: 'checkbox-row' },
          h('input', {
            type: 'checkbox',
            checked: Boolean(sCfg.includeSolutions),
            onChange: (e) => {
              sCfg.includeSolutions = e.target.checked;
              commitPaper();
            },
          }),
          'Include Solutions PDFs in ZIP pack'
        ),
        h(
          'label',
          { class: 'checkbox-row' },
          h('input', {
            type: 'checkbox',
            checked: Boolean(sCfg.includeOmr),
            onChange: (e) => {
              sCfg.includeOmr = e.target.checked;
              commitPaper();
            },
          }),
          'Include Printable OMR Sheet PDF'
        ),
        h(
          'button',
          {
            type: 'button',
            id: 'sets-export-zip-btn',
            class: 'btn btn-primary btn-lg btn-block',
            onClick: handleExportZip,
          },
          iconEl('zip', 16),
          t('exportZip')
        ),
        h(
          'button',
          {
            type: 'button',
            id: 'sets-export-master-ak-btn',
            class: 'btn btn-block',
            onClick: async () => {
              const sheets = buildCombinedAnswerKeyPages(paper, allSets);
              await withBusy('Rendering Master Answer Key PDF…', () =>
                exportSinglePdf(sheets, `${paper.meta.examTitle}-MASTER-AnswerKey.pdf`)
              );
              showToast('Master Answer Key PDF downloaded.', 'success');
            },
          },
          iconEl('key', 15),
          'Download Master Answer Key (1 PDF)'
        )
      )
    );

    // Right: Generated Set Cards + Live Master Answer Key Matrix
    const setCards = h(
      'div',
      { class: 'set-cards-grid', id: 'generated-set-cards' },
      allSets.map((variant, idx) =>
        h(
          'div',
          { class: 'set-card' },
          h(
            'div',
            { class: 'row-between' },
            h('span', { class: 'set-code-tag' }, variant.code),
            h('span', { class: 'hint' }, idx === 0 ? 'Master order' : 'Shuffled')
          ),
          h('div', { class: 'hint' }, `${variant.totalQuestions} questions · ${variant.totalMarks} marks`),
          h(
            'div',
            { class: 'field-row' },
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-sm',
                onClick: async () => {
                  const sheets = buildPaperPages(paper, variant);
                  await withBusy(`Rendering Paper ${variant.code}…`, () =>
                    exportSinglePdf(sheets, `${paper.meta.examTitle}-Code-${variant.code}.pdf`)
                  );
                  showToast(`Downloaded Paper ${variant.code}`, 'success');
                },
              },
              iconEl('download', 13),
              'Paper'
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-sm btn-soft',
                onClick: async () => {
                  const sheets = buildSingleAnswerKeyPages(paper, variant);
                  await withBusy(`Rendering Key ${variant.code}…`, () =>
                    exportSinglePdf(sheets, `${paper.meta.examTitle}-AnswerKey-${variant.code}.pdf`)
                  );
                  showToast(`Downloaded Key ${variant.code}`, 'success');
                },
              },
              iconEl('key', 13),
              'Key'
            )
          )
        )
      )
    );

    const matrixTable = h(
      'table',
      { class: 'matrix-table', id: 'master-ak-matrix' },
      h(
        'thead',
        {},
        h('tr', {}, h('th', {}, 'Q.No'), allSets.map((s) => h('th', {}, s.code)))
      ),
      h(
        'tbody',
        {},
        Array.from({ length: maxQ }, (_, i) =>
          h(
            'tr',
            {},
            h('td', { class: 'is-q' }, `Q${i + 1}`),
            allSets.map((s) => h('td', { class: 'mono' }, s.questions[i]?.answerDisplay || '—'))
          )
        )
      )
    );

    const rightCol = h(
      'div',
      { class: 'stack' },
      h(
        'div',
        { class: 'panel' },
        h(
          'div',
          { class: 'panel-head' },
          h('h2', { class: 'panel-title' }, 'Generated Paper Sets'),
          h('span', { class: 'hint' }, 'Download individually or bundle all in 1 ZIP')
        ),
        h('div', { class: 'panel-body' }, setCards)
      ),
      h(
        'div',
        { class: 'panel' },
        h(
          'div',
          { class: 'panel-head' },
          h('h2', { class: 'panel-title' }, 'Live Answer Key Matrix (Synced Across All Codes)'),
          h('span', { class: 'pill' }, sCfg.answerKeyMode === 'combined' ? 'Exports as 1 PDF' : 'Exports as Separate PDFs')
        ),
        h('div', { class: 'panel-body matrix-wrap' }, matrixTable)
      )
    );

    root.append(h('div', { class: 'sets-grid' }, configPanel, rightCol));
  }

  return {
    mount(container) {
      root = container;
      render();
    },
    rerender: render,
  };
}

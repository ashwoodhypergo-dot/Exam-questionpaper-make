import { generateAllSets } from '../core/shuffle.js';
import {
  A4_WIDTH_PX,
  A4_HEIGHT_PX,
  buildPaperPages,
  buildSingleAnswerKeyPages,
  buildCombinedAnswerKeyPages,
  buildSolutionPages,
  buildOmrPages,
} from '../core/paginator.js';
import { exportSinglePdf, printSheetsVector } from '../core/pdfExporter.js';
import { h, iconEl, showToast, withBusy } from '../core/ui.js';
import { t } from '../i18n.js';

export function createPreviewView({ getPaper, commitPaper }) {
  const ui = {
    docType: 'paper', // 'paper' | 'ak-single' | 'ak-master' | 'solutions' | 'omr'
    activeSetIdx: 0,
  };
  let root = null;
  let stageEl = null;

  function buildCurrentSheets(paper, allSets) {
    const variant = allSets[Math.min(ui.activeSetIdx, allSets.length - 1)] || allSets[0];
    if (ui.docType === 'ak-single') return { sheets: buildSingleAnswerKeyPages(paper, variant), name: `${paper.meta.examTitle}-AnswerKey-${variant.code}.pdf` };
    if (ui.docType === 'ak-master') return { sheets: buildCombinedAnswerKeyPages(paper, allSets), name: `${paper.meta.examTitle}-MASTER-AnswerKey.pdf` };
    if (ui.docType === 'solutions') return { sheets: buildSolutionPages(paper, variant), name: `${paper.meta.examTitle}-Solutions-${variant.code}.pdf` };
    if (ui.docType === 'omr') return { sheets: buildOmrPages(paper, allSets, variant.code), name: `${paper.meta.examTitle}-OMR-${variant.code}.pdf` };
    return { sheets: buildPaperPages(paper, variant), name: `${paper.meta.examTitle}-Code-${variant.code}.pdf` };
  }

  function refreshStage() {
    if (!stageEl) return;
    const paper = getPaper();
    const allSets = generateAllSets(paper);
    const { sheets } = buildCurrentSheets(paper, allSets);

    stageEl.innerHTML = '';
    const availableW = Math.max(260, stageEl.clientWidth - 40);
    const scale = Math.min(1, availableW / A4_WIDTH_PX);

    sheets.forEach((sheet) => {
      const wrap = h('div', {
        style: {
          width: `${Math.floor(A4_WIDTH_PX * scale)}px`,
          height: `${Math.floor(A4_HEIGHT_PX * scale)}px`,
          flexShrink: '0',
          position: 'relative',
        },
      });
      const scaler = h('div', {
        class: 'preview-sheet-scaler',
        style: {
          width: `${A4_WIDTH_PX}px`,
          height: `${A4_HEIGHT_PX}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        },
      });
      scaler.appendChild(sheet);
      wrap.appendChild(scaler);
      stageEl.appendChild(wrap);
    });

    const pageCountEl = root?.querySelector('#preview-page-count');
    if (pageCountEl) pageCountEl.textContent = `${sheets.length} A4 page(s)`;
  }

  function render() {
    if (!root) return;
    const paper = getPaper();
    const allSets = generateAllSets(paper);
    if (ui.activeSetIdx >= allSets.length) ui.activeSetIdx = 0;

    root.innerHTML = '';

    const controls = h(
      'div',
      { class: 'panel sticky-col' },
      h(
        'div',
        { class: 'panel-head' },
        h('h2', { class: 'panel-title' }, 'A4 Designer'),
        h('span', { class: 'pill', id: 'preview-page-count' }, '—')
      ),
      h(
        'div',
        { class: 'panel-body stack' },
        h(
          'div',
          { class: 'field' },
          h('label', { class: 'label' }, 'Preview Document'),
          h(
            'select',
            {
              id: 'preview-doctype',
              class: 'select',
              onChange: (e) => {
                ui.docType = e.target.value;
                refreshStage();
              },
            },
            h('option', { value: 'paper', selected: ui.docType === 'paper' }, 'Question Paper'),
            h('option', { value: 'ak-single', selected: ui.docType === 'ak-single' }, 'Answer Key (This Code)'),
            h('option', { value: 'ak-master', selected: ui.docType === 'ak-master' }, 'Master Answer Key (All Codes)'),
            h('option', { value: 'solutions', selected: ui.docType === 'solutions' }, 'Detailed Solutions'),
            h('option', { value: 'omr', selected: ui.docType === 'omr' }, 'OMR Bubble Sheet')
          )
        ),
        h(
          'div',
          { class: 'field' },
          h('label', { class: 'label' }, 'Active Paper Code'),
          h(
            'select',
            {
              id: 'preview-set-select',
              class: 'select mono',
              onChange: (e) => {
                ui.activeSetIdx = Number(e.target.value);
                refreshStage();
              },
            },
            allSets.map((s, idx) => h('option', { value: String(idx), selected: idx === ui.activeSetIdx }, `${s.code}${idx === 0 ? ' (Original)' : ' (Shuffled)'}`))
          )
        ),
        h('hr', { class: 'divider' }),
        h(
          'div',
          { class: 'field-row' },
          h(
            'div',
            { class: 'field' },
            h('label', { class: 'label' }, 'Layout'),
            h(
              'select',
              {
                class: 'select',
                onChange: (e) => {
                  paper.meta.columns = Number(e.target.value);
                  commitPaper();
                  refreshStage();
                },
              },
              h('option', { value: '2', selected: Number(paper.meta.columns) === 2 }, '2 Columns'),
              h('option', { value: '1', selected: Number(paper.meta.columns) === 1 }, '1 Column')
            )
          ),
          h(
            'div',
            { class: 'field' },
            h('label', { class: 'label' }, 'Header'),
            h(
              'select',
              {
                class: 'select',
                onChange: (e) => {
                  paper.meta.headerStyle = e.target.value;
                  commitPaper();
                  refreshStage();
                },
              },
              h('option', { value: 'classic', selected: paper.meta.headerStyle === 'classic' }, 'Classic'),
              h('option', { value: 'modern', selected: paper.meta.headerStyle === 'modern' }, 'Modern Navy'),
              h('option', { value: 'minimal', selected: paper.meta.headerStyle === 'minimal' }, 'Minimal')
            )
          )
        ),
        h(
          'div',
          { class: 'field-row' },
          h(
            'div',
            { class: 'field' },
            h('label', { class: 'label' }, 'Options Style'),
            h(
              'select',
              {
                class: 'select',
                onChange: (e) => {
                  paper.meta.optionLayout = e.target.value;
                  commitPaper();
                  refreshStage();
                },
              },
              h('option', { value: 'auto', selected: paper.meta.optionLayout === 'auto' }, 'Auto Fit'),
              h('option', { value: 'row', selected: paper.meta.optionLayout === 'row' }, '1 Row (A–D)'),
              h('option', { value: 'grid', selected: paper.meta.optionLayout === 'grid' }, '2×2 Grid'),
              h('option', { value: 'stack', selected: paper.meta.optionLayout === 'stack' }, 'Vertical')
            )
          ),
          h(
            'div',
            { class: 'field' },
            h('label', { class: 'label' }, `Font: ${paper.meta.fontSize}px`),
            h('input', {
              type: 'range',
              min: '9',
              max: '13.5',
              step: '0.5',
              value: String(paper.meta.fontSize),
              onInput: (e) => {
                paper.meta.fontSize = Number(e.target.value);
                commitPaper();
                refreshStage();
              },
            })
          )
        ),
        h(
          'div',
          { class: 'field' },
          h('label', { class: 'label' }, 'Watermark Text'),
          h('input', {
            class: 'input',
            value: paper.meta.watermarkText,
            placeholder: 'Optional diagonal text',
            onInput: (e) => {
              paper.meta.watermarkText = e.target.value;
              commitPaper();
              refreshStage();
            },
          })
        ),
        h(
          'label',
          { class: 'checkbox-row' },
          h('input', {
            type: 'checkbox',
            checked: Boolean(paper.meta.showWatermark),
            onChange: (e) => {
              paper.meta.showWatermark = e.target.checked;
              commitPaper();
              refreshStage();
            },
          }),
          'Show Watermark'
        ),
        h(
          'label',
          { class: 'checkbox-row' },
          h('input', {
            type: 'checkbox',
            checked: Boolean(paper.meta.showRollBox),
            onChange: (e) => {
              paper.meta.showRollBox = e.target.checked;
              commitPaper();
              refreshStage();
            },
          }),
          'Show Name & Roll No. Line'
        ),
        h(
          'label',
          { class: 'checkbox-row' },
          h('input', {
            type: 'checkbox',
            checked: Boolean(paper.meta.showMarksTag),
            onChange: (e) => {
              paper.meta.showMarksTag = e.target.checked;
              commitPaper();
              refreshStage();
            },
          }),
          'Show Marks beside Each Question'
        ),
        h('hr', { class: 'divider' }),
        h(
          'button',
          {
            type: 'button',
            id: 'preview-download-pdf-btn',
            class: 'btn btn-primary btn-lg btn-block',
            onClick: async () => {
              const { sheets, name } = buildCurrentSheets(paper, allSets);
              await withBusy('Rendering crisp A4 PDF…', () => exportSinglePdf(sheets, name));
              showToast(`Downloaded ${name}`, 'success');
            },
          },
          iconEl('download', 15),
          t('exportPdf')
        ),
        h(
          'button',
          {
            type: 'button',
            id: 'preview-print-btn',
            class: 'btn btn-block',
            onClick: () => {
              const { sheets } = buildCurrentSheets(paper, allSets);
              printSheetsVector(sheets);
            },
          },
          iconEl('print', 15),
          t('printVector')
        )
      )
    );

    stageEl = h('div', { class: 'preview-stage', id: 'preview-stage' });
    root.append(h('div', { class: 'preview-layout' }, controls, stageEl));

    // Measure after layout
    requestAnimationFrame(() => refreshStage());
  }

  return {
    mount(container) {
      root = container;
      render();
    },
    rerender: render,
  };
}

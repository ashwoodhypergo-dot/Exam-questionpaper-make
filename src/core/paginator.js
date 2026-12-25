import { renderMathHtml, escapeHtml } from './mathRender.js';
import { QUESTION_TYPES } from './schema.js';

export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1123;

const LETTERS = ['A', 'B', 'C', 'D'];

function createMeasureHost() {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none;z-index:-1;';
  document.body.appendChild(host);
  return host;
}

function createSheetElement(paper, { code = '', docLabel = '' } = {}) {
  const marginPx = Math.round((Number(paper.meta.pageMarginMm) || 10) * 3.78);
  const sheet = document.createElement('article');
  sheet.className = 'a4-sheet';
  sheet.style.width = `${A4_WIDTH_PX}px`;
  sheet.style.height = `${A4_HEIGHT_PX}px`;
  sheet.style.padding = `${marginPx}px ${marginPx}px ${marginPx + 22}px`;
  sheet.style.fontSize = `${Number(paper.meta.fontSize) || 11}px`;

  if (paper.meta.showWatermark && paper.meta.watermarkText?.trim()) {
    const wm = document.createElement('div');
    wm.className = 'a4-watermark';
    wm.textContent = paper.meta.watermarkText.trim();
    sheet.appendChild(wm);
  }

  const body = document.createElement('div');
  body.className = 'a4-content';
  sheet.appendChild(body);

  const footer = document.createElement('footer');
  footer.className = 'a4-footer';
  footer.style.left = `${marginPx}px`;
  footer.style.right = `${marginPx}px`;
  const leftMeta = [paper.meta.institute, docLabel].filter(Boolean).join(' · ');
  footer.innerHTML = `
    <span class="a4-foot-left">${escapeHtml(leftMeta)}</span>
    <span class="a4-foot-mid">${code && paper.meta.includePaperCodeHeader ? `PAPER CODE: <strong>${escapeHtml(code)}</strong>` : ''}</span>
    <span class="a4-foot-right"></span>
  `;
  sheet.appendChild(footer);

  return { sheet, body, footer, marginPx };
}

function stampPageNumbers(sheets, showPageNumbers) {
  const total = sheets.length;
  sheets.forEach((s, i) => {
    const right = s.querySelector('.a4-foot-right');
    if (right) {
      right.textContent = showPageNumbers ? `Page ${i + 1} of ${total}` : '';
    }
  });
}

function buildHeaderNode(paper, setVariant) {
  const m = paper.meta;
  const header = document.createElement('header');
  header.className = `p-header p-header--${m.headerStyle || 'classic'}`;

  const logoHtml = m.logoDataUrl
    ? `<img class="p-logo" src="${m.logoDataUrl}" alt="Logo" />`
    : '';

  const codeBadgeHtml =
    m.includePaperCodeHeader && setVariant?.code
      ? `<div class="p-code-box"><span class="p-code-lbl">PAPER CODE</span><span class="p-code-val">${escapeHtml(setVariant.code)}</span></div>`
      : '';

  header.innerHTML = `
    <div class="p-header-top">
      ${logoHtml}
      <div class="p-header-titles">
        <div class="p-institute">${escapeHtml(m.institute || 'Institute Name')}</div>
        <div class="p-exam-title">${escapeHtml(m.examTitle || 'Examination Paper')}</div>
        ${m.subtitle ? `<div class="p-subtitle">${escapeHtml(m.subtitle)}</div>` : ''}
      </div>
      ${codeBadgeHtml}
    </div>
    <div class="p-meta-strip">
      <span><strong>Time:</strong> ${escapeHtml(m.duration || '—')}</span>
      <span><strong>Max Marks:</strong> ${setVariant.totalMarks}</span>
      <span><strong>Questions:</strong> ${setVariant.totalQuestions}</span>
      ${m.date ? `<span><strong>Date:</strong> ${escapeHtml(m.date)}</span>` : ''}
    </div>
    ${
      m.showRollBox
        ? `<div class="p-roll-row">
            <div class="p-roll-field"><span>Student Name:</span><div class="p-line"></div></div>
            <div class="p-roll-field p-roll-field--short"><span>Roll No.:</span><div class="p-line"></div></div>
          </div>`
        : ''
    }
    ${
      Array.isArray(m.instructions) && m.instructions.filter((x) => x.trim()).length
        ? `<div class="p-instructions">
            <div class="p-inst-title">General Instructions:</div>
            <ol>${m.instructions
              .filter((x) => x.trim())
              .map((line) => `<li>${escapeHtml(line)}</li>`)
              .join('')}</ol>
          </div>`
        : ''
    }
  `;
  return header;
}

function resolveOptionLayout(q, preference) {
  if (preference && preference !== 'auto') return preference;
  const maxLen = Math.max(0, ...q.options.map((o) => String(o || '').replace(/\$\$?|\*+/g, '').length));
  if (maxLen <= 14) return 'row';
  if (maxLen <= 38) return 'grid';
  return 'stack';
}

function buildSectionBannerNode(sec) {
  const el = document.createElement('div');
  el.className = 'p-section-banner';
  el.innerHTML = `
    <span class="p-sec-name">${escapeHtml(sec.name)}</span>
    <span class="p-sec-meta">${sec.subtitle ? `${escapeHtml(sec.subtitle)} · ` : ''}${sec.totalMarks} Marks</span>
  `;
  return el;
}

function buildTypeHeadingNode(group) {
  const el = document.createElement('div');
  el.className = 'p-type-heading';
  const markStr =
    group.type === 'short'
      ? `[${group.marks} M]`
      : `[+${group.marks} / −${group.negative}]`;
  el.innerHTML = `
    <div class="p-type-row">
      <span class="p-type-title">${escapeHtml(group.heading)}</span>
      <span class="p-type-marks">${escapeHtml(markStr)}</span>
    </div>
    ${group.description ? `<div class="p-type-desc">${escapeHtml(group.description)}</div>` : ''}
  `;
  return el;
}

function buildQuestionNode(q, paperMeta) {
  const el = document.createElement('div');
  el.className = 'p-question';

  const marksBadge = paperMeta.showMarksTag
    ? `<span class="p-q-marks">${q.marks > 0 ? `+${q.marks}${q.negative > 0 ? `/−${q.negative}` : ''}` : ''}</span>`
    : '';

  let bodyHtml = `<div class="p-q-head"><span class="p-q-num">${q.displayNum}.</span><div class="p-q-stem">${renderMathHtml(q.text)}${marksBadge}</div></div>`;

  if (q.imageDataUrl) {
    bodyHtml += `<div class="p-q-img-wrap"><img src="${q.imageDataUrl}" alt="Diagram for Q${q.displayNum}" /></div>`;
  }

  if ((q.type === 'mcq' || q.type === 'multiple' || q.type === 'assertion') && q.options?.length) {
    const layout = q.type === 'assertion' ? 'stack' : resolveOptionLayout(q, paperMeta.optionLayout);
    bodyHtml += `<div class="p-options p-options--${layout}">${q.options
      .map(
        (opt, idx) =>
          `<div class="p-opt"><span class="p-opt-lbl">(${LETTERS[idx]})</span><span class="p-opt-val">${renderMathHtml(opt)}</span></div>`
      )
      .join('')}</div>`;
  } else if (q.type === 'numerical') {
    bodyHtml += `<div class="p-num-box"><span>Ans:</span><div class="p-num-slot"></div></div>`;
  } else if (q.type === 'truefalse') {
    bodyHtml += `<div class="p-tf-row"><span>( &nbsp;&nbsp; ) True</span><span>( &nbsp;&nbsp; ) False</span></div>`;
  } else if (q.type === 'short') {
    const lines = Math.max(1, Math.min(8, Number(q.linesCount) || paperMeta.answerLinesDefault || 3));
    bodyHtml += `<div class="p-ans-lines">${Array.from({ length: lines }, () => '<div class="p-ans-line"></div>').join('')}</div>`;
  }

  el.innerHTML = bodyHtml;
  return el;
}

/**
 * Paginate the Question Paper onto exact A4 DOM sheets with 1-col or 2-col flow
 * so NO question is ever split across columns or pages.
 */
export function buildPaperPages(paper, setVariant) {
  const host = createMeasureHost();
  const sheets = [];
  const isTwoCol = Number(paper.meta.columns) === 2;

  const makePage = (withHeader = false) => {
    const pageObj = createSheetElement(paper, { code: setVariant.code, docLabel: paper.meta.examTitle });
    host.appendChild(pageObj.sheet);
    sheets.push(pageObj.sheet);

    const usableHeight = A4_HEIGHT_PX - pageObj.marginPx - (pageObj.marginPx + 24);
    let headerHeight = 0;
    if (withHeader) {
      const hdr = buildHeaderNode(paper, setVariant);
      pageObj.body.appendChild(hdr);
      headerHeight = hdr.offsetHeight + 10;
    }

    const colWrap = document.createElement('div');
    colWrap.className = isTwoCol ? 'p-flow p-flow--2col' : 'p-flow p-flow--1col';
    colWrap.style.height = `${Math.max(120, usableHeight - headerHeight)}px`;

    const cols = [];
    const colCount = isTwoCol ? 2 : 1;
    for (let c = 0; c < colCount; c += 1) {
      const col = document.createElement('div');
      col.className = 'p-col';
      colWrap.appendChild(col);
      cols.push(col);
    }
    pageObj.body.appendChild(colWrap);

    return {
      colMaxH: Math.max(120, usableHeight - headerHeight),
      cols,
      colIdx: 0,
      curCol() {
        return this.cols[this.colIdx];
      },
    };
  };

  let cur = makePage(true);

  const advanceColOrPage = () => {
    if (cur.colIdx + 1 < cur.cols.length) {
      cur.colIdx += 1;
    } else {
      cur = makePage(false);
    }
  };

  const fitsInCurrent = (nodes) => {
    const col = cur.curCol();
    const startH = col.scrollHeight;
    nodes.forEach((n) => col.appendChild(n));
    const ok = col.scrollHeight <= cur.colMaxH;
    if (!ok) {
      nodes.forEach((n) => n.remove());
    }
    return { ok, wasEmpty: startH === 0 };
  };

  const appendBlock = (nodes) => {
    const attempt = fitsInCurrent(nodes);
    if (attempt.ok) return;
    if (attempt.wasEmpty) {
      // Single oversized item: keep it on current column anyway to avoid infinite loop
      nodes.forEach((n) => cur.curCol().appendChild(n));
      return;
    }
    advanceColOrPage();
    const retry = fitsInCurrent(nodes);
    if (!retry.ok) {
      nodes.forEach((n) => cur.curCol().appendChild(n));
    }
  };

  for (const sec of setVariant.sections) {
    let pendingBanner = buildSectionBannerNode(sec);

    for (const group of sec.groups) {
      let pendingHeading = buildTypeHeadingNode(group);

      group.questions.forEach((q, qIdx) => {
        const qNode = buildQuestionNode(q, paper.meta);
        if (qIdx === 0) {
          // Keep section banner & type heading glued to the first question (no orphan headings!)
          const bundle = [];
          if (pendingBanner) {
            bundle.push(pendingBanner);
            pendingBanner = null;
          }
          if (pendingHeading) {
            bundle.push(pendingHeading);
            pendingHeading = null;
          }
          bundle.push(qNode);
          appendBlock(bundle);
        } else {
          appendBlock([qNode]);
        }
      });
    }
  }

  stampPageNumbers(sheets, paper.meta.showPageNumbers);
  sheets.forEach((s) => s.remove());
  host.remove();
  return sheets;
}

/**
 * Single Paper Code Answer Key A4 page(s).
 */
export function buildSingleAnswerKeyPages(paper, setVariant) {
  const host = createMeasureHost();
  const sheets = [];
  const makePage = (isFirst) => {
    const obj = createSheetElement(paper, { code: setVariant.code, docLabel: 'Answer Key' });
    host.appendChild(obj.sheet);
    sheets.push(obj.sheet);
    const maxH = A4_HEIGHT_PX - obj.marginPx - (obj.marginPx + 24);
    if (isFirst) {
      const hdr = document.createElement('div');
      hdr.className = 'ak-header';
      hdr.innerHTML = `
        <div>
          <div class="ak-inst">${escapeHtml(paper.meta.institute)}</div>
          <div class="ak-title">${escapeHtml(paper.meta.examTitle)} — ANSWER KEY</div>
          <div class="ak-sub">Total Questions: ${setVariant.totalQuestions} · Max Marks: ${setVariant.totalMarks}</div>
        </div>
        <div class="p-code-box"><span class="p-code-lbl">PAPER CODE</span><span class="p-code-val">${escapeHtml(setVariant.code)}</span></div>
      `;
      obj.body.appendChild(hdr);
    }
    const grid = document.createElement('div');
    grid.className = 'ak-grid';
    obj.body.appendChild(grid);
    return { body: obj.body, grid, maxH };
  };

  let cur = makePage(true);
  for (const q of setVariant.questions) {
    const typeLabel = QUESTION_TYPES[q.type]?.shortLabel || q.type;
    const cell = document.createElement('div');
    cell.className = 'ak-cell';
    cell.innerHTML = `
      <span class="ak-qnum">Q${q.displayNum}</span>
      <span class="ak-ans">${escapeHtml(q.answerDisplay)}</span>
      <span class="ak-meta">${escapeHtml(q.sectionName.slice(0, 6))} · ${escapeHtml(typeLabel)}</span>
    `;
    cur.grid.appendChild(cell);
    if (cur.body.scrollHeight > cur.maxH) {
      cell.remove();
      cur = makePage(false);
      cur.grid.appendChild(cell);
    }
  }

  stampPageNumbers(sheets, true);
  sheets.forEach((s) => s.remove());
  host.remove();
  return sheets;
}

/**
 * Combined Multi-Set Answer Key PDF:
 * Side-by-side matrix comparing all paper codes (Q.No | PC-A | PC-B | PC-C | PC-D ...),
 * paginated neatly across A4 pages.
 */
export function buildCombinedAnswerKeyPages(paper, allSets) {
  const host = createMeasureHost();
  const sheets = [];
  const maxQ = Math.max(0, ...allSets.map((s) => s.questions.length));
  const codes = allSets.map((s) => s.code);

  const makePage = (isFirst) => {
    const obj = createSheetElement(paper, { code: '', docLabel: `Master Answer Key (${codes.join(', ')})` });
    host.appendChild(obj.sheet);
    sheets.push(obj.sheet);
    const maxH = A4_HEIGHT_PX - obj.marginPx - (obj.marginPx + 24);

    if (isFirst) {
      const hdr = document.createElement('div');
      hdr.className = 'ak-header';
      hdr.innerHTML = `
        <div>
          <div class="ak-inst">${escapeHtml(paper.meta.institute)}</div>
          <div class="ak-title">${escapeHtml(paper.meta.examTitle)} — MASTER ANSWER KEY</div>
          <div class="ak-sub">All ${allSets.length} Paper Codes: ${escapeHtml(codes.join(', '))} · ${maxQ} Questions</div>
        </div>
        <div class="ak-pill-count">${allSets.length} SETS</div>
      `;
      obj.body.appendChild(hdr);
    }

    const table = document.createElement('table');
    table.className = 'ak-matrix';
    table.innerHTML = `
      <thead>
        <tr>
          <th class="ak-col-q">Q.No</th>
          ${codes.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}
        </tr>
      </thead>
      <tbody></tbody>
    `;
    obj.body.appendChild(table);
    return { body: obj.body, tbody: table.querySelector('tbody'), maxH };
  };

  let cur = makePage(true);
  for (let i = 0; i < maxQ; i += 1) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="ak-col-q">${i + 1}</td>
      ${allSets
        .map((s) => {
          const q = s.questions[i];
          return `<td>${q ? escapeHtml(q.answerDisplay) : '—'}</td>`;
        })
        .join('')}
    `;
    cur.tbody.appendChild(tr);
    if (cur.body.scrollHeight > cur.maxH) {
      tr.remove();
      cur = makePage(false);
      cur.tbody.appendChild(tr);
    }
  }

  stampPageNumbers(sheets, true);
  sheets.forEach((s) => s.remove());
  host.remove();
  return sheets;
}

/**
 * Detailed Solutions PDF matching a specific set's shuffled order and remapped answer keys.
 */
export function buildSolutionPages(paper, setVariant) {
  const host = createMeasureHost();
  const sheets = [];

  const makePage = (isFirst) => {
    const obj = createSheetElement(paper, { code: setVariant.code, docLabel: 'Solutions & Explanations' });
    host.appendChild(obj.sheet);
    sheets.push(obj.sheet);
    const maxH = A4_HEIGHT_PX - obj.marginPx - (obj.marginPx + 24);
    if (isFirst) {
      const hdr = document.createElement('div');
      hdr.className = 'ak-header';
      hdr.innerHTML = `
        <div>
          <div class="ak-inst">${escapeHtml(paper.meta.institute)}</div>
          <div class="ak-title">${escapeHtml(paper.meta.examTitle)} — SOLUTIONS</div>
          <div class="ak-sub">Matches shuffled order & options for Paper Code ${escapeHtml(setVariant.code)}</div>
        </div>
        <div class="p-code-box"><span class="p-code-lbl">PAPER CODE</span><span class="p-code-val">${escapeHtml(setVariant.code)}</span></div>
      `;
      obj.body.appendChild(hdr);
    }
    const list = document.createElement('div');
    list.className = 'sol-list';
    obj.body.appendChild(list);
    return { body: obj.body, list, maxH };
  };

  let cur = makePage(true);
  for (const q of setVariant.questions) {
    const card = document.createElement('div');
    card.className = 'sol-item';
    card.innerHTML = `
      <div class="sol-head">
        <strong>Q${q.displayNum}.</strong>
        <span class="sol-sec">${escapeHtml(q.sectionName)}</span>
        <span class="sol-ans-pill">Ans: ${escapeHtml(q.answerDisplay)}</span>
      </div>
      <div class="sol-body">${q.solution ? renderMathHtml(q.solution) : '<em>No explanation provided.</em>'}</div>
    `;
    cur.list.appendChild(card);
    if (cur.body.scrollHeight > cur.maxH) {
      card.remove();
      cur = makePage(false);
      cur.list.appendChild(card);
    }
  }

  stampPageNumbers(sheets, true);
  sheets.forEach((s) => s.remove());
  host.remove();
  return sheets;
}

/**
 * Printable OMR Response Sheet synced with question count, types, and Paper Codes.
 */
export function buildOmrPages(paper, allSets, activeCode = '') {
  const host = createMeasureHost();
  const sheets = [];
  const questions = (allSets[0]?.questions || []).length ? allSets[0].questions : [];
  const codes = allSets.map((s) => s.code);

  const obj = createSheetElement(paper, { code: activeCode, docLabel: 'OMR Answer Sheet' });
  host.appendChild(obj.sheet);
  sheets.push(obj.sheet);

  obj.body.innerHTML = `
    <div class="omr-head">
      <div>
        <div class="ak-inst">${escapeHtml(paper.meta.institute)}</div>
        <div class="ak-title">${escapeHtml(paper.meta.examTitle)} — OMR SHEET</div>
        <div class="ak-sub">Darken bubbles completely using BLUE / BLACK ballpoint pen only.</div>
      </div>
      <div class="omr-code-wrap">
        <div class="omr-box-lbl">PAPER CODE</div>
        <div class="omr-code-bubbles">
          ${codes
            .slice(0, 8)
            .map(
              (c) =>
                `<div class="omr-code-item"><span class="omr-bubble ${activeCode === c ? 'is-filled' : ''}"></span><span>${escapeHtml(c)}</span></div>`
            )
            .join('')}
        </div>
      </div>
    </div>
    <div class="omr-info-grid">
      <div class="omr-info-cell"><div class="omr-box-lbl">CANDIDATE NAME (CAPITAL LETTERS)</div><div class="omr-blank-space"></div></div>
      <div class="omr-info-cell omr-info-cell--roll">
        <div class="omr-box-lbl">ROLL NUMBER</div>
        <div class="omr-roll-boxes">${Array.from({ length: 8 }, () => '<span class="omr-digit-box"></span>').join('')}</div>
      </div>
    </div>
    <div class="omr-grid">
      ${questions
        .map((q) => {
          if (q.type === 'numerical') {
            return `<div class="omr-row"><span class="omr-qno">${String(q.displayNum).padStart(2, '0')}</span><span class="omr-num-blank"></span></div>`;
          }
          if (q.type === 'truefalse') {
            return `<div class="omr-row"><span class="omr-qno">${String(q.displayNum).padStart(2, '0')}</span><div class="omr-bubbles"><span class="omr-bubble">T</span><span class="omr-bubble">F</span></div></div>`;
          }
          if (q.type === 'short') {
            return `<div class="omr-row"><span class="omr-qno">${String(q.displayNum).padStart(2, '0')}</span><span class="omr-short-lbl">Written</span></div>`;
          }
          return `<div class="omr-row"><span class="omr-qno">${String(q.displayNum).padStart(2, '0')}</span><div class="omr-bubbles">${LETTERS.map((L) => `<span class="omr-bubble">${L}</span>`).join('')}</div></div>`;
        })
        .join('')}
    </div>
    <div class="omr-sign-row">
      <div class="omr-sign-box">Candidate Signature</div>
      <div class="omr-sign-box">Invigilator Signature</div>
    </div>
  `;

  stampPageNumbers(sheets, false);
  sheets.forEach((s) => s.remove());
  host.remove();
  return sheets;
}

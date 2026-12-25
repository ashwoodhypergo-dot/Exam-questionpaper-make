import katex from 'katex';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Safely renders rich question text supporting:
 * - Display math: $$...$$
 * - Inline math: $...$
 * - Simple bold: **text**
 * - Line breaks: \n -> <br>
 */
export function renderMathHtml(input) {
  const raw = String(input ?? '');
  if (!raw) return '';

  // Tokenize $$...$$ first, then $...$
  const tokens = [];
  let i = 0;
  let buf = '';

  const flushText = () => {
    if (!buf) return;
    let safe = escapeHtml(buf);
    safe = safe.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    safe = safe.replace(/\r?\n/g, '<br>');
    tokens.push(safe);
    buf = '';
  };

  while (i < raw.length) {
    if (raw[i] === '$' && raw[i + 1] === '$') {
      const end = raw.indexOf('$$', i + 2);
      if (end > i + 2) {
        flushText();
        const tex = raw.slice(i + 2, end).trim();
        try {
          tokens.push(katex.renderToString(tex, { displayMode: true, throwOnError: false, strict: false }));
        } catch {
          tokens.push(`<code>$$${escapeHtml(tex)}$$</code>`);
        }
        i = end + 2;
        continue;
      }
    }
    if (raw[i] === '$' && raw[i - 1] !== '\\') {
      const end = raw.indexOf('$', i + 1);
      if (end > i + 1 && !raw.slice(i + 1, end).includes('\n\n')) {
        flushText();
        const tex = raw.slice(i + 1, end).trim();
        try {
          tokens.push(katex.renderToString(tex, { displayMode: false, throwOnError: false, strict: false }));
        } catch {
          tokens.push(`<code>$${escapeHtml(tex)}$</code>`);
        }
        i = end + 1;
        continue;
      }
    }
    buf += raw[i];
    i += 1;
  }
  flushText();
  return tokens.join('');
}

// 100% offline bundled fonts (Latin + Devanagari Hindi + Mono + KaTeX math fonts)
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-800.css';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-600.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import 'katex/dist/katex.min.css';

import './styles/tokens.css';
import './styles/app.css';
import './styles/paper.css';

import { t, getLang, setLang } from './i18n.js';
import { loadSavedPaper, savePaperDraft } from './core/storage.js';
import { createDefaultPaper } from './core/schema.js';
import { h, iconEl, showToast } from './core/ui.js';
import { createBuilderView } from './views/builderView.js';
import { createPreviewView } from './views/previewView.js';
import { createSetsExportView } from './views/setsExportView.js';

let paper = loadSavedPaper();
let activeTab = 'builder'; // 'builder' | 'preview' | 'sets'
let swReady = false;
let saveTimer = null;

function commitPaper(toastMsg) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    savePaperDraft(paper);
  }, 180);
  if (toastMsg) showToast(toastMsg, 'success', 2000);
}

const views = {
  builder: createBuilderView({ getPaper: () => paper, commitPaper }),
  preview: createPreviewView({ getPaper: () => paper, commitPaper }),
  sets: createSetsExportView({ getPaper: () => paper, commitPaper }),
};

const TABS = [
  { id: 'builder', icon: 'edit', labelKey: 'tabBuilder' },
  { id: 'preview', icon: 'eye', labelKey: 'tabPreview' },
  { id: 'sets', icon: 'layers', labelKey: 'tabSets' },
];

function buildTabStrip(idSuffix = '') {
  return h(
    'nav',
    { class: 'mode-tabs', 'aria-label': 'Workspace views' },
    TABS.map((tb) =>
      h(
        'button',
        {
          type: 'button',
          id: `tab-${tb.id}${idSuffix}`,
          class: `mode-tab ${activeTab === tb.id ? 'is-active' : ''}`,
          onClick: () => {
            if (activeTab === tb.id) return;
            activeTab = tb.id;
            renderApp();
          },
        },
        iconEl(tb.icon, 14),
        t(tb.labelKey)
      )
    )
  );
}

function getBadgeMeta() {
  if (!navigator.onLine) return { cls: 'status-badge is-offline', icon: 'wifiOff', text: t('offlineMode') };
  return { cls: 'status-badge', icon: 'shield', text: swReady ? t('offlineReady') : t('offlineLocal') };
}

function renderApp() {
  const app = document.getElementById('app');
  if (!app) return;
  app.innerHTML = '';

  const badge = getBadgeMeta();

  const header = h(
    'header',
    { class: 'app-header' },
    h(
      'div',
      { class: 'brand' },
      h('img', { src: './icon.svg', alt: 'PaperCraft', class: 'brand-mark' }),
      h(
        'div',
        {},
        h('div', { class: 'brand-name' }, 'PaperCraft'),
        h('div', { class: 'brand-sub' }, t('brandSub'))
      )
    ),
    buildTabStrip(''),
    h(
      'div',
      { class: 'header-right' },
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-ghost btn-sm',
          title: t('resetSample'),
          onClick: () => {
            if (!confirm('Reset to the default sample JEE/Hindi question paper?')) return;
            paper = createDefaultPaper();
            commitPaper('Sample paper restored');
            renderApp();
          },
        },
        iconEl('rotate', 13)
      ),
      h('div', { class: badge.cls, id: 'offline-badge' }, iconEl(badge.icon, 13), h('span', { class: 'status-badge-text' }, badge.text)),
      h(
        'div',
        { class: 'lang-toggle', role: 'group', 'aria-label': 'Language' },
        h('button', { type: 'button', id: 'lang-en', class: `lang-btn ${getLang() === 'en' ? 'is-active' : ''}`, onClick: () => { setLang('en'); renderApp(); } }, 'EN'),
        h('button', { type: 'button', id: 'lang-hi', class: `lang-btn ${getLang() === 'hi' ? 'is-active' : ''}`, onClick: () => { setLang('hi'); renderApp(); } }, 'हिं')
      )
    )
  );

  const mobileBar = h('div', { class: 'mobile-tab-bar' }, buildTabStrip('-m'));
  const main = h('main', { class: 'main-wrap', id: 'view-mount' });
  app.append(h('div', { class: 'app-shell' }, header, mobileBar, main));

  views[activeTab].mount(main);
}

function updateBadge() {
  const el = document.getElementById('offline-badge');
  if (!el) return;
  const meta = getBadgeMeta();
  el.className = meta.cls;
  el.innerHTML = '';
  el.append(iconEl(meta.icon, 13), h('span', { class: 'status-badge-text' }, meta.text));
}

window.addEventListener('online', updateBadge);
window.addEventListener('offline', updateBadge);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        if (reg.active || navigator.serviceWorker.controller) {
          swReady = true;
          updateBadge();
        }
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          nw?.addEventListener('statechange', () => {
            if (nw.state === 'activated') {
              swReady = true;
              updateBadge();
            }
          });
        });
      })
      .catch((err) => console.warn('SW skipped:', err));
  });
}

document.documentElement.lang = getLang();
renderApp();

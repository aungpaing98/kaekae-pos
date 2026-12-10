import { serverMessages, text } from './my.js';

// English is written directly in the pages and scripts, and is the key into my.js.
// test/i18n.test.js fails if any phrase has no Burmese version.
export const lang = globalThis.document?.documentElement.lang === 'my' ? 'my' : 'en';

const fill = (template, vars) => template.replace(/\{(\w+)\}/g, (match, key) => (key in vars ? vars[key] : match));

export function t(english, vars = {}, to = lang) {
  return fill(to === 'my' ? (text[english] ?? english) : english, vars);
}

// Error messages arrive from the server in English with the details already filled in,
// so they are matched against the templates in my.js to get those details back out.
const templates = Object.entries(serverMessages).map(([english, burmese]) => {
  const names = [];
  const pattern = english
    .split(/(\{\w+\})/)
    .map((part) => {
      const name = /^\{(\w+)\}$/.exec(part)?.[1];
      if (!name) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      names.push(name);
      return '(.+)';
    })
    .join('');
  return { pattern: new RegExp(`^${pattern}$`), names, burmese };
});

export function tServer(message, to = lang) {
  if (to !== 'my') return message;
  for (const { pattern, names, burmese } of templates) {
    const match = pattern.exec(message);
    if (!match) continue;
    const vars = Object.fromEntries(names.map((name, i) => [name, match[i + 1]]));
    if (vars.field) vars.field = t(vars.field, {}, to);
    if (vars.list) vars.list = vars.list.split('; ').map((item) => tServer(item, to)).join('၊ ');
    return fill(burmese, vars);
  }
  return message;
}

// Translates the words written in the page itself. Runs once, before any data is shown,
// so names typed by the shop are never touched.
function translatePage() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const english = node.data.trim().replace(/\s+/g, ' ');
    if (text[english]) node.data = node.data.replace(node.data.trim(), text[english]);
  }
  for (const el of document.querySelectorAll('[placeholder], [title], [aria-label]')) {
    for (const name of ['placeholder', 'title', 'aria-label']) {
      const value = el.getAttribute(name);
      if (text[value]) el.setAttribute(name, text[value]);
    }
  }
  const [page, ...shop] = document.title.split(' · ');
  document.title = [t(page), ...shop].join(' · ');
}

function setUpSwitch() {
  for (const button of document.querySelectorAll('.lang [data-lang]')) {
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    button.addEventListener('click', () => {
      if (button.dataset.lang === lang) return;
      try {
        localStorage.setItem('pos_lang', button.dataset.lang);
      } catch {}
      location.reload();
    });
  }
}

if (globalThis.document) {
  if (lang === 'my') translatePage();
  setUpSwitch();
  document.documentElement.classList.add('ready');
}

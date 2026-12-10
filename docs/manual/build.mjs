// Builds the two user manuals: node docs/manual/build.mjs
// Starts the app on a throwaway database with made-up data, photographs the real screens, then prints PDFs.
// Needs Microsoft Edge. The words are in content.mjs, the look is in manual.css.
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { text } from '../../public/js/my.js';
import { createApp } from '../../src/app.js';
import { createUser, ensureOwner } from '../../src/auth.js';
import { shop } from '../../src/config.js';
import { openDb } from '../../src/db.js';
import { createProduct, listProducts } from '../../src/products.js';
import { addPayment, checkout } from '../../src/sales.js';
import { SITE, sections, ui } from './content.mjs';

const here = import.meta.dirname;
const EDGE = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const work = process.argv[2] ?? mkdtempSync(path.join(os.tmpdir(), 'pos-manual-'));
mkdirSync(path.join(work, 'img'), { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Demo shop: invented products, customers and staff ----

const PASSWORD = 'demo-only-1';
const db = await openDb(`file:${path.join(work, `demo-${Date.now()}.db`).replaceAll('\\', '/')}`);
await ensureOwner(db, { username: 'owner', password: PASSWORD });
const susu = await createUser(db, { displayName: 'Su Su', username: 'susu', password: PASSWORD, role: 'cashier' });
await createUser(db, { displayName: 'Min Min', username: 'minmin', password: PASSWORD, role: 'cashier' });
const goods = [
  ['BEEF100', 'Dried Beef 100g', 6500, 42],
  ['BEEF250', 'Dried Beef 250g', 15000, 24],
  ['FISH200', 'Dried Fish 200g', 8000, 0],
  ['MUT150', 'Dried Mutton 150g', 9500, 18],
  ['PORK100', 'Dried Pork 100g', 5500, 31],
  ['CHK100', 'Chicken Floss 100g', 7000, 5],
  ['SPB100', 'Spicy Dried Beef 100g', 7000, 36],
  ['SPP250', 'Spicy Pork 250g', 12500, 12],
  ['MM01', 'အမဲသားခြောက်ကြော်', 8000, 27],
  ['MM02', 'ငါးခြောက်ကြော်', 6000, 20],
];
const id = {};
for (const [sku, name, price, stock] of goods) id[sku] = (await createProduct(db, { sku, name, price, stock })).id;
const ago = (days, hour) => {
  const d = new Date(Date.now() - days * 864e5);
  d.setUTCHours(hour - 6, 12, 0, 0);
  return d;
};
const isoDay = (d) => d.toISOString().slice(0, 10);
const sell = (days, hour, items, customerName, paid) =>
  checkout(db, { items: items.map(([sku, qty]) => ({ productId: id[sku], qty })), customerName, paid }, susu.id, ago(days, hour));
await sell(6, 10, [['BEEF250', 2], ['PORK100', 1]], 'Daw Mya', 20000);
await sell(5, 14, [['SPB100', 2]]);
await sell(4, 11, [['MUT150', 1], ['MM01', 2]], 'ကိုအောင်', 10000);
await sell(3, 15, [['BEEF100', 3]]);
const main = await sell(2, 10, [['BEEF250', 1], ['MM01', 2], ['SPB100', 1]], 'Ma Hla', 20000);
await sell(1, 13, [['CHK100', 1], ['PORK100', 2]]);
await sell(1, 16, [['SPP250', 4], ['BEEF100', 1]], 'Daw Mya', 30000);
await addPayment(db, main.id, { amount: 5000, date: isoDay(ago(1, 12)) }, susu.id);
const onShelf = await listProducts(db);

const server = createApp(db).listen(0);
await new Promise((r) => server.once('listening', r));
const base = `http://localhost:${server.address().port}`;

// ---- Edge, driven over its debugging protocol ----

const profile = path.join(work, `edge-${Date.now()}`);
const edge = spawn(
  EDGE,
  ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
  { stdio: 'ignore' },
);
const portFile = path.join(profile, 'DevToolsActivePort');
while (!existsSync(portFile) || !readFileSync(portFile, 'utf8').includes('\n')) await wait(100);
const port = readFileSync(portFile, 'utf8').split('\n')[0];

async function openPage() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let n = 0;
  let onLoad = () => {};
  const pending = new Map();
  ws.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Page.loadEventFired') onLoad();
    if (!m.id) return;
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) reject(new Error(m.error.message));
    else resolve(m.result);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      pending.set(++n, { resolve, reject });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const run = async (code) => {
    const r = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const goto = async (url) => {
    const loaded = new Promise((r) => (onLoad = r));
    await send('Page.navigate', { url });
    await loaded;
    await run('await document.fonts.ready');
  };
  await send('Page.enable');
  return { send, run, goto };
}

// ---- Screenshots. marks: [selector, number shown on the picture = step number in content.mjs] ----

const cart = (extra = {}) => {
  const order = { cart: [[onShelf[1].id, 2], [id.MM01, 1]], customer: '', paid: null, ...extra };
  return `sessionStorage.setItem('pos_order', ${JSON.stringify(JSON.stringify(order))});`;
};
const list = `/sales.html?from=${isoDay(ago(7, 10))}&to=${isoDay(new Date())}`;
const tx = `/transaction.html?id=${main.id}`;
const credit = cart({ customer: 'Daw Mya', paid: '10000' });
const click = (selector) => `document.querySelector('${selector}').click();`;
const fill = (form, values) =>
  Object.entries(values).map(([k, v]) => `document.querySelector('${form}').elements.${k}.value = '${v}';`).join('');
const newProduct = fill('#product-form', { sku: 'DUCK200', name: 'Dried Duck 200g', price: 9000, stock: 30 });
const newStaff = fill('#user-form', { displayName: 'Aye Aye', username: 'ayeaye', password: 'example-pass' });
const from = (first, selectors) => selectors.map((selector, i) => [selector, first + i]);
const productFields = ['[name=sku]', '[name=name]', '[name=price]', '[name=stock]', '#submit'];
const staffFields = ['[name=displayName]', '[name=username]', '[name=password]', '[name=role]', '#user-form [type=submit]'];
const row = '#rows tr:nth-child(1)';
const editFirst = `${click(`${row} [data-action=edit]`)} await new Promise((r) => setTimeout(r, 700)); scrollTo(0, 0);`;

const loginMarks = from(2, ['.lang', '[name=username]', '[name=password]', '[type=submit]']);
const homeMarks = from(1, ['nav a:nth-child(1)', 'nav a:nth-child(2)', 'nav a:nth-child(3)', 'nav a:nth-child(4)', '.lang', '#logout']);
const creditMarks = from(2, ['#customer', '#paid', '#credit-line', '#checkout']);
const paymentMarks = from(2, ['[name=amount]', '[name=date]', '#payment-form .btn']);
const monthMarks = from(2, ['#month', '#month-end .stat', '#export-credit', '#credit-rows tr:first-child']);
const editMarks = from(2, ['.qty-input', '#add-product', '#draft-customer', '[data-action=save]']);
const stockMarks = from(1, [`${row} td:nth-child(4)`, `${row} [data-action=stock]`]);
const editProductMarks = from(1, [`${row} [data-action=edit]`, '[name=price]', '#submit', `${row} [data-action=toggle]`]);
const staffMarks = from(1, [`${row} [data-action=password]`, `${row} [data-action=role]`, `${row} [data-action=toggle]`]);

const shots = {
  win: {
    login: { url: '/login.html', out: true, size: [860, 470], marks: loginMarks },
    home: { url: '/', size: [1180, 560], marks: homeMarks },
    sale: { url: '/', before: cart(), size: [1180, 690], marks: from(1, ['#search', '.tile:nth-child(2)', '.qty', '#paid', '#checkout']) },
    credit: { url: '/', before: credit, size: [1180, 760], clip: '.cart', narrow: true, marks: creditMarks },
    receipt: { url: `/receipt.html?id=${main.id}`, size: [760, 640], marks: from(1, ['#new-sale', '#print', '#share', '.receipt-actions a:last-child']) },
    paper: { url: `/receipt.html?id=${main.id}`, size: [760, 900], clip: '#receipt', pad: 0, marks: [] },
    sales: { url: list, size: [1180, 640], marks: from(1, ['#from', '.quick', 'label.check', 'th[data-sort=total]', `${row} .btn`, '#export']) },
    transaction: { url: tx, size: [1000, 620], marks: [['#receipt-link', 2]] },
    payment: { url: tx, size: [1000, 1400], clip: 'main > section:last-of-type', marks: paymentMarks },
    monthend: { url: list, size: [1180, 1700], clip: '#month-end', marks: monthMarks },
    edit: { url: tx, run: click('#edit'), size: [1000, 1400], clip: 'main > section', marks: editMarks },
    void: { url: tx, size: [1000, 280], marks: [['#void', 1]] },
    addproduct: { url: '/products.html', run: newProduct, size: [1180, 440], marks: from(1, productFields) },
    stock: { url: '/products.html', size: [1180, 900], clip: '.table-wrap', clipHeight: 270, marks: stockMarks },
    editproduct: { url: '/products.html', run: editFirst, size: [1180, 520], marks: editProductMarks },
    staffform: { url: '/users.html', run: newStaff, size: [1180, 330], marks: from(1, staffFields) },
    stafflist: { url: '/users.html', size: [1180, 700], clip: '.table-wrap', marks: staffMarks },
  },
  mob: {
    login: { url: '/login.html', out: true, size: [375, 500], marks: loginMarks },
    home: { url: '/', size: [375, 600], marks: homeMarks },
    sale: { url: '/', before: cart(), size: [375, 620], marks: from(1, ['#search', '.tile:nth-child(2)', '#cart-bar']) },
    order: { url: '/', before: cart(), run: click('#cart-bar'), size: [375, 650], marks: from(4, ['.qty', '#paid', '#checkout']) },
    credit: { url: '/', before: credit, run: click('#cart-bar'), size: [375, 660], marks: creditMarks },
    receipt: { url: `/receipt.html?id=${main.id}`, size: [375, 600], marks: from(1, ['#share', '#new-sale', '#print', '.receipt-actions a:last-child']) },
    sales: { url: list, size: [375, 660], marks: from(1, ['.quick', '#toggle-filters', '#sort', row]) },
    filters: { url: list, run: click('#toggle-filters'), size: [375, 490], hideNav: true, marks: from(5, ['#from', 'label.check', '#export']) },
    transaction: { url: tx, size: [375, 600], marks: [['#receipt-link', 2]] },
    payment: { url: tx, size: [375, 1500], clip: 'main > section:last-of-type', marks: paymentMarks },
    monthend: { url: list, size: [375, 2600], clip: '#month-end', marks: monthMarks },
    edit: { url: tx, run: click('#edit'), size: [375, 1900], clip: 'main > section', tall: true, marks: editMarks },
    void: { url: tx, size: [375, 330], hideNav: true, marks: [['#void', 1]] },
    addproduct: { url: '/products.html', run: `${click('#open-form')} ${newProduct}`, size: [375, 600], marks: from(1, ['#open-form', ...productFields]) },
    stock: { url: '/products.html', size: [375, 540], marks: stockMarks },
    editproduct: { url: '/products.html', run: editFirst, size: [375, 710], hideNav: true, marks: editProductMarks },
    staffform: { url: '/users.html', run: `${click('#open-form')} ${newStaff}`, size: [375, 600], marks: from(1, ['#open-form', ...staffFields]) },
    stafflist: { url: '/users.html', size: [375, 900], clip: '.table-wrap', marks: staffMarks },
  },
};

// Added outside <body>, so the page's own layout does not shift.
const drawMarks = (marks) => `
  const layer = document.createElement('div');
  for (const [selector, n] of ${JSON.stringify(marks)}) {
    const el = document.querySelector(selector);
    const r = el?.getBoundingClientRect();
    if (!r?.width) throw new Error('not on screen: ' + selector);
    if (r.bottom > innerHeight + 2 || r.top < 0) throw new Error('outside the picture: ' + selector + ' ' + r.bottom + ' of ' + innerHeight);
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;z-index:999;border:2.5px solid #0b63ce;border-radius:9px;box-sizing:border-box;left:' + (r.left - 3) + 'px;top:' + (r.top - 3) + 'px;width:' + (r.width + 6) + 'px;height:' + (r.height + 6) + 'px';
    const dot = document.createElement('div');
    dot.textContent = n;
    const left = el.matches('input:not([type=search]), select, [type=submit]') ? r.right - 13 : Math.max(3, r.left - 14); // fields have their label at the left
    dot.style.cssText = 'position:fixed;z-index:1000;width:25px;height:25px;border-radius:50%;background:#0b63ce;color:#fff;font:700 15px/25px Arial;text-align:center;box-shadow:0 0 0 2px #fff;left:' + left + 'px;top:' + Math.max(3, r.top - 14) + 'px';
    layer.append(box, dot);
  }
  document.documentElement.append(layer);`;

async function takeShots(platform, lang) {
  const phone = platform === 'mob';
  const page = await openPage();
  await page.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.print = () => {}; try { localStorage.setItem('pos_lang', '${lang}') } catch {}`,
  });
  const images = {};
  for (const [name, shot] of Object.entries(shots[platform])) {
    const [width, height] = shot.size;
    await page.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 2, mobile: phone, screenWidth: phone ? 375 : 1920, screenHeight: phone ? 812 : 1080,
    });
    await page.goto(`${base}/login.html`);
    const body = JSON.stringify({ username: 'owner', password: PASSWORD });
    const logIn = `await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '${body}' });`;
    await page.run(`sessionStorage.clear(); ${shot.out ? '' : logIn} ${shot.before ?? ''}`);
    if (!shot.out) await page.goto(base + shot.url);
    await wait(500);
    const css = `* { transition: none !important; caret-color: transparent !important; } ${shot.hideNav || shot.clip ? '@media (max-width: 700px) { .topbar nav { display: none !important; } }' : ''}`;
    await page.run(`${shot.run ?? ''} document.activeElement?.blur(); document.head.append(Object.assign(document.createElement('style'), { textContent: ${JSON.stringify(css)} }));`);
    await wait(250);
    if (shot.marks.length) {
      await page.run(drawMarks(shot.marks)).catch((err) => {
        throw new Error(`${platform}/${lang}/${name}: ${err.message}`);
      });
    }
    let clip = { x: 0, y: 0, width, height, scale: 1 };
    if (shot.clip) {
      const pad = shot.pad ?? 14;
      const r = await page.run(`const r = document.querySelector('${shot.clip}').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height };`);
      const x = Math.max(0, r.x - pad);
      const y = Math.max(0, r.y - pad);
      clip = { x, y, width: Math.min(width - x, r.width + 2 * pad), height: shot.clipHeight ?? Math.min(height - y, r.height + 2 * pad), scale: 1 };
    }
    const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip });
    const file = `img/${platform}-${lang}-${name}.png`;
    writeFileSync(path.join(work, file), Buffer.from(data, 'base64'));
    images[name] = { file, narrow: shot.narrow, tall: shot.tall };
  }
  return images;
}

// ---- Page content ----

const esc = (v) => String(v).replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);
const LANGS = ['my', 'en', 'zh'];
const screenLang = (lang) => (lang === 'my' ? 'my' : 'en'); // the app has no Chinese screens
const siteName = SITE.replace('https://', '');

function words(value, lang) {
  return esc(typeof value === 'string' ? value : value[lang])
    .replace('{site}', `<a class="url" href="${SITE}">${siteName}</a>`)
    .replace(/\[\[(.+?)\]\]/g, (_, raw) => {
      const label = raw.replaceAll('&amp;', '&');
      if (!text[label]) throw new Error(`no such label in the app: ${label}`);
      return `<b class="ui">${esc(lang === 'my' ? text[label] : label)}</b>`;
    });
}

// Drawings of windows that belong to the browser or phone, which cannot be photographed here.
function mockHtml(name, lang, images) {
  const tr = (english, vars = {}) =>
    esc((screenLang(lang) === 'my' ? text[english] : english).replace(/\{(\w+)\}/g, (_, k) => vars[k]));
  const dot = (n) => `<i class="dot">${n}</i>`;
  if (name === 'stock') {
    const [first] = onShelf;
    return `<div class="dialog"><p>${tr('{name}: {n} in stock.', { name: first.name, n: first.stock })}</p>
      <p>${tr('How many to add? Use a negative number to remove (e.g. -2 for damaged).')}</p>
      <div class="field">${dot(3)}20</div><div class="buttons"><span class="pri">${dot(4)}OK</span><span>Cancel</span></div></div>`;
  }
  if (name === 'print') {
    return `<div class="printer"><div class="paper"><img src="${images.paper.file}"></div><div class="options"><strong>Print</strong>
      <div class="opt"><span>${dot(1)}Printer / Destination</span><em>Receipt printer ▾</em></div>
      <div class="opt"><span>${dot(2)}Paper size</span><em>80mm ▾</em></div>
      <div class="opt"><span>Copies</span><em>1</em></div>
      <div class="buttons"><span class="pri">${dot(3)}Print</span><span>Cancel</span></div></div></div>`;
  }
  if (name === 'share') {
    const apps = [['V', 'Viber', '#7360f2'], ['W', 'WeChat', '#07a64f'], ['M', 'Messenger', '#0a7cff'], ['T', 'Telegram', '#2298d6']];
    const icons = apps.map(([letter, app, color]) => `<div><i style="background:${color}">${letter}</i>${app}</div>`).join('');
    return `<div class="sheet"><div class="grip"></div><div class="file">PDF&nbsp; kaekae_receipt_${esc(main.receipt_no)}.pdf</div><div class="apps">${icons}</div></div>`;
  }
  if (name === 'home') return `<div class="homeicon"><img src="icon.png"><span>${shop.name} POS</span></div>`;
  throw new Error(`no drawing called ${name}`);
}

// Returns separate elements, so a page break can fall between any two of them.
function blockHtml(block, lang, images) {
  const x = (v) => words(v, lang);
  switch (block.type) {
    case 'fig':
      return [`<figure class="b ${images[block.shot].tall ? 'tall' : ''}"><img src="${images[block.shot].file}"><figcaption>${x(block.caption)}</figcaption></figure>`];
    case 'mock':
      return [`<figure class="b mock">${mockHtml(block.name, lang, images)}<figcaption>${x(block.caption)}</figcaption></figure>`];
    case 'steps':
      return block.items.map((item, i) => `<div class="b step"><i class="dot">${(block.start ?? 1) + i}</i><p>${x(item)}</p></div>`);
    case 'tip':
    case 'warn':
      return [`<div class="b note ${block.type}"><strong>${x(ui[block.type])}</strong><p>${x(block.text)}</p></div>`];
    case 'sub':
      return [`<h3 class="b keep">${x(block.text)}</h3>`];
    case 'table': {
      const cells = (r) => r.map((cell) => `<td>${cell === '✓' ? '<b class="yes">✓</b>' : x(cell)}</td>`).join('');
      return [
        `<table class="b cols${block.head.length}"><thead><tr>${block.head.map((h) => `<th>${x(h)}</th>`).join('')}</tr></thead>
        <tbody>${block.rows.map((r) => `<tr>${cells(r)}</tr>`).join('')}</tbody></table>`,
      ];
    }
    case 'none':
      return [];
    default:
      throw new Error(`no block type ${block.type}`);
  }
}

function sectionHtml(section, n, lang, images) {
  const out = [
    `<h2 class="b keep" id="${lang}-${section.id}"><span class="num">${n}</span><span>${words(section.title, lang)}</span></h2>`,
    `<div class="b keep who ${section.owner ? 'owner' : ''}">${words(section.owner ? ui.owner : ui.everyone, lang)}</div>`,
  ];
  if (section.intro) out.push(`<p class="b keep intro">${words(section.intro, lang)}</p>`);
  const { blocks } = section;
  for (let i = 0; i < blocks.length; i++) {
    const html = blockHtml(blocks[i], lang, images);
    // A narrow picture on a wide page sits beside its steps.
    if (blocks[i].type === 'fig' && images[blocks[i].shot].narrow) {
      i += 1;
      out.push(`<div class="b beside">${html[0]}<div>${blockHtml(blocks[i], lang, images).join('')}</div></div>`);
    } else {
      out.push(...html);
    }
  }
  return out.join('\n');
}

function manualHtml(platform, images) {
  const all = sections(platform);
  const titles = LANGS.map((l) => `<div class="title" lang="${l}"><strong>${words(ui.manual, l)}</strong><span>${words(ui.edition[platform], l)}</span></div>`);
  const picks = LANGS.map((l) => `<a href="#toc-${l}" lang="${l}">${words(ui.language, l)}<small data-page="toc-${l}"></small></a>`);
  const cover = `<section class="page cover"><img class="logo" src="icon.png"><div class="shop">${shop.name} POS</div>${titles.join('')}
    <div class="pick">${picks.join('')}</div><p class="site">${siteName}<br>v0.4 · ${new Date().getFullYear()}</p></section>`;

  const parts = LANGS.map((l) => {
    const toc = all.map((x, i) => `<a class="b toc" href="#${l}-${x.id}"><span class="num">${i + 1}</span><span>${words(x.title, l)}</span><small data-page="${l}-${x.id}"></small></a>`);
    const notes = [ui.numbers, ui.demo, ui.chineseNote].map((n) => words(n, l)).filter(Boolean).map((n) => `<p>${n}</p>`);
    const flows = all.map((x, i) => `<div class="flow">${sectionHtml(x, i + 1, l, images[screenLang(l)])}</div>`);
    return `<div class="part" lang="${l}" data-foot="${words(ui.manual, l)} · ${words(ui.edition[platform], l)}">
      <div class="flow"><h1 class="b" id="toc-${l}">${words(ui.language, l)} — ${words(ui.contents, l)}</h1>${toc.join('')}<div class="b note tip">${notes.join('')}</div></div>
      ${flows.join('')}</div>`;
  });

  return `<!doctype html><html lang="my"><head><meta charset="utf-8">
    <title>${shop.name} POS – User Manual (${platform === 'win' ? 'Windows' : 'Mobile'})</title>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Myanmar:wght@400;600;700&family=Noto+Sans+SC:wght@400;700&display=block">
    <link rel="stylesheet" href="manual.css"></head>
    <body class="${platform}">${cover}${parts.join('')}</body></html>`;
}

// Runs inside the manual page: moves blocks into fixed-size pages, then fills in the page numbers.
async function layOut() {
  await Promise.all([...document.images].map((img) => img.decode()));
  await document.fonts.ready;
  const problems = [];
  let number = 1; // the cover

  // Puts the blocks into new pages and returns those pages.
  function fill(part, blocks, size) {
    const pages = Object.assign([], { problems: [], split: false });
    let body;
    const newPage = () => {
      const page = document.createElement('section');
      number += 1;
      page.className = 'page';
      page.dataset.number = number;
      page.style.setProperty('--size', size);
      page.innerHTML = `<div class="body"></div><footer><span>${part.dataset.foot}</span><span>${number}</span></footer>`;
      part.append(page);
      pages.push(page);
      body = page.firstChild;
    };
    const full = () => body.scrollHeight > body.clientHeight + 1;
    newPage();
    for (const block of blocks) {
      body.append(block);
      if (!full()) continue;
      // Take headings along, so a heading never ends a page alone.
      const moving = [block];
      while (moving[0].previousElementSibling?.matches('.keep')) moving.unshift(moving[0].previousElementSibling);
      if (moving[0].previousElementSibling) {
        newPage();
        body.append(...moving);
      }
      // A table longer than a page continues on the next one, with its heading row repeated.
      for (let table = block; table.matches('table') && full(); ) {
        pages.split = true;
        const rest = table.cloneNode(true);
        rest.tBodies[0].replaceChildren();
        while (full() && table.tBodies[0].rows.length > 1) rest.tBodies[0].prepend(table.tBodies[0].lastElementChild);
        newPage();
        body.append(rest);
        table = rest;
      }
      if (full()) pages.problems.push(`page ${number} too full: ${block.textContent.slice(0, 50)}`);
    }
    return pages;
  }

  for (const part of document.querySelectorAll('.part')) {
    for (const flow of [...part.querySelectorAll('.flow')]) {
      const blocks = [...flow.children];
      const before = number;
      let pages = fill(part, blocks, 1);
      // Slightly smaller pictures are worth it when they save a page.
      for (const size of [0.94, 0.88, 0.82, 0.76]) {
        if (pages.length === 1 || pages.split) break;
        const wanted = pages.length - 1;
        pages.forEach((page) => page.remove());
        number = before;
        pages = fill(part, blocks, size);
        if (pages.length <= wanted) break;
        if (size === 0.76) {
          pages.forEach((page) => page.remove());
          number = before;
          pages = fill(part, blocks, 1);
        }
      }
      problems.push(...pages.problems);
      flow.remove();
    }
  }
  for (const el of document.querySelectorAll('[data-page]')) {
    el.textContent = document.getElementById(el.dataset.page).closest('.page').dataset.number;
  }
  return { pages: number, problems };
}

// ---- Build ----

const PAPER = { win: [210, 297], mob: [100, 216] }; // mm, same as manual.css
cpSync(path.join(here, 'manual.css'), path.join(work, 'manual.css'));
cpSync(path.join(here, '../../public/icons/icon-512.png'), path.join(work, 'icon.png'));
try {
  for (const platform of ['win', 'mob']) {
    const images = { my: await takeShots(platform, 'my'), en: await takeShots(platform, 'en') };
    const htmlFile = path.join(work, `${platform}.html`);
    writeFileSync(htmlFile, manualHtml(platform, images));
    const page = await openPage();
    await page.goto(pathToFileURL(htmlFile).href);
    const { pages, problems } = await page.run(`return (${layOut})()`);
    const { data } = await page.send('Page.printToPDF', {
      printBackground: true,
      paperWidth: PAPER[platform][0] / 25.4,
      paperHeight: PAPER[platform][1] / 25.4,
      marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0,
      generateTaggedPDF: true,
      generateDocumentOutline: true,
    });
    const pdf = Buffer.from(data, 'base64');
    const out = `KaeKae-POS-Manual-${platform === 'win' ? 'Windows' : 'Mobile'}.pdf`;
    writeFileSync(path.join(here, out), pdf);
    const printed = (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;
    console.log(`${out}: ${pages} pages (${printed} in the PDF), ${(pdf.length / 1e6).toFixed(1)} MB`);
    for (const problem of problems) console.log(`  ! ${problem}`);
  }
} finally {
  edge.kill();
  server.close();
}
process.exit(0);

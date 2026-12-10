import { api, dateOnly, dateTime, download, esc, formatDate, initNav, money, showMessage, today } from './common.js';
import { t } from './i18n.js';

const $ = (selector) => document.querySelector(selector);
const messageEl = $('#message');
const fromEl = $('#from');
const toEl = $('#to');
const creditOnlyEl = $('#credit-only');
const showVoidedEl = $('#show-voided');
const monthEl = $('#month');

let sales = [];
let credit = { customers: [] };
// Clicking a header sorts by it; clicking again flips the direction. Kept in the URL with the filters.
const salesSort = { key: 'created_at', dir: 'desc' };
const creditSort = { key: 'credit', dir: 'desc' };

// ---- Filters, kept in the URL so coming back from a transaction keeps them ----

function monthRange(offset = 0) {
  const [year, month] = today().split('-').map(Number);
  const first = new Date(Date.UTC(year, month - 1 + offset, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  const iso = (d) => d.toISOString().slice(0, 10);
  return [iso(first), iso(last)];
}

function readUrl() {
  const params = new URLSearchParams(location.search);
  fromEl.value = params.get('from') ?? today();
  toEl.value = params.get('to') ?? fromEl.value;
  creditOnlyEl.checked = params.get('credit') === '1';
  showVoidedEl.checked = params.get('voided') === '1';
  salesSort.key = params.get('sort') ?? salesSort.key;
  salesSort.dir = params.get('dir') ?? salesSort.dir;
}

function query() {
  const params = new URLSearchParams({ from: fromEl.value, to: toEl.value, sort: salesSort.key, dir: salesSort.dir });
  if (creditOnlyEl.checked) params.set('credit', '1');
  if (showVoidedEl.checked) params.set('voided', '1');
  return params;
}

// ---- Sorting ----

function sortRows(rows, { key, dir }) {
  const sign = dir === 'asc' ? 1 : -1;
  const empty = (v) => v === null || v === undefined || v === '';
  return [...rows].sort((a, b) => {
    const x = a[key];
    const y = b[key];
    if (empty(x)) return empty(y) ? 0 : 1; // blanks always last
    if (empty(y)) return -1;
    return sign * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y)));
  });
}

function markSorted(table, { key, dir }) {
  for (const th of table.querySelectorAll('th[data-sort]')) {
    th.setAttribute('aria-sort', th.dataset.sort === key ? (dir === 'asc' ? 'ascending' : 'descending') : 'none');
  }
}

function onSort(table, state, render) {
  // Each sortable header becomes a button so it works with the keyboard too.
  for (const th of table.querySelectorAll('th[data-sort]')) {
    th.innerHTML = `<button type="button" class="sort-btn">${th.innerHTML}<span class="sort-icon" aria-hidden="true"></span></button>`;
  }
  table.querySelector('thead').addEventListener('click', (e) => {
    const th = e.target.closest('th[data-sort]');
    if (!th) return;
    const key = th.dataset.sort;
    // Numbers and dates start biggest/newest first; text starts A-Z.
    const textColumn = ['receipt_no', 'customer_name', 'cashier_name'].includes(key);
    state.dir = state.key === key ? (state.dir === 'asc' ? 'desc' : 'asc') : textColumn ? 'asc' : 'desc';
    state.key = key;
    render();
  });
}

// ---- Transactions ----

const RANGES = { today: () => [today(), today()], month: () => monthRange(0), 'last-month': () => monthRange(-1) };

// On phones the dates are folded away, so say which period is showing.
function showPeriod() {
  const [from, to] = [fromEl.value, toEl.value];
  const label = (date) => dateOnly(`${date}T12:00:00+06:30`);
  $('#period').textContent = from === to ? label(from) : `${label(from)} – ${label(to)}`;
  for (const button of document.querySelectorAll('[data-range]')) {
    const [start, end] = RANGES[button.dataset.range]();
    button.setAttribute('aria-pressed', String(start === from && end === to));
  }
}

function openFilters(open) {
  $('#filters').classList.toggle('open', open);
  $('#toggle-filters').setAttribute('aria-expanded', String(open));
}

function renderSales() {
  markSorted($('#sales-table'), salesSort);
  history.replaceState(null, '', `?${query()}`);
  $('#sort').value = `${salesSort.key} ${salesSort.dir}`;
  if ($('#sort').selectedIndex === -1) $('#sort').value = ''; // sorted by a column the phone list does not offer
  const rows = sortRows(sales, salesSort);
  $('#rows').innerHTML = rows.length
    ? rows
        .map((s) => {
          const voided = Boolean(s.voided_at);
          return `
          <tr class="${voided ? 'voided' : ''}">
            <td>${esc(s.receipt_no)}${voided ? ` <span class="badge badge-danger">${t('Cancelled')}</span>` : ''}</td>
            <td>${dateTime(s.created_at)}</td>
            <td>${s.customer_name ? esc(s.customer_name) : `<span class="muted phone-only">${t('No customer name')}</span>`}</td>
            <td>${esc(s.cashier_name ?? '')}</td>
            <td class="num">${s.item_count}</td>
            <td class="num money">${money(s.total)}</td>
            <td class="num money">${money(s.paid)}</td>
            <td data-label="${t('Credit')}" class="num money ${!voided && s.credit > 0 ? 'credit' : 'no-credit'}">${voided ? '' : s.credit > 0 ? money(s.credit) : '—'}</td>
            <td>${s.last_payment_at ? dateOnly(s.last_payment_at) : ''}</td>
            <td class="num"><a class="btn btn-sm" href="/transaction.html?id=${s.id}">${t('Open')}</a></td>
          </tr>`;
        })
        .join('')
    : `<tr><td colspan="10" class="empty">${t('No transactions in this period.')}</td></tr>`;
}

async function loadSales() {
  showMessage(messageEl, '');
  showPeriod();
  const result = await api(`/api/sales?${query()}`);
  sales = result.sales;
  $('#count').textContent = result.summary.count;
  $('#sum-total').textContent = money(result.summary.total);
  $('#sum-paid').textContent = money(result.summary.paid);
  $('#sum-credit').textContent = money(result.summary.credit);
  renderSales();
}

// ---- Credit at month end ----

function fillMonths() {
  const [thisYear, thisMonth] = today().split('-').map(Number);
  const options = [];
  for (let i = 0; i < 24; i++) {
    const d = new Date(Date.UTC(thisYear, thisMonth - 1 - i, 1));
    const value = d.toISOString().slice(0, 7);
    const month = formatDate(d, { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const label = i === 0 ? t('{month} (so far)', { month }) : month;
    options.push(`<option value="${value}">${label}</option>`);
  }
  monthEl.innerHTML = options.join('');
}

function renderCredit() {
  markSorted($('#credit-table'), creditSort);
  const rows = sortRows(credit.customers, creditSort);
  $('#credit-total').textContent = money(credit.total ?? 0);
  $('#credit-rows').innerHTML = rows.length
    ? rows
        .map(
          (c) => `
          <tr>
            <td>${c.customer_name ? esc(c.customer_name) : `<span class="muted">${t('No customer name')}</span>`}</td>
            <td data-label="${t('Unpaid sales')}" class="num">${c.unpaid_sales}</td>
            <td class="num money credit">${money(c.credit)}</td>
            <td data-label="${t('Oldest unpaid sale')}">${dateOnly(c.oldest_sale_at)}</td>
          </tr>`,
        )
        .join('')
    : `<tr><td colspan="4" class="empty">${t('Nobody owed anything at the end of this month.')}</td></tr>`;
}

async function loadCredit() {
  credit = await api(`/api/credit?month=${monthEl.value}`);
  renderCredit();
}

// ---- Events ----

const handle = (promise) => promise.catch((err) => showMessage(messageEl, err.message));

$('#filters').addEventListener('change', () => {
  if (fromEl.value && toEl.value) handle(loadSales());
});
$('#filters').addEventListener('submit', (e) => e.preventDefault());

document.querySelector('.quick').addEventListener('click', (e) => {
  const range = e.target.closest('[data-range]')?.dataset.range;
  if (!range) return;
  [fromEl.value, toEl.value] = RANGES[range]();
  handle(loadSales());
});

$('#toggle-filters').addEventListener('click', () => openFilters(!$('#filters').classList.contains('open')));
$('#sort').addEventListener('change', (e) => {
  [salesSort.key, salesSort.dir] = e.target.value.split(' ');
  renderSales();
});

$('#export').addEventListener('click', async (e) => {
  e.target.disabled = true;
  await handle(download(`/api/sales/export?${query()}`));
  e.target.disabled = false;
});

monthEl.addEventListener('change', () => handle(loadCredit()));
$('#export-credit').addEventListener('click', async (e) => {
  e.target.disabled = true;
  await handle(download(`/api/credit/export?month=${monthEl.value}`));
  e.target.disabled = false;
});

onSort($('#sales-table'), salesSort, renderSales);
onSort($('#credit-table'), creditSort, renderCredit);

readUrl();
openFilters(creditOnlyEl.checked || showVoidedEl.checked); // never hide a filter that is on
fillMonths();
initNav();
handle(loadSales());
handle(loadCredit());

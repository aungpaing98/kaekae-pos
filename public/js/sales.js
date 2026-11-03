import { api, dateTime, esc, initNav, money, showMessage, today } from './common.js';

const dateEl = document.querySelector('#date');
const rowsEl = document.querySelector('#rows');
const countEl = document.querySelector('#count');
const sumEl = document.querySelector('#sum');
const messageEl = document.querySelector('#message');

async function load() {
  showMessage(messageEl, '');
  const { sales, summary } = await api(`/api/sales?date=${encodeURIComponent(dateEl.value)}`);
  countEl.textContent = summary.count;
  sumEl.textContent = money(summary.total);
  rowsEl.innerHTML = sales.length
    ? sales
        .map(
          (s) => `
          <tr>
            <td>${esc(s.receipt_no)}</td>
            <td>${dateTime(s.created_at)}</td>
            <td>${esc(s.cashier_name ?? '')}</td>
            <td class="num">${s.item_count}</td>
            <td class="num money">${money(s.total)}</td>
            <td class="num"><a class="btn btn-sm" href="/receipt.html?id=${s.id}">View / reprint</a></td>
          </tr>`,
        )
        .join('')
    : '<tr><td colspan="6" class="empty">No sales on this day.</td></tr>';
}

dateEl.value = today();
dateEl.addEventListener('change', () => load().catch((err) => showMessage(messageEl, err.message)));
initNav();
load().catch((err) => showMessage(messageEl, err.message));

import { api, dateOnly, dateTime, esc, initNav, money, showMessage, today } from './common.js';

const $ = (selector) => document.querySelector(selector);
const id = Number(new URLSearchParams(location.search).get('id'));
const messageEl = $('#message');
const noticeEl = $('#notice');
const paymentForm = $('#payment-form');

let me;
let sale;
let products = [];
let draft = null; // while editing: { lines: [{ productId, sku, name, unitPrice, qty, oldQty }], customerName }

const isOwner = () => me?.role === 'owner';
const editable = () => isOwner() && !sale.voided_at;

function flash(text) {
  showMessage(messageEl, '');
  showMessage(noticeEl, text);
}

function fail(err) {
  showMessage(noticeEl, '');
  showMessage(messageEl, err.message);
  messageEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ---- Display ----

function render() {
  document.title = `${sale.receipt_no} · ကဲကဲ POS`;
  $('#title').textContent = `Receipt ${sale.receipt_no}`;
  $('#status').innerHTML = sale.voided_at
    ? '<span class="badge badge-danger">Cancelled</span>'
    : sale.credit > 0
      ? '<span class="badge badge-warn">Credit</span>'
      : '<span class="badge badge-ok">Paid</span>';
  $('#receipt-link').href = `/receipt.html?id=${sale.id}`;
  $('#void').hidden = !editable();
  $('#edit').hidden = !editable() || Boolean(draft);

  const facts = [
    ['Date', dateTime(sale.created_at)],
    ['Customer', sale.customer_name ? esc(sale.customer_name) : '<span class="muted">—</span>'],
    ['Cashier', esc(sale.cashier_name ?? '—')],
  ];
  if (sale.updated_at) facts.push(['Last edited', `${dateTime(sale.updated_at)} by ${esc(sale.updated_by_name ?? '?')}`]);
  if (sale.voided_at) facts.push(['Cancelled', `${dateTime(sale.voided_at)} by ${esc(sale.voided_by_name ?? '?')}`]);
  $('#facts').innerHTML = facts.map(([label, value]) => `<div><div class="stat-label">${label}</div><div>${value}</div></div>`).join('');

  if (draft) renderDraft();
  else renderItems();
  renderPayments();
}

function renderItems() {
  $('#items').innerHTML = `
    <table>
      <thead><tr><th>Product</th><th class="num">Unit price</th><th class="num">Qty</th><th class="num">Amount</th></tr></thead>
      <tbody>
        ${sale.items
          .map(
            (item) => `
            <tr>
              <td>${esc(item.name)} <span class="muted">${esc(item.sku)}</span></td>
              <td class="num money">${money(item.unit_price)}</td>
              <td class="num">${item.qty}</td>
              <td class="num money">${money(item.line_total)}</td>
            </tr>`,
          )
          .join('')}
        <tr class="total-row"><td colspan="3">Total</td><td class="num money">${money(sale.total)}</td></tr>
      </tbody>
    </table>`;
}

function renderPayments() {
  $('#total').textContent = money(sale.total);
  $('#paid').textContent = money(sale.paid);
  $('#credit').textContent = sale.voided_at ? '—' : money(sale.credit);

  $('#payments').innerHTML = sale.payments.length
    ? sale.payments
        .map(
          (p) => `
          <tr data-id="${p.id}">
            <td>${dateOnly(p.paid_at)}</td>
            <td class="num money">${money(p.amount)}</td>
            <td>${esc(p.created_by_name ?? '')}</td>
            <td class="num">${editable() ? '<button class="btn btn-sm btn-danger" type="button" data-action="remove-payment">Remove</button>' : ''}</td>
          </tr>`,
        )
        .join('')
    : '<tr><td colspan="4" class="empty">No payments yet.</td></tr>';

  paymentForm.hidden = Boolean(sale.voided_at) || sale.credit <= 0;
  paymentForm.elements.amount.max = sale.credit;
  paymentForm.elements.amount.value ||= sale.credit;
  paymentForm.elements.date.max = today();
  paymentForm.elements.date.value ||= today();
}

// ---- Editing (owner) ----

function startEdit() {
  draft = {
    customerName: sale.customer_name ?? '',
    lines: sale.items.map((item) => ({
      productId: item.product_id,
      sku: item.sku,
      name: item.name,
      unitPrice: item.unit_price,
      qty: item.qty,
      oldQty: item.qty,
    })),
  };
  render();
}

// Most you can set: what this sale already has plus what is left on the shelf.
function maxQty(line) {
  const product = products.find((p) => p.id === line.productId);
  return line.oldQty + (product?.stock ?? 0);
}

function draftTotal() {
  return draft.lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
}

function renderDraft() {
  const available = products.filter((p) => p.active && !draft.lines.some((line) => line.productId === p.id) && p.stock > 0);
  const total = draftTotal();
  const credit = total - sale.paid;
  $('#items').innerHTML = `
    <p class="muted">Existing items keep the price they were sold at. Stock is adjusted when you save.</p>
    <table>
      <thead><tr><th>Product</th><th class="num">Unit price</th><th class="num">Qty</th><th class="num">Amount</th><th></th></tr></thead>
      <tbody>
        ${draft.lines
          .map(
            (line, index) => `
            <tr data-index="${index}">
              <td>${esc(line.name)} <span class="muted">${esc(line.sku)}</span></td>
              <td class="num money">${money(line.unitPrice)}</td>
              <td class="num"><input class="qty-input" type="number" min="1" max="${maxQty(line)}" value="${line.qty}" aria-label="Quantity of ${esc(line.name)}"></td>
              <td class="num money">${money(line.unitPrice * line.qty)}</td>
              <td class="num"><button class="btn btn-sm btn-danger" type="button" data-action="remove-line">Remove</button></td>
            </tr>`,
          )
          .join('')}
        <tr class="total-row"><td colspan="3">New total</td><td class="num money">${money(total)}</td><td></td></tr>
      </tbody>
    </table>
    <div class="inline-form">
      <label>Add product
        <select id="add-product">
          <option value="">Choose…</option>
          ${available.map((p) => `<option value="${p.id}">${esc(p.name)} (${esc(p.sku)}) · ${money(p.price)} · ${p.stock} left</option>`).join('')}
        </select>
      </label>
      <button class="btn" type="button" data-action="add-line">Add</button>
    </div>
    <div class="inline-form">
      <label>Customer name <input id="draft-customer" type="text" value="${esc(draft.customerName)}"></label>
      <div class="muted">${sale.paid ? `Already paid: ${money(sale.paid)}. ` : ''}${credit > 0 ? `Credit after saving: <strong>${money(credit)}</strong>` : credit < 0 ? `<span class="credit">Paid is more than the new total. Remove a payment first.</span>` : 'Fully paid after saving.'}</div>
    </div>
    <div class="form-actions">
      <button class="btn btn-primary" type="button" data-action="save">Save changes</button>
      <button class="btn" type="button" data-action="discard">Discard</button>
    </div>`;
}

$('#items').addEventListener('change', (e) => {
  if (e.target.matches('.qty-input')) {
    const line = draft.lines[Number(e.target.closest('tr').dataset.index)];
    const qty = Math.round(Number(e.target.value));
    line.qty = Math.min(Math.max(qty || 1, 1), maxQty(line));
    renderDraft();
  }
  if (e.target.id === 'draft-customer') draft.customerName = e.target.value;
});

$('#items').addEventListener('click', async (e) => {
  const action = e.target.closest('[data-action]')?.dataset.action;
  if (!action) return;
  if (action === 'remove-line') {
    draft.lines.splice(Number(e.target.closest('tr').dataset.index), 1);
    renderDraft();
  }
  if (action === 'add-line') {
    const product = products.find((p) => p.id === Number($('#add-product').value));
    if (!product) return;
    draft.lines.push({ productId: product.id, sku: product.sku, name: product.name, unitPrice: product.price, qty: 1, oldQty: 0 });
    renderDraft();
  }
  if (action === 'discard') {
    draft = null;
    showMessage(messageEl, '');
    render();
  }
  if (action === 'save') {
    draft.customerName = $('#draft-customer').value;
    if (!draft.lines.length) return fail(new Error('A sale needs at least one item. To remove it completely, use "Cancel transaction".'));
    try {
      sale = await api(`/api/sales/${id}`, {
        method: 'PUT',
        body: { items: draft.lines.map(({ productId, qty }) => ({ productId, qty })), customerName: draft.customerName },
      });
      draft = null;
      products = await api('/api/products?all=1');
      render();
      flash('Saved. Stock has been updated.');
    } catch (err) {
      fail(err);
    }
  }
});

$('#edit').addEventListener('click', startEdit);

$('#void').addEventListener('click', async () => {
  const sure = confirm(
    `Cancel receipt ${sale.receipt_no}?\n\nThe items go back into stock and it no longer counts in totals or credit. ` +
      'It stays in the list marked "Cancelled". This cannot be undone.',
  );
  if (!sure) return;
  try {
    sale = await api(`/api/sales/${id}/void`, { method: 'POST' });
    draft = null;
    render();
    flash('Transaction cancelled. Stock has been returned.');
  } catch (err) {
    fail(err);
  }
});

// ---- Payments ----

paymentForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const amount = Number(paymentForm.elements.amount.value);
    sale = await api(`/api/sales/${id}/payments`, {
      method: 'POST',
      body: { amount, date: paymentForm.elements.date.value },
    });
    paymentForm.reset();
    render();
    flash(`Payment of ${money(amount)} recorded.`);
  } catch (err) {
    fail(err);
  }
});

$('#payments').addEventListener('click', async (e) => {
  if (e.target.dataset.action !== 'remove-payment') return;
  const payment = sale.payments.find((p) => p.id === Number(e.target.closest('tr').dataset.id));
  if (!confirm(`Remove the payment of ${money(payment.amount)} on ${dateOnly(payment.paid_at)}? The credit owed goes up by that amount.`)) return;
  try {
    sale = await api(`/api/payments/${payment.id}`, { method: 'DELETE' });
    render();
    flash('Payment removed.');
  } catch (err) {
    fail(err);
  }
});

// Back to the list with the filters it had.
if (document.referrer.includes('/sales.html')) $('#back').href = new URL(document.referrer).pathname + new URL(document.referrer).search;

try {
  me = await initNav();
  [sale, products] = await Promise.all([api(`/api/sales/${id}`), api('/api/products?all=1')]);
  render();
} catch (err) {
  fail(err);
}

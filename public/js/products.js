import { api, esc, initNav, money, showMessage } from './common.js';

const form = document.querySelector('#product-form');
const fields = form.elements;
const formTitle = document.querySelector('#form-title');
const submitBtn = document.querySelector('#submit');
const cancelBtn = document.querySelector('#cancel');
const stockField = document.querySelector('#stock-field');
const messageEl = document.querySelector('#message');
const rowsEl = document.querySelector('#rows');

let products = [];
let editingId = null;

async function load() {
  products = await api('/api/products?all=1');
  rowsEl.innerHTML = products.length
    ? products
        .map(
          (p) => `
          <tr data-id="${p.id}" class="${p.active ? '' : 'inactive'}">
            <td>${esc(p.sku)}</td>
            <td>${esc(p.name)}</td>
            <td class="num money">${money(p.price)}</td>
            <td class="num ${p.active && p.stock <= 5 ? 'stock-low' : ''}">${p.stock}</td>
            <td>${p.active ? '' : '<span class="badge">Archived</span>'}</td>
            <td>
              <div class="row-actions">
                <button class="btn btn-sm" type="button" data-action="stock">Stock ±</button>
                <button class="btn btn-sm" type="button" data-action="edit">Edit</button>
                <button class="btn btn-sm" type="button" data-action="toggle">${p.active ? 'Archive' : 'Restore'}</button>
              </div>
            </td>
          </tr>`,
        )
        .join('')
    : '<tr><td colspan="6" class="empty">No products yet. Add your first one above.</td></tr>';
}

function resetForm() {
  editingId = null;
  form.reset();
  formTitle.textContent = 'Add a product';
  submitBtn.textContent = 'Add product';
  stockField.hidden = false;
  cancelBtn.hidden = true;
  showMessage(messageEl, '');
}

function startEdit(product) {
  editingId = product.id;
  fields.sku.value = product.sku;
  fields.name.value = product.name;
  fields.price.value = product.price;
  formTitle.textContent = `Edit ${product.name}`;
  submitBtn.textContent = 'Save changes';
  stockField.hidden = true; // stock changes go through "Stock ±" so they are logged
  cancelBtn.hidden = false;
  showMessage(messageEl, '');
  form.scrollIntoView({ behavior: 'smooth' });
  fields.name.focus();
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = { sku: fields.sku.value, name: fields.name.value, price: Number(fields.price.value) };
  try {
    if (editingId) await api(`/api/products/${editingId}`, { method: 'PUT', body });
    else await api('/api/products', { method: 'POST', body: { ...body, stock: Number(fields.stock.value || 0) } });
    resetForm();
    await load();
    fields.sku.focus();
  } catch (err) {
    showMessage(messageEl, err.message);
  }
});

cancelBtn.addEventListener('click', resetForm);

rowsEl.addEventListener('click', async (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;
  const product = products.find((p) => p.id === Number(button.closest('tr').dataset.id));
  try {
    if (button.dataset.action === 'edit') return startEdit(product);
    if (button.dataset.action === 'toggle') {
      await api(`/api/products/${product.id}`, { method: 'PUT', body: { active: !product.active } });
    }
    if (button.dataset.action === 'stock') {
      const input = prompt(
        `${product.name}: ${product.stock} in stock.\n\nHow many to add? Use a negative number to remove (e.g. -2 for damaged).`,
      );
      if (input === null || input.trim() === '') return;
      await api(`/api/products/${product.id}/stock`, { method: 'POST', body: { change: Number(input) } });
    }
    await load();
  } catch (err) {
    showMessage(messageEl, err.message);
    messageEl.scrollIntoView({ behavior: 'smooth' });
  }
});

initNav();
load().catch((err) => showMessage(messageEl, err.message));

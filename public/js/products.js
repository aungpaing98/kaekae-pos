import { api, esc, initNav, money, showMessage } from './common.js';
import { t } from './i18n.js';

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
            <td data-label="${t('In stock')}" class="num ${p.active && p.stock <= 5 ? 'stock-low' : ''}">${p.stock}</td>
            <td>${p.active ? '' : `<span class="badge">${t('Archived')}</span>`}</td>
            <td>
              <div class="row-actions">
                <button class="btn btn-sm" type="button" data-action="stock">${t('Stock ±')}</button>
                <button class="btn btn-sm" type="button" data-action="edit">${t('Edit')}</button>
                <button class="btn btn-sm" type="button" data-action="toggle">${p.active ? t('Archive') : t('Restore')}</button>
              </div>
            </td>
          </tr>`,
        )
        .join('')
    : `<tr><td colspan="6" class="empty">${t('No products yet. Add your first one above.')}</td></tr>`;
}

function resetForm() {
  editingId = null;
  form.reset();
  formTitle.textContent = t('Add a product');
  submitBtn.textContent = t('Add product');
  stockField.hidden = false;
  cancelBtn.hidden = true;
  showMessage(messageEl, '');
}

function startEdit(product) {
  editingId = product.id;
  fields.sku.value = product.sku;
  fields.name.value = product.name;
  fields.price.value = product.price;
  formTitle.textContent = t('Edit {name}', { name: product.name });
  submitBtn.textContent = t('Save changes');
  stockField.hidden = true; // stock changes go through "Stock ±" so they are logged
  cancelBtn.hidden = false;
  showMessage(messageEl, '');
  form.classList.remove('phone-closed');
  form.scrollIntoView({ behavior: 'smooth' });
  fields.name.focus();
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = { sku: fields.sku.value, name: fields.name.value, price: Number(fields.price.value) };
  try {
    if (editingId) await api(`/api/products/${editingId}`, { method: 'PUT', body });
    else await api('/api/products', { method: 'POST', body: { ...body, stock: Number(fields.stock.value || 0) } });
    const edited = editingId !== null;
    resetForm();
    if (edited) form.classList.add('phone-closed');
    await load();
    if (!edited) fields.sku.focus(); // ready for the next new product
  } catch (err) {
    showMessage(messageEl, err.message);
  }
});

cancelBtn.addEventListener('click', () => {
  resetForm();
  form.classList.add('phone-closed');
});

// On phones the form is folded away until asked for.
document.querySelector('#open-form').addEventListener('click', () => {
  if (editingId) resetForm(); // was editing: switch to adding
  else form.classList.toggle('phone-closed');
});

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
        `${t('{name}: {n} in stock.', { name: product.name, n: product.stock })}\n\n${t('How many to add? Use a negative number to remove (e.g. -2 for damaged).')}`,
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

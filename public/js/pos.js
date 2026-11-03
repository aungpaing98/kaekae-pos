import { api, esc, initNav, money, showMessage } from './common.js';

const searchEl = document.querySelector('#search');
const productsEl = document.querySelector('#products');
const cartEl = document.querySelector('#cart');
const totalEl = document.querySelector('#total');
const messageEl = document.querySelector('#message');
const checkoutBtn = document.querySelector('#checkout');
const clearBtn = document.querySelector('#clear');
const customerEl = document.querySelector('#customer');
const customerListEl = document.querySelector('#customer-list');
const paidEl = document.querySelector('#paid');
const creditEl = document.querySelector('#credit');
const creditLineEl = document.querySelector('#credit-line');

let products = [];
const cart = new Map(); // productId -> qty, in the order items were added
let total = 0;
let paidEdited = false; // until the cashier types an amount, "paid" follows the total

const findProduct = (id) => products.find((p) => p.id === id);

async function loadProducts() {
  products = await api('/api/products');
  // Stock may have changed since the last load: drop or cap anything the cart can no longer have.
  for (const [id, qty] of cart) {
    const product = findProduct(id);
    if (!product || product.stock === 0) cart.delete(id);
    else if (qty > product.stock) cart.set(id, product.stock);
  }
  render();
}

function matchingProducts() {
  const q = searchEl.value.trim().toLowerCase();
  if (!q) return products;
  return products.filter((p) => p.sku.toLowerCase().includes(q) || p.name.toLowerCase().includes(q));
}

function setQty(id, qty) {
  const product = findProduct(id);
  if (!product) return;
  showMessage(messageEl, '');
  if (!Number.isInteger(qty) || qty <= 0) {
    cart.delete(id);
  } else if (qty > product.stock) {
    cart.set(id, product.stock);
    showMessage(messageEl, `Only ${product.stock} × ${product.name} in stock`);
  } else {
    cart.set(id, qty);
  }
  render();
}

const addToCart = (id) => setQty(id, (cart.get(id) ?? 0) + 1);

function render() {
  const list = matchingProducts();
  productsEl.innerHTML = list.length
    ? list
        .map((p) => {
          const left = p.stock - (cart.get(p.id) ?? 0);
          return `
            <button class="tile" type="button" data-id="${p.id}" ${left <= 0 ? 'disabled' : ''}>
              <span class="tile-name">${esc(p.name)}</span>
              <span class="tile-sku">${esc(p.sku)}</span>
              <span class="tile-price money">${money(p.price)}</span>
              <span class="tile-stock ${left <= 5 ? 'low' : ''}">${left <= 0 ? 'Out of stock' : `${left} left`}</span>
            </button>`;
        })
        .join('')
    : `<p class="empty">${products.length ? 'No products match.' : 'No products yet. Add some on the Products page.'}</p>`;

  total = 0;
  cartEl.innerHTML = cart.size
    ? [...cart]
        .map(([id, qty]) => {
          const p = findProduct(id);
          const lineTotal = p.price * qty;
          total += lineTotal;
          return `
            <div class="cart-line" data-id="${id}">
              <div>
                <div class="cart-line-name">${esc(p.name)}</div>
                <div class="cart-line-price money">${money(p.price)} each</div>
              </div>
              <div class="money num"><strong>${money(lineTotal)}</strong></div>
              <div class="qty">
                <button class="btn" type="button" data-action="dec" aria-label="One less">−</button>
                <input type="number" min="1" max="${p.stock}" value="${qty}" aria-label="Quantity of ${esc(p.name)}">
                <button class="btn" type="button" data-action="inc" aria-label="One more" ${qty >= p.stock ? 'disabled' : ''}>+</button>
              </div>
              <div class="num"><button class="btn btn-sm btn-danger" type="button" data-action="remove">Remove</button></div>
            </div>`;
        })
        .join('')
    : '<p class="empty">Tap a product or scan a SKU to add it.</p>';

  totalEl.textContent = money(total);
  if (!paidEdited) paidEl.value = total;
  renderPayment();
}

function paidAmount() {
  return paidEl.value === '' ? 0 : Number(paidEl.value);
}

function renderPayment() {
  const credit = total - paidAmount();
  creditEl.textContent = money(Math.max(credit, 0));
  creditLineEl.classList.toggle('has-credit', credit > 0);
  checkoutBtn.disabled = cart.size === 0;
}

// Returns a message if the payment cannot be accepted, otherwise ''.
function paymentProblem() {
  const paid = paidAmount();
  if (!Number.isInteger(paid) || paid < 0) return 'Amount paid must be a whole number of kyats';
  if (paid > total) return `Amount paid is more than the total (${money(total)}). Enter what the shop keeps, not the cash handed over.`;
  if (paid < total && !customerEl.value.trim()) return 'Enter the customer name for a sale on credit';
  return '';
}

async function loadCustomers() {
  const names = await api('/api/customers');
  customerListEl.innerHTML = names.map((name) => `<option value="${esc(name)}"></option>`).join('');
}

paidEl.addEventListener('input', () => {
  paidEdited = paidEl.value !== '';
  renderPayment();
});

productsEl.addEventListener('click', (e) => {
  const tile = e.target.closest('.tile');
  if (tile) addToCart(Number(tile.dataset.id));
});

cartEl.addEventListener('click', (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;
  const id = Number(button.closest('.cart-line').dataset.id);
  const qty = cart.get(id);
  if (button.dataset.action === 'inc') setQty(id, qty + 1);
  if (button.dataset.action === 'dec') setQty(id, qty - 1);
  if (button.dataset.action === 'remove') setQty(id, 0);
});

cartEl.addEventListener('change', (e) => {
  if (e.target.matches('.qty input')) setQty(Number(e.target.closest('.cart-line').dataset.id), Number(e.target.value));
});

searchEl.addEventListener('input', render);
searchEl.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const q = searchEl.value.trim().toLowerCase();
  if (!q) return;
  // Barcode scanners type the SKU then press Enter, so an exact SKU match wins.
  const exact = products.find((p) => p.sku.toLowerCase() === q);
  const matches = matchingProducts();
  const product = exact ?? (matches.length === 1 ? matches[0] : null);
  if (product) {
    addToCart(product.id);
    searchEl.value = '';
    render();
  } else {
    showMessage(messageEl, matches.length ? 'Several products match. Tap the one you want.' : `No product with SKU "${searchEl.value.trim()}"`);
  }
});

clearBtn.addEventListener('click', () => {
  cart.clear();
  customerEl.value = '';
  paidEdited = false;
  showMessage(messageEl, '');
  render();
  searchEl.focus();
});

checkoutBtn.addEventListener('click', async () => {
  const problem = paymentProblem();
  if (problem) {
    showMessage(messageEl, problem);
    return;
  }
  checkoutBtn.disabled = true;
  showMessage(messageEl, '');
  try {
    const items = [...cart].map(([productId, qty]) => ({ productId, qty }));
    const body = { items, customerName: customerEl.value, paid: paidAmount() };
    const sale = await api('/api/sales', { method: 'POST', body });
    location.href = `/receipt.html?id=${sale.id}&print=1`;
  } catch (err) {
    showMessage(messageEl, err.message);
    await loadProducts();
  }
});

initNav();
loadProducts().catch((err) => showMessage(messageEl, err.message));
loadCustomers().catch(() => {}); // autocomplete only; the sale works without it

import { api, esc, initNav, isPhone, money, showMessage } from './common.js';
import { t } from './i18n.js';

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
const searchMessageEl = document.querySelector('#search-message');
const cartBarEl = document.querySelector('#cart-bar');

let products = [];
const cart = new Map(); // productId -> qty, in the order items were added
let total = 0;
let paidEdited = false; // until the cashier types an amount, "paid" follows the total

const findProduct = (id) => products.find((p) => p.id === id);

// On small screens the order is hidden behind the products, so messages show in both places.
function say(message) {
  showMessage(messageEl, message);
  showMessage(searchMessageEl, message);
}

// The unfinished order survives a reload, a language change or a tap on another page.
function saveOrder() {
  const order = { cart: [...cart], customer: customerEl.value, paid: paidEdited ? paidEl.value : null };
  sessionStorage.setItem('pos_order', JSON.stringify(order));
}

function restoreOrder() {
  const order = JSON.parse(sessionStorage.getItem('pos_order') ?? 'null');
  if (!order) return;
  for (const [id, qty] of order.cart) cart.set(id, qty);
  customerEl.value = order.customer;
  paidEdited = order.paid !== null;
  if (paidEdited) paidEl.value = order.paid;
}

function emptyOrder() {
  cart.clear();
  customerEl.value = '';
  paidEdited = false;
  say('');
  render();
}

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
  say('');
  if (!Number.isInteger(qty) || qty <= 0) {
    cart.delete(id);
  } else if (qty > product.stock) {
    cart.set(id, product.stock);
    say(t('Only {n} × {name} in stock', { n: product.stock, name: product.name }));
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
          const inCart = cart.get(p.id) ?? 0;
          const left = p.stock - inCart;
          return `
            <button class="tile ${inCart ? 'in-cart' : ''}" type="button" data-id="${p.id}" ${left <= 0 ? 'disabled' : ''}>
              <span class="tile-name">${esc(p.name)}</span>
              <span class="tile-sku">${esc(p.sku)}</span>
              <span class="tile-price money">${money(p.price)}</span>
              <span class="tile-stock ${left <= 5 ? 'low' : ''}">${left <= 0 ? t('Out of stock') : t('{n} left', { n: left })}</span>
              ${inCart ? `<span class="tile-qty">${inCart}</span>` : ''}
            </button>`;
        })
        .join('')
    : `<p class="empty">${products.length ? t('No products match.') : t('No products yet. Add some on the Products page.')}</p>`;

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
                <div class="cart-line-price money">${t('{price} each', { price: money(p.price) })}</div>
              </div>
              <div class="money num"><strong>${money(lineTotal)}</strong></div>
              <div class="qty">
                <button class="btn" type="button" data-action="dec" aria-label="${t('One less')}">−</button>
                <input type="number" inputmode="numeric" min="1" max="${p.stock}" value="${qty}" aria-label="${esc(t('Quantity of {name}', { name: p.name }))}">
                <button class="btn" type="button" data-action="inc" aria-label="${t('One more')}" ${qty >= p.stock ? 'disabled' : ''}>+</button>
              </div>
              <div class="num"><button class="btn btn-sm btn-danger" type="button" data-action="remove">${t('Remove')}</button></div>
            </div>`;
        })
        .join('')
    : `<p class="empty">${t('Tap a product or scan a SKU to add it.')}</p>`;

  totalEl.textContent = money(total);
  if (!paidEdited) paidEl.value = total;
  renderPayment();

  const count = [...cart.values()].reduce((sum, qty) => sum + qty, 0);
  cartBarEl.hidden = count === 0;
  document.querySelector('#cart-count').textContent = count === 1 ? t('1 item') : t('{n} items', { n: count });
  document.querySelector('#cart-sum').textContent = money(total);
  saveOrder();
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
  if (!Number.isInteger(paid) || paid < 0) return t('Amount paid must be a whole number of kyats');
  if (paid > total) {
    return t('Amount paid is more than the total ({total}). Enter what the shop keeps, not the cash handed over.', { total: money(total) });
  }
  if (paid < total && !customerEl.value.trim()) return t('Enter the customer name for a sale on credit');
  return '';
}

async function loadCustomers() {
  const names = await api('/api/customers');
  customerListEl.innerHTML = names.map((name) => `<option value="${esc(name)}"></option>`).join('');
}

paidEl.addEventListener('input', () => {
  paidEdited = paidEl.value !== '';
  renderPayment();
  saveOrder();
});
customerEl.addEventListener('input', saveOrder);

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

searchEl.addEventListener('input', () => {
  if (products.length) render();
});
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
    const sku = searchEl.value.trim();
    say(matches.length ? t('Several products match. Tap the one you want.') : t('No product with SKU "{sku}"', { sku }));
  }
});

clearBtn.addEventListener('click', () => {
  emptyOrder();
  closeOrder();
  if (!isPhone) searchEl.focus(); // on a phone this would open the keyboard
});

// ---- The order on small screens: a bar at the bottom opens it over the products ----

const orderOpen = () => document.body.classList.contains('order-open');

// Opening adds a history step, so the phone's Back button closes the order instead of leaving the page.
cartBarEl.addEventListener('click', () => {
  history.pushState({ order: true }, '');
  document.body.classList.add('order-open');
});
function closeOrder() {
  if (orderOpen()) history.back();
}
document.querySelector('#close-order').addEventListener('click', closeOrder);
const showOrderState = () => document.body.classList.toggle('order-open', Boolean(history.state?.order));
window.addEventListener('popstate', showOrderState);
showOrderState(); // reloaded while open

checkoutBtn.addEventListener('click', async () => {
  const problem = paymentProblem();
  if (problem) {
    say(problem);
    messageEl.scrollIntoView({ block: 'nearest' });
    return;
  }
  checkoutBtn.disabled = true;
  say('');
  try {
    const items = [...cart].map(([productId, qty]) => ({ productId, qty }));
    const body = { items, customerName: customerEl.value, paid: paidAmount() };
    const sale = await api('/api/sales', { method: 'POST', body });
    emptyOrder(); // so going Back never shows, or sells, the same order again
    const url = `/receipt.html?id=${sale.id}&print=1`;
    if (orderOpen()) location.replace(url);
    else location.href = url;
  } catch (err) {
    say(err.message);
    messageEl.scrollIntoView({ block: 'nearest' });
    await loadProducts();
  }
});

if (isPhone) checkoutBtn.textContent = t('Checkout');
else searchEl.focus();
initNav();
restoreOrder();
loadProducts().catch((err) => say(err.message));
loadCustomers().catch(() => {}); // autocomplete only; the sale works without it

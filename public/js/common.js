// Same zone as the server (src/config.js).
const timeZone = 'Asia/Yangon';
const numberFormat = new Intl.NumberFormat('en-US');

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith('/api/login')) {
    location.href = '/login.html'; // session expired
    return new Promise(() => {});
  }
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

// Fills the header with the signed-in user, hides owner-only links from cashiers, wires Log out.
export async function initNav() {
  const me = await api('/api/me');
  const who = document.querySelector('#who');
  if (who) who.textContent = `${me.display_name} · ${me.role === 'owner' ? 'Owner' : 'Cashier'}`;
  if (me.role !== 'owner') document.querySelectorAll('[data-owner]').forEach((el) => el.remove());
  document.querySelector('#logout')?.addEventListener('click', async () => {
    await api('/api/logout', { method: 'POST' });
    location.href = '/login.html';
  });
  return me;
}

export const amount = (n) => numberFormat.format(n);
export const money = (n) => `${amount(n)} Ks`;

export function dateTime(iso) {
  return new Intl.DateTimeFormat('en-GB', { timeZone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}

export function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function showMessage(el, text) {
  el.textContent = text;
  el.hidden = !text;
}

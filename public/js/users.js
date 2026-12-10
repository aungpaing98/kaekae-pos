import { api, esc, initNav, showMessage } from './common.js';
import { t } from './i18n.js';

const form = document.querySelector('#user-form');
const fields = form.elements;
const messageEl = document.querySelector('#message');
const rowsEl = document.querySelector('#rows');

// On phones the form is folded away until asked for.
document.querySelector('#open-form').addEventListener('click', () => form.classList.toggle('phone-closed'));

let me;
let users = [];

async function load() {
  users = await api('/api/users');
  rowsEl.innerHTML = users
    .map(
      (u) => `
      <tr data-id="${u.id}" class="${u.active ? '' : 'inactive'}">
        <td>${esc(u.display_name)}${u.id === me.id ? ` <span class="badge">${t('You')}</span>` : ''}</td>
        <td>${esc(u.username)}</td>
        <td>${u.role === 'owner' ? t('Owner') : t('Cashier')}</td>
        <td>${u.active ? '' : `<span class="badge">${t('Disabled')}</span>`}</td>
        <td>
          <div class="row-actions">
            <button class="btn btn-sm" type="button" data-action="password">${t('Reset password')}</button>
            <button class="btn btn-sm" type="button" data-action="role">${u.role === 'owner' ? t('Make cashier') : t('Make owner')}</button>
            <button class="btn btn-sm" type="button" data-action="toggle">${u.active ? t('Disable') : t('Enable')}</button>
          </div>
        </td>
      </tr>`,
    )
    .join('');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/users', {
      method: 'POST',
      body: {
        displayName: fields.displayName.value,
        username: fields.username.value,
        password: fields.password.value,
        role: fields.role.value,
      },
    });
    form.reset();
    form.classList.add('phone-closed');
    showMessage(messageEl, '');
    await load();
  } catch (err) {
    showMessage(messageEl, err.message);
  }
});

rowsEl.addEventListener('click', async (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;
  const user = users.find((u) => u.id === Number(button.closest('tr').dataset.id));
  let body;
  if (button.dataset.action === 'password') {
    const password = prompt(t('New password for {name} (8+ characters). They will be signed out.', { name: user.display_name }));
    if (!password) return;
    body = { password };
  }
  if (button.dataset.action === 'role') body = { role: user.role === 'owner' ? 'cashier' : 'owner' };
  if (button.dataset.action === 'toggle') body = { active: !user.active };
  try {
    await api(`/api/users/${user.id}`, { method: 'PUT', body });
    showMessage(messageEl, '');
    await load();
  } catch (err) {
    showMessage(messageEl, err.message);
    messageEl.scrollIntoView({ behavior: 'smooth' });
  }
});

me = await initNav();
load().catch((err) => showMessage(messageEl, err.message));

import { api, showMessage } from './common.js';

const form = document.querySelector('#login-form');
const messageEl = document.querySelector('#message');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = form.querySelector('[type=submit]');
  button.disabled = true;
  try {
    await api('/api/login', {
      method: 'POST',
      body: { username: form.elements.username.value, password: form.elements.password.value },
    });
    location.href = '/';
  } catch (err) {
    showMessage(messageEl, err.message);
    form.elements.password.value = '';
    form.elements.password.focus();
  } finally {
    button.disabled = false;
  }
});

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { createApp } from '../src/app.js';
import { createUser, ensureOwner, getSessionUser, login, updateUser } from '../src/auth.js';
import { createProduct } from '../src/products.js';
import { testDb } from './helpers.js';

describe('accounts', () => {
  let db, owner;
  beforeEach(async () => {
    db = await testDb();
    owner = await ensureOwner(db, { username: 'owner', password: 'owner-pass-1' });
  });

  test('login works with the right password only, and usernames ignore case', async () => {
    const { token, user } = await login(db, 'OWNER', 'owner-pass-1');
    assert.equal(user.role, 'owner');
    assert.equal(user.password_hash, undefined);
    assert.equal((await getSessionUser(db, token)).id, owner.id);
    await assert.rejects(login(db, 'owner', 'wrong-password'), { status: 401 });
    await assert.rejects(login(db, 'nobody', 'owner-pass-1'), { status: 401 });
  });

  test('ensureOwner only acts on an empty database', async () => {
    assert.equal(await ensureOwner(db, { username: 'second', password: 'whatever-1' }), null);
  });

  test('deactivating or resetting a password signs the user out', async () => {
    const cashier = await createUser(db, { username: 'mya', displayName: 'Mya', password: 'cashier-pass-1' });
    const first = await login(db, 'mya', 'cashier-pass-1');
    await updateUser(db, cashier.id, { password: 'new-password-1' }, owner.id);
    assert.equal(await getSessionUser(db, first.token), null);
    await assert.rejects(login(db, 'mya', 'cashier-pass-1'), { status: 401 });

    const second = await login(db, 'mya', 'new-password-1');
    await updateUser(db, cashier.id, { active: false }, owner.id);
    assert.equal(await getSessionUser(db, second.token), null);
    await assert.rejects(login(db, 'mya', 'new-password-1'), { status: 401 });
  });

  test('the shop always keeps an active owner', async () => {
    await assert.rejects(updateUser(db, owner.id, { active: false }, owner.id), { status: 409 });
    const other = await createUser(db, { username: 'boss2', displayName: 'Boss 2', password: 'owner-pass-2', role: 'owner' });
    await assert.rejects(updateUser(db, owner.id, { role: 'cashier' }, owner.id), { status: 409 });
    await updateUser(db, owner.id, { role: 'cashier' }, other.id);
    await assert.rejects(updateUser(db, other.id, { active: false }, owner.id), { status: 409 });
  });

  test('rejects short passwords and bad usernames', async () => {
    await assert.rejects(createUser(db, { username: 'abc', displayName: 'A', password: 'short' }), { status: 400 });
    await assert.rejects(createUser(db, { username: 'a b', displayName: 'A', password: 'long-enough-1' }), { status: 400 });
  });
});

describe('HTTP access control', () => {
  let server, base, product;

  before(async () => {
    const db = await testDb();
    await ensureOwner(db, { username: 'owner', password: 'owner-pass-1' });
    await createUser(db, { username: 'cashier', displayName: 'Cashier', password: 'cashier-pass-1' });
    product = await createProduct(db, { sku: 'BEEF', name: 'Dried Beef', price: 6500, stock: 10 });
    server = createApp(db).listen(0);
    base = `http://localhost:${server.address().port}`;
  });
  after(() => server.close());

  async function loginAs(username, password) {
    const res = await fetch(`${base}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    assert.equal(res.status, 200);
    return res.headers.get('set-cookie').split(';')[0];
  }

  const call = (cookie, path, { method = 'GET', body } = {}) =>
    fetch(`${base}${path}`, {
      method,
      redirect: 'manual',
      headers: { cookie, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });

  test('signed-out visitors only reach the login page', async () => {
    assert.equal((await call('', '/api/products')).status, 401);
    assert.equal((await call('', '/api/sales', { method: 'POST', body: { items: [] } })).status, 401);
    const page = await call('', '/');
    assert.equal(page.status, 302);
    assert.equal(page.headers.get('location'), '/login.html');
    assert.equal((await call('', '/login.html')).status, 200);
    // Everything the login page loads must be reachable too.
    const html = await (await call('', '/login.html')).text();
    const files = [...html.matchAll(/(?:href|src)="([/][^"]+)"/g)].map((m) => m[1]);
    for (const file of [...files, '/js/common.js', '/js/i18n.js', '/js/my.js']) {
      assert.equal((await call('', file)).status, 200, file);
    }
  });

  test('cashiers can sell but not manage products or staff', async () => {
    const cookie = await loginAs('cashier', 'cashier-pass-1');
    const sale = await call(cookie, '/api/sales', { method: 'POST', body: { items: [{ productId: product.id, qty: 1 }] } });
    assert.equal(sale.status, 201);
    assert.equal((await sale.json()).cashier_name, 'Cashier');

    assert.equal((await call(cookie, '/api/products', { method: 'POST', body: { sku: 'X', name: 'X', price: 1 } })).status, 403);
    assert.equal((await call(cookie, `/api/products/${product.id}/stock`, { method: 'POST', body: { change: 5 } })).status, 403);
    assert.equal((await call(cookie, '/api/users')).status, 403);
    assert.equal((await call(cookie, '/products.html')).headers.get('location'), '/');

    const { id } = await (await call(cookie, '/api/sales', {
      method: 'POST',
      body: { items: [{ productId: product.id, qty: 1 }], customerName: 'Ko Aung', paid: 0 },
    })).json();
    assert.equal((await call(cookie, `/api/sales/${id}/payments`, { method: 'POST', body: { amount: 1000 } })).status, 201);
    assert.equal((await call(cookie, `/api/sales/${id}`, { method: 'PUT', body: { customerName: 'X' } })).status, 403);
    assert.equal((await call(cookie, `/api/sales/${id}/void`, { method: 'POST' })).status, 403);
  });

  test('exports transactions and credit as Excel files', async () => {
    const cookie = await loginAs('cashier', 'cashier-pass-1');
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yangon' }).format(new Date());
    const res = await call(cookie, `/api/sales/export?from=${today}&to=${today}&sort=total&dir=asc`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /spreadsheetml/);
    assert.match(res.headers.get('content-disposition'), /filename="kaekae_pos_transaction_\d{8}_\d{4}\.xlsx"/);
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.equal(bytes.subarray(0, 2).toString(), 'PK'); // xlsx is a zip file

    const credit = await call(cookie, `/api/credit/export?month=${today.slice(0, 7)}`);
    assert.match(credit.headers.get('content-disposition'), /kaekae_pos_credit_\d{6}_\d{8}_\d{4}\.xlsx/);
  });

  test('owners can manage products and staff', async () => {
    const cookie = await loginAs('owner', 'owner-pass-1');
    assert.equal((await call(cookie, '/api/products', { method: 'POST', body: { sku: 'PORK', name: 'Pork', price: 1 } })).status, 201);
    assert.equal((await call(cookie, '/api/users')).status, 200);
    assert.equal((await call(cookie, '/products.html')).status, 200);
  });

  test('logging out ends the session', async () => {
    const cookie = await loginAs('cashier', 'cashier-pass-1');
    await call(cookie, '/api/logout', { method: 'POST' });
    assert.equal((await call(cookie, '/api/me')).status, 401);
  });
});

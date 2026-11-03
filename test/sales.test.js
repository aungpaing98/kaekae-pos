import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { adjustStock, createProduct, getProduct } from '../src/products.js';
import { checkout, listSales } from '../src/sales.js';
import { testDb } from './helpers.js';

let db, beef, pork;
beforeEach(async () => {
  db = await testDb();
  beef = await createProduct(db, { sku: 'BEEF', name: 'Dried Beef', price: 6500, stock: 10 });
  pork = await createProduct(db, { sku: 'PORK', name: 'Dried Pork', price: 5500, stock: 2 });
});

test('checkout prices the order, takes stock, and records the sale', async () => {
  const sale = await checkout(db, [
    { productId: beef.id, qty: 3 },
    { productId: pork.id, qty: 1 },
  ]);
  assert.equal(sale.total, 3 * 6500 + 5500);
  assert.equal(sale.item_count, 4);
  assert.equal(sale.items.length, 2);
  assert.equal((await getProduct(db, beef.id)).stock, 7);
  assert.equal((await getProduct(db, pork.id)).stock, 1);

  const moves = await db.all("SELECT change FROM stock_movements WHERE reason = 'sale' ORDER BY id");
  assert.deepEqual(moves.map((m) => m.change), [-3, -1]);
});

test('ordering more than in stock fails and changes nothing', async () => {
  await assert.rejects(
    checkout(db, [{ productId: beef.id, qty: 1 }, { productId: pork.id, qty: 3 }]),
    { status: 409, message: /Dried Pork: 2 left, 3 ordered/ },
  );
  assert.equal((await getProduct(db, beef.id)).stock, 10);
  assert.equal((await getProduct(db, pork.id)).stock, 2);
  assert.equal((await listSales(db)).summary.count, 0);
});

test('duplicate lines for one product are combined before the stock check', async () => {
  await assert.rejects(checkout(db, [{ productId: pork.id, qty: 2 }, { productId: pork.id, qty: 1 }]), { status: 409 });
  const sale = await checkout(db, [{ productId: pork.id, qty: 1 }, { productId: pork.id, qty: 1 }]);
  assert.equal(sale.items.length, 1);
  assert.equal(sale.items[0].qty, 2);
});

test('receipt keeps the price at time of sale', async () => {
  const sale = await checkout(db, [{ productId: beef.id, qty: 1 }]);
  await db.run('UPDATE products SET price = 9999 WHERE id = ?', beef.id);
  assert.equal(sale.items[0].unit_price, 6500);
});

test('receipt numbers count up within a Myanmar day and restart the next day', async () => {
  // 2026-11-03 23:00 Myanmar time is 16:30 UTC
  const a = await checkout(db, [{ productId: beef.id, qty: 1 }], null, new Date('2026-11-03T16:30:00Z'));
  const b = await checkout(db, [{ productId: beef.id, qty: 1 }], null, new Date('2026-11-03T17:00:00Z'));
  const c = await checkout(db, [{ productId: beef.id, qty: 1 }], null, new Date('2026-11-03T17:31:00Z')); // 00:01 on the 4th
  assert.equal(a.receipt_no, '20261103-0001');
  assert.equal(b.receipt_no, '20261103-0002');
  assert.equal(c.receipt_no, '20261104-0001');
  assert.equal((await listSales(db, { date: '2026-11-03' })).summary.total, 13000);
});

test('rejects empty orders, bad quantities and archived products', async () => {
  await assert.rejects(checkout(db, []), { status: 400 });
  await assert.rejects(checkout(db, [{ productId: beef.id, qty: 0 }]), { status: 400 });
  await assert.rejects(checkout(db, [{ productId: beef.id, qty: 1.5 }]), { status: 400 });
  await db.run('UPDATE products SET active = 0 WHERE id = ?', beef.id);
  await assert.rejects(checkout(db, [{ productId: beef.id, qty: 1 }]), { status: 409 });
});

test('stock adjustments cannot go below zero', async () => {
  assert.equal((await adjustStock(db, pork.id, 5)).stock, 7);
  await assert.rejects(adjustStock(db, pork.id, -8), { status: 409 });
  assert.equal((await adjustStock(db, pork.id, -7)).stock, 0);
});

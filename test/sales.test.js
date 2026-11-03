import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { adjustStock, createProduct, getProduct } from '../src/products.js';
import {
  addPayment,
  checkout,
  creditSummary,
  deletePayment,
  editSale,
  listCustomers,
  listSales,
  voidSale,
} from '../src/sales.js';
import { testDb } from './helpers.js';

let db, beef, pork;
beforeEach(async () => {
  db = await testDb();
  beef = await createProduct(db, { sku: 'BEEF', name: 'Dried Beef', price: 6500, stock: 10 });
  pork = await createProduct(db, { sku: 'PORK', name: 'Dried Pork', price: 5500, stock: 2 });
});

const stockOf = async (product) => (await getProduct(db, product.id)).stock;
const at = (iso) => new Date(iso);

describe('checkout', () => {
  test('prices the order, takes stock, and records a full payment by default', async () => {
    const sale = await checkout(db, { items: [{ productId: beef.id, qty: 3 }, { productId: pork.id, qty: 1 }] });
    assert.equal(sale.total, 3 * 6500 + 5500);
    assert.equal(sale.item_count, 4);
    assert.equal(sale.items.length, 2);
    assert.equal(sale.paid, sale.total);
    assert.equal(sale.credit, 0);
    assert.equal(await stockOf(beef), 7);
    assert.equal(await stockOf(pork), 1);

    const moves = await db.all("SELECT change FROM stock_movements WHERE reason = 'sale' ORDER BY id");
    assert.deepEqual(moves.map((m) => m.change), [-3, -1]);
  });

  test('records credit when the customer pays part', async () => {
    const sale = await checkout(db, { items: [{ productId: beef.id, qty: 2 }], customerName: '  Ko   Aung ', paid: 5000 });
    assert.equal(sale.customer_name, 'Ko Aung');
    assert.equal(sale.paid, 5000);
    assert.equal(sale.credit, 8000);
    assert.equal(sale.payments.length, 1);

    const unpaid = await checkout(db, { items: [{ productId: beef.id, qty: 1 }], customerName: 'Ko Aung', paid: 0 });
    assert.equal(unpaid.credit, 6500);
    assert.equal(unpaid.payments.length, 0);
  });

  test('credit needs a customer name, and paying more than the total is refused', async () => {
    await assert.rejects(checkout(db, { items: [{ productId: beef.id, qty: 1 }], paid: 1000 }), {
      status: 400,
      message: /customer name/,
    });
    await assert.rejects(checkout(db, { items: [{ productId: beef.id, qty: 1 }], paid: 7000 }), { status: 400 });
    assert.equal(await stockOf(beef), 10);
  });

  test('ordering more than in stock fails and changes nothing', async () => {
    await assert.rejects(checkout(db, { items: [{ productId: beef.id, qty: 1 }, { productId: pork.id, qty: 3 }] }), {
      status: 409,
      message: /Dried Pork: 2 left, 3 ordered/,
    });
    assert.equal(await stockOf(beef), 10);
    assert.equal(await stockOf(pork), 2);
    assert.equal((await listSales(db)).summary.count, 0);
  });

  test('duplicate lines for one product are combined before the stock check', async () => {
    await assert.rejects(checkout(db, { items: [{ productId: pork.id, qty: 2 }, { productId: pork.id, qty: 1 }] }), {
      status: 409,
    });
    const sale = await checkout(db, { items: [{ productId: pork.id, qty: 1 }, { productId: pork.id, qty: 1 }] });
    assert.equal(sale.items.length, 1);
    assert.equal(sale.items[0].qty, 2);
  });

  test('receipt numbers count up within a Myanmar day and restart the next day', async () => {
    const order = { items: [{ productId: beef.id, qty: 1 }] };
    // 2026-11-03 23:00 Myanmar time is 16:30 UTC
    const a = await checkout(db, order, null, at('2026-11-03T16:30:00Z'));
    const b = await checkout(db, order, null, at('2026-11-03T17:00:00Z'));
    const c = await checkout(db, order, null, at('2026-11-03T17:31:00Z')); // 00:01 on the 4th
    assert.equal(a.receipt_no, '20261103-0001');
    assert.equal(b.receipt_no, '20261103-0002');
    assert.equal(c.receipt_no, '20261104-0001');
  });

  test('rejects empty orders, bad quantities and archived products', async () => {
    await assert.rejects(checkout(db, { items: [] }), { status: 400 });
    await assert.rejects(checkout(db, { items: [{ productId: beef.id, qty: 0 }] }), { status: 400 });
    await assert.rejects(checkout(db, { items: [{ productId: beef.id, qty: 1.5 }] }), { status: 400 });
    await db.run('UPDATE products SET active = 0 WHERE id = ?', beef.id);
    await assert.rejects(checkout(db, { items: [{ productId: beef.id, qty: 1 }] }), { status: 409 });
  });
});

describe('editing and cancelling', () => {
  test('editing items moves only the difference in stock and keeps old prices', async () => {
    const sale = await checkout(db, { items: [{ productId: beef.id, qty: 3 }], customerName: 'Ko Aung', paid: 0 });
    await db.run('UPDATE products SET price = 9999 WHERE id = ?', beef.id);

    const edited = await editSale(db, sale.id, { items: [{ productId: beef.id, qty: 1 }, { productId: pork.id, qty: 2 }] }, null);
    assert.equal(await stockOf(beef), 9); // 10 - 3 + 2 returned
    assert.equal(await stockOf(pork), 0);
    assert.equal(edited.items.find((i) => i.product_id === beef.id).unit_price, 6500); // price at time of sale
    assert.equal(edited.total, 6500 + 2 * 5500);
    assert.equal(edited.receipt_no, sale.receipt_no);
    assert.ok(edited.updated_at);

    const moves = await db.all("SELECT product_id, change FROM stock_movements WHERE reason = 'sale_edit' ORDER BY id");
    assert.deepEqual(moves.map((m) => [m.product_id, m.change]), [[beef.id, 2], [pork.id, -2]]);
  });

  test('editing fails without enough stock and changes nothing', async () => {
    const sale = await checkout(db, { items: [{ productId: pork.id, qty: 1 }], customerName: 'Ko Aung', paid: 0 });
    await assert.rejects(editSale(db, sale.id, { items: [{ productId: pork.id, qty: 3 }] }, null), { status: 409 });
    assert.equal(await stockOf(pork), 1);
    // Raising the quantity by what is left is fine.
    assert.equal((await editSale(db, sale.id, { items: [{ productId: pork.id, qty: 2 }] }, null)).total, 11000);
  });

  test('a total below what was already paid must have a payment removed first', async () => {
    const sale = await checkout(db, { items: [{ productId: beef.id, qty: 2 }] }); // paid 13,000
    await assert.rejects(editSale(db, sale.id, { items: [{ productId: beef.id, qty: 1 }] }, null), {
      status: 409,
      message: /Delete a payment first/,
    });
    assert.equal(await stockOf(beef), 8);
  });

  test('raising the total on a fully paid sale needs a customer for the new credit', async () => {
    const sale = await checkout(db, { items: [{ productId: beef.id, qty: 1 }] });
    await assert.rejects(editSale(db, sale.id, { items: [{ productId: beef.id, qty: 2 }] }, null), { status: 400 });
    const edited = await editSale(db, sale.id, { items: [{ productId: beef.id, qty: 2 }], customerName: 'Ma Hla' }, null);
    assert.equal(edited.credit, 6500);
  });

  test('cancelling returns stock, drops out of totals, and cannot be edited after', async () => {
    const kept = await checkout(db, { items: [{ productId: beef.id, qty: 1 }] });
    const sale = await checkout(db, { items: [{ productId: beef.id, qty: 2 }], customerName: 'Ko Aung', paid: 0 });
    const voided = await voidSale(db, sale.id, null);
    assert.ok(voided.voided_at);
    assert.equal(voided.credit, 0);
    assert.equal(await stockOf(beef), 9);

    const { sales, summary } = await listSales(db);
    assert.deepEqual(sales.map((s) => s.id), [kept.id]);
    assert.equal(summary.total, 6500);
    assert.equal(summary.credit, 0);
    assert.equal((await listSales(db, { includeVoided: true })).sales.length, 2);

    await assert.rejects(voidSale(db, sale.id, null), { status: 409 });
    await assert.rejects(editSale(db, sale.id, { customerName: 'X' }, null), { status: 409 });
    await assert.rejects(addPayment(db, sale.id, { amount: 100 }, null), { status: 409 });
  });
});

describe('payments and credit', () => {
  test('later payments reduce credit and cannot exceed it', async () => {
    const sale = await checkout(db, { items: [{ productId: beef.id, qty: 2 }], customerName: 'Ko Aung', paid: 3000 },
      null, at('2026-10-10T05:00:00Z'));
    await assert.rejects(addPayment(db, sale.id, { amount: 10001 }, null), { status: 400, message: /10000 Ks/ });
    const after = await addPayment(db, sale.id, { amount: 4000, date: '2026-10-20' }, null, at('2026-11-03T05:00:00Z'));
    assert.equal(after.paid, 7000);
    assert.equal(after.credit, 6000);
    assert.equal(after.last_payment_at, new Date('2026-10-20T12:00:00+06:30').toISOString());

    await assert.rejects(addPayment(db, sale.id, { amount: 1, date: '2026-10-09' }, null), { status: 400, message: /before the sale/ });
    await assert.rejects(addPayment(db, sale.id, { amount: 1, date: '2099-01-01' }, null), { status: 400, message: /future/ });

    const removed = await deletePayment(db, after.payments.at(-1).id);
    assert.equal(removed.credit, 10000);
  });

  test('credit summary shows what each customer owed at the end of a month', async () => {
    const oct = (day) => at(`2026-10-${day}T05:00:00Z`);
    const order = (qty, customerName, paid) => ({ items: [{ productId: beef.id, qty }], customerName, paid });

    const a1 = await checkout(db, order(2, 'Ko Aung', 3000), null, oct('05')); // owes 10,000
    await checkout(db, order(1, 'ko aung', 0), null, oct('20')); // same customer, different case: owes 6,500
    await checkout(db, order(1, 'Ma Hla', 6500), null, oct('21')); // paid in full
    const v = await checkout(db, order(1, 'Ma Hla', 0), null, oct('22'));
    await voidSale(db, v.id, null); // cancelled: never counts
    await checkout(db, order(1, 'U Ba', 0), null, at('2026-11-02T05:00:00Z')); // November sale

    await addPayment(db, a1.id, { amount: 2000, date: '2026-10-31' }, null, at('2026-11-05T05:00:00Z'));
    await addPayment(db, a1.id, { amount: 1000, date: '2026-11-03' }, null, at('2026-11-05T05:00:00Z'));

    const october = await creditSummary(db, '2026-10');
    assert.deepEqual(
      october.customers.map((c) => [c.customer_name.toLowerCase(), c.unpaid_sales, c.credit]),
      [['ko aung', 2, 8000 + 6500]],
    );
    assert.equal(october.total, 14500);

    const november = await creditSummary(db, '2026-11');
    assert.equal(november.total, 7000 + 6500 + 6500);
    assert.equal((await creditSummary(db, '2026-09')).total, 0);
    await assert.rejects(creditSummary(db, '2026-13'), { status: 400 });

    assert.deepEqual((await listCustomers(db)).map((n) => n.toLowerCase()), ['ko aung', 'ma hla', 'u ba']);
  });

  test('date range includes both days and filters credit only', async () => {
    const order = (paid) => ({ items: [{ productId: beef.id, qty: 1 }], customerName: 'Ko Aung', paid });
    await checkout(db, order(6500), null, at('2026-10-31T17:20:00Z')); // Oct 31, 23:50 Myanmar: outside
    await checkout(db, order(6500), null, at('2026-10-31T17:31:00Z')); // Nov 1, 00:01 Myanmar
    await checkout(db, order(0), null, at('2026-11-02T10:00:00Z'));
    await checkout(db, order(6500), null, at('2026-11-03T17:31:00Z')); // Nov 4

    assert.equal((await listSales(db, { from: '2026-11-01', to: '2026-11-03' })).summary.count, 2);
    const credit = await listSales(db, { from: '2026-11-01', to: '2026-11-04', creditOnly: true });
    assert.equal(credit.sales.length, 1);
    assert.equal(credit.summary.credit, 6500);
    await assert.rejects(listSales(db, { from: '2026-11-05', to: '2026-11-01' }), { status: 400 });
  });
});

test('stock adjustments cannot go below zero', async () => {
  assert.equal((await adjustStock(db, pork.id, 5)).stock, 7);
  await assert.rejects(adjustStock(db, pork.id, -8), { status: 409 });
  assert.equal((await adjustStock(db, pork.id, -7)).stock, 0);
});

import assert from 'node:assert/strict';
import { createClient } from '@libsql/client';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { openDb } from '../src/db.js';
import { getSale, voidSale } from '../src/sales.js';

// A database as v0.1 created it: no users, payments, customer or void columns, old stock reasons.
test('upgrades an old database: existing sales count as fully paid and can be cancelled', async () => {
  const url = `file:${path.join(tmpdir(), `pos-migrate-${randomUUID()}.db`)}`;
  const old = createClient({ url });
  await old.executeMultiple(`
    CREATE TABLE products (id INTEGER PRIMARY KEY, sku TEXT NOT NULL UNIQUE, name TEXT NOT NULL, price INTEGER NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT '');
    CREATE TABLE sales (id INTEGER PRIMARY KEY, receipt_no TEXT NOT NULL UNIQUE, total INTEGER NOT NULL,
      item_count INTEGER NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE sale_items (id INTEGER PRIMARY KEY, sale_id INTEGER NOT NULL, product_id INTEGER NOT NULL, sku TEXT NOT NULL,
      name TEXT NOT NULL, unit_price INTEGER NOT NULL, qty INTEGER NOT NULL, line_total INTEGER NOT NULL);
    CREATE TABLE stock_movements (id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL, change INTEGER NOT NULL,
      reason TEXT NOT NULL CHECK (reason IN ('initial', 'restock', 'adjust', 'sale')), sale_id INTEGER, created_at TEXT NOT NULL DEFAULT '');
    INSERT INTO products (id, sku, name, price, stock) VALUES (1, 'BEEF', 'Dried Beef', 6500, 8);
    INSERT INTO sales (id, receipt_no, total, item_count, created_at) VALUES (1, '20261102-0001', 13000, 2, '2026-11-02T10:00:00.000Z');
    INSERT INTO sale_items VALUES (1, 1, 1, 'BEEF', 'Dried Beef', 6500, 2, 13000);
    INSERT INTO stock_movements (product_id, change, reason, sale_id) VALUES (1, -2, 'sale', 1);
  `);
  old.close();

  const db = await openDb(url);
  const sale = await getSale(db, 1);
  assert.equal(sale.paid, 13000);
  assert.equal(sale.credit, 0);
  await voidSale(db, 1, null); // needs the rebuilt stock_movements table
  assert.equal((await db.get('SELECT stock FROM products WHERE id = 1')).stock, 10);
  assert.equal((await db.all('SELECT * FROM stock_movements')).length, 2);
  db.close();

  // Opening again must not add a second payment.
  const again = await openDb(url);
  assert.equal((await getSale(again, 1)).paid, 13000);
  again.close();
});

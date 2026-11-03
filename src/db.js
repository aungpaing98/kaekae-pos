import { createClient } from '@libsql/client';

// Money is stored as whole kyats (INTEGER). Kyats have no sub-unit in everyday use.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  username      TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  display_name  TEXT    NOT NULL,
  password_hash TEXT    NOT NULL,
  role          TEXT    NOT NULL CHECK (role IN ('owner', 'cashier')),
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- id is a SHA-256 of the cookie token, so a leaked database cannot be used to log in.
CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT    PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users (id),
  expires_at TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS products (
  id         INTEGER PRIMARY KEY,
  sku        TEXT    NOT NULL UNIQUE,
  name       TEXT    NOT NULL,
  price      INTEGER NOT NULL CHECK (price >= 0),
  stock      INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  active     INTEGER NOT NULL DEFAULT 1,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- A cancelled (voided) sale keeps its row for the record but has its stock returned and is left out of totals.
CREATE TABLE IF NOT EXISTS sales (
  id            INTEGER PRIMARY KEY,
  receipt_no    TEXT    NOT NULL UNIQUE,
  total         INTEGER NOT NULL,
  item_count    INTEGER NOT NULL,
  customer_name TEXT,
  cashier_id    INTEGER REFERENCES users (id),
  created_at    TEXT    NOT NULL,
  updated_at    TEXT,
  updated_by    INTEGER REFERENCES users (id),
  voided_at     TEXT,
  voided_by     INTEGER REFERENCES users (id)
);
CREATE INDEX IF NOT EXISTS sales_created_at ON sales (created_at);

-- Money received for a sale: at checkout and any later payments toward credit. Credit = total - SUM(amount).
CREATE TABLE IF NOT EXISTS payments (
  id         INTEGER PRIMARY KEY,
  sale_id    INTEGER NOT NULL REFERENCES sales (id),
  amount     INTEGER NOT NULL CHECK (amount > 0),
  paid_at    TEXT    NOT NULL,
  created_by INTEGER REFERENCES users (id),
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS payments_sale_id ON payments (sale_id);

-- Name and price are copied at sale time so old receipts never change when a product is edited.
CREATE TABLE IF NOT EXISTS sale_items (
  id         INTEGER PRIMARY KEY,
  sale_id    INTEGER NOT NULL REFERENCES sales (id),
  product_id INTEGER NOT NULL REFERENCES products (id),
  sku        TEXT    NOT NULL,
  name       TEXT    NOT NULL,
  unit_price INTEGER NOT NULL,
  qty        INTEGER NOT NULL CHECK (qty > 0),
  line_total INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sale_items_sale_id ON sale_items (sale_id);

${stockMovementsTable('stock_movements')}
`;

// Every stock change, so the current count can always be explained.
function stockMovementsTable(name) {
  return `
CREATE TABLE IF NOT EXISTS ${name} (
  id         INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products (id),
  change     INTEGER NOT NULL,
  reason     TEXT    NOT NULL CHECK (reason IN ('initial', 'restock', 'adjust', 'sale', 'sale_edit', 'sale_void')),
  sale_id    INTEGER REFERENCES sales (id),
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);`;
}

// url: 'file:data/pos.db' locally, 'libsql://<db>.turso.io' (with authToken) for Turso.
export async function openDb(url, authToken) {
  const client = createClient({ url, authToken });
  const tableSql = async (name) =>
    (await client.execute({ sql: "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?", args: [name] })).rows[0]?.sql;
  const hadPayments = Boolean(await tableSql('payments'));

  await client.executeMultiple(SCHEMA);
  await migrate(client, { hadPayments, stockMovementsSql: await tableSql('stock_movements') });
  return wrap(client);
}

// Brings databases created by earlier versions up to the current schema.
async function migrate(client, { hadPayments, stockMovementsSql }) {
  const { rows } = await client.execute('PRAGMA table_info(sales)');
  const salesColumns = new Set(rows.map((row) => row.name));
  const newColumns = {
    customer_name: 'TEXT',
    cashier_id: 'INTEGER REFERENCES users (id)',
    updated_at: 'TEXT',
    updated_by: 'INTEGER REFERENCES users (id)',
    voided_at: 'TEXT',
    voided_by: 'INTEGER REFERENCES users (id)',
  };
  for (const [column, type] of Object.entries(newColumns)) {
    if (!salesColumns.has(column)) await client.execute(`ALTER TABLE sales ADD COLUMN ${column} ${type}`);
  }

  // Sales made before payments were tracked were paid in full at checkout.
  if (!hadPayments) {
    await client.execute(
      'INSERT INTO payments (sale_id, amount, paid_at, created_by) SELECT id, total, created_at, cashier_id FROM sales WHERE total > 0',
    );
  }

  // SQLite cannot change a CHECK constraint, so the table is rebuilt to allow the new reasons.
  if (stockMovementsSql && !stockMovementsSql.includes('sale_void')) {
    await client.batch(
      [
        stockMovementsTable('stock_movements_new'),
        'INSERT INTO stock_movements_new SELECT id, product_id, change, reason, sale_id, created_at FROM stock_movements',
        'DROP TABLE stock_movements',
        'ALTER TABLE stock_movements_new RENAME TO stock_movements',
      ],
      'write',
    );
  }
}

// Small helpers over a client or a transaction: all / get / run, returning plain objects.
function queries(executor) {
  const all = async (sql, ...args) => {
    const { columns, rows } = await executor.execute({ sql, args });
    return rows.map((row) => Object.fromEntries(columns.map((column) => [column, row[column]])));
  };
  return {
    all,
    get: async (sql, ...args) => (await all(sql, ...args))[0],
    run: async (sql, ...args) => {
      const { rowsAffected, lastInsertRowid } = await executor.execute({ sql, args });
      return { changes: rowsAffected, lastInsertRowid: lastInsertRowid === undefined ? undefined : Number(lastInsertRowid) };
    },
  };
}

function wrap(client) {
  return {
    ...queries(client),
    // fn receives a query object bound to the transaction. Write transactions lock the database, so keep them short.
    async transaction(fn) {
      const tx = await client.transaction('write');
      try {
        const result = await fn(queries(tx));
        await tx.commit();
        return result;
      } catch (err) {
        await tx.rollback().catch(() => {});
        throw err;
      } finally {
        tx.close();
      }
    },
    close: () => client.close(),
  };
}

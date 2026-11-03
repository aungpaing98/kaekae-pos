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

CREATE TABLE IF NOT EXISTS sales (
  id         INTEGER PRIMARY KEY,
  receipt_no TEXT    NOT NULL UNIQUE,
  total      INTEGER NOT NULL,
  item_count INTEGER NOT NULL,
  cashier_id INTEGER REFERENCES users (id),
  created_at TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS sales_created_at ON sales (created_at);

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

-- Every stock change, so the current count can always be explained.
CREATE TABLE IF NOT EXISTS stock_movements (
  id         INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products (id),
  change     INTEGER NOT NULL,
  reason     TEXT    NOT NULL CHECK (reason IN ('initial', 'restock', 'adjust', 'sale')),
  sale_id    INTEGER REFERENCES sales (id),
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
`;

// url: 'file:data/pos.db' locally, 'libsql://<db>.turso.io' (with authToken) for Turso.
export async function openDb(url, authToken) {
  const client = createClient({ url, authToken });
  await client.executeMultiple(SCHEMA);
  await migrate(client);
  return wrap(client);
}

// Databases created by v0.1 lack the columns added since.
async function migrate(client) {
  const { rows } = await client.execute('PRAGMA table_info(sales)');
  if (!rows.some((row) => row.name === 'cashier_id')) {
    await client.execute('ALTER TABLE sales ADD COLUMN cashier_id INTEGER REFERENCES users (id)');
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

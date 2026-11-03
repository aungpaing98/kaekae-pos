import { timeZone, utcOffset } from './config.js';
import { HttpError, requireInt } from './errors.js';
import { recordMovement } from './products.js';

// items: [{ productId, qty }]. Prices always come from the database, never from the client.
// Stock is checked and subtracted inside one transaction, so a sale is either recorded in full or not at all.
export async function checkout(db, items, cashierId, now = new Date()) {
  if (!Array.isArray(items) || items.length === 0) throw new HttpError(400, 'The order is empty');

  const qtyById = new Map();
  for (const item of items) {
    const id = requireInt(item?.productId, 'Product', { min: 1 });
    const qty = requireInt(item?.qty, 'Quantity', { min: 1 });
    qtyById.set(id, (qtyById.get(id) ?? 0) + qty);
  }

  return db.transaction(async (tx) => {
    const lines = [];
    const shortages = [];

    for (const [id, qty] of qtyById) {
      const product = await tx.get('SELECT * FROM products WHERE id = ?', id);
      if (!product || !product.active) throw new HttpError(409, `Product #${id} is no longer for sale`);
      if (product.stock < qty) shortages.push(`${product.name}: ${product.stock} left, ${qty} ordered`);
      lines.push({ product, qty, lineTotal: product.price * qty });
    }
    if (shortages.length) throw new HttpError(409, `Not enough stock. ${shortages.join('; ')}`);

    const total = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const itemCount = lines.reduce((sum, line) => sum + line.qty, 0);
    const { lastInsertRowid: saleId } = await tx.run(
      'INSERT INTO sales (receipt_no, total, item_count, cashier_id, created_at) VALUES (?, ?, ?, ?, ?)',
      await nextReceiptNo(tx, now),
      total,
      itemCount,
      cashierId ?? null,
      now.toISOString(),
    );

    for (const { product, qty, lineTotal } of lines) {
      await tx.run('UPDATE products SET stock = stock - ? WHERE id = ?', qty, product.id);
      await tx.run(
        'INSERT INTO sale_items (sale_id, product_id, sku, name, unit_price, qty, line_total) VALUES (?, ?, ?, ?, ?, ?, ?)',
        saleId,
        product.id,
        product.sku,
        product.name,
        product.price,
        qty,
        lineTotal,
      );
      await recordMovement(tx, product.id, -qty, 'sale', saleId);
    }

    return getSale(tx, saleId);
  });
}

const SALE_COLUMNS = 'sales.*, users.display_name AS cashier_name FROM sales LEFT JOIN users ON users.id = sales.cashier_id';

export async function getSale(db, id) {
  const sale = await db.get(`SELECT ${SALE_COLUMNS} WHERE sales.id = ?`, id);
  if (!sale) throw new HttpError(404, 'Sale not found');
  sale.items = await db.all('SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id', id);
  return sale;
}

// date: 'YYYY-MM-DD' in Myanmar time. Without a date, returns the 100 most recent sales.
export async function listSales(db, { date } = {}) {
  let sales;
  if (date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, 'Date must be YYYY-MM-DD');
    const start = new Date(`${date}T00:00:00${utcOffset}`);
    if (Number.isNaN(start.getTime())) throw new HttpError(400, 'Invalid date');
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    sales = await db.all(
      `SELECT ${SALE_COLUMNS} WHERE sales.created_at >= ? AND sales.created_at < ? ORDER BY sales.id DESC`,
      start.toISOString(),
      end.toISOString(),
    );
  } else {
    sales = await db.all(`SELECT ${SALE_COLUMNS} ORDER BY sales.id DESC LIMIT 100`);
  }
  return {
    sales,
    summary: { count: sales.length, total: sales.reduce((sum, sale) => sum + sale.total, 0) },
  };
}

// Receipt numbers restart each day: 20261103-0001, 20261103-0002, ...
async function nextReceiptNo(db, now) {
  const prefix = localDate(now).replaceAll('-', '');
  const last = await db.get(
    'SELECT receipt_no FROM sales WHERE receipt_no LIKE ? ORDER BY receipt_no DESC LIMIT 1',
    `${prefix}-%`,
  );
  const seq = last ? Number(last.receipt_no.split('-')[1]) + 1 : 1;
  return `${prefix}-${String(seq).padStart(4, '0')}`;
}

export function localDate(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

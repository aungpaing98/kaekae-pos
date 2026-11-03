import { timeZone, utcOffset } from './config.js';
import { HttpError, requireInt } from './errors.js';
import { recordMovement } from './products.js';

const DAY_MS = 24 * 60 * 60 * 1000;

// ---- Checkout ----

// input: { items: [{ productId, qty }], customerName?, paid? }. paid defaults to the full total.
// Prices always come from the database, never from the client.
// Stock is checked and subtracted inside one transaction, so a sale is either recorded in full or not at all.
export async function checkout(db, input, cashierId, now = new Date()) {
  const qtyById = combineItems(input?.items);
  const customerName = cleanName(input?.customerName);

  return db.transaction(async (tx) => {
    const lines = [];
    const shortages = [];

    for (const [id, qty] of qtyById) {
      const product = await tx.get('SELECT * FROM products WHERE id = ?', id);
      if (!product || !product.active) throw new HttpError(409, `Product #${id} is no longer for sale`);
      if (product.stock < qty) shortages.push(`${product.name}: ${product.stock} left, ${qty} ordered`);
      lines.push({ product, qty, unitPrice: product.price });
    }
    if (shortages.length) throw new HttpError(409, `Not enough stock. ${shortages.join('; ')}`);

    const { total, itemCount } = totals(lines);
    const paid = input?.paid === undefined || input.paid === '' ? total : requireInt(input.paid, 'Amount paid');
    checkCredit(total, paid, customerName);

    const { lastInsertRowid: saleId } = await tx.run(
      'INSERT INTO sales (receipt_no, total, item_count, customer_name, cashier_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      await nextReceiptNo(tx, now),
      total,
      itemCount,
      customerName,
      cashierId ?? null,
      now.toISOString(),
    );
    for (const { product, qty } of lines) {
      await tx.run('UPDATE products SET stock = stock - ? WHERE id = ?', qty, product.id);
      await recordMovement(tx, product.id, -qty, 'sale', saleId);
    }
    await insertLines(tx, saleId, lines);
    if (paid > 0) {
      await tx.run(
        'INSERT INTO payments (sale_id, amount, paid_at, created_by) VALUES (?, ?, ?, ?)',
        saleId,
        paid,
        now.toISOString(),
        cashierId ?? null,
      );
    }
    return getSale(tx, saleId);
  });
}

// ---- Edit and cancel (owner only; enforced in app.js) ----

// Replaces the items and/or customer of a sale. Stock moves by the difference only.
// Lines already on the sale keep the price they were sold at; newly added products use today's price.
export async function editSale(db, id, input, userId, now = new Date()) {
  const qtyById = input?.items === undefined ? null : combineItems(input.items, 'A sale needs at least one item. To remove it completely, cancel the transaction.');

  return db.transaction(async (tx) => {
    const sale = await getSale(tx, id);
    if (sale.voided_at) throw new HttpError(409, 'A cancelled transaction cannot be edited');

    let { total, item_count: itemCount } = sale;
    if (qtyById) {
      const oldLines = new Map(sale.items.map((item) => [item.product_id, item]));
      const lines = [];
      const shortages = [];

      for (const [productId, qty] of qtyById) {
        const old = oldLines.get(productId);
        const product = await tx.get('SELECT * FROM products WHERE id = ?', productId);
        if (!old && (!product || !product.active)) throw new HttpError(409, `Product #${productId} is no longer for sale`);
        const extra = qty - (old?.qty ?? 0);
        if (extra > 0 && product.stock < extra) shortages.push(`${product.name}: ${product.stock} left, ${extra} more needed`);
        lines.push(
          old
            ? { product: { id: productId, sku: old.sku, name: old.name }, qty, unitPrice: old.unit_price }
            : { product, qty, unitPrice: product.price },
        );
      }
      if (shortages.length) throw new HttpError(409, `Not enough stock. ${shortages.join('; ')}`);

      for (const productId of new Set([...oldLines.keys(), ...qtyById.keys()])) {
        const taken = (qtyById.get(productId) ?? 0) - (oldLines.get(productId)?.qty ?? 0);
        if (taken === 0) continue;
        await tx.run('UPDATE products SET stock = stock - ? WHERE id = ?', taken, productId);
        await recordMovement(tx, productId, -taken, 'sale_edit', id);
      }
      await tx.run('DELETE FROM sale_items WHERE sale_id = ?', id);
      await insertLines(tx, id, lines);
      ({ total, itemCount } = totals(lines));
    }

    const customerName = input?.customerName === undefined ? sale.customer_name : cleanName(input.customerName);
    if (sale.paid > total) {
      throw new HttpError(409, `Payments received (${sale.paid}) are more than the new total (${total}). Delete a payment first.`);
    }
    checkCredit(total, sale.paid, customerName);

    await tx.run(
      'UPDATE sales SET total = ?, item_count = ?, customer_name = ?, updated_at = ?, updated_by = ? WHERE id = ?',
      total,
      itemCount,
      customerName,
      now.toISOString(),
      userId ?? null,
      id,
    );
    return getSale(tx, id);
  });
}

// Cancels a sale: stock goes back, it drops out of totals and credit, but the record stays.
export async function voidSale(db, id, userId, now = new Date()) {
  return db.transaction(async (tx) => {
    const sale = await getSale(tx, id);
    if (sale.voided_at) throw new HttpError(409, 'This transaction is already cancelled');
    for (const item of sale.items) {
      await tx.run('UPDATE products SET stock = stock + ? WHERE id = ?', item.qty, item.product_id);
      await recordMovement(tx, item.product_id, item.qty, 'sale_void', id);
    }
    await tx.run('UPDATE sales SET voided_at = ?, voided_by = ? WHERE id = ?', now.toISOString(), userId ?? null, id);
    return getSale(tx, id);
  });
}

// ---- Payments toward credit ----

// date: 'YYYY-MM-DD' (Myanmar) when the money was received; defaults to now.
export async function addPayment(db, saleId, input, userId, now = new Date()) {
  const amount = requireInt(input?.amount, 'Payment amount', { min: 1 });

  return db.transaction(async (tx) => {
    const sale = await getSale(tx, saleId);
    if (sale.voided_at) throw new HttpError(409, 'This transaction is cancelled');
    if (amount > sale.credit) {
      throw new HttpError(400, sale.credit ? `Only ${sale.credit} Ks is still owed` : 'This sale is already fully paid');
    }
    const paidAt = paymentTime(input?.date, sale.created_at, now);
    await tx.run(
      'INSERT INTO payments (sale_id, amount, paid_at, created_by) VALUES (?, ?, ?, ?)',
      saleId,
      amount,
      paidAt,
      userId ?? null,
    );
    return getSale(tx, saleId);
  });
}

// For payments recorded by mistake (owner only; enforced in app.js).
export async function deletePayment(db, paymentId) {
  return db.transaction(async (tx) => {
    const payment = await tx.get('SELECT * FROM payments WHERE id = ?', paymentId);
    if (!payment) throw new HttpError(404, 'Payment not found');
    const sale = await getSale(tx, payment.sale_id);
    if (sale.voided_at) throw new HttpError(409, 'This transaction is cancelled');
    if (!sale.customer_name) throw new HttpError(409, 'Add the customer name to this sale before removing a payment');
    await tx.run('DELETE FROM payments WHERE id = ?', paymentId);
    return getSale(tx, payment.sale_id);
  });
}

function paymentTime(date, saleCreatedAt, now) {
  if (date === undefined || date === '' || date === localDate(now)) return now.toISOString();
  const start = parseLocalDate(date, 'Payment date');
  if (start.getTime() > now.getTime()) throw new HttpError(400, 'Payment date cannot be in the future');
  if (date < localDate(new Date(saleCreatedAt))) throw new HttpError(400, 'Payment date is before the sale');
  // A past day without a time: record it at noon, but never before the sale itself.
  const noon = new Date(start.getTime() + DAY_MS / 2).toISOString();
  return noon > saleCreatedAt ? noon : saleCreatedAt;
}

// ---- Reading ----

const SALE_SELECT = `
  SELECT sales.*,
         cashier.display_name AS cashier_name,
         editor.display_name  AS updated_by_name,
         voider.display_name  AS voided_by_name,
         COALESCE(paid.amount, 0) AS paid,
         -- A cancelled sale owes nothing.
         CASE WHEN sales.voided_at IS NULL THEN sales.total - COALESCE(paid.amount, 0) ELSE 0 END AS credit,
         paid.last_paid_at AS last_payment_at
    FROM sales
    LEFT JOIN users cashier ON cashier.id = sales.cashier_id
    LEFT JOIN users editor  ON editor.id  = sales.updated_by
    LEFT JOIN users voider  ON voider.id  = sales.voided_by
    LEFT JOIN (SELECT sale_id, SUM(amount) AS amount, MAX(paid_at) AS last_paid_at FROM payments GROUP BY sale_id) paid
           ON paid.sale_id = sales.id`;

export async function getSale(db, id) {
  const sale = await db.get(`${SALE_SELECT} WHERE sales.id = ?`, id);
  if (!sale) throw new HttpError(404, 'Sale not found');
  sale.items = await db.all('SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id', id);
  sale.payments = await db.all(
    `SELECT payments.*, users.display_name AS created_by_name
       FROM payments LEFT JOIN users ON users.id = payments.created_by
      WHERE sale_id = ? ORDER BY paid_at, payments.id`,
    id,
  );
  return sale;
}

// from / to: 'YYYY-MM-DD' in Myanmar time, both days included. Both default to today.
// Cancelled sales are listed only with includeVoided, and never count toward the summary.
export async function listSales(db, { from, to, creditOnly = false, includeVoided = false } = {}, now = new Date()) {
  from ||= localDate(now);
  to ||= from;
  const start = parseLocalDate(from, 'From date');
  const end = new Date(parseLocalDate(to, 'To date').getTime() + DAY_MS);
  if (end <= start) throw new HttpError(400, '"To" date is before "From" date');

  const conditions = ['sales.created_at >= ?', 'sales.created_at < ?'];
  if (!includeVoided || creditOnly) conditions.push('sales.voided_at IS NULL');
  if (creditOnly) conditions.push('sales.total - COALESCE(paid.amount, 0) > 0');
  const sales = await db.all(
    `${SALE_SELECT} WHERE ${conditions.join(' AND ')} ORDER BY sales.created_at DESC, sales.id DESC`,
    start.toISOString(),
    end.toISOString(),
  );

  const counted = sales.filter((sale) => !sale.voided_at);
  const sum = (key) => counted.reduce((total, sale) => total + sale[key], 0);
  return {
    from,
    to,
    sales,
    summary: { count: counted.length, total: sum('total'), paid: sum('paid'), credit: sum('credit') },
  };
}

// Unpaid credit per customer as it stood at the end of a month ('YYYY-MM', Myanmar time):
// sales made by then, minus payments received by then. Cancelled sales are left out.
export async function creditSummary(db, month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? '')) throw new HttpError(400, 'Month must be YYYY-MM');
  const [year, mon] = month.split('-').map(Number);
  const next = mon === 12 ? `${year + 1}-01` : `${year}-${String(mon + 1).padStart(2, '0')}`;
  const end = new Date(`${next}-01T00:00:00${utcOffset}`).toISOString();

  const customers = await db.all(
    `SELECT MIN(sales.customer_name) AS customer_name,
            COUNT(*) AS unpaid_sales,
            SUM(sales.total - COALESCE(paid.amount, 0)) AS credit,
            MIN(sales.created_at) AS oldest_sale_at
       FROM sales
       LEFT JOIN (SELECT sale_id, SUM(amount) AS amount FROM payments WHERE paid_at < ? GROUP BY sale_id) paid
              ON paid.sale_id = sales.id
      WHERE sales.voided_at IS NULL AND sales.created_at < ? AND sales.total - COALESCE(paid.amount, 0) > 0
      GROUP BY COALESCE(sales.customer_name, '') COLLATE NOCASE
      ORDER BY credit DESC`,
    end,
    end,
  );
  return {
    month,
    customers,
    total: customers.reduce((sum, customer) => sum + customer.credit, 0),
  };
}

// Names already used, for autocomplete so one customer is not typed three different ways.
export async function listCustomers(db) {
  const rows = await db.all(
    `SELECT MIN(customer_name) AS name FROM sales WHERE customer_name IS NOT NULL
      GROUP BY customer_name COLLATE NOCASE ORDER BY name LIMIT 1000`,
  );
  return rows.map((row) => row.name);
}

// ---- Helpers ----

function combineItems(items, emptyMessage = 'The order is empty') {
  if (!Array.isArray(items) || items.length === 0) throw new HttpError(400, emptyMessage);
  const qtyById = new Map();
  for (const item of items) {
    const id = requireInt(item?.productId, 'Product', { min: 1 });
    const qty = requireInt(item?.qty, 'Quantity', { min: 1 });
    qtyById.set(id, (qtyById.get(id) ?? 0) + qty);
  }
  return qtyById;
}

function totals(lines) {
  return {
    total: lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0),
    itemCount: lines.reduce((sum, line) => sum + line.qty, 0),
  };
}

async function insertLines(tx, saleId, lines) {
  for (const { product, qty, unitPrice } of lines) {
    await tx.run(
      'INSERT INTO sale_items (sale_id, product_id, sku, name, unit_price, qty, line_total) VALUES (?, ?, ?, ?, ?, ?, ?)',
      saleId,
      product.id,
      product.sku,
      product.name,
      unitPrice,
      qty,
      unitPrice * qty,
    );
  }
}

function checkCredit(total, paid, customerName) {
  if (paid > total) throw new HttpError(400, `Amount paid (${paid}) is more than the total (${total})`);
  if (paid < total && !customerName) throw new HttpError(400, 'Enter the customer name for a sale on credit');
}

function cleanName(value) {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  return name || null;
}

function parseLocalDate(value, field) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? new Date(`${value}T00:00:00${utcOffset}`) : null;
  if (!date || Number.isNaN(date.getTime())) throw new HttpError(400, `${field} must be a date (YYYY-MM-DD)`);
  return date;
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

// 'YYYY-MM-DD HH:mm' in Myanmar time.
export function localDateTime(date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

import ExcelJS from 'exceljs';
import { localDateTime } from './sales.js';

const MONEY = '#,##0';

// Same sortable columns as the Transactions page (public/js/sales.js).
const SORT_KEYS = new Set([
  'receipt_no',
  'created_at',
  'customer_name',
  'cashier_name',
  'item_count',
  'total',
  'paid',
  'credit',
  'last_payment_at',
]);

// Empty values always go last, whichever direction.
export function sortSales(sales, key = 'created_at', dir = 'desc') {
  if (!SORT_KEYS.has(key)) key = 'created_at';
  const sign = dir === 'asc' ? 1 : -1;
  return [...sales].sort((a, b) => {
    const x = a[key];
    const y = b[key];
    if (x == null || x === '') return y == null || y === '' ? 0 : 1;
    if (y == null || y === '') return -1;
    return sign * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y)));
  });
}

// 'kaekae_pos_transaction_20261103_1405.xlsx' (Myanmar time).
export function exportFileName(prefix, now = new Date()) {
  return `${prefix}_${localDateTime(now).replace(/[-:]/g, '').replace(' ', '_')}.xlsx`;
}

function addSheet(workbook, name, columns) {
  const sheet = workbook.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = columns.map(({ header, key, width, money }) => ({
    header,
    key,
    width,
    style: money ? { numFmt: MONEY } : {},
  }));
  sheet.getRow(1).font = { bold: true };
  return sheet;
}

const status = (sale) => (sale.voided_at ? 'Cancelled' : sale.credit > 0 ? 'Credit' : 'Paid');

// sales: as returned by listSales, already sorted. Items and payments are fetched for the same sales.
export async function salesWorkbook(db, { from, to, sales, summary }) {
  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();

  const main = addSheet(workbook, 'Transactions', [
    { header: 'Receipt no.', key: 'receipt_no', width: 16 },
    { header: 'Date', key: 'date', width: 18 },
    { header: 'Customer', key: 'customer_name', width: 24 },
    { header: 'Cashier', key: 'cashier_name', width: 18 },
    { header: 'Items', key: 'item_count', width: 8 },
    { header: 'Total (Ks)', key: 'total', width: 14, money: true },
    { header: 'Paid (Ks)', key: 'paid', width: 14, money: true },
    { header: 'Credit (Ks)', key: 'credit', width: 14, money: true },
    { header: 'Last payment', key: 'last_payment', width: 18 },
    { header: 'Status', key: 'status', width: 11 },
  ]);
  for (const sale of sales) {
    const row = main.addRow({
      ...sale,
      date: localDateTime(new Date(sale.created_at)),
      last_payment: sale.last_payment_at ? localDateTime(new Date(sale.last_payment_at)) : '',
      status: status(sale),
    });
    if (sale.voided_at) row.font = { color: { argb: 'FF888888' }, strike: true };
  }
  const totalRow = main.addRow({
    receipt_no: `Total (${from} to ${to})`,
    item_count: summary.count === 1 ? '1 sale' : `${summary.count} sales`,
    total: summary.total,
    paid: summary.paid,
    credit: summary.credit,
  });
  totalRow.font = { bold: true };

  const ids = sales.map((sale) => sale.id);
  const byId = new Map(sales.map((sale) => [sale.id, sale]));

  const items = addSheet(workbook, 'Items', [
    { header: 'Receipt no.', key: 'receipt_no', width: 16 },
    { header: 'Date', key: 'date', width: 18 },
    { header: 'SKU', key: 'sku', width: 14 },
    { header: 'Product', key: 'name', width: 28 },
    { header: 'Qty', key: 'qty', width: 8 },
    { header: 'Unit price (Ks)', key: 'unit_price', width: 15, money: true },
    { header: 'Amount (Ks)', key: 'line_total', width: 14, money: true },
    { header: 'Status', key: 'status', width: 11 },
  ]);
  const position = new Map(ids.map((id, index) => [id, index]));
  const itemRows = (await rowsFor(db, 'SELECT * FROM sale_items WHERE sale_id IN (?)', ids)).sort(
    (a, b) => position.get(a.sale_id) - position.get(b.sale_id) || a.id - b.id,
  );
  for (const item of itemRows) {
    const sale = byId.get(item.sale_id);
    items.addRow({ ...item, receipt_no: sale.receipt_no, date: localDateTime(new Date(sale.created_at)), status: status(sale) });
  }

  const payments = addSheet(workbook, 'Payments', [
    { header: 'Receipt no.', key: 'receipt_no', width: 16 },
    { header: 'Customer', key: 'customer_name', width: 24 },
    { header: 'Payment date', key: 'date', width: 18 },
    { header: 'Amount (Ks)', key: 'amount', width: 14, money: true },
    { header: 'Recorded by', key: 'created_by_name', width: 18 },
    { header: 'Status', key: 'status', width: 11 },
  ]);
  const paymentRows = await rowsFor(
    db,
    `SELECT payments.*, users.display_name AS created_by_name
       FROM payments LEFT JOIN users ON users.id = payments.created_by
      WHERE sale_id IN (?) ORDER BY paid_at, payments.id`,
    ids,
  );
  for (const payment of paymentRows) {
    const sale = byId.get(payment.sale_id);
    payments.addRow({
      ...payment,
      receipt_no: sale.receipt_no,
      customer_name: sale.customer_name,
      date: localDateTime(new Date(payment.paid_at)),
      status: status(sale),
    });
  }

  return workbook.xlsx.writeBuffer();
}

export async function creditWorkbook({ month, customers, total }) {
  const workbook = new ExcelJS.Workbook();
  const sheet = addSheet(workbook, `Credit ${month}`, [
    { header: 'Customer', key: 'customer', width: 28 },
    { header: 'Unpaid sales', key: 'unpaid_sales', width: 14 },
    { header: 'Credit owed (Ks)', key: 'credit', width: 18, money: true },
    { header: 'Oldest unpaid sale', key: 'oldest', width: 20 },
  ]);
  for (const customer of customers) {
    sheet.addRow({
      ...customer,
      customer: customer.customer_name ?? '(no name)',
      oldest: localDateTime(new Date(customer.oldest_sale_at)),
    });
  }
  sheet.addRow({ customer: `Total owed at end of ${month}`, credit: total }).font = { bold: true };
  return workbook.xlsx.writeBuffer();
}

// SQLite limits the number of ? per statement, so long id lists are queried in chunks.
async function rowsFor(db, sql, ids, chunk = 500) {
  const rows = [];
  for (let i = 0; i < ids.length; i += chunk) {
    const part = ids.slice(i, i + chunk);
    rows.push(...(await db.all(sql.replace('IN (?)', `IN (${part.map(() => '?').join(', ')})`), ...part)));
  }
  return rows;
}

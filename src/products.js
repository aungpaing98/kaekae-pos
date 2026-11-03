import { HttpError, requireInt, requireText } from './errors.js';

// db can be the database or a transaction from db.transaction().

export function listProducts(db, { q = '', includeInactive = false } = {}) {
  const like = `%${q.trim()}%`;
  return db.all(
    'SELECT * FROM products WHERE (? OR active = 1) AND (sku LIKE ? OR name LIKE ?) ORDER BY name',
    includeInactive ? 1 : 0,
    like,
    like,
  );
}

export async function getProduct(db, id) {
  const product = await db.get('SELECT * FROM products WHERE id = ?', id);
  if (!product) throw new HttpError(404, 'Product not found');
  return product;
}

export async function createProduct(db, input) {
  const sku = requireText(input.sku, 'SKU');
  const name = requireText(input.name, 'Name');
  const price = requireInt(input.price, 'Price');
  const stock = requireInt(input.stock ?? 0, 'Stock');

  return db.transaction(async (tx) => {
    const { lastInsertRowid: id } = await tx.run(
      'INSERT INTO products (sku, name, price, stock) VALUES (?, ?, ?, ?)',
      sku,
      name,
      price,
      stock,
    );
    if (stock > 0) await recordMovement(tx, id, stock, 'initial');
    return getProduct(tx, id);
  });
}

// Stock is not editable here; it only changes through adjustStock or a sale, so every change is logged.
export async function updateProduct(db, id, input) {
  const current = await getProduct(db, id);
  const sku = input.sku === undefined ? current.sku : requireText(input.sku, 'SKU');
  const name = input.name === undefined ? current.name : requireText(input.name, 'Name');
  const price = input.price === undefined ? current.price : requireInt(input.price, 'Price');
  const active = input.active === undefined ? current.active : input.active ? 1 : 0;

  await db.run('UPDATE products SET sku = ?, name = ?, price = ?, active = ? WHERE id = ?', sku, name, price, active, id);
  return getProduct(db, id);
}

// Positive change = restock, negative = correction (damaged, miscounted).
export async function adjustStock(db, id, change) {
  change = requireInt(change, 'Quantity', { min: -Infinity });
  if (change === 0) throw new HttpError(400, 'Quantity cannot be 0');

  return db.transaction(async (tx) => {
    const product = await getProduct(tx, id);
    if (product.stock + change < 0) throw new HttpError(409, `Only ${product.stock} of ${product.name} in stock`);
    await tx.run('UPDATE products SET stock = stock + ? WHERE id = ?', change, id);
    await recordMovement(tx, id, change, change > 0 ? 'restock' : 'adjust');
    return getProduct(tx, id);
  });
}

export function recordMovement(db, productId, change, reason, saleId = null) {
  return db.run(
    'INSERT INTO stock_movements (product_id, change, reason, sale_id) VALUES (?, ?, ?, ?)',
    productId,
    change,
    reason,
    saleId,
  );
}

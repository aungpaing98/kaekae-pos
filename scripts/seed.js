// Adds a few sample products so the till can be tried out. Does nothing if products already exist.
import { mkdirSync } from 'node:fs';
import { openDb } from '../src/db.js';
import { createProduct } from '../src/products.js';

const dbUrl = process.env.TURSO_DATABASE_URL;
if (!dbUrl) mkdirSync('data', { recursive: true });
const db = await openDb(dbUrl ?? 'file:data/pos.db', process.env.TURSO_AUTH_TOKEN);

const { n } = await db.get('SELECT COUNT(*) AS n FROM products');
if (n > 0) {
  console.log(`Database already has ${n} products; nothing added.`);
} else {
  const samples = [
    { sku: 'BEEF100', name: 'Dried Beef 100g', price: 6500, stock: 40 },
    { sku: 'BEEF250', name: 'Dried Beef 250g', price: 15000, stock: 20 },
    { sku: 'SPBEEF100', name: 'Spicy Dried Beef 100g', price: 7000, stock: 30 },
    { sku: 'PORK100', name: 'Dried Pork 100g', price: 5500, stock: 25 },
    { sku: 'FISH200', name: 'Dried Fish 200g', price: 8000, stock: 3 },
  ];
  for (const sample of samples) await createProduct(db, sample);
  console.log(`Added ${samples.length} sample products.`);
}
db.close();

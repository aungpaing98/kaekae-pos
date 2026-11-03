import { mkdirSync } from 'node:fs';
import { createApp } from './app.js';
import { ensureOwner } from './auth.js';
import { openDb } from './db.js';

const production = process.env.NODE_ENV === 'production';
const dbUrl = process.env.TURSO_DATABASE_URL;

// Free hosts wipe local files on restart, so production must use Turso or every sale would be lost.
if (production && !dbUrl) {
  console.error('TURSO_DATABASE_URL is not set. Refusing to start with a local database in production.');
  process.exit(1);
}
if (!dbUrl) mkdirSync('data', { recursive: true });

const db = await openDb(dbUrl ?? 'file:data/pos.db', process.env.TURSO_AUTH_TOKEN);
await ensureOwner(db, { username: process.env.OWNER_USERNAME, password: process.env.OWNER_PASSWORD });

const port = Number(process.env.PORT ?? 3000);
createApp(db, { secureCookies: production }).listen(port, () => {
  console.log(`POS running at http://localhost:${port}  (database: ${dbUrl ? 'Turso' : 'data/pos.db'})`);
});

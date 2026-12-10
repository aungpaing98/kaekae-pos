import express from 'express';
import path from 'node:path';
import { createUser, getSessionUser, listUsers, login, logout, updateUser } from './auth.js';
import { shop, timeZone } from './config.js';
import { HttpError } from './errors.js';
import { adjustStock, createProduct, listProducts, updateProduct } from './products.js';
import { creditWorkbook, exportFileName, salesWorkbook, sortSales } from './export.js';
import {
  addPayment,
  checkout,
  creditSummary,
  deletePayment,
  editSale,
  getSale,
  listCustomers,
  listSales,
  voidSale,
} from './sales.js';

const publicDir = path.join(import.meta.dirname, '..', 'public');
const COOKIE = 'pos_session';

// Reachable without logging in: the login page and what it loads.
const OPEN_PATHS = new Set([
  '/healthz',
  '/login.html',
  '/css/app.css',
  '/js/login.js',
  '/js/common.js',
  '/js/lang.js',
  '/js/i18n.js',
  '/js/my.js',
  '/manifest.webmanifest',
  '/icons/icon-180.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
]);
const OWNER_PAGES = new Set(['/products.html', '/users.html']);

export function createApp(db, { secureCookies = false } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render terminates HTTPS in front of the app
  app.use(express.json());

  app.get('/healthz', (req, res) => res.send('ok'));

  app.use(async (req, res, next) => {
    req.token = readCookie(req, COOKIE);
    req.user = await getSessionUser(db, req.token);
    next();
  });

  app.post('/api/login', loginLimiter(), async (req, res) => {
    const { token, expiresAt, user } = await login(db, req.body?.username, req.body?.password);
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: secureCookies, expires: expiresAt, path: '/' });
    res.json(user);
  });
  app.post('/api/logout', async (req, res) => {
    await logout(db, req.token);
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  app.use((req, res, next) => {
    if (OPEN_PATHS.has(req.path)) return next();
    if (!req.user) {
      if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Please log in' });
      return res.redirect('/login.html');
    }
    if (OWNER_PAGES.has(req.path) && req.user.role !== 'owner') return res.redirect('/');
    next();
  });

  app.use(express.static(publicDir));

  const ownerOnly = (req, res, next) =>
    req.user.role === 'owner' ? next() : res.status(403).json({ error: 'Only the owner can do this' });

  app.get('/api/me', (req, res) => res.json(req.user));
  app.get('/api/config', (req, res) => res.json({ shop, timeZone }));

  app.get('/api/products', async (req, res) => {
    res.json(await listProducts(db, { q: String(req.query.q ?? ''), includeInactive: req.query.all === '1' }));
  });
  app.post('/api/products', ownerOnly, async (req, res) => res.status(201).json(await createProduct(db, req.body ?? {})));
  app.put('/api/products/:id', ownerOnly, async (req, res) => {
    res.json(await updateProduct(db, Number(req.params.id), req.body ?? {}));
  });
  app.post('/api/products/:id/stock', ownerOnly, async (req, res) => {
    res.json(await adjustStock(db, Number(req.params.id), req.body?.change));
  });

  const salesFilter = (query) => ({
    from: query.from,
    to: query.to,
    creditOnly: query.credit === '1',
    includeVoided: query.voided === '1',
  });
  const sendXlsx = (res, fileName, buffer) => {
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${fileName}"`,
    });
    res.send(Buffer.from(buffer));
  };

  app.get('/api/sales', async (req, res) => res.json(await listSales(db, salesFilter(req.query))));
  app.get('/api/sales/export', async (req, res) => {
    const result = await listSales(db, salesFilter(req.query));
    result.sales = sortSales(result.sales, req.query.sort, req.query.dir);
    sendXlsx(res, exportFileName('kaekae_pos_transaction'), await salesWorkbook(db, result));
  });
  app.get('/api/sales/:id', async (req, res) => res.json(await getSale(db, Number(req.params.id))));
  app.post('/api/sales', async (req, res) => res.status(201).json(await checkout(db, req.body ?? {}, req.user.id)));
  app.put('/api/sales/:id', ownerOnly, async (req, res) => {
    res.json(await editSale(db, Number(req.params.id), req.body ?? {}, req.user.id));
  });
  app.post('/api/sales/:id/void', ownerOnly, async (req, res) => res.json(await voidSale(db, Number(req.params.id), req.user.id)));
  app.post('/api/sales/:id/payments', async (req, res) => {
    res.status(201).json(await addPayment(db, Number(req.params.id), req.body ?? {}, req.user.id));
  });
  app.delete('/api/payments/:id', ownerOnly, async (req, res) => res.json(await deletePayment(db, Number(req.params.id))));

  app.get('/api/customers', async (req, res) => res.json(await listCustomers(db)));
  app.get('/api/credit', async (req, res) => res.json(await creditSummary(db, req.query.month)));
  app.get('/api/credit/export', async (req, res) => {
    const summary = await creditSummary(db, req.query.month);
    sendXlsx(res, exportFileName(`kaekae_pos_credit_${summary.month.replace('-', '')}`), await creditWorkbook(summary));
  });

  app.get('/api/users', ownerOnly, async (req, res) => res.json(await listUsers(db)));
  app.post('/api/users', ownerOnly, async (req, res) => res.status(201).json(await createUser(db, req.body ?? {})));
  app.put('/api/users/:id', ownerOnly, async (req, res) => {
    res.json(await updateUser(db, Number(req.params.id), req.body ?? {}, req.user.id));
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    if (/UNIQUE constraint failed: products\.sku/.test(err.message)) {
      return res.status(409).json({ error: 'That SKU is already used by another product' });
    }
    if (/UNIQUE constraint failed: users\.username/.test(err.message)) {
      return res.status(409).json({ error: 'That username is already taken' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}

function readCookie(req, name) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

// Slows password guessing: 10 failed attempts per IP per 15 minutes. In memory, so it resets on restart.
function loginLimiter({ max = 10, windowMs = 15 * 60 * 1000 } = {}) {
  const failures = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const entry = failures.get(req.ip);
    if (entry && entry.resetAt < now) failures.delete(req.ip);
    if ((failures.get(req.ip)?.count ?? 0) >= max) {
      return res.status(429).json({ error: 'Too many failed attempts. Try again in 15 minutes.' });
    }
    res.on('finish', () => {
      if (res.statusCode !== 401) return;
      const current = failures.get(req.ip) ?? { count: 0, resetAt: now + windowMs };
      current.count += 1;
      failures.set(req.ip, current);
    });
    next();
  };
}

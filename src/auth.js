import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError, requireText } from './errors.js';

const scryptAsync = promisify(scrypt);
const SESSION_HOURS = 12; // one shop day; staff log in again the next morning
const ROLES = ['owner', 'cashier'];
const USER_COLUMNS = 'id, username, display_name, role, active, created_at';

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, saltHex, hashHex] = String(stored).split('$');
  if (scheme !== 'scrypt') return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(actual, expected);
}

function requirePassword(value) {
  if (typeof value !== 'string' || value.length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
  return value;
}

function requireRole(value) {
  if (!ROLES.includes(value)) throw new HttpError(400, 'Role must be owner or cashier');
  return value;
}

const tokenId = (token) => createHash('sha256').update(token).digest('hex');

// ---- Sessions ----

// Returns { token, user } or throws 401. The same message for unknown user and wrong password.
export async function login(db, username, password) {
  const user = await db.get('SELECT * FROM users WHERE username = ? AND active = 1', String(username ?? '').trim());
  const ok = user && typeof password === 'string' && (await verifyPassword(password, user.password_hash));
  if (!ok) throw new HttpError(401, 'Wrong username or password');

  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
  await db.run('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)', tokenId(token), user.id, expiresAt.toISOString());
  await db.run('DELETE FROM sessions WHERE expires_at < ?', new Date().toISOString());
  return { token, expiresAt, user: publicUser(user) };
}

export async function getSessionUser(db, token) {
  if (!token) return null;
  const user = await db.get(
    `SELECT users.id, users.username, users.display_name, users.role, users.active, users.created_at
       FROM sessions JOIN users ON users.id = sessions.user_id
      WHERE sessions.id = ? AND sessions.expires_at > ? AND users.active = 1`,
    tokenId(token),
    new Date().toISOString(),
  );
  return user ?? null;
}

export async function logout(db, token) {
  if (token) await db.run('DELETE FROM sessions WHERE id = ?', tokenId(token));
}

// ---- Users ----

const publicUser = ({ id, username, display_name, role, active, created_at }) => ({
  id,
  username,
  display_name,
  role,
  active,
  created_at,
});

export function listUsers(db) {
  return db.all(`SELECT ${USER_COLUMNS} FROM users ORDER BY active DESC, display_name`);
}

async function getUser(db, id) {
  const user = await db.get(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`, id);
  if (!user) throw new HttpError(404, 'User not found');
  return user;
}

export async function createUser(db, input) {
  const username = requireText(input.username, 'Username');
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
    throw new HttpError(400, 'Username must be 3-32 letters, numbers, dots, dashes or underscores');
  }
  const displayName = requireText(input.displayName, 'Name');
  const role = requireRole(input.role ?? 'cashier');
  const passwordHash = await hashPassword(requirePassword(input.password));
  const { lastInsertRowid } = await db.run(
    'INSERT INTO users (username, display_name, password_hash, role) VALUES (?, ?, ?, ?)',
    username,
    displayName,
    passwordHash,
    role,
  );
  return getUser(db, lastInsertRowid);
}

// actorId: the owner making the change. Owners cannot lock themselves out, and the shop always keeps an active owner.
export async function updateUser(db, id, input, actorId) {
  const current = await getUser(db, id);
  const displayName = input.displayName === undefined ? current.display_name : requireText(input.displayName, 'Name');
  const role = input.role === undefined ? current.role : requireRole(input.role);
  const active = input.active === undefined ? current.active : input.active ? 1 : 0;

  const losesOwner = current.role === 'owner' && current.active && (role !== 'owner' || !active);
  if (losesOwner) {
    if (id === actorId) throw new HttpError(409, 'You cannot remove your own owner access');
    const { n } = await db.get("SELECT COUNT(*) AS n FROM users WHERE role = 'owner' AND active = 1");
    if (n <= 1) throw new HttpError(409, 'The shop needs at least one active owner');
  }

  await db.run('UPDATE users SET display_name = ?, role = ?, active = ? WHERE id = ?', displayName, role, active, id);
  if (input.password !== undefined) {
    await db.run('UPDATE users SET password_hash = ? WHERE id = ?', await hashPassword(requirePassword(input.password)), id);
  }
  // Signs the user out everywhere when their access or password changes.
  if (!active || role !== current.role || input.password !== undefined) {
    await db.run('DELETE FROM sessions WHERE user_id = ?', id);
  }
  return getUser(db, id);
}

// First start: creates the owner account from OWNER_USERNAME / OWNER_PASSWORD when there are no users yet.
export async function ensureOwner(db, { username, password }) {
  const { n } = await db.get('SELECT COUNT(*) AS n FROM users');
  if (n > 0) return null;
  if (!username || !password) {
    console.warn('No user accounts exist. Set OWNER_USERNAME and OWNER_PASSWORD and restart to create the owner.');
    return null;
  }
  const owner = await createUser(db, { username, password, displayName: username, role: 'owner' });
  console.log(`Created owner account "${owner.username}".`);
  return owner;
}

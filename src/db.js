const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const RESERVED_SLUGS = new Set([
  'api',
  'app',
  'assets',
  'screenshots',
  'login',
  'register',
  'sw.js',
  'index.html',
  'viewer.html',
  'app.js',
  'icon-192.png',
  'icon-512.png',
  'favicon.ico',
]);

let _pgSql = null;
let _pgSchemaPromise = null;
let _sqliteDb = null;

function isPostgres() {
  return Boolean(process.env.DATABASE_URL);
}

function getSql() {
  if (!_pgSql) {
    const { neon } = require('@neondatabase/serverless');
    _pgSql = neon(process.env.DATABASE_URL);
  }
  return _pgSql;
}

function getSqliteDb() {
  if (!_sqliteDb) {
    const { DatabaseSync } = require('node:sqlite');
    const dataDir = path.join(__dirname, '..', 'data');
    fs.mkdirSync(dataDir, { recursive: true });
    _sqliteDb = new DatabaseSync(path.join(dataDir, 'abuelos.db'));
    _sqliteDb.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        expires_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS apps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        owner_id INTEGER NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        private_token TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        theme TEXT NOT NULL DEFAULT 'eda-turquesa',
        owner_only INTEGER NOT NULL DEFAULT 0,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);
    // Migration helper if local SQLite existed without slug column
    const cols = _sqliteDb.prepare('PRAGMA table_info(apps)').all();
    if (!cols.some((c) => c.name === 'slug')) {
      _sqliteDb.exec('ALTER TABLE apps ADD COLUMN slug TEXT');
      const rows = _sqliteDb.prepare('SELECT id, title, private_token FROM apps').all();
      for (const r of rows) {
        const s = slugifyAppName(r.title || `app-${r.id}`, { autoPrefix: true }) + '-' + r.id;
        _sqliteDb.prepare('UPDATE apps SET slug = ? WHERE id = ?').run(s, r.id);
      }
      _sqliteDb.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_apps_slug ON apps(slug)');
    }
  }
  return _sqliteDb;
}

async function ensureSchema() {
  if (!isPostgres()) {
    getSqliteDb();
    return;
  }
  if (_pgSchemaPromise) return _pgSchemaPromise;
  const sql = getSql();
  _pgSchemaPromise = (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS apps (
        id SERIAL PRIMARY KEY,
        owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        slug TEXT UNIQUE NOT NULL,
        private_token TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        theme TEXT NOT NULL DEFAULT 'eda-turquesa',
        owner_only BOOLEAN NOT NULL DEFAULT FALSE,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `;
  })().catch((err) => {
    _pgSchemaPromise = null;
    throw err;
  });
  return _pgSchemaPromise;
}

function generateToken(bytes = 24) {
  return crypto.randomBytes(bytes).toString('base64url');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

/**
 * Normalizes a custom slug or grandparent name into a URL-safe lowercase slug.
 */
function slugifyAppName(rawSlugOrName, { autoPrefix = true } = {}) {
  let clean = String(rawSlugOrName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');

  if (!clean) clean = 'mi-abuelo';
  if (autoPrefix && !clean.startsWith('app-')) {
    clean = `app-${clean}`;
  }
  if (RESERVED_SLUGS.has(clean)) {
    clean = `app-${clean}`;
  }
  return clean;
}

async function isSlugTaken(slug, excludeAppId = null) {
  await ensureSchema();
  if (isPostgres()) {
    const sql = getSql();
    const rows = excludeAppId
      ? await sql`SELECT id FROM apps WHERE slug = ${slug} AND id != ${excludeAppId} LIMIT 1`
      : await sql`SELECT id FROM apps WHERE slug = ${slug} LIMIT 1`;
    return rows.length > 0;
  }
  const db = getSqliteDb();
  const row = excludeAppId
    ? db.prepare('SELECT id FROM apps WHERE slug = ? AND id != ? LIMIT 1').get(slug, excludeAppId)
    : db.prepare('SELECT id FROM apps WHERE slug = ? LIMIT 1').get(slug);
  return Boolean(row);
}

async function ensureUniqueSlug(desiredSlug, excludeAppId = null) {
  const base = desiredSlug;
  let candidate = base;
  let counter = 2;
  while (await isSlugTaken(candidate, excludeAppId)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

// ─── USERS ────────────────────────────────────────────────────────────────────

async function createUser({ name, email, password }) {
  await ensureSchema();
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = hashPassword(password);
  const now = new Date().toISOString();

  if (isPostgres()) {
    const sql = getSql();
    const rows = await sql`
      INSERT INTO users (name, email, password_hash, created_at)
      VALUES (${name.trim()}, ${normalizedEmail}, ${passwordHash}, ${now})
      RETURNING id, name, email, created_at
    `;
    return rows[0];
  }

  const db = getSqliteDb();
  const res = db
    .prepare('INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)')
    .run(name.trim(), normalizedEmail, passwordHash, now);
  return {
    id: Number(res.lastInsertRowid),
    name: name.trim(),
    email: normalizedEmail,
    created_at: now,
  };
}

async function findUserByEmail(email) {
  await ensureSchema();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (isPostgres()) {
    const sql = getSql();
    const rows = await sql`SELECT * FROM users WHERE email = ${normalizedEmail} LIMIT 1`;
    return rows[0] || null;
  }
  return getSqliteDb().prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail) || null;
}

async function findUserById(id) {
  await ensureSchema();
  if (isPostgres()) {
    const sql = getSql();
    const rows = await sql`SELECT id, name, email, created_at FROM users WHERE id = ${id} LIMIT 1`;
    return rows[0] || null;
  }
  return (
    getSqliteDb().prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(id) ||
    null
  );
}

/**
 * Finds an existing user by email or creates one with a random unguessable password
 * for federated sign-in providers (such as Firebase Google Sign-In).
 */
async function upsertUserByEmail({ name, email }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const existing = await findUserByEmail(normalizedEmail);
  if (existing) {
    return {
      id: Number(existing.id),
      name: existing.name,
      email: existing.email,
      created_at: existing.created_at,
    };
  }
  const randomPassword = crypto.randomBytes(24).toString('hex');
  const displayName = String(name || '').trim() || normalizedEmail.split('@')[0];
  return createUser({ name: displayName, email: normalizedEmail, password: randomPassword });
}

// ─── SESSIONS ─────────────────────────────────────────────────────────────────

async function createSession(userId) {
  await ensureSchema();
  const token = generateToken(32);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  if (isPostgres()) {
    const sql = getSql();
    await sql`
      INSERT INTO sessions (token, user_id, expires_at)
      VALUES (${token}, ${userId}, ${expiresAt})
    `;
    return { token, expiresAt };
  }
  getSqliteDb()
    .prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .run(token, userId, expiresAt);
  return { token, expiresAt };
}

async function deleteSession(token) {
  if (!token) return;
  await ensureSchema();
  if (isPostgres()) {
    const sql = getSql();
    await sql`DELETE FROM sessions WHERE token = ${token}`;
    return;
  }
  getSqliteDb().prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

async function getSessionUser(token) {
  if (!token) return null;
  await ensureSchema();
  let row;
  if (isPostgres()) {
    const sql = getSql();
    const rows = await sql`
      SELECT u.id, u.name, u.email, u.created_at, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ${token}
      LIMIT 1
    `;
    row = rows[0] || null;
  } else {
    row =
      getSqliteDb()
        .prepare(
          `SELECT u.id, u.name, u.email, u.created_at, s.expires_at
           FROM sessions s
           JOIN users u ON u.id = s.user_id
           WHERE s.token = ?`
        )
        .get(token) || null;
  }

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await deleteSession(token);
    return null;
  }
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    created_at: row.created_at,
  };
}

// ─── APPS ─────────────────────────────────────────────────────────────────────

function mapAppRow(row) {
  if (!row) return null;
  let data = {};
  try {
    data = JSON.parse(row.data_json);
  } catch {
    data = {};
  }
  return {
    id: Number(row.id),
    owner_id: Number(row.owner_id),
    slug: row.slug,
    private_token: row.private_token,
    title: row.title,
    theme: row.theme,
    owner_only: Boolean(row.owner_only),
    data,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function listAppsByOwner(ownerId) {
  await ensureSchema();
  if (isPostgres()) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM apps WHERE owner_id = ${ownerId} ORDER BY updated_at DESC
    `;
    return rows.map(mapAppRow);
  }
  const rows = getSqliteDb()
    .prepare('SELECT * FROM apps WHERE owner_id = ? ORDER BY updated_at DESC')
    .all(ownerId);
  return rows.map(mapAppRow);
}

async function createApp(ownerId, { title, slug, theme, owner_only, data }) {
  await ensureSchema();
  const now = new Date().toISOString();
  const privateToken = generateToken(24);
  const cleanTitle = String(title || 'Mi App para Abuelos').trim();
  const baseSlug = slug && String(slug).trim()
    ? slugifyAppName(slug, { autoPrefix: false })
    : slugifyAppName(data?.nombre || cleanTitle, { autoPrefix: true });
  const uniqueSlug = await ensureUniqueSlug(baseSlug);
  const cleanTheme = String(theme || 'eda-turquesa');
  const dataJson = JSON.stringify(data || {});

  if (isPostgres()) {
    const sql = getSql();
    const rows = await sql`
      INSERT INTO apps (owner_id, slug, private_token, title, theme, owner_only, data_json, created_at, updated_at)
      VALUES (${ownerId}, ${uniqueSlug}, ${privateToken}, ${cleanTitle}, ${cleanTheme}, ${Boolean(owner_only)}, ${dataJson}, ${now}, ${now})
      RETURNING *
    `;
    return mapAppRow(rows[0]);
  }

  const db = getSqliteDb();
  const res = db
    .prepare(
      `INSERT INTO apps (owner_id, slug, private_token, title, theme, owner_only, data_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(ownerId, uniqueSlug, privateToken, cleanTitle, cleanTheme, owner_only ? 1 : 0, dataJson, now, now);
  return getAppByIdForOwner(Number(res.lastInsertRowid), ownerId);
}

async function getAppByIdForOwner(id, ownerId) {
  await ensureSchema();
  if (isPostgres()) {
    const sql = getSql();
    const rows = await sql`SELECT * FROM apps WHERE id = ${id} AND owner_id = ${ownerId} LIMIT 1`;
    return mapAppRow(rows[0]);
  }
  const row = getSqliteDb()
    .prepare('SELECT * FROM apps WHERE id = ? AND owner_id = ?')
    .get(id, ownerId);
  return mapAppRow(row);
}

async function getAppBySlugOrToken(slugOrToken) {
  await ensureSchema();
  const key = String(slugOrToken || '').trim();
  if (!key) return null;
  if (isPostgres()) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM apps WHERE slug = ${key} OR private_token = ${key} LIMIT 1
    `;
    return mapAppRow(rows[0]);
  }
  const row = getSqliteDb()
    .prepare('SELECT * FROM apps WHERE slug = ? OR private_token = ? LIMIT 1')
    .get(key, key);
  return mapAppRow(row);
}

async function updateApp(id, ownerId, { title, slug, theme, owner_only, data }) {
  const existing = await getAppByIdForOwner(id, ownerId);
  if (!existing) return null;
  const now = new Date().toISOString();
  const nextTitle = title !== undefined ? String(title).trim() : existing.title;
  const nextTheme = theme !== undefined ? String(theme) : existing.theme;
  const nextOwnerOnly = owner_only !== undefined ? Boolean(owner_only) : existing.owner_only;
  const nextDataJson = data !== undefined ? JSON.stringify(data) : JSON.stringify(existing.data);

  let nextSlug = existing.slug;
  if (slug !== undefined && String(slug).trim()) {
    const desired = slugifyAppName(slug, { autoPrefix: false });
    if (desired !== existing.slug) {
      nextSlug = await ensureUniqueSlug(desired, id);
    }
  }

  if (isPostgres()) {
    const sql = getSql();
    const rows = await sql`
      UPDATE apps
      SET title = ${nextTitle},
          slug = ${nextSlug},
          theme = ${nextTheme},
          owner_only = ${nextOwnerOnly},
          data_json = ${nextDataJson},
          updated_at = ${now}
      WHERE id = ${id} AND owner_id = ${ownerId}
      RETURNING *
    `;
    return mapAppRow(rows[0]);
  }

  getSqliteDb()
    .prepare(
      `UPDATE apps
       SET title = ?, slug = ?, theme = ?, owner_only = ?, data_json = ?, updated_at = ?
       WHERE id = ? AND owner_id = ?`
    )
    .run(nextTitle, nextSlug, nextTheme, nextOwnerOnly ? 1 : 0, nextDataJson, now, id, ownerId);
  return getAppByIdForOwner(id, ownerId);
}

async function regenerateAppToken(id, ownerId) {
  const existing = await getAppByIdForOwner(id, ownerId);
  if (!existing) return null;
  const newToken = generateToken(24);
  const now = new Date().toISOString();

  if (isPostgres()) {
    const sql = getSql();
    const rows = await sql`
      UPDATE apps
      SET private_token = ${newToken}, updated_at = ${now}
      WHERE id = ${id} AND owner_id = ${ownerId}
      RETURNING *
    `;
    return mapAppRow(rows[0]);
  }

  getSqliteDb()
    .prepare('UPDATE apps SET private_token = ?, updated_at = ? WHERE id = ? AND owner_id = ?')
    .run(newToken, now, id, ownerId);
  return getAppByIdForOwner(id, ownerId);
}

async function deleteApp(id, ownerId) {
  await ensureSchema();
  if (isPostgres()) {
    const sql = getSql();
    const rows = await sql`
      DELETE FROM apps WHERE id = ${id} AND owner_id = ${ownerId} RETURNING id
    `;
    return rows.length > 0;
  }
  const res = getSqliteDb()
    .prepare('DELETE FROM apps WHERE id = ? AND owner_id = ?')
    .run(id, ownerId);
  return res.changes > 0;
}

module.exports = {
  slugifyAppName,
  createUser,
  findUserByEmail,
  findUserById,
  upsertUserByEmail,
  verifyPassword,
  createSession,
  getSessionUser,
  deleteSession,
  listAppsByOwner,
  createApp,
  getAppByIdForOwner,
  getAppBySlugOrToken,
  updateApp,
  regenerateAppToken,
  deleteApp,
};

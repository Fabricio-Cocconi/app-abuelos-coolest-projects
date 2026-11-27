const express = require('express');
const path = require('path');
const db = require('./db');
const { THEME_COLORS, renderViewerHtml, renderViewerErrorHtml } = require('./viewerTemplate');

const app = express();
const COOKIE_NAME = 'abuelos_sid';
const INDEX_HTML_PATH = path.join(__dirname, '..', 'public', 'index.html');

app.use(express.json({ limit: '4mb' }));

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) out[key] = val;
  });
  return out;
}

function isSecureRequest(req) {
  return Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
}

function setSessionCookie(req, res, token) {
  const maxAge = 30 * 24 * 60 * 60;
  const secureFlag = isSecureRequest(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secureFlag}`
  );
}

function clearSessionCookie(req, res) {
  const secureFlag = isSecureRequest(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureFlag}`
  );
}

// Attach req.user if logged in
app.use(async (req, res, next) => {
  try {
    const cookies = parseCookies(req);
    const token = cookies[COOKIE_NAME];
    req.sessionToken = token || null;
    req.user = token ? await db.getSessionUser(token) : null;
    next();
  } catch (err) {
    console.error('Session lookup error:', err);
    req.user = null;
    next();
  }
});

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Necesitás iniciar sesión para continuar.' });
  }
  next();
}

app.get('/', (req, res) => {
  res.sendFile(INDEX_HTML_PATH);
});

// ─── AUTH ROUTES ──────────────────────────────────────────────────────────────

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Ingresá tu nombre.' });
    }
    if (!email || !String(email).includes('@')) {
      return res.status(400).json({ error: 'Ingresá un correo electrónico válido.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
    }
    if (await db.findUserByEmail(email)) {
      return res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
    }
    const user = await db.createUser({ name, email, password });
    const session = await db.createSession(user.id);
    setSessionCookie(req, res, session.token);
    res.status(201).json({ user });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'No se pudo crear la cuenta.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const userRow = await db.findUserByEmail(email);
    if (!userRow || !db.verifyPassword(String(password || ''), userRow.password_hash)) {
      return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    }
    const session = await db.createSession(userRow.id);
    setSessionCookie(req, res, session.token);
    res.json({
      user: {
        id: userRow.id,
        name: userRow.name,
        email: userRow.email,
        created_at: userRow.created_at,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'No se pudo iniciar sesión.' });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  try {
    if (req.sessionToken) {
      await db.deleteSession(req.sessionToken);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ error: 'No se pudo cerrar sesión.' });
  }
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.user || null });
});

app.get('/api/firebase-config', (req, res) => {
  const apiKey = process.env.FIREBASE_API_KEY || '';
  const authDomain = process.env.FIREBASE_AUTH_DOMAIN || '';
  const projectId = process.env.FIREBASE_PROJECT_ID || '';
  const appId = process.env.FIREBASE_APP_ID || '';
  const enabled = Boolean(apiKey && projectId);
  res.json({
    enabled,
    config: enabled
      ? {
          apiKey,
          authDomain: authDomain || `${projectId}.firebaseapp.com`,
          projectId,
          appId,
        }
      : null,
  });
});

app.post('/api/auth/firebase', async (req, res) => {
  try {
    const apiKey = process.env.FIREBASE_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ error: 'Firebase aún no está configurado en el servidor.' });
    }
    const { idToken } = req.body || {};
    if (!idToken || typeof idToken !== 'string') {
      return res.status(400).json({ error: 'Falta el token de Google.' });
    }

    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    const verifyData = await verifyRes.json().catch(() => ({}));
    const fbUser = verifyData?.users?.[0];
    if (!verifyRes.ok || !fbUser?.email) {
      return res.status(401).json({ error: 'Token de Google inválido o expirado.' });
    }

    const user = await db.upsertUserByEmail({
      name: fbUser.displayName || fbUser.email.split('@')[0],
      email: fbUser.email,
    });
    const session = await db.createSession(user.id);
    setSessionCookie(req, res, session.token);
    res.json({ user });
  } catch (err) {
    console.error('Firebase auth error:', err);
    res.status(500).json({ error: 'No se pudo iniciar sesión con Google.' });
  }
});

// ─── USER APPS API (OWNER ONLY) ───────────────────────────────────────────────

app.get('/api/apps', requireAuth, async (req, res) => {
  try {
    const apps = await db.listAppsByOwner(req.user.id);
    res.json({ apps });
  } catch (err) {
    console.error('List apps error:', err);
    res.status(500).json({ error: 'No se pudieron obtener tus apps.' });
  }
});

app.post('/api/apps', requireAuth, async (req, res) => {
  try {
    const { title, slug, theme, owner_only, data } = req.body || {};
    const created = await db.createApp(req.user.id, {
      title: title || (data?.nombre ? `App de ${data.nombre}` : 'Mi App para Abuelos'),
      slug,
      theme: theme || 'eda-turquesa',
      owner_only: Boolean(owner_only),
      data: data || {},
    });
    res.status(201).json({ app: created });
  } catch (err) {
    console.error('Create app error:', err);
    res.status(500).json({ error: 'No se pudo crear la app.' });
  }
});

app.put('/api/apps/:id', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const { title, slug, theme, owner_only, data } = req.body || {};
    const updated = await db.updateApp(id, req.user.id, { title, slug, theme, owner_only, data });
    if (!updated) {
      return res.status(404).json({ error: 'App no encontrada.' });
    }
    res.json({ app: updated });
  } catch (err) {
    console.error('Update app error:', err);
    res.status(500).json({ error: 'No se pudo actualizar la app.' });
  }
});

app.post('/api/apps/:id/regenerate-token', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const updated = await db.regenerateAppToken(id, req.user.id);
    if (!updated) {
      return res.status(404).json({ error: 'App no encontrada.' });
    }
    res.json({ app: updated });
  } catch (err) {
    console.error('Regenerate token error:', err);
    res.status(500).json({ error: 'No se pudo regenerar el enlace.' });
  }
});

app.delete('/api/apps/:id', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const deleted = await db.deleteApp(id, req.user.id);
    if (!deleted) {
      return res.status(404).json({ error: 'App no encontrada.' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete app error:', err);
    res.status(500).json({ error: 'No se pudo eliminar la app.' });
  }
});

// ─── PUBLIC / PRIVATE APP API & SSR VIEWER + PWA MANIFEST ─────────────────────

async function handleApiAppLookup(req, res) {
  try {
    res.setHeader('Cache-Control', 'private, no-store');
    const appRecord = await db.getAppBySlugOrToken(req.params.slug);
    if (!appRecord) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Esta aplicación no existe.' });
    }
    const isOwner = Boolean(req.user && req.user.id === appRecord.owner_id);
    if (appRecord.owner_only && !isOwner) {
      return res.status(403).json({
        error: 'OWNER_ONLY',
        message: 'Esta aplicación está configurada como privada solo para su creador. Iniciá sesión con la cuenta que la creó para verla.',
      });
    }
    res.json({
      app: {
        id: appRecord.id,
        slug: appRecord.slug,
        private_token: appRecord.private_token,
        title: appRecord.title,
        theme: appRecord.theme,
        owner_only: appRecord.owner_only,
        data: appRecord.data,
        updated_at: appRecord.updated_at,
      },
      isOwner,
    });
  } catch (err) {
    console.error('Lookup app error:', err);
    res.status(500).json({ error: 'SERVER_ERROR', message: 'Error al cargar la aplicación.' });
  }
}

app.get('/api/public-app/:slug', handleApiAppLookup);
app.get('/api/private-app/:slug', handleApiAppLookup);

async function handleManifest(req, res) {
  try {
    const appRecord = await db.getAppBySlugOrToken(req.params.slug);
    const title = appRecord ? appRecord.title : 'App Abuelos';
    const slug = appRecord ? appRecord.slug : req.params.slug;
    const themeColor = appRecord ? THEME_COLORS[appRecord.theme] || '#08A4A2' : '#08A4A2';

    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.json({
      id: `/${slug}`,
      name: title,
      short_name: title.slice(0, 16),
      description: `${title} — Llamadas rápidas, emergencias y carnet de obra social.`,
      start_url: `/${slug}`,
      scope: `/${slug}`,
      display: 'standalone',
      background_color: '#F1F2F3',
      theme_color: themeColor,
      orientation: 'portrait',
      icons: [
        {
          src: '/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any maskable',
        },
      ],
    });
  } catch (err) {
    console.error('Manifest error:', err);
    res.status(500).json({ error: 'Manifest error' });
  }
}

app.get('/app/:slug/manifest.json', handleManifest);
app.get('/:slug/manifest.json', handleManifest);

async function handleSsrViewer(req, res, next) {
  try {
    const rawSlug = req.params.slug;
    if (!rawSlug || rawSlug.includes('.')) {
      return next();
    }
    const appRecord = await db.getAppBySlugOrToken(rawSlug);
    if (!appRecord) {
      return res.status(404).send(
        renderViewerErrorHtml({
          status: 404,
          title: 'App no encontrada',
          message: 'No encontramos ninguna aplicación en esta dirección. Verificá el enlace o creá una nueva.',
        })
      );
    }

    const isOwner = Boolean(req.user && req.user.id === appRecord.owner_id);
    if (appRecord.owner_only && !isOwner) {
      return res.status(403).send(
        renderViewerErrorHtml({
          status: 403,
          title: 'Solo para el creador',
          message: 'Esta aplicación está configurada como privada solo para su creador. Iniciá sesión con la cuenta que la creó para verla.',
        })
      );
    }

    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderViewerHtml(appRecord, { isOwner }));
  } catch (err) {
    console.error('SSR viewer error:', err);
    res.status(500).send(
      renderViewerErrorHtml({
        status: 500,
        title: 'Error del servidor',
        message: 'No pudimos cargar la aplicación en este momento.',
      })
    );
  }
}

app.get('/app/:slug', handleSsrViewer);
app.get('/:slug', handleSsrViewer);

module.exports = app;

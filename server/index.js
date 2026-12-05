/**
 * index.js — Servidor Porteados (Express).
 * Fase 5: API REST + frontend estático + JWT + PostgreSQL.
 * Fase 6: seguridad (helmet + rate-limit), almacenamiento de archivos,
 *          acortadores con redirect, estadísticas detalladas, cache CDN-ready.
 */
const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config');
const store = require('./store');
const { seedIfEmpty } = require('./seed');
const security = require('./security');
const storage = require('./storage');

const app = express();

// ----- Seguridad (Fase 6) -----
app.use(security.helmetConfig());
app.use(cors(security.corsConfig()));
app.use(express.json({ limit: '1mb' }));            // limita bodies JSON
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use('/api', security.apiLimiter);                // rate limit general en /api

// ----- Rutas API -----
app.use('/api/auth', security.authLimiter, require('./routes/auth'));   // rate limit estricto en auth
app.use('/api/contents', require('./routes/contents'));
app.use('/api/contents', require('./routes/links'));   // /api/contents/:id/links
app.use('/api/categories', require('./routes/categories'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/users', require('./routes/users'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/upload', require('./routes/uploads'));       // Fase 6
app.use('/api/shorten', require('./routes/shortener'));    // Fase 6
app.use('/api/shortlinks', require('./routes/shortener')); // Fase 6

// ----- Estado -----
app.get('/api/health', (req, res) => res.json({
  status: 'ok', backend: store.backend, storage: storage.backend, time: new Date().toISOString()
}));

// ----- Acortador: redirect /s/:code → target (Fase 6) -----
app.get('/s/:code', async (req, res) => {
  try {
    const sl = await store.resolveShortLink(req.params.code);
    if (!sl) return res.status(404).send('Acortador no encontrado');
    res.redirect(302, sl.target_url || sl.targetUrl);
  } catch (e) { res.status(500).send('Error'); }
});

// ----- Archivos subidos (estático con cache CDN-ready) -----
app.use('/uploads', express.static(storage.dir, {
  maxAge: '30d',
  immutable: true,
  setHeaders: (res) => res.setHeader('Cache-Control', 'public, max-age=2592000, immutable')
}));

// ----- Frontend estático (cache CDN-ready para assets, no-cache para HTML) -----
app.use(express.static(config.frontendDir, {
  extensions: ['html'],
  maxAge: '7d',
  setHeaders: (res, p) => {
    if (p.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
    else if (/\.(js|css|svg|png|jpg|jpeg|webp|gif|woff2?|ttf|otf)$/.test(p)) {
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    }
  }
}));

// Fallback para rutas sin extensión → index.html
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Endpoint no encontrado' });
  res.sendFile(path.join(config.frontendDir, 'index.html'), err => {
    if (err) res.status(404).send('No encontrado');
  });
});

// ----- Arranque -----
(async () => {
  try { await seedIfEmpty(); }
  catch (e) { console.warn('[seed] No se pudo inicializar el store:', e.message); }
  app.listen(config.port, '0.0.0.0', () => {
    console.log(`[Porteados] Servidor en 0.0.0.0:${config.port} · backend=${store.backend} · storage=${storage.backend}`);
    if (!config.usePostgres) console.log('[Porteados] Modo demo (store de archivo). Define DATABASE_URL=postgresql://... para usar PostgreSQL.');
  });
})();

module.exports = app;

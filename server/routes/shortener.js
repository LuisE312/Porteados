/** routes/shortener.js — Acortadores de enlaces (Fase 6). */
const express = require('express');
const router = express.Router();
const store = require('../store');
const { requireAuth } = require('../auth');
const shortener = require('../shortener');

// POST /api/shorten  { contentId, targetUrl, label, code? }  → crea código corto
router.post('/', requireAuth, async (req, res) => {
  try {
    const { contentId, targetUrl, label, code } = req.body || {};
    if (!targetUrl) return res.status(400).json({ error: 'targetUrl es obligatorio' });
    const sl = await store.createShortLink({ contentId: contentId || null, targetUrl, label: label || '', code: code || '' });
    res.status(201).json({ shortlink: sl, url: shortener.shortUrl(sl.code) });
  } catch (e) {
    if (e.code === 'DUPLICATE') return res.status(409).json({ error: 'Ese código ya está en uso' });
    res.status(500).json({ error: 'Error al crear acortador' });
  }
});

// GET /api/shortlinks — lista (auth)
router.get('/', requireAuth, async (req, res) => {
  try { res.json({ shortlinks: await store.listShortLinks() }); }
  catch (e) { res.status(500).json({ error: 'Error al listar acortadores' }); }
});

module.exports = router;

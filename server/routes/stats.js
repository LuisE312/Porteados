/** routes/stats.js — Estadísticas agregadas + descargas detalladas (Fase 6). */
const express = require('express');
const router = express.Router();
const store = require('../store');

// GET /api/stats — métricas generales
router.get('/', async (req, res) => {
  try {
    const [general, downloads] = await Promise.all([store.stats(), store.downloadStats()]);
    res.json({ stats: general, downloads });
  } catch (e) { res.status(500).json({ error: 'Error al obtener estadísticas' }); }
});

// GET /api/stats/downloads — serie temporal + top de descargas
router.get('/downloads', async (req, res) => {
  try { res.json({ downloads: await store.downloadStats() }); }
  catch (e) { res.status(500).json({ error: 'Error al obtener descargas' }); }
});

module.exports = router;

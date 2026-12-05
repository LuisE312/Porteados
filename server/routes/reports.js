/** routes/reports.js — Reportes: listar, resolver, eliminar. */
const express = require('express');
const router = express.Router();
const store = require('../store');
const { requireAuth } = require('../auth');

router.get('/', async (req, res) => {
  try { res.json({ reports: await store.listReports() }); }
  catch (e) { res.status(500).json({ error: 'Error al listar reportes' }); }
});

router.patch('/:id/resolve', requireAuth, async (req, res) => {
  try {
    const r = await store.resolveReport(req.params.id);
    if (!r) return res.status(404).json({ error: 'No encontrado' });
    res.json({ report: r });
  } catch (e) { res.status(500).json({ error: 'Error al resolver' }); }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const ok = await store.deleteReport(req.params.id);
    if (!ok) return res.status(404).json({ error: 'No encontrado' });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Error al eliminar' }); }
});

module.exports = router;

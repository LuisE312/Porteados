/** routes/links.js — Gestión de enlaces por publicación. */
const express = require('express');
const router = express.Router();
const store = require('../store');
const { requireAuth } = require('../auth');

// GET /api/contents/:contentId/links
router.get('/:contentId/links', async (req, res) => {
  try { res.json({ links: await store.listLinks(req.params.contentId) }); }
  catch (e) { res.status(500).json({ error: 'Error al listar enlaces' }); }
});

// POST /api/contents/:contentId/links
router.post('/:contentId/links', requireAuth, async (req, res) => {
  try {
    const d = req.body || {};
    if (!d.url) return res.status(400).json({ error: 'La URL es obligatoria' });
    if (!['direct', 'mirror', 'shortener'].includes(d.type)) return res.status(400).json({ error: 'Tipo inválido' });
    res.status(201).json({ link: await store.addLink(req.params.contentId, { type: d.type, url: d.url, label: d.label }) });
  } catch (e) { res.status(500).json({ error: 'Error al añadir enlace' }); }
});

// DELETE /api/contents/:contentId/links/:linkId
router.delete('/:contentId/links/:linkId', requireAuth, async (req, res) => {
  try {
    const ok = await store.deleteLink(req.params.contentId, req.params.linkId);
    if (!ok) return res.status(404).json({ error: 'Enlace no encontrado' });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Error al eliminar enlace' }); }
});

module.exports = router;

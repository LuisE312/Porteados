/**
 * routes/contents.js — CRUD de publicaciones.
 * GET    /api/contents          — lista (pública)
 * GET    /api/contents/:id      — una publicación con sus enlaces (pública)
 * POST   /api/contents          — crear (requiere auth)
 * PUT    /api/contents/:id      — editar (requiere auth)
 * DELETE /api/contents/:id      — eliminar (requiere auth)
 */
const express = require('express');
const router = express.Router();
const store = require('../store');
const { requireAuth } = require('../auth');

// GET /api/contents?search=...&type=...&platform=...&sort=...
router.get('/', async (req, res) => {
  try {
    let items = await store.listContents();
    const { search, type, platform, sort } = req.query;
    if (search) {
      const q = String(search).toLowerCase();
      items = items.filter(c => (c.name + ' ' + c.category + ' ' + c.developer + ' ' + (c.tags || []).join(' ')).toLowerCase().includes(q));
    }
    if (type) items = items.filter(c => c.type === type);
    if (platform) items = items.filter(c => (c.platform || '').toLowerCase() === String(platform).toLowerCase());
    switch (sort) {
      case 'popular': items.sort((a, b) => b.downloads - a.downloads); break;
      case 'rating':  items.sort((a, b) => b.rating - a.rating); break;
      case 'az':      items.sort((a, b) => a.name.localeCompare(b.name)); break;
      case 'za':      items.sort((a, b) => b.name.localeCompare(a.name)); break;
      default:        items.sort((a, b) => new Date(b.date) - new Date(a.date));
    }
    res.json({ contents: items });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Error al listar' }); }
});

// GET /api/contents/:id
router.get('/:id', async (req, res) => {
  try {
    const item = await store.getContent(req.params.id);
    if (!item) return res.status(404).json({ error: 'No encontrado' });
    const links = await store.listLinks(item.id);
    res.json({ content: item, links });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Error al obtener' }); }
});

// POST /api/contents/:id/downloads — registra una descarga (público, Fase 6)
router.post('/:id/downloads', async (req, res) => {
  try {
    const r = await store.recordDownload(req.params.id);
    if (!r) return res.status(404).json({ error: 'No encontrado' });
    res.json({ ok: true, downloads: r.downloads });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Error al registrar descarga' }); }
});

// POST /api/contents
router.post('/', requireAuth, async (req, res) => {
  try {
    const d = req.body || {};
    if (!d.name) return res.status(400).json({ error: 'El nombre es obligatorio' });
    const created = await store.createContent(normalizeContent(d));
    res.status(201).json({ content: created });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Error al crear' }); }
});

// PUT /api/contents/:id
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const updated = await store.updateContent(req.params.id, normalizeContent(req.body || {}));
    if (!updated) return res.status(404).json({ error: 'No encontrado' });
    res.json({ content: updated });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Error al actualizar' }); }
});

// DELETE /api/contents/:id
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const ok = await store.deleteContent(req.params.id);
    if (!ok) return res.status(404).json({ error: 'No encontrado' });
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Error al eliminar' }); }
});

function normalizeContent(d) {
  return {
    name: d.name, type: d.type, category: d.category, categoryId: d.categoryId || d.type,
    developer: d.developer, version: d.version, size: d.size, date: d.date,
    rating: +(d.rating || 0), downloads: +(d.downloads || 0), platform: d.platform,
    cover: d.cover, license: d.license, tag: d.tag, tags: d.tags || (d.platform ? [d.platform] : []),
    description: d.description, requirements: d.requirements,
    compatibility: d.compatibility || (d.platform ? [d.platform] : []),
    screenshots: d.screenshots || 3, versionHistory: d.versionHistory || [],
    security: d.security, downloadable: !!d.downloadable
  };
}

module.exports = router;

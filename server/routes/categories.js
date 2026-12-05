/** routes/categories.js — CRUD de categorías. */
const express = require('express');
const router = express.Router();
const store = require('../store');
const { requireAuth } = require('../auth');

router.get('/', async (req, res) => {
  try { res.json({ categories: await store.listCategories() }); }
  catch (e) { res.status(500).json({ error: 'Error al listar' }); }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const d = req.body || {};
    if (!d.label) return res.status(400).json({ error: 'El nombre es obligatorio' });
    res.status(201).json({ category: await store.createCategory({ id: d.id, label: d.label, icon: d.icon, href: d.href, count: d.count, alt: d.alt }) });
  } catch (e) { res.status(500).json({ error: 'Error al crear' }); }
});

router.put('/:id', requireAuth, async (req, res) => {
  try {
    const d = req.body || {};
    const c = await store.updateCategory(req.params.id, { label: d.label, icon: d.icon, count: d.count });
    if (!c) return res.status(404).json({ error: 'No encontrada' });
    res.json({ category: c });
  } catch (e) { res.status(500).json({ error: 'Error al actualizar' }); }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const ok = await store.deleteCategory(req.params.id);
    if (!ok) return res.status(404).json({ error: 'No encontrada' });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Error al eliminar' }); }
});

module.exports = router;

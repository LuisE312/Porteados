/** routes/users.js — Información del usuario autenticado. */
const express = require('express');
const router = express.Router();
const store = require('../store');
const { requireAuth, initials } = require('../auth');

// GET /api/users/me — perfil del usuario autenticado
router.get('/me', requireAuth, async (req, res) => {
  try {
    const u = await store.findUserById(req.user.sub);
    if (!u) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ user: { id: u.id, name: u.name, email: u.email, role: u.role, avatar: initials(u.name), joined: u.created_at } });
  } catch (e) { res.status(500).json({ error: 'Error al obtener usuario' }); }
});

module.exports = router;

/**
 * routes/auth.js — Autenticación: registro y login (JWT + bcrypt).
 */
const express = require('express');
const router = express.Router();
const store = require('../store');
const auth = require('../auth');
const { initials } = auth;

// POST /api/auth/register  { name, email, password }
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) return res.status(400).json({ error: 'Faltan datos (name, email, password)' });
    if (password.length < 4) return res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres' });
    const user = await store.createUser({ name: String(name).trim(), email: String(email).trim().toLowerCase(), password_hash: auth.hashPassword(password) });
    const token = auth.signToken(user);
    res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, avatar: initials(user.name), joined: user.created_at } });
  } catch (e) {
    if (e.code === 'DUPLICATE') return res.status(409).json({ error: 'Ese email ya está registrado' });
    console.error('register error:', e);
    res.status(500).json({ error: 'Error al registrar' });
  }
});

// POST /api/auth/login  { email, password }
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Faltan datos (email, password)' });
    const user = await store.findUserByEmail(String(email).trim().toLowerCase());
    if (!user || !auth.verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }
    const token = auth.signToken(user);
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, avatar: initials(user.name), joined: user.created_at } });
  } catch (e) {
    console.error('login error:', e);
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
});

module.exports = router;

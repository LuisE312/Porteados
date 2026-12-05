/**
 * auth.js — Utilidades de autenticación: hashing bcrypt, tokens JWT, middleware.
 */
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('./config');

const BCRYPT_ROUNDS = 10;

function hashPassword(plain) {
  return bcrypt.hashSync(plain, BCRYPT_ROUNDS);
}
function verifyPassword(plain, hash) {
  try { return bcrypt.compareSync(plain, hash); } catch (e) { return false; }
}
function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name, role: user.role || 'user' },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}
function verifyToken(token) {
  try { return jwt.verify(token, config.jwtSecret); }
  catch (e) { return null; }
}

/** Middleware: requiere JWT válido. Responde 401 si no hay token o es inválido. */
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const decoded = token ? verifyToken(token) : null;
  if (!decoded) return res.status(401).json({ error: 'No autorizado' });
  req.user = decoded;
  next();
}

/** Middleware: requiere rol admin. Usar DESPUÉS de requireAuth. */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Permisos insuficientes' });
  next();
}

/** Iniciales del nombre (1ª letra de las dos primeras palabras). */
function initials(name) {
  return (String(name || 'U').split(/\s+/).slice(0, 2).map(s => s[0] || '').join('') || 'U').toUpperCase();
}

module.exports = { hashPassword, verifyPassword, signToken, verifyToken, requireAuth, requireAdmin, initials };

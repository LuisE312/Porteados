/**
 * shortener.js — Lógica de acortadores de enlaces (Fase 6).
 *
 * Genera códigos cortos para URLs de descarga (contenido autorizado).
 * El redirect se sirve en GET /s/:code.
 *
 * Configurable para usar un acortador externo (SHORTENER_EXTERNAL=bit.ly|adfly|...)
 * — en ese caso, createShortLink delega al proveedor (stub: aquí se genera un
 * código local que apunta al target; la integración real del proveedor iría aquí).
 */
const crypto = require('crypto');
const config = require('./config');

const EXTERNAL = process.env.SHORTENER_EXTERNAL || ''; // vacío = acortador propio

function genCode(len) {
  len = len || 6;
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789'; // sin chars ambiguos
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

/** Construye la URL pública del redirect corto. */
function shortUrl(code) {
  const base = process.env.PUBLIC_BASE_URL || ('/' );
  return (base.replace(/\/$/, '')) + '/s/' + code;
}

module.exports = { genCode, shortUrl, external: EXTERNAL };

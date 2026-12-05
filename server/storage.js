/**
 * storage.js — Abstracción de almacenamiento de archivos (Fase 6).
 *
 *  · Adaptador local: guarda archivos en STORAGE_DIR (default $DATA_DIR/uploads),
 *    servidos estáticamente desde /uploads. Funciona en el sandbox.
 *  · Interfaz S3-ready: si se define S3_BUCKET + S3_REGION + AWS access keys,
 *    podría subirse a un bucket (stub documentado; el adaptador local es el
 *    que se usa por defecto).
 *
 * Los archivos se renombran con un prefijo único para evitar colisiones.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');

const STORAGE_DIR = process.env.STORAGE_DIR || path.join(config.dataDir, 'uploads');
const PUBLIC_BASE = process.env.PUBLIC_BASE_URL || ''; // p.ej. https://cdn.porteados.app

function ensureDir() { try { fs.mkdirSync(STORAGE_DIR, { recursive: true }); } catch (e) {} }

function uniqueName(original) {
  const ext = path.extname(original || '').toLowerCase();
  const safe = (/^[a-z0-9-_]+$/i.test(path.basename(original || 'file', ext)) ? path.basename(original || 'file', ext) : 'file');
  return crypto.randomBytes(6).toString('hex') + '-' + safe.slice(0, 24) + ext;
}

// Validación de tipo y tamaño (defensivo; multer ya limita tamaño).
const ALLOWED = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'];
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function validate(file) {
  if (!file) throw Object.assign(new Error('No se recibió archivo'), { code: 'NO_FILE' });
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (ALLOWED.indexOf(ext) === -1) throw Object.assign(new Error('Tipo de archivo no permitido: ' + ext), { code: 'BAD_TYPE' });
  if (file.size > MAX_BYTES) throw Object.assign(new Error('Archivo demasiado grande (máx 5 MB)'), { code: 'TOO_BIG' });
}

const storage = {
  backend: 'local',
  dir: STORAGE_DIR,

  /** Guarda un archivo y devuelve su URL pública relativa. */
  async save(file) {
    validate(file);
    ensureDir();
    const name = uniqueName(file.originalname);
    const dest = path.join(STORAGE_DIR, name);
    // multer ya lo escribió en su destino si usamos disk storage; si viene en memoria, lo escribimos.
    if (file.path && fs.existsSync(file.path)) {
      fs.copyFileSync(file.path, dest);
    } else if (file.buffer) {
      fs.writeFileSync(dest, file.buffer);
    }
    const rel = '/uploads/' + name;
    return { url: PUBLIC_BASE ? PUBLIC_BASE + rel : rel, name, size: file.size };
  },

  /** Resuelve la ruta física de un archivo por nombre (para servirlo). */
  resolve(name) {
    const safe = path.basename(name);
    const p = path.join(STORAGE_DIR, safe);
    if (!p.startsWith(STORAGE_DIR)) return null;
    return fs.existsSync(p) ? p : null;
  }
};

module.exports = storage;

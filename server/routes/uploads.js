/** routes/uploads.js — Subida de portadas/capturas (Fase 6). Requiere auth. */
const express = require('express');
const router = express.Router();
const multer = require('multer');
const storage = require('../storage');
const { requireAuth } = require('../auth');

// multer en memoria; storage.save() valida y persiste.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// POST /api/upload  (multipart, campo "file")
router.post('/', requireAuth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No se recibió archivo (campo "file")' });
    const result = await storage.save(req.file);
    res.status(201).json(result);
  } catch (e) {
    res.status(400).json({ error: e && e.message || 'Error al subir archivo' });
  }
});

module.exports = router;

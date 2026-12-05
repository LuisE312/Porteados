/**
 * config.js — Configuración del backend Porteados.
 * Variables de entorno (.env o entorno de despliegue):
 *   PORT            — puerto (default 3000)
 *   DATABASE_URL    — cadena PostgreSQL (postgres:// o postgresql://). Si no
 *                     cumple ese formato o no se define, se usa el adaptador
 *                     de archivo (demo) que persiste en DATA_DIR.
 *   DATA_DIR        — directorio writable para el store de archivo (default ./data)
 *   JWT_SECRET      — secreto para firmar tokens (default inseguro sólo para demo)
 *   JWT_EXPIRES_IN  — validez del token (default 7d)
 *   FRONTEND_DIR    — ruta al frontend estático (default ../public)
 */
const path = require('path');

const rawDb = process.env.DATABASE_URL || '';
const isPostgresUrl = /^postgres(ql)?:\/\//i.test(rawDb);

const cfg = {
  port: parseInt(process.env.PORT || '3000', 10),
  databaseUrl: isPostgresUrl ? rawDb : '',
  dataDir: process.env.DATA_DIR || path.join(__dirname, 'data'),
  jwtSecret: process.env.JWT_SECRET || 'porteados-dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  frontendDir: process.env.FRONTEND_DIR || path.join(__dirname, '..'),
  usePostgres: isPostgresUrl
};
cfg.demoJsonPath = path.join(cfg.frontendDir, 'data', 'demo-content.json');

module.exports = cfg;

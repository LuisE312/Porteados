/**
 * seed.js — Inicializa el store con datos de demostración si está vacío.
 * Uso: node seed.js   (o se ejecuta automáticamente al arrancar el servidor)
 */
const fs = require('fs');
const config = require('./config');
const store = require('./store');

async function loadDemo() {
  try { return JSON.parse(fs.readFileSync(config.demoJsonPath, 'utf-8')); }
  catch (e) { console.warn('No se pudo leer demo-content.json:', e.message); return { contents: [], categories: [], reports: [] }; }
}

async function seedIfEmpty() {
  const demo = await loadDemo();
  const seeded = await store.seedIfEmpty(demo);
  if (seeded) {
    console.log('[seed] Store inicializado con datos de demostración.');
  } else {
    console.log('[seed] El store ya tenía datos. No se modificó.');
  }
  return seeded;
}

module.exports = { seedIfEmpty, loadDemo };

// Si se ejecuta directamente: node seed.js
if (require.main === module) {
  seedIfEmpty().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
}

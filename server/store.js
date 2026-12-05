/**
 * store.js — Capa de acceso a datos con dos implementaciones:
 *
 *  · storePg   — PostgreSQL real vía `pg` (cuando DATABASE_URL está definido).
 *  · storeFile — adaptador de archivo JSON (demo, sin Postgres).
 *
 * El adaptador de archivo permite ejecutar y desplegar la API sin PostgreSQL;
 * setea DATABASE_URL y la misma API usa Postgres automáticamente.
 */
const fs = require('fs');
const path = require('path');
const config = require('./config');

// ============================================================
//  STORE DE ARCHIVO (demo, sin Postgres)
// ============================================================
function createStoreFile() {
  const FILE = path.join(config.dataDir, 'store.json');
  let cache = null;

  function ensureDir() { try { fs.mkdirSync(config.dataDir, { recursive: true }); } catch (e) {} }
  function load() {
    if (cache) return cache;
    ensureDir();
    try {
      cache = JSON.parse(fs.readFileSync(FILE, 'utf-8'));
    } catch (e) {
      cache = { contents: [], categories: [], links: {}, reports: [], users: [] };
      save();
    }
    return cache;
  }
  function save() {
    ensureDir();
    try { fs.writeFileSync(FILE, JSON.stringify(cache, null, 0)); } catch (e) { console.warn('storeFile: no se pudo guardar', e.message); }
  }
  function uid(p) { return (p || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  return {
    backend: 'file',

    // ---- contents ----
    async listContents() { return load().contents.slice(); },
    async getContent(id) { return load().contents.find(c => c.id === id) || null; },
    async createContent(data) { const c = { id: data.id || uid('c'), ...data }; load().contents.push(c); save(); return c; },
    async updateContent(id, data) {
      const db = load(); const i = db.contents.findIndex(c => c.id === id);
      if (i === -1) return null;
      db.contents[i] = { ...db.contents[i], ...data, id };
      save(); return db.contents[i];
    },
    async deleteContent(id) {
      const db = load();
      const before = db.contents.length;
      db.contents = db.contents.filter(c => c.id !== id);
      delete db.links[id];
      save();
      return db.contents.length < before;
    },

    // ---- categories ----
    async listCategories() { return load().categories.slice(); },
    async createCategory(data) { const c = { id: data.id || uid('cat'), ...data }; load().categories.push(c); save(); return c; },
    async updateCategory(id, data) {
      const db = load(); const i = db.categories.findIndex(c => c.id === id);
      if (i === -1) return null;
      db.categories[i] = { ...db.categories[i], ...data, id }; save(); return db.categories[i];
    },
    async deleteCategory(id) {
      const db = load(); const before = db.categories.length;
      db.categories = db.categories.filter(c => c.id !== id); save();
      return db.categories.length < before;
    },

    // ---- links ----
    async listLinks(contentId) { return (load().links[contentId] || []).slice(); },
    async addLink(contentId, data) {
      const db = load(); if (!db.links[contentId]) db.links[contentId] = [];
      const l = { id: uid('l'), content_id: contentId, ...data };
      db.links[contentId].push(l); save(); return l;
    },
    async deleteLink(contentId, linkId) {
      const db = load(); if (!db.links[contentId]) return false;
      const before = db.links[contentId].length;
      db.links[contentId] = db.links[contentId].filter(l => l.id !== linkId);
      save(); return db.links[contentId].length < before;
    },

    // ---- reports ----
    async listReports() { return load().reports.slice(); },
    async resolveReport(id) {
      const db = load(); const r = db.reports.find(x => x.id === id);
      if (!r) return null; r.status = 'resuelto'; save(); return r;
    },
    async deleteReport(id) {
      const db = load(); const before = db.reports.length;
      db.reports = db.reports.filter(x => x.id !== id); save();
      return db.reports.length < before;
    },

    // ---- users ----
    async createUser({ name, email, password_hash }) {
      const db = load();
      if (db.users.find(u => u.email === email)) throw Object.assign(new Error('Email ya registrado'), { code: 'DUPLICATE' });
      const u = { id: uid('u'), name, email, password_hash, role: 'user', created_at: new Date().toISOString() };
      db.users.push(u); save(); return u;
    },
    async findUserByEmail(email) { return load().users.find(u => u.email === email) || null; },
    async findUserById(id) { return load().users.find(u => u.id === id) || null; },

    // ---- stats ----
    async stats() {
      const db = load();
      const totalDl = db.contents.reduce((s, c) => s + (+(c.downloads || 0)), 0);
      const avgRating = db.contents.length ? db.contents.reduce((s, c) => s + (+(c.rating || 0)), 0) / db.contents.length : 0;
      const linkCount = Object.keys(db.links).reduce((s, k) => s + db.links[k].length, 0);
      const byType = {};
      db.contents.forEach(c => { byType[c.type] = (byType[c.type] || 0) + 1; });
      return {
        contents: db.contents.length, categories: db.categories.length,
        downloads: totalDl, avgRating: +avgRating.toFixed(2),
        links: linkCount, reports: db.reports.filter(r => r.status === 'pendiente').length,
        users: db.users.length, byType
      };
    },

    // ---- seed ----
    async seedIfEmpty(demo) {
      const db = load();
      let seeded = false;
      if (db.contents.length === 0 && demo.contents) { db.contents = demo.contents.slice(); seeded = true; }
      if (db.categories.length === 0 && demo.categories) { db.categories = demo.categories.slice(); seeded = true; }
      if (db.reports.length === 0) {
        db.reports = [
          { id: 'r001', content: 'Shadow Realm: Port', reason: 'Enlace roto', status: 'pendiente', date: '2026-11-20' },
          { id: 'r002', content: 'Battle Royale X', reason: 'Información de versión desactualizada', status: 'pendiente', date: '2026-11-22' },
          { id: 'r003', content: 'Crysis Mobile Port', reason: 'Requisitos demasiado altos', status: 'resuelto', date: '2026-11-10' }
        ];
        seeded = true;
      }
      if (!db.downloads) db.downloads = [];
      if (!db.shortlinks) db.shortlinks = [];
      if (seeded) save();
      return seeded;
    },

    // ---- descargas (Fase 6) ----
    async recordDownload(contentId) {
      const db = load();
      const c = db.contents.find(x => x.id === contentId);
      if (!c) return null;
      c.downloads = (+(c.downloads) || 0) + 1;
      db.downloads.push({ content_id: contentId, at: new Date().toISOString() });
      save();
      return { contentId, downloads: c.downloads };
    },
    async downloadStats() {
      const db = load();
      const now = Date.now();
      const days = 14;
      const series = [];
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now - i * 86400000);
        const key = d.toISOString().slice(0, 10);
        const count = db.downloads.filter(x => x.at && x.at.slice(0, 10) === key).length;
        series.push({ date: key, count });
      }
      const top = db.contents.slice().map(c => ({ id: c.id, name: c.name, downloads: +(c.downloads || 0) }))
        .sort((a, b) => b.downloads - a.downloads).slice(0, 8);
      return { total: db.downloads.length, series, top };
    },

    // ---- acortadores (Fase 6) ----
    async createShortLink({ contentId, targetUrl, label, code }) {
      const db = load();
      const c = code || require('./shortener').genCode();
      if (db.shortlinks.find(s => s.code === c)) throw Object.assign(new Error('Código en uso'), { code: 'DUPLICATE' });
      const sl = { code: c, content_id: contentId || null, target_url: targetUrl, label: label || '', clicks: 0, created_at: new Date().toISOString() };
      db.shortlinks.push(sl); save();
      return sl;
    },
    async resolveShortLink(code) {
      const db = load();
      const sl = db.shortlinks.find(s => s.code === code);
      if (!sl) return null;
      sl.clicks = (+(sl.clicks) || 0) + 1; save();
      return sl;
    },
    async listShortLinks() {
      return load().shortlinks.slice();
    }
  };
}

// ============================================================
//  STORE POSTGRESQL (real, vía `pg`)
// ============================================================
function createStorePg() {
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: config.databaseUrl, ssl: config.databaseUrl.includes('supabase') || config.databaseUrl.includes('neon') ? { rejectUnauthorized: false } : undefined });
  function uid(p) { return (p || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  // Mapea una fila de contents a objeto (convierte JSONB)
  function rowToContent(r) {
    if (!r) return null;
    return {
      id: r.id, name: r.name, type: r.type, category: r.category, categoryId: r.category_id,
      developer: r.developer, version: r.version, size: r.size, date: r.date,
      rating: +r.rating, downloads: r.downloads, platform: r.platform, cover: r.cover,
      license: r.license, tag: r.tag, tags: r.tags || [], description: r.description,
      requirements: r.requirements, compatibility: r.compatibility || [],
      screenshots: r.screenshots, versionHistory: r.version_history || [],
      security: r.security, downloadable: r.downloadable
    };
  }

  return {
    backend: 'postgres',

    async listContents() {
      const { rows } = await pool.query('SELECT * FROM contents ORDER BY date DESC');
      return rows.map(rowToContent);
    },
    async getContent(id) {
      const { rows } = await pool.query('SELECT * FROM contents WHERE id=$1', [id]);
      return rowToContent(rows[0]);
    },
    async createContent(data) {
      const id = data.id || uid('c');
      const { rows } = await pool.query(
        `INSERT INTO contents (id,name,type,category,category_id,developer,version,size,date,rating,downloads,platform,cover,license,tag,tags,description,requirements,compatibility,screenshots,version_history,security,downloadable)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
         RETURNING *`,
        [id, data.name, data.type, data.category, data.categoryId || data.type, data.developer, data.version, data.size, data.date,
         data.rating || 0, data.downloads || 0, data.platform, data.cover, data.license, data.tag,
         JSON.stringify(data.tags || []), data.description, data.requirements, JSON.stringify(data.compatibility || []),
         data.screenshots || 3, JSON.stringify(data.versionHistory || []), data.security, !!data.downloadable]
      );
      return rowToContent(rows[0]);
    },
    async updateContent(id, data) {
      const { rows } = await pool.query(
        `UPDATE contents SET name=$2,type=$3,category=$4,developer=$5,version=$6,size=$7,date=$8,rating=$9,downloads=$10,platform=$11,cover=$12,license=$13,tag=$14,tags=$15,description=$16,requirements=$17,security=$18,downloadable=$19 WHERE id=$1 RETURNING *`,
        [id, data.name, data.type, data.category, data.developer, data.version, data.size, data.date,
         data.rating || 0, data.downloads || 0, data.platform, data.cover, data.license, data.tag,
         JSON.stringify(data.tags || []), data.description, data.requirements, data.security, !!data.downloadable]
      );
      return rowToContent(rows[0]);
    },
    async deleteContent(id) {
      const r = await pool.query('DELETE FROM contents WHERE id=$1', [id]);
      return (r.rowCount || 0) > 0;
    },

    async listCategories() {
      const { rows } = await pool.query('SELECT * FROM categories ORDER BY label');
      return rows.map(r => ({ id: r.id, label: r.label, icon: r.icon, href: r.href, count: r.count, alt: r.alt }));
    },
    async createCategory(data) {
      const id = data.id || uid('cat');
      const { rows } = await pool.query(
        'INSERT INTO categories (id,label,icon,href,count,alt) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
        [id, data.label, data.icon, data.href || ('pages/' + id + '.html'), data.count || 0, !!data.alt]
      );
      const r = rows[0]; return { id: r.id, label: r.label, icon: r.icon, href: r.href, count: r.count, alt: r.alt };
    },
    async updateCategory(id, data) {
      const { rows } = await pool.query('UPDATE categories SET label=$2,icon=$3,count=$4 WHERE id=$1 RETURNING *', [id, data.label, data.icon, data.count || 0]);
      const r = rows[0]; return r ? { id: r.id, label: r.label, icon: r.icon, href: r.href, count: r.count, alt: r.alt } : null;
    },
    async deleteCategory(id) {
      const r = await pool.query('DELETE FROM categories WHERE id=$1', [id]);
      return (r.rowCount || 0) > 0;
    },

    async listLinks(contentId) {
      const { rows } = await pool.query('SELECT id,content_id,type,url,label FROM links WHERE content_id=$1 ORDER BY created_at', [contentId]);
      return rows.map(r => ({ id: r.id, content_id: r.content_id, type: r.type, url: r.url, label: r.label }));
    },
    async addLink(contentId, data) {
      const id = uid('l');
      const { rows } = await pool.query('INSERT INTO links (id,content_id,type,url,label) VALUES ($1,$2,$3,$4,$5) RETURNING *', [id, contentId, data.type, data.url, data.label]);
      const r = rows[0]; return { id: r.id, content_id: r.content_id, type: r.type, url: r.url, label: r.label };
    },
    async deleteLink(contentId, linkId) {
      const r = await pool.query('DELETE FROM links WHERE id=$1 AND content_id=$2', [linkId, contentId]);
      return (r.rowCount || 0) > 0;
    },

    async listReports() {
      const { rows } = await pool.query('SELECT * FROM reports ORDER BY date DESC');
      return rows.map(r => ({ id: r.id, content: r.content, reason: r.reason, status: r.status, date: r.date }));
    },
    async resolveReport(id) {
      const { rows } = await pool.query("UPDATE reports SET status='resuelto' WHERE id=$1 RETURNING *", [id]);
      return rows[0] ? { id: rows[0].id, content: rows[0].content, reason: rows[0].reason, status: rows[0].status, date: rows[0].date } : null;
    },
    async deleteReport(id) {
      const r = await pool.query('DELETE FROM reports WHERE id=$1', [id]);
      return (r.rowCount || 0) > 0;
    },

    async createUser({ name, email, password_hash }) {
      const id = uid('u');
      try {
        const { rows } = await pool.query(
          'INSERT INTO users (id,name,email,password_hash,role) VALUES ($1,$2,$3,$4,$5) RETURNING id,name,email,role,created_at',
          [id, name, email, password_hash, 'user']
        );
        return rows[0];
      } catch (e) {
        if (e.code === '23505') throw Object.assign(new Error('Email ya registrado'), { code: 'DUPLICATE' });
        throw e;
      }
    },
    async findUserByEmail(email) {
      const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
      return rows[0] || null;
    },
    async findUserById(id) {
      const { rows } = await pool.query('SELECT id,name,email,role,created_at FROM users WHERE id=$1', [id]);
      return rows[0] || null;
    },

    async stats() {
      const c = await pool.query('SELECT COUNT(*)::int AS n, COALESCE(SUM(downloads),0)::bigint AS dl, COALESCE(AVG(rating),0)::float AS avg FROM contents');
      const cat = await pool.query('SELECT COUNT(*)::int AS n FROM categories');
      const lnk = await pool.query('SELECT COUNT(*)::int AS n FROM links');
      const rep = await pool.query("SELECT COUNT(*)::int AS n FROM reports WHERE status='pendiente'");
      const usr = await pool.query('SELECT COUNT(*)::int AS n FROM users');
      const bt = await pool.query("SELECT type, COUNT(*)::int AS n FROM contents GROUP BY type");
      const byType = {}; bt.rows.forEach(r => { byType[r.type] = r.n; });
      return {
        contents: c.rows[0].n, categories: cat.rows[0].n, downloads: +c.rows[0].dl,
        avgRating: +(+c.rows[0].avg).toFixed(2), links: lnk.rows[0].n, reports: rep.rows[0].n,
        users: usr.rows[0].n, byType
      };
    },

    async seedIfEmpty(demo) {
      const chk = await pool.query('SELECT COUNT(*)::int AS n FROM contents');
      if (chk.rows[0].n > 0) return false;
      for (const c of (demo.categories || [])) {
        await pool.query('INSERT INTO categories (id,label,icon,href,count,alt) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',
          [c.id, c.label, c.icon, c.href, c.count, !!c.alt]);
      }
      for (const c of (demo.contents || [])) {
        await pool.query(
          `INSERT INTO contents (id,name,type,category,category_id,developer,version,size,date,rating,downloads,platform,cover,license,tag,tags,description,requirements,compatibility,screenshots,version_history,security,downloadable)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23) ON CONFLICT DO NOTHING`,
          [c.id, c.name, c.type, c.category, c.categoryId, c.developer, c.version, c.size, c.date,
           c.rating, c.downloads, c.platform, c.cover, c.license, c.tag, JSON.stringify(c.tags || []),
           c.description, c.requirements, JSON.stringify(c.compatibility || []), c.screenshots || 3,
           JSON.stringify(c.versionHistory || []), c.security, !!c.downloadable]
        );
      }
      return true;
    },

    // ---- descargas (Fase 6) ----
    async recordDownload(contentId) {
      await pool.query('INSERT INTO downloads (content_id) VALUES ($1)', [contentId]);
      const { rows } = await pool.query('UPDATE contents SET downloads = downloads + 1 WHERE id=$1 RETURNING downloads', [contentId]);
      return { contentId, downloads: rows[0] ? rows[0].downloads : 0 };
    },
    async downloadStats() {
      const total = await pool.query('SELECT COUNT(*)::int AS n FROM downloads');
      const series = await pool.query(`SELECT to_char(date_trunc('day', downloaded_at), 'YYYY-MM-DD') AS d, COUNT(*)::int AS n
        FROM downloads WHERE downloaded_at > NOW() - INTERVAL '14 days' GROUP BY 1 ORDER BY 1`);
      const top = await pool.query('SELECT id, name, downloads FROM contents ORDER BY downloads DESC LIMIT 8');
      // Rellena días vacíos
      const map = {}; series.rows.forEach(r => { map[r.d] = r.n; });
      const out = []; const now = Date.now();
      for (let i = 13; i >= 0; i--) { const k = new Date(now - i * 86400000).toISOString().slice(0, 10); out.push({ date: k, count: map[k] || 0 }); }
      return { total: total.rows[0].n, series: out, top: top.rows.map(r => ({ id: r.id, name: r.name, downloads: r.downloads })) };
    },

    // ---- acortadores (Fase 6) ----
    async createShortLink({ contentId, targetUrl, label, code }) {
      const c = code || require('./shortener').genCode();
      try {
        const { rows } = await pool.query(
          'INSERT INTO shortlinks (code,content_id,target_url,label) VALUES ($1,$2,$3,$4) RETURNING code,content_id,target_url,label,clicks,created_at',
          [c, contentId || null, targetUrl, label || '']
        );
        return rows[0];
      } catch (e) {
        if (e.code === '23505') throw Object.assign(new Error('Código en uso'), { code: 'DUPLICATE' });
        throw e;
      }
    },
    async resolveShortLink(code) {
      const { rows } = await pool.query('UPDATE shortlinks SET clicks = clicks + 1 WHERE code=$1 RETURNING target_url', [code]);
      return rows[0] ? { target_url: rows[0].target_url } : null;
    },
    async listShortLinks() {
      const { rows } = await pool.query('SELECT code,content_id,target_url,label,clicks,created_at FROM shortlinks ORDER BY created_at DESC');
      return rows;
    }
  };
}

module.exports = config.usePostgres ? createStorePg() : createStoreFile();
module.exports.createStoreFile = createStoreFile;
module.exports.createStorePg = createStorePg;

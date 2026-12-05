/**
 * admin.js — Panel administrativo de Porteados (Fase 4).
 *
 * App de una sola página con vistas por hash (#/dashboard, #/publicaciones, ...).
 * CRUD completo de publicaciones, categorías, enlaces, reportes y contenido
 * autorizado, con confirmaciones antes de eliminar. Los cambios se persisten
 * en LocalStorage (porta_admin_data) y el sitio público los refleja via content.js.
 *
 * Fase 5: migrar el CRUD a una API REST (Node/Express/PostgreSQL).
 */
(function () {
  'use strict';

  let ADMIN = null;       // { contents, categories, reports, links }
  let JSON_BASE = null;   // datos originales del JSON (para reset)
  const DATA_URL = (window.location.pathname.includes('/admin/')) ? '../data/demo-content.json' : 'data/demo-content.json';

  // ---------- Utilidades ----------
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function escapeAttr(s) { return escapeHtml(s).replace(/'/g, '&#39;'); }
  function fmtDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso); if (isNaN(d)) return iso;
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function fmtNum(n) {
    n = +(n || 0);
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace('.0', '') + 'K';
    return String(n);
  }
  function uid(prefix) { return (prefix || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function save() {
    // En modo API, la persistencia la hace el backend en cada operación (no-op aquí).
    if (ADMIN && ADMIN._api) return;
    try { localStorage.setItem('porta_admin_data', JSON.stringify(ADMIN)); } catch (e) { console.warn('No se pudo guardar:', e); }
  }
  function confirmDelete(msg) { return confirm(msg); }
  function apiMode() { return !!(ADMIN && ADMIN._api && window.PORTA_API && window.PORTA_API.available); }

  // ---------- Carga de datos ----------
  async function loadData() {
    try {
      const res = await fetch(DATA_URL, { cache: 'no-cache' });
      JSON_BASE = await res.json();
    } catch (e) { JSON_BASE = { contents: [], categories: [], popularSearches: [] }; }

    // FASE 5: si la API REST está disponible, carga desde el backend (persistencia real).
    if (window.PORTA_API) {
      try {
        await window.PORTA_API.probe();
        if (window.PORTA_API.available) {
          const [contents, categories, reports] = await Promise.all([
            window.PORTA_API.getContents(),
            window.PORTA_API.getCategories(),
            window.PORTA_API.getReports().catch(() => [])
          ]);
          ADMIN = {
            contents: contents.slice(),
            categories: categories.slice(),
            links: {},          // se cargan por publicación en la vista de enlaces
            reports: reports.slice(),
            _api: true          // modo API: la persistencia la hace el backend en cada op
          };
          return ADMIN;
        }
      } catch (e) { console.warn('[admin] API no disponible, modo LocalStorage:', e && e.message); }
    }

    // Fallback: LocalStorage (demo)
    const stored = (function(){ try { return JSON.parse(localStorage.getItem('porta_admin_data') || 'null'); } catch(e){ return null; } })();
    if (stored && stored.contents) {
      ADMIN = stored;
    } else {
      ADMIN = {
        contents: JSON_BASE.contents.slice(),
        categories: JSON_BASE.categories.slice(),
        links: {},
        reports: [
          { id: 'r001', content: 'Shadow Realm: Port', reason: 'Enlace roto', status: 'pendiente', date: '2026-11-20' },
          { id: 'r002', content: 'Battle Royale X', reason: 'Información de versión desactualizada', status: 'pendiente', date: '2026-11-22' },
          { id: 'r003', content: 'Crysis Mobile Port', reason: 'Requisitos demasiado altos', status: 'resuelto', date: '2026-11-10' }
        ]
      };
      save();
    }
    return ADMIN;
  }

  function resetDemo() {
    if (apiMode()) {
      alert('Modo backend activo: los datos persisten en el servidor (PostgreSQL o store de archivo). Para restablecer, vacía la base de datos y vuelve a ejecutar el seed (node seed.js).');
      return;
    }
    if (!confirm('¿Restablecer todos los datos del panel a la demo original? Se perderán los cambios.')) return;
    try { localStorage.removeItem('porta_admin_data'); } catch (e) {}
    location.reload();
  }

  // ---------- Router ----------
  const VIEWS = ['dashboard', 'publicaciones', 'categorias', 'enlaces', 'usuarios', 'reportes', 'autorizado', 'estadisticas'];
  function currentView() {
    const h = (location.hash || '#/dashboard').replace(/^#\//, '');
    return VIEWS.indexOf(h) !== -1 ? h : 'dashboard';
  }
  function go(view) { location.hash = '#/' + view; }
  function router() {
    const v = currentView();
    document.querySelectorAll('.a-link').forEach(a => {
      a.classList.toggle('active', (a.getAttribute('data-view') === v));
    });
    const host = document.querySelector('[data-admin-app]');
    if (!host) return;
    const titleEl = document.querySelector('[data-admin-title]');
    const titles = {
      dashboard: 'Dashboard', publicaciones: 'Publicaciones', categorias: 'Categorías',
      enlaces: 'Gestión de enlaces', usuarios: 'Usuarios', reportes: 'Reportes',
      autorizado: 'Contenido autorizado', estadisticas: 'Estadísticas'
    };
    if (titleEl) titleEl.textContent = titles[v] || 'Dashboard';
    const subs = {
      dashboard: 'Vista general de la plataforma.',
      publicaciones: 'Crea, edita y elimina publicaciones.',
      categorias: 'Gestiona las categorías de la biblioteca.',
      enlaces: 'Administra enlaces directos, mirrors y acortadores por publicación.',
      usuarios: 'Usuarios registrados (demo).',
      reportes: 'Revisa y resuelve reportes de la comunidad.',
      autorizado: 'Controla qué contenido tiene autorización de descarga directa.',
      estadisticas: 'Métricas de uso y descargas.'
    };
    const subEl = document.querySelector('[data-admin-sub]');
    if (subEl) subEl.textContent = subs[v] || '';

    const fn = RENDER[v];
    host.innerHTML = fn ? fn() : '<div class="empty-state">Vista no encontrada.</div>';
    afterRender(v);
    window.scrollTo(0, 0);
  }

  // ============ VISTAS ============
  const RENDER = {};

  // ---------- Dashboard ----------
  RENDER.dashboard = function () {
    const totalDl = ADMIN.contents.reduce((s, c) => s + (+(c.downloads || 0)), 0);
    const pendRep = ADMIN.reports.filter(r => r.status === 'pendiente').length;
    const users = [window.PORTA_USERS && window.PORTA_USERS.current()].filter(Boolean);
    const recent = ADMIN.contents.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
    const stats = [
      { icon: 'fa-solid fa-box-open', val: ADMIN.contents.length, lbl: 'Publicaciones' },
      { icon: 'fa-solid fa-download', val: fmtNum(totalDl), lbl: 'Descargas totales' },
      { icon: 'fa-solid fa-users', val: users.length || 1, lbl: 'Usuarios' },
      { icon: 'fa-solid fa-flag', val: pendRep, lbl: 'Reportes pendientes' }
    ];
    return (
      '<div class="stat-grid">' + stats.map(s =>
        '<div class="stat-card"><div class="s-ic"><i class="' + s.icon + '"></i></div>' +
        '<div class="s-val">' + s.val + '</div><div class="s-lbl">' + s.lbl + '</div></div>'
      ).join('') + '</div>' +
      '<div class="admin-cols">' +
        '<div class="admin-panel"><div class="ap-head"><h3>Publicaciones recientes</h3><button class="btn btn-primary" data-action="new-pub"><i class="fa-solid fa-plus"></i> Nueva</button></div>' +
          '<table class="admin-table"><thead><tr><th>Nombre</th><th>Categoría</th><th>Fecha</th><th>Descargas</th></tr></thead><tbody>' +
          recent.map(c => '<tr><td><strong>' + escapeHtml(c.name) + '</strong></td><td>' + escapeHtml(c.category) + '</td><td>' + fmtDate(c.date) + '</td><td>' + fmtNum(c.downloads) + '</td></tr>').join('') +
          '</tbody></table>' +
        '</div>' +
        '<div class="admin-panel"><div class="ap-head"><h3>Reportes pendientes</h3><a class="more" href="#/reportes">Ver todos</a></div>' +
          (ADMIN.reports.filter(r => r.status === 'pendiente').length ?
            '<ul class="report-mini">' + ADMIN.reports.filter(r => r.status === 'pendiente').slice(0, 4).map(r =>
              '<li><span class="r-dot"></span><div><strong>' + escapeHtml(r.content) + '</strong><span>' + escapeHtml(r.reason) + '</span></div></li>'
            ).join('') + '</ul>' : '<div class="empty-state">Sin reportes pendientes.</div>') +
        '</div>' +
      '</div>' +
      '<div class="admin-panel" style="margin-top:1.5rem"><div class="ap-head"><h3>Acciones rápidas</h3></div>' +
        '<div class="quick-actions">' +
          '<button class="btn btn-ghost" data-action="new-pub"><i class="fa-solid fa-plus"></i> Crear publicación</button>' +
          '<button class="btn btn-ghost" data-go="autorizado"><i class="fa-solid fa-shield-halved"></i> Contenido autorizado</button>' +
          '<button class="btn btn-ghost" data-go="enlaces"><i class="fa-solid fa-link"></i> Gestionar enlaces</button>' +
          '<button class="btn btn-ghost" data-action="reset"><i class="fa-solid fa-rotate-left"></i> Restablecer demo</button>' +
        '</div>' +
      '</div>'
    );
  };

  // ---------- Publicaciones ----------
  RENDER.publicaciones = function () {
    const rows = ADMIN.contents.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).map(c =>
      '<tr>' +
        '<td><div class="cell-name"><span class="cell-cover placeholder"><span class="ph-label">' + escapeHtml((c.category || '').slice(0, 3)) + '</span></span><div><strong>' + escapeHtml(c.name) + '</strong><span class="cell-dev">' + escapeHtml(c.developer) + '</span></div></div></td>' +
        '<td>' + escapeHtml(c.category) + '</td>' +
        '<td>v' + escapeHtml(c.version) + '</td>' +
        '<td>' + escapeHtml(c.size) + '</td>' +
        '<td>' + fmtDate(c.date) + '</td>' +
        '<td>' + fmtNum(c.downloads) + '</td>' +
        '<td>' + (c.downloadable ? '<span class="badge">Autorizado</span>' : '<span class="badge neutral">No autorizado</span>') + '</td>' +
        '<td class="cell-actions">' +
          '<a class="icon-btn" href="../pages/detalles.html?id=' + escapeAttr(c.id) + '" target="_blank" title="Ver"><i class="fa-solid fa-eye"></i></a>' +
          '<button class="icon-btn" data-edit-pub="' + escapeAttr(c.id) + '" title="Editar"><i class="fa-solid fa-pen"></i></button>' +
          '<button class="icon-btn danger" data-del-pub="' + escapeAttr(c.id) + '" title="Eliminar"><i class="fa-solid fa-trash"></i></button>' +
        '</td>' +
      '</tr>'
    ).join('');
    return (
      '<div class="ap-head" style="margin-bottom:1rem"><h3 style="margin:0">' + ADMIN.contents.length + ' publicaciones</h3>' +
        '<button class="btn btn-primary" data-action="new-pub"><i class="fa-solid fa-plus"></i> Nueva publicación</button></div>' +
      '<div class="admin-panel"><table class="admin-table"><thead><tr><th>Nombre</th><th>Categoría</th><th>Versión</th><th>Tamaño</th><th>Fecha</th><th>Descargas</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' +
      rows + '</tbody></table></div>'
    );
  };

  // ---------- Categorías ----------
  RENDER.categorias = function () {
    const rows = ADMIN.categories.map(c =>
      '<tr>' +
        '<td><span class="cell-icon"><i class="' + escapeAttr(c.icon) + '"></i></span></td>' +
        '<td><strong>' + escapeHtml(c.label) + '</strong></td>' +
        '<td><code>' + escapeHtml(c.id) + '</code></td>' +
        '<td>' + fmtNum(c.count) + '+</td>' +
        '<td class="cell-actions">' +
          '<button class="icon-btn" data-edit-cat="' + escapeAttr(c.id) + '" title="Editar"><i class="fa-solid fa-pen"></i></button>' +
          '<button class="icon-btn danger" data-del-cat="' + escapeAttr(c.id) + '" title="Eliminar"><i class="fa-solid fa-trash"></i></button>' +
        '</td>' +
      '</tr>'
    ).join('');
    return (
      '<div class="ap-head" style="margin-bottom:1rem"><h3 style="margin:0">' + ADMIN.categories.length + ' categorías</h3>' +
        '<button class="btn btn-primary" data-action="new-cat"><i class="fa-solid fa-plus"></i> Nueva categoría</button></div>' +
      '<div class="admin-panel"><table class="admin-table"><thead><tr><th>Icono</th><th>Nombre</th><th>ID</th><th>Conteos</th><th>Acciones</th></tr></thead><tbody>' +
      rows + '</tbody></table></div>'
    );
  };

  // ---------- Enlaces ----------
  RENDER.enlaces = function () {
    const opts = ADMIN.contents.map(c => '<option value="' + escapeAttr(c.id) + '">' + escapeHtml(c.name) + '</option>').join('');
    return (
      '<div class="admin-panel">' +
        '<div class="ap-head"><h3>Gestión de enlaces de descarga</h3></div>' +
        '<p class="muted" style="margin-bottom:1rem">Añade enlaces directos, mirrors alternativos y acortadores a cada publicación. Configurable para contenido autorizado.</p>' +
        '<div class="field"><label for="lk-pub">Publicación</label>' +
          '<div class="input-box"><i class="fa-solid fa-box"></i><select id="lk-pub" data-links-select style="flex:1">' + opts + '</select></div>' +
        '</div>' +
        '<div data-links-host></div>' +
      '</div>'
    );
  };

  async function renderLinksFor(id) {
    const host = document.querySelector('[data-links-host]');
    if (!host) return;
    // En modo API, los enlaces se obtienen del backend por publicación.
    let links = ADMIN.links[id] || [];
    if (apiMode() && !ADMIN.links[id]) {
      try { links = await window.PORTA_API.getLinks(id); ADMIN.links[id] = links; }
      catch (e) { links = []; }
    } else if (apiMode()) {
      links = ADMIN.links[id];
    }
    const item = ADMIN.contents.find(c => c.id === id);
    // Acortadores existentes para esta publicación (Fase 6)
    let shortlinks = [];
    if (apiMode()) { try { shortlinks = (await window.PORTA_API.listShortLinks()).filter(s => s.content_id === id); } catch (e) {} }
    const shortHTML =
      '<div class="shortlinks-admin">' +
        '<div class="la-head"><h4><i class="fa-solid fa-compress"></i> Acortadores</h4>' +
        (links.length ? '<button class="btn btn-ghost" data-shorten-first="' + escapeAttr(id) + '"><i class="fa-solid fa-link"></i> Acortar primer enlace</button>' : '') +
        '</div>' +
        (shortlinks.length ? '<table class="admin-table"><thead><tr><th>Código</th><th>URL corta</th><th>Target</th><th>Clicks</th></tr></thead><tbody>' +
          shortlinks.map(s => '<tr><td><code>' + escapeHtml(s.code) + '</code></td>' +
            '<td><code class="url-code">/s/' + escapeHtml(s.code) + '</code></td>' +
            '<td><code class="url-code">' + escapeHtml(s.target_url) + '</code></td>' +
            '<td>' + (s.clicks || 0) + '</td></tr>').join('') + '</tbody></table>'
          : '<div class="empty-state" style="padding:1rem"><i class="fa-solid fa-compress"></i>Sin acortadores. Crea uno con el botón superior.</div>') +
      '</div>';
    const html =
      '<div class="links-admin">' +
        '<div class="la-head"><h4>' + (item ? escapeHtml(item.name) : '') + ' · <span class="muted">' + links.length + ' enlaces</span></h4>' +
        '<button class="btn btn-primary" data-add-link="' + escapeAttr(id) + '"><i class="fa-solid fa-plus"></i> Añadir enlace</button></div>' +
        (links.length ? '<table class="admin-table"><thead><tr><th>Tipo</th><th>Etiqueta</th><th>URL</th><th>Acciones</th></tr></thead><tbody>' +
          links.map(l =>
            '<tr><td><span class="badge">' + ({direct:'Directo',mirror:'Mirror',shortener:'Acortador'}[l.type] || l.type) + '</span></td>' +
            '<td>' + escapeHtml(l.label || '—') + '</td>' +
            '<td><code class="url-code">' + escapeHtml(l.url) + '</code></td>' +
            '<td class="cell-actions">' +
              '<button class="icon-btn" data-shorten="' + escapeAttr(id) + '|' + escapeAttr(l.url) + '|' + escapeAttr(l.label || '') + '" title="Crear acortador"><i class="fa-solid fa-compress"></i></button>' +
              '<button class="icon-btn danger" data-del-link="' + escapeAttr(id) + '|' + escapeAttr(l.id) + '" title="Eliminar"><i class="fa-solid fa-trash"></i></button>' +
            '</td></tr>'
          ).join('') + '</tbody></table>'
          : '<div class="empty-state"><i class="fa-solid fa-link-slash"></i>Sin enlaces para esta publicación. Añade uno con el botón superior.</div>') +
        shortHTML +
      '</div>';
    host.innerHTML = html;
  }

  // ---------- Usuarios ----------
  RENDER.usuarios = function () {
    const u = window.PORTA_USERS && window.PORTA_USERS.current();
    const demoUsers = [
      { name: 'Gamer Demo', email: 'gamer@porteados.test', joined: '2026-11-01', favs: 0, downloads: 0 },
      { name: 'ModderX', email: 'modder@porteados.test', joined: '2026-10-15', favs: 0, downloads: 0 }
    ];
    const list = u ? [{ name: u.name, email: u.email, joined: u.joined, favs: favCount(), downloads: histCount() }] : [];
    const all = list.concat(demoUsers);
    return (
      '<div class="admin-panel"><div class="ap-head"><h3>Usuarios (' + all.length + ')</h3></div>' +
      '<table class="admin-table"><thead><tr><th>Usuario</th><th>Email</th><th>Miembro desde</th><th>Favoritos</th><th>Descargas</th></tr></thead><tbody>' +
      all.map(x => '<tr><td><div class="cell-name"><span class="user-avatar">' + escapeHtml((x.name||'U').slice(0,2).toUpperCase()) + '</span><strong>' + escapeHtml(x.name) + '</strong></div></td><td>' + escapeHtml(x.email) + '</td><td>' + fmtDate(x.joined) + '</td><td>' + x.favs + '</td><td>' + x.downloads + '</td></tr>').join('') +
      '</tbody></table></div>' +
      '<div class="phase-notice" style="margin-top:1.5rem"><div class="pn-icon"><i class="fa-solid fa-server"></i></div><h2>Gestión completa en Fase 5</h2><p>La gestión real de usuarios (roles, bloqueos, permisos) se implementará con el backend Node/Express/PostgreSQL y autenticación segura.</p></div>'
    );
  };
  function favCount() { try { return JSON.parse(localStorage.getItem('porta_favs') || '[]').length; } catch(e){ return 0; } }
  function histCount() { try { return JSON.parse(localStorage.getItem('porta_history') || '[]').length; } catch(e){ return 0; } }

  // ---------- Reportes ----------
  RENDER.reportes = function () {
    const rows = ADMIN.reports.map(r =>
      '<tr>' +
        '<td><strong>' + escapeHtml(r.content) + '</strong></td>' +
        '<td>' + escapeHtml(r.reason) + '</td>' +
        '<td>' + fmtDate(r.date) + '</td>' +
        '<td>' + (r.status === 'pendiente' ? '<span class="badge neutral">Pendiente</span>' : '<span class="badge">Resuelto</span>') + '</td>' +
        '<td class="cell-actions">' +
          (r.status === 'pendiente' ? '<button class="icon-btn" data-resolve-report="' + escapeAttr(r.id) + '" title="Marcar resuelto"><i class="fa-solid fa-check"></i></button>' : '') +
          '<button class="icon-btn danger" data-del-report="' + escapeAttr(r.id) + '" title="Eliminar"><i class="fa-solid fa-trash"></i></button>' +
        '</td>' +
      '</tr>'
    ).join('');
    return (
      '<div class="admin-panel"><div class="ap-head"><h3>Reportes (' + ADMIN.reports.length + ')</h3></div>' +
      '<table class="admin-table"><thead><tr><th>Contenido</th><th>Motivo</th><th>Fecha</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' +
      rows + '</tbody></table></div>'
    );
  };

  // ---------- Contenido autorizado ----------
  RENDER.autorizado = function () {
    const rows = ADMIN.contents.map(c =>
      '<tr>' +
        '<td><strong>' + escapeHtml(c.name) + '</strong></td>' +
        '<td>' + escapeHtml(c.category) + '</td>' +
        '<td>' + escapeHtml(c.license) + '</td>' +
        '<td><label class="switch"><input type="checkbox" data-toggle-auth="' + escapeAttr(c.id) + '" ' + (c.downloadable ? 'checked' : '') + '><span class="slider"></span></label></td>' +
        '<td>' + (c.downloadable ? '<span class="badge">Autorizado</span>' : '<span class="badge neutral">No autorizado</span>') + '</td>' +
      '</tr>'
    ).join('');
    return (
      '<div class="admin-panel"><div class="ap-head"><h3>Contenido autorizado para descarga</h3></div>' +
      '<p class="muted" style="margin-bottom:1rem">Activa o desactiva la autorización de descarga directa de cada publicación. El contenido sin autorización muestra un candado en su ficha.</p>' +
      '<table class="admin-table"><thead><tr><th>Nombre</th><th>Categoría</th><th>Licencia</th><th>Autorizado</th><th>Estado</th></tr></thead><tbody>' +
      rows + '</tbody></table></div>'
    );
  };

  // ---------- Estadísticas ----------
  RENDER.estadisticas = function () {
    const byType = {};
    ADMIN.contents.forEach(c => { byType[c.type] = (byType[c.type] || 0) + 1; });
    const top = ADMIN.contents.slice().sort((a, b) => b.downloads - a.downloads).slice(0, 8);
    const maxDl = top.length ? top[0].downloads : 1;
    const totalDl = ADMIN.contents.reduce((s, c) => s + (+(c.downloads || 0)), 0);
    const avgRating = ADMIN.contents.length ? (ADMIN.contents.reduce((s, c) => s + (+(c.rating || 0)), 0) / ADMIN.contents.length).toFixed(2) : '0';

    return (
      '<div class="stat-grid">' +
        '<div class="stat-card"><div class="s-ic"><i class="fa-solid fa-download"></i></div><div class="s-val">' + fmtNum(totalDl) + '</div><div class="s-lbl">Descargas totales</div></div>' +
        '<div class="stat-card"><div class="s-ic"><i class="fa-solid fa-star"></i></div><div class="s-val">' + avgRating + '</div><div class="s-lbl">Valoración media</div></div>' +
        '<div class="stat-card"><div class="s-ic"><i class="fa-solid fa-box-open"></i></div><div class="s-val">' + ADMIN.contents.length + '</div><div class="s-lbl">Publicaciones</div></div>' +
        '<div class="stat-card"><div class="s-ic"><i class="fa-solid fa-link"></i></div><div class="s-val">' + Object.keys(ADMIN.links || {}).reduce((s, k) => s + (ADMIN.links[k].length), 0) + '</div><div class="s-lbl">Enlaces</div></div>' +
      '</div>' +
      '<div class="admin-cols">' +
        '<div class="admin-panel"><div class="ap-head"><h3>Top descargas</h3></div>' +
          '<div class="bar-list">' + top.map(c =>
            '<div class="bar-row"><span class="bar-label">' + escapeHtml(c.name) + '</span>' +
            '<div class="bar-track"><div class="bar-fill" style="width:' + ((c.downloads / maxDl) * 100).toFixed(1) + '%"></div></div>' +
            '<span class="bar-val">' + fmtNum(c.downloads) + '</span></div>'
          ).join('') + '</div>' +
        '</div>' +
        '<div class="admin-panel"><div class="ap-head"><h3>Por tipo</h3></div>' +
          '<div class="bar-list">' + Object.keys(byType).map(t =>
            '<div class="bar-row"><span class="bar-label">' + escapeHtml(t) + '</span>' +
            '<div class="bar-track"><div class="bar-fill" style="width:' + ((byType[t] / ADMIN.contents.length) * 100).toFixed(1) + '%"></div></div>' +
            '<span class="bar-val">' + byType[t] + '</span></div>'
          ).join('') + '</div>' +
        '</div>' +
      '</div>' +
      // Fase 6: estadísticas detalladas de descargas (serie temporal) + acortadores
      '<div class="admin-panel" style="margin-top:1.5rem" data-download-stats><div class="ap-head"><h3>Descargas (14 días)</h3></div>' +
        '<div class="empty-state"><i class="fa-solid fa-spinner fa-spin"></i>Cargando estadísticas detalladas…</div></div>'
    );
  };

  // Fase 6: carga asíncrona de estadísticas detalladas (serie de descargas + acortadores)
  async function loadDownloadStats() {
    const host = document.querySelector('[data-download-stats]');
    if (!host) return;
    if (!apiMode()) { host.innerHTML = '<div class="ap-head"><h3>Descargas (14 días)</h3></div><div class="empty-state"><i class="fa-solid fa-chart-line"></i>Las estadísticas detalladas requieren el backend activo.</div>'; return; }
    try {
      const dl = await window.PORTA_API.getDownloadStats();
      const max = Math.max(1, ...dl.series.map(s => s.count));
      const seriesHTML = '<div class="bar-list">' + dl.series.map(s =>
        '<div class="bar-row"><span class="bar-label">' + s.date.slice(5) + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + ((s.count / max) * 100).toFixed(1) + '%"></div></div>' +
        '<span class="bar-val">' + s.count + '</span></div>'
      ).join('') + '</div>';
      host.innerHTML = '<div class="ap-head"><h3>Descargas · últimos 14 días</h3><span class="muted">Total: ' + dl.total + '</span></div>' + seriesHTML;
    } catch (e) {
      host.innerHTML = '<div class="ap-head"><h3>Descargas (14 días)</h3></div><div class="empty-state"><i class="fa-solid fa-triangle-exclamation"></i>No se pudieron cargar.</div>';
    }
  }

  // ============ MODALES ============
  function showModal(html) {
    closeModal();
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = '<div class="modal-box"><div class="modal-head"><h3 id="modal-title"></h3><button class="modal-close" data-close-modal aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div><div class="modal-body">' + html + '</div></div>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', function (e) { if (e.target === overlay || e.target.closest('[data-close-modal]')) closeModal(); });
    document.body.style.overflow = 'hidden';
    setTimeout(() => overlay.classList.add('open'), 10);
  }
  function closeModal() {
    const ov = document.querySelector('.modal-overlay');
    if (ov) ov.remove();
    document.body.style.overflow = '';
  }
  function field(label, name, type, val, opts) {
    opts = opts || {};
    if (type === 'select') {
      const o = (opts.options || []).map(op => '<option value="' + escapeAttr(op.value) + '"' + (op.value === val ? ' selected' : '') + '>' + escapeHtml(op.label) + '</option>').join('');
      return '<div class="field"><label>' + label + '</label><div class="input-box"><select name="' + name + '" style="flex:1">' + o + '</select></div></div>';
    }
    if (type === 'textarea') return '<div class="field"><label>' + label + '</label><div class="input-box" style="align-items:flex-start"><textarea name="' + name + '" rows="3" style="flex:1;background:transparent;color:inherit">' + escapeHtml(val || '') + '</textarea></div></div>';
    if (type === 'checkbox') return '<div class="field field-inline"><label class="switch"><input type="checkbox" name="' + name + '"' + (val ? ' checked' : '') + '><span class="slider"></span></label><span>' + label + '</span></div>';
    if (type === 'number') return '<div class="field"><label>' + label + '</label><div class="input-box"><input type="number" step="any" name="' + name + '" value="' + escapeAttr(val == null ? '' : val) + '"' + (opts.placeholder ? ' placeholder="' + escapeAttr(opts.placeholder) + '"' : '') + '></div></div>';
    return '<div class="field"><label>' + label + '</label><div class="input-box"><input type="' + (type || 'text') + '" name="' + name + '" value="' + escapeAttr(val || '') + '"' + (opts.placeholder ? ' placeholder="' + escapeAttr(opts.placeholder) + '"' : '') + '></div></div>';
  }

  // ---- Modal publicación ----
  function pubModal(id) {
    const c = id ? ADMIN.contents.find(x => x.id === id) : null;
    const catOpts = ADMIN.categories.map(ct => ({ value: ct.label, label: ct.label }));
    const typeOpts = ['app', 'juego', 'port', 'mod', 'herramienta'].map(t => ({ value: t, label: t }));
    const platOpts = ['Android', 'iOS', 'PC', 'Multi'].map(t => ({ value: t, label: t }));
    const html =
      '<form data-pub-form onsubmit="return false">' +
      field('Nombre', 'name', 'text', c && c.name, { placeholder: 'Ej. Nebula Quest' }) +
      '<div class="form-row">' +
        field('Desarrollador', 'developer', 'text', c && c.developer) +
        field('Versión', 'version', 'text', c && c.version) +
      '</div>' +
      '<div class="form-row">' +
        field('Tamaño', 'size', 'text', c && c.size) +
        field('Fecha', 'date', 'date', c && c.date) +
      '</div>' +
      '<div class="form-row">' +
        field('Tipo', 'type', 'select', c && c.type, { options: typeOpts }) +
        field('Categoría', 'category', 'select', c && c.category, { options: catOpts }) +
      '</div>' +
      '<div class="form-row">' +
        field('Plataforma', 'platform', 'select', c && c.platform, { options: platOpts }) +
        field('Etiqueta', 'tag', 'text', c && c.tag) +
      '</div>' +
      field('Licencia', 'license', 'text', c && c.license, { placeholder: 'Distribución autorizada / MIT / GPLv3...' }) +
      // Portada: URL + subida de archivo (Fase 6)
      '<div class="field"><label>Portada (URL o subir archivo)</label>' +
        '<div class="cover-upload">' +
          '<div class="input-box"><i class="fa-solid fa-image"></i><input type="text" name="cover" value="' + escapeAttr(c && c.cover || '') + '" placeholder="assets/images/... o https://..." data-cover-input></div>' +
          '<label class="btn btn-ghost upload-btn"><i class="fa-solid fa-upload"></i> Subir<input type="file" accept="image/*" data-cover-file style="display:none"></label>' +
          '<div class="cover-preview" data-cover-preview></div>' +
        '</div></div>' +
      field('Descripción', 'description', 'textarea', c && c.description) +
      field('Requisitos', 'requirements', 'text', c && c.requirements) +
      field('Seguridad', 'security', 'text', c && c.security) +
      '<div class="form-row">' +
        field('Valoración (0-5)', 'rating', 'number', c && c.rating) +
        field('Descargas', 'downloads', 'number', c && c.downloads) +
      '</div>' +
      field('Autorizado para descarga', 'downloadable', 'checkbox', c ? c.downloadable : false) +
      '<div class="modal-foot"><button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>' +
        '<button type="submit" class="btn btn-primary"><i class="fa-solid fa-floppy-disk"></i> Guardar</button></div>' +
      '</form>';
    showModal(html);
    document.querySelector('.modal-head h3').textContent = c ? 'Editar publicación' : 'Nueva publicación';
    document.querySelector('[data-pub-form]').addEventListener('submit', async function (e) {
      e.preventDefault();
      try { await savePublication(this, id); }
      catch (err) { console.error('[admin] savePublication error:', err && err.message); alert('Error: ' + (err && err.message)); }
    });

    // Fase 6: subir portada
    const coverFile = document.querySelector('[data-cover-file]');
    if (coverFile) {
      coverFile.addEventListener('change', async function () {
        const file = this.files && this.files[0];
        if (!file) return;
        const preview = document.querySelector('[data-cover-preview]');
        if (preview) preview.innerHTML = '<span class="muted"><i class="fa-solid fa-spinner fa-spin"></i> Subiendo…</span>';
        try {
          const r = await window.PORTA_API.uploadFile(file);
          const input = document.querySelector('[data-cover-input]');
          if (input) input.value = r.url;
          if (preview) preview.innerHTML = '<img src="' + escapeAttr(r.url) + '" alt="preview" style="max-height:60px;border-radius:6px;border:1px solid var(--border)"><span class="muted" style="font-size:.75rem;margin-left:.5rem">Subido ✓</span>';
        } catch (err) {
          if (preview) preview.innerHTML = '<span style="color:var(--danger);font-size:.8rem">Error: ' + escapeHtml(err && err.message) + '</span>';
        }
      });
    }
  }

  async function savePublication(form, id) {
    const get = n => (form.querySelector('[name="' + n + '"]'));
    const val = n => { const el = get(n); return el ? el.value : ''; };
    const chk = n => { const el = get(n); return el ? el.checked : false; };
    const num = n => { const v = val(n); return v === '' ? 0 : +v; };
    const data = {
      name: val('name').trim(), developer: val('developer').trim(), version: val('version').trim(),
      size: val('size').trim(), date: val('date'), type: val('type'), category: val('category'),
      platform: val('platform'), tag: val('tag').trim(), license: val('license').trim(),
      cover: val('cover').trim(), description: val('description').trim(),
      requirements: val('requirements').trim(), security: val('security').trim(),
      rating: num('rating') || 0, downloads: num('downloads') || 0, downloadable: chk('downloadable')
    };
    if (!data.name) { alert('El nombre es obligatorio.'); return; }
    // Completa campos derivados
    if (id) {
      const orig = ADMIN.contents.find(c => c.id === id) || {};
      data.id = id; data.tags = data.tags || orig.tags || [data.platform, data.tag].filter(Boolean);
      data.categoryId = orig.categoryId || data.type; data.compatibility = orig.compatibility || [data.platform];
      data.screenshots = orig.screenshots || 3; data.versionHistory = orig.versionHistory || [];
    } else {
      data.tags = [data.platform, data.tag].filter(Boolean); data.categoryId = data.type;
      data.compatibility = [data.platform]; data.screenshots = 3;
      data.versionHistory = [{ version: data.version, date: data.date, changes: 'Versión inicial.' }];
    }

    if (apiMode()) {
      try {
        const saved = id ? await window.PORTA_API.updateContent(id, data) : await window.PORTA_API.createContent(data);
        if (id) { const i = ADMIN.contents.findIndex(c => c.id === id); if (i !== -1) ADMIN.contents[i] = saved; }
        else { ADMIN.contents.unshift(saved); }
      } catch (e) { alert('Error al guardar en el backend: ' + (e && e.message)); return; }
    } else {
      if (id) { const i = ADMIN.contents.findIndex(c => c.id === id); if (i !== -1) ADMIN.contents[i] = data; }
      else { ADMIN.contents.push(data); }
      save();
    }
    closeModal(); router();
  }

  // ---- Modal categoría ----
  function catModal(id) {
    const c = id ? ADMIN.categories.find(x => x.id === id) : null;
    const html =
      '<form data-cat-form onsubmit="return false">' +
      field('Nombre', 'label', 'text', c && c.label, { placeholder: 'Ej. Emuladores' }) +
      field('ID (sin espacios)', 'id', 'text', c && c.id, { placeholder: 'ej. emuladores' }) +
      field('Icono (clase Font Awesome)', 'icon', 'text', c && c.icon, { placeholder: 'fa-solid fa-gamepad' }) +
      '<div class="form-row">' + field('Conteo', 'count', 'number', c && c.count) + '</div>' +
      '<div class="modal-foot"><button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>' +
        '<button type="submit" class="btn btn-primary"><i class="fa-solid fa-floppy-disk"></i> Guardar</button></div>' +
      '</form>';
    showModal(html);
    document.querySelector('.modal-head h3').textContent = c ? 'Editar categoría' : 'Nueva categoría';
    document.querySelector('[data-cat-form]').addEventListener('submit', async function (e) { e.preventDefault(); await saveCategory(this, id); });
  }
  async function saveCategory(form, id) {
    const val = n => (form.querySelector('[name="' + n + '"]') || {}).value || '';
    const label = val('label').trim();
    if (!label) { alert('El nombre es obligatorio.'); return; }
    let catId = val('id').trim() || label.toLowerCase().replace(/\s+/g, '-');
    const data = { label: label, id: catId, icon: val('icon').trim() || 'fa-solid fa-grip', count: +(val('count') || 0), href: 'pages/' + catId + '.html', alt: false };
    if (id) {
      const orig = ADMIN.categories.find(c => c.id === id) || {};
      data.alt = orig.alt;
      if (apiMode()) { try { const saved = await window.PORTA_API.updateCategory(id, data); const i = ADMIN.categories.findIndex(c => c.id === id); if (i !== -1) ADMIN.categories[i] = saved; } catch (e) { alert('Error: ' + (e && e.message)); return; } }
      else { const i = ADMIN.categories.findIndex(c => c.id === id); if (i !== -1) ADMIN.categories[i] = data; save(); }
    } else {
      if (apiMode()) { try { const saved = await window.PORTA_API.createCategory(data); ADMIN.categories.push(saved); } catch (e) { alert('Error: ' + (e && e.message)); return; } }
      else { ADMIN.categories.push(data); save(); }
    }
    closeModal(); router();
  }

  // ---- Modal enlace ----
  function linkModal(contentId) {
    const typeOpts = [{value:'direct',label:'Enlace directo'},{value:'mirror',label:'Mirror'},{value:'shortener',label:'Acortador'}];
    const html =
      '<form data-link-form onsubmit="return false">' +
      field('Tipo', 'type', 'select', 'direct', { options: typeOpts }) +
      field('Etiqueta (opcional)', 'label', 'text', '', { placeholder: 'Ej. Servidor EU, Mirror 1...' }) +
      field('URL', 'url', 'text', '', { placeholder: 'https://...' }) +
      '<div class="modal-foot"><button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>' +
        '<button type="submit" class="btn btn-primary"><i class="fa-solid fa-plus"></i> Añadir</button></div>' +
      '</form>';
    showModal(html);
    document.querySelector('.modal-head h3').textContent = 'Añadir enlace de descarga';
    document.querySelector('[data-link-form]').addEventListener('submit', async function (e) {
      e.preventDefault();
      const val = n => (this.querySelector('[name="' + n + '"]') || {}).value || '';
      const url = val('url').trim();
      if (!url) { alert('La URL es obligatoria.'); return; }
      const linkData = { type: val('type'), url: url, label: val('label').trim() };
      if (apiMode()) {
        try { const saved = await window.PORTA_API.addLink(contentId, linkData); if (!ADMIN.links[contentId]) ADMIN.links[contentId] = []; ADMIN.links[contentId].push(saved); }
        catch (err) { alert('Error al añadir enlace: ' + (err && err.message)); return; }
      } else {
        if (!ADMIN.links[contentId]) ADMIN.links[contentId] = [];
        ADMIN.links[contentId].push(Object.assign({ id: uid('l') }, linkData));
        save();
      }
      closeModal(); renderLinksFor(contentId);
    });
  }

  // ============ ACCIONES ============
  function afterRender(view) {
    if (view === 'enlaces') {
      const sel = document.querySelector('[data-links-select]');
      if (sel) { renderLinksFor(sel.value); sel.addEventListener('change', () => renderLinksFor(sel.value)); }
    }
    if (view === 'estadisticas') {
      loadDownloadStats();
    }
  }

  document.addEventListener('click', async function (e) {
    const t = e.target;
    const goBtn = t.closest('[data-go]');
    if (goBtn) { go(goBtn.dataset.go); return; }
    if (t.closest('[data-action="new-pub"]')) { pubModal(null); return; }
    if (t.closest('[data-action="new-cat"]')) { catModal(null); return; }
    if (t.closest('[data-action="reset"]')) { resetDemo(); return; }
    const ep = t.closest('[data-edit-pub]'); if (ep) { pubModal(ep.dataset.editPub); return; }
    const ec = t.closest('[data-edit-cat]'); if (ec) { catModal(ec.dataset.editCat); return; }
    const dp = t.closest('[data-del-pub]');
    if (dp) {
      const c = ADMIN.contents.find(x => x.id === dp.dataset.delPub);
      if (c && confirmDelete('¿Eliminar la publicación "' + c.name + '"? Esta acción no se puede deshacer.')) {
        if (apiMode()) { try { await window.PORTA_API.deleteContent(dp.dataset.delPub); } catch (err) { alert('Error: ' + (err && err.message)); return; } }
        ADMIN.contents = ADMIN.contents.filter(x => x.id !== dp.dataset.delPub);
        delete ADMIN.links[dp.dataset.delPub];
        save(); router();
      }
      return;
    }
    const dc = t.closest('[data-del-cat]');
    if (dc) {
      const c = ADMIN.categories.find(x => x.id === dc.dataset.delCat);
      if (c && confirmDelete('¿Eliminar la categoría "' + c.label + '"?')) {
        if (apiMode()) { try { await window.PORTA_API.deleteCategory(dc.dataset.delCat); } catch (err) { alert('Error: ' + (err && err.message)); return; } }
        ADMIN.categories = ADMIN.categories.filter(x => x.id !== dc.dataset.delCat);
        save(); router();
      }
      return;
    }
    const al = t.closest('[data-add-link]'); if (al) { linkModal(al.dataset.addLink); return; }
    // Fase 6: acortadores
    const sh = t.closest('[data-shorten]');
    if (sh) {
      const parts = sh.dataset.shorten.split('|');
      const cid = parts[0], url = parts[1], label = parts.slice(2).join('|');
      if (apiMode()) { try { const r = await window.PORTA_API.shorten(cid, url, label); alert('Acortador creado: ' + r.url); renderLinksFor(cid); } catch (e) { alert('Error: ' + (e && e.message)); } }
      else { alert('Los acortadores requieren el backend activo.'); }
      return;
    }
    const sf = t.closest('[data-shorten-first]');
    if (sf) {
      const cid = sf.dataset.shortenFirst;
      const first = (ADMIN.links[cid] || [])[0];
      if (first && apiMode()) { try { const r = await window.PORTA_API.shorten(cid, first.url, first.label || ''); alert('Acortador creado: ' + r.url); renderLinksFor(cid); } catch (e) { alert('Error: ' + (e && e.message)); } }
      else if (!first) { alert('Añade primero un enlace a esta publicación.'); }
      else { alert('Los acortadores requieren el backend activo.'); }
      return;
    }
    const dl = t.closest('[data-del-link]');
    if (dl) {
      const [cid, lid] = dl.dataset.delLink.split('|');
      if (confirmDelete('¿Eliminar este enlace?')) {
        if (apiMode()) { try { await window.PORTA_API.deleteLink(cid, lid); } catch (err) { alert('Error: ' + (err && err.message)); return; } }
        if (ADMIN.links[cid]) { ADMIN.links[cid] = ADMIN.links[cid].filter(l => l.id !== lid); save(); renderLinksFor(cid); }
      }
      return;
    }
    const rr = t.closest('[data-resolve-report]');
    if (rr) {
      const r = ADMIN.reports.find(x => x.id === rr.dataset.resolveReport);
      if (r) {
        if (apiMode()) { try { await window.PORTA_API.resolveReport(rr.dataset.resolveReport); } catch (err) { alert('Error: ' + (err && err.message)); return; } }
        r.status = 'resuelto'; save(); router();
      }
      return;
    }
    const dr = t.closest('[data-del-report]');
    if (dr) {
      if (confirmDelete('¿Eliminar este reporte?')) {
        if (apiMode()) { try { await window.PORTA_API.deleteReport(dr.dataset.delReport); } catch (err) { alert('Error: ' + (err && err.message)); return; } }
        ADMIN.reports = ADMIN.reports.filter(x => x.id !== dr.dataset.delReport);
        save(); router();
      }
      return;
    }
    const escKey = e.key === 'Escape';
    if (escKey) closeModal();
  });

  // Toggle autorización (change event)
  document.addEventListener('change', async function (e) {
    const ta = e.target.closest('[data-toggle-auth]');
    if (ta) {
      const c = ADMIN.contents.find(x => x.id === ta.dataset.toggleAuth);
      if (c) {
        if (apiMode()) { try { await window.PORTA_API.updateContent(ta.dataset.toggleAuth, Object.assign({}, c, { downloadable: ta.checked })); } catch (err) { /* ignora y continua */ } }
        c.downloadable = ta.checked; save(); router();
      }
      return;
    }
  });

  // ---------- Init ----------
  document.addEventListener('DOMContentLoaded', async function () {
    await loadData();
    window.addEventListener('hashchange', router);
    router();
  });

  window.PORTA_ADMIN = { loadData, save, resetDemo, ADMIN: () => ADMIN };
})();

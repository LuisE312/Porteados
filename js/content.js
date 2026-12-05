/**
 * content.js — Carga demo-content.json y pinta:
 *  · Categorías (home)
 *  · Tarjetas de últimos contenidos (home) o filtradas por tipo (páginas de categoría)
 *  · Ranking de más descargados (home)
 *  · Búsquedas populares (home)
 *  · Ficha de detalle dinámica (detalles.html ?id=...)
 *  · Resultados de búsqueda global (buscar.html ?q=...)
 *
 * Filtrado por sub-pestañas: cada tarjeta lleva data-tags; las sub-pestañas
 * con data-tab filtran donde el tab aparece en los tags (Android, PC, RPG...).
 */
(function () {
  'use strict';

  let DATA = null;

  // Resuelve ruta del JSON según profundidad de página.
  function dataUrl() {
    const cfg = window.PORTA_CONFIG || {};
    const path = cfg.dataPath || 'data/demo-content.json';
    if (window.location.pathname.includes('/pages/') || window.location.pathname.includes('/admin/')) {
      return '../' + path;
    }
    return path;
  }

  async function load() {
    if (DATA) return DATA;

    // FASE 5: intenta la API REST primero (Node/Express/Postgres).
    if (window.PORTA_API) {
      try {
        const apiOk = await window.PORTA_API.probe();
        if (apiOk) {
          const [contents, categories] = await Promise.all([
            window.PORTA_API.getContents(),
            window.PORTA_API.getCategories()
          ]);
          // popularSearches no lo sirve la API; se lee del JSON demo.
          let popular = [];
          try { const j = await fetch(dataUrl(), { cache: 'no-cache' }); if (j.ok) popular = (await j.json()).popularSearches || []; } catch (e) {}
          DATA = {
            contents: contents,
            categories: categories,
            popularSearches: popular,
            links: {},          // los enlaces se obtienen por contenido en renderDetail
            reports: [],
            source: 'api'
          };
          return DATA;
        }
      } catch (e) { console.warn('[Porteados] API no disponible, uso modo demo local:', e && e.message); }
    }

    // Fallback: JSON demo + overrides del panel admin (LocalStorage).
    try {
      const res = await fetch(dataUrl(), { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      DATA = await res.json();
    } catch (err) {
      console.warn('[Porteados] No se pudo cargar demo-content.json:', err);
      DATA = { contents: [], categories: [], popularSearches: [] };
    }
    try {
      const admin = JSON.parse(localStorage.getItem('porta_admin_data') || 'null');
      if (admin) {
        if (admin.contents) DATA.contents = admin.contents;
        if (admin.categories) DATA.categories = admin.categories;
        DATA.links = admin.links || {};
        DATA.reports = admin.reports || [];
      }
    } catch (e) {}
    DATA.source = 'local';
    return DATA;
  }

  // ---------- Helpers de formato ----------
  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function fmtNum(n) {
    if (typeof n !== 'number') return n;
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace('.0', '') + 'K';
    return String(n);
  }
  function stars(rating) {
    const r = Math.round(rating || 0);
    return '★'.repeat(r) + '☆'.repeat(5 - r);
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function prefix() {
    return (window.location.pathname.includes('/pages/') || window.location.pathname.includes('/admin/')) ? '../' : '';
  }
  function escapeAttr(s) { return escapeHtml(s).replace(/'/g, '&#39;'); }

  // ---------- Tarjeta de contenido ----------
  function cardHTML(item) {
    const p = prefix();
    const cover = item.cover
      ? `<img src="${p}${item.cover}" alt="${escapeAttr(item.name)}" loading="lazy">`
      : `<div class="placeholder"><span class="ph-label">${escapeHtml(item.category)}</span></div>`;
    const favActive = isFav(item.id) ? 'active' : '';
    const tags = (item.tags || []).join('|').toLowerCase();
    return (
      `<article class="content-card" data-card data-id="${item.id}" data-name="${escapeAttr(item.name.toLowerCase())}" ` +
      `data-category="${escapeAttr(item.category.toLowerCase())}" data-dev="${escapeAttr((item.developer||'').toLowerCase())}" ` +
      `data-type="${item.type || ''}" data-platform="${(item.platform||'').toLowerCase()}" ` +
      `data-tags="${escapeAttr(tags)}" data-date="${item.date}" data-downloads="${item.downloads}" data-rating="${item.rating}">` +
        `<div class="cc-cover">` +
          `<span class="cc-cat">${escapeHtml(item.tag || item.category)}</span>` +
          `<button class="cc-fav ${favActive}" data-fav="${item.id}" aria-label="Añadir a favoritos" title="Favorito"><i class="fa-solid fa-heart"></i></button>` +
          cover +
        `</div>` +
        `<div class="cc-body">` +
          `<h3>${escapeHtml(item.name)}</h3>` +
          `<span class="cc-dev">${escapeHtml(item.developer)}</span>` +
          `<div class="cc-meta">` +
            `<span><i class="fa-solid fa-code-branch"></i> v${escapeHtml(item.version)}</span>` +
            `<span><i class="fa-solid fa-database"></i> ${escapeHtml(item.size)}</span>` +
            `<span><i class="fa-solid fa-calendar"></i> ${fmtDate(item.date)}</span>` +
          `</div>` +
          `<div class="cc-foot">` +
            `<span class="rating">${stars(item.rating)} ${item.rating}</span>` +
            `<a class="btn btn-ghost" href="${p}pages/detalles.html?id=${item.id}"><i class="fa-solid fa-circle-info"></i> Detalles</a>` +
          `</div>` +
        `</div>` +
      `</article>`
    );
  }

  // ---------- Favoritos (demo, LocalStorage) ----------
  function favs() {
    try { return JSON.parse(localStorage.getItem('porta_favs') || '[]'); } catch (e) { return []; }
  }
  function isFav(id) { return favs().indexOf(id) !== -1; }
  function toggleFav(id) {
    const f = favs(); const i = f.indexOf(id);
    if (i === -1) f.push(id); else f.splice(i, 1);
    try { localStorage.setItem('porta_favs', JSON.stringify(f)); } catch (e) {}
    document.querySelectorAll(`[data-fav="${id}"]`).forEach(b => b.classList.toggle('active'));
    // Actualiza contador en navbar
    document.querySelectorAll('[data-fav-count]').forEach(el => {
      el.textContent = String(f.length);
      el.style.display = f.length > 0 ? '' : 'none';
    });
    // Si estamos en favoritos.html o perfil.html, re-renderiza en vivo
    if (DATA) {
      if (document.querySelector('[data-favorites]')) renderFavorites(DATA);
      if (document.querySelector('[data-profile]')) renderProfile(DATA);
    }
  }

  // ---------- Render categorías ----------
  function renderCategories(list) {
    const host = document.querySelector('[data-categories]');
    if (!host) return;
    host.innerHTML = list.map(c => {
      const more = c.id === 'mas';
      const href = c.href === '#' ? '#' : (prefix() + c.href);
      return (
        `<a class="cat-card ${c.alt ? 'alt' : ''}" href="${href === '#' ? '#' : href}">` +
          `<span class="cat-icon"><i class="${c.icon}"></i></span>` +
          `<h3>${escapeHtml(c.label)}</h3>` +
          `<div class="cat-meta"><span>Explorar</span>${more ? '' : `<span class="count">${fmtNum(c.count)}+</span>`}</div>` +
          `<span class="cat-arrow">Ver contenido <i class="fa-solid fa-arrow-right"></i></span>` +
        `</a>`
      );
    }).join('');
  }

  // ---------- Render tarjetas (home = todas; categoría = filtradas por tipo) ----------
  function renderLatest(list) {
    const host = document.querySelector('[data-latest]');
    if (!host) return;
    const typeFilter = host.getAttribute('data-cat-type'); // "juego", "app", ...
    let items = list.slice();
    if (typeFilter) items = items.filter(i => i.type === typeFilter);
    const sorted = items.sort((a, b) => new Date(b.date) - new Date(a.date));
    host.innerHTML = sorted.map(cardHTML).join('');
    // Estado vacío si no hay items del tipo
    if (sorted.length === 0) {
      host.innerHTML = '<div class="empty-state"><i class="fa-solid fa-box-open"></i>No hay contenido en esta categoría todavía.</div>';
    }
  }

  // ---------- Render ranking más descargados ----------
  function renderRanking(list) {
    const host = document.querySelector('[data-ranking]');
    if (!host) return;
    const sorted = list.slice().sort((a, b) => b.downloads - a.downloads).slice(0, 6);
    host.innerHTML = sorted.map((item, idx) => {
      const thumb = item.cover
        ? `<img src="${prefix()}${item.cover}" alt="">`
        : `<div class="placeholder"></div>`;
      return (
        `<a class="rank-item ${idx < 3 ? 'top' : ''}" href="${prefix()}pages/detalles.html?id=${item.id}">` +
          `<span class="num">${idx + 1}</span>` +
          `<span class="thumb">${thumb}</span>` +
          `<span class="info"><h4>${escapeHtml(item.name)}</h4>` +
          `<span class="meta"><i class="fa-solid fa-tag"></i> ${escapeHtml(item.category)}</span></span>` +
          `<span class="dl"><i class="fa-solid fa-download"></i> ${fmtNum(item.downloads)}</span>` +
        `</a>`
      );
    }).join('');
  }

  // ---------- Búsquedas populares ----------
  function renderPopular(list) {
    const host = document.querySelector('[data-popular]');
    if (!host) return;
    host.innerHTML = list.map(q => `<button class="chip" data-pop="${escapeAttr(q)}">${escapeHtml(q)}</button>`).join('');
    host.querySelectorAll('[data-pop]').forEach(b => {
      b.addEventListener('click', () => {
        // En home rellena el buscador del hero; en páginas internas va a buscar.html
        const heroInput = document.querySelector('[data-hero-search] input');
        if (heroInput) { heroInput.value = b.dataset.pop; heroInput.dispatchEvent(new Event('input')); heroInput.focus(); return; }
        location.href = prefix() + 'pages/buscar.html?q=' + encodeURIComponent(b.dataset.pop);
      });
    });
  }

  // ---------- Sub-pestañas: filtran tarjetas por tag ----------
  function initSubtabs() {
    const tabs = document.querySelectorAll('.subtab[data-tab]');
    if (!tabs.length) return;
    tabs.forEach(tab => {
      tab.addEventListener('click', function () {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const filter = tab.dataset.tab; // p.ej. "Todas", "Android", "RPG"
        const filterLower = filter.toLowerCase();
        const showAll = (filterLower === 'todas' || filterLower === 'todos' || filterLower === 'all');
        const cards = document.querySelectorAll('[data-card]');
        let visible = 0;
        cards.forEach(card => {
          const tags = (card.dataset.tags || '').split('|');
          const match = showAll || tags.indexOf(filterLower) !== -1;
          card.classList.toggle('hidden', !match);
          if (match) visible++;
        });
        // Estado vacío
        const host = document.querySelector('[data-latest], [data-results]');
        if (!host) return;
        let empty = host.querySelector('.subtab-empty');
        if (visible > 0) { if (empty) empty.remove(); return; }
        if (!empty) {
          empty = document.createElement('div');
          empty.className = 'empty-state subtab-empty';
          empty.innerHTML = '<i class="fa-solid fa-filter-circle-xmark"></i>No hay contenido en "<strong>' + escapeHtml(filter) + '</strong>".';
          host.appendChild(empty);
        } else {
          empty.querySelector('strong').textContent = filter;
        }
      });
    });
  }

  // ---------- Ficha de detalle dinámica ----------
  function getQueryParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  async function renderDetail(data) {
    const host = document.querySelector('[data-detail]');
    if (!host) return;
    const id = getQueryParam('id');

    // Obtiene el contenido y sus enlaces: API (Fase 5) si disponible, si no DATA.
    let item = (data.contents || []).find(c => c.id === id);
    let links = (data && data.links && data.links[id]) || [];
    if (window.PORTA_API && window.PORTA_API.available) {
      try {
        const r = await window.PORTA_API.getContent(id);
        if (r && r.content) item = r.content;
        if (r && r.links) links = r.links;
      } catch (e) { /* usa item/links de fallback */ }
    }

    if (!item) {
      host.innerHTML = '<div class="empty-state"><i class="fa-solid fa-circle-question"></i>Contenido no encontrado.<br><a class="btn btn-ghost" href="' + prefix() + 'index.html" style="margin-top:1rem">Volver al inicio</a></div>';
      return;
    }

    const p = prefix();
    const cover = item.cover
      ? `<img src="${p}${item.cover}" alt="${escapeAttr(item.name)}">`
      : `<div class="placeholder"><span class="ph-label">${escapeHtml(item.category)}</span></div>`;

    // Galería de capturas (placeholders reemplazables)
    const shots = [];
    for (let i = 1; i <= (item.screenshots || 3); i++) {
      shots.push(`<div class="shot placeholder"><span class="ph-label">Captura ${i}/${item.screenshots||3}</span></div>`);
    }
    const shotsHTML = shots.length
      ? `<section class="detail-block"><h3><i class="fa-solid fa-images"></i> Capturas de pantalla</h3><div class="shots-grid">${shots.join('')}</div></section>`
      : '';

    // Historial de versiones
    const hist = (item.versionHistory || []).map(v =>
      `<div class="vh-row"><span class="vh-ver">v${escapeHtml(v.version)}</span><span class="vh-date">${fmtDate(v.date)}</span><span class="vh-changes">${escapeHtml(v.changes)}</span></div>`
    ).join('');
    const histHTML = hist
      ? `<section class="detail-block"><h3><i class="fa-solid fa-clock-rotate-left"></i> Historial de versiones</h3><div class="version-history">${hist}</div></section>`
      : '';

    // Compatibilidad
    const compatHTML = (item.compatibility || []).map(c => `<span class="badge neutral">${escapeHtml(c)}</span>`).join(' ');

    // Descarga
    const dl = item.downloadable;
    const dlHTML = dl
      ? `<button class="btn btn-primary btn-block" data-demo-download><i class="fa-solid fa-download"></i> Descargar (v${escapeHtml(item.version)})</button>`
      : `<div class="empty-state" style="padding:1rem"><i class="fa-solid fa-lock"></i>Descarga no disponible: contenido sin autorización de distribución directa.</div>`;

    // Enlaces de descarga (ya obtenidos vía API o DATA al inicio de renderDetail)
    const linkTypeLabel = { direct: 'Enlace directo', mirror: 'Mirror', shortener: 'Acortador' };
    const linkIcon = { direct: 'fa-solid fa-link', mirror: 'fa-solid fa-server', shortener: 'fa-solid fa-compress' };
    const linksHTML = links.length
      ? '<section class="detail-block"><h3><i class="fa-solid fa-link"></i> Enlaces de descarga</h3>' +
        '<div class="links-list">' + links.map(l =>
          '<a class="link-row" href="' + escapeAttr(l.url) + '" target="_blank" rel="noopener noreferrer">' +
            '<span class="lr-icon"><i class="' + (linkIcon[l.type] || 'fa-solid fa-link') + '"></i></span>' +
            '<span class="lr-info"><span class="lr-label">' + escapeHtml(l.label || linkTypeLabel[l.type] || 'Enlace') + '</span>' +
            '<span class="lr-type">' + escapeHtml(linkTypeLabel[l.type] || l.type) + '</span></span>' +
            '<span class="lr-go"><i class="fa-solid fa-arrow-up-right-from-square"></i></span>' +
          '</a>'
        ).join('') + '</div></section>'
      : '';

    host.innerHTML =
      `<div class="detail-grid">` +
        `<div class="detail-main">` +
          `<div class="detail-hero">${cover}</div>` +
          `<div class="detail-title"><h1>${escapeHtml(item.name)}</h1>` +
            `<div class="detail-sub"><span class="badge">${escapeHtml(item.tag || item.category)}</span><span class="rating">${stars(item.rating)} ${item.rating}</span> · <span class="muted">${fmtNum(item.downloads)} descargas</span></div>` +
          `</div>` +
          `<section class="detail-block"><h3><i class="fa-solid fa-align-left"></i> Descripción</h3><p>${escapeHtml(item.description)}</p></section>` +
          shotsHTML +
          histHTML +
          `<section class="detail-block"><h3><i class="fa-solid fa-shield-halved"></i> Información de seguridad</h3><p>${escapeHtml(item.security)}</p></section>` +
          linksHTML +
        `</div>` +
        `<aside class="detail-aside">` +
          `<div class="detail-info-card">` +
            `<h3>Información</h3>` +
            `<div class="info-row"><span class="k">Versión</span><span class="v">${escapeHtml(item.version)}</span></div>` +
            `<div class="info-row"><span class="k">Desarrollador</span><span class="v">${escapeHtml(item.developer)}</span></div>` +
            `<div class="info-row"><span class="k">Categoría</span><span class="v">${escapeHtml(item.category)}</span></div>` +
            `<div class="info-row"><span class="k">Plataforma</span><span class="v">${escapeHtml(item.platform)}</span></div>` +
            `<div class="info-row"><span class="k">Tamaño</span><span class="v">${escapeHtml(item.size)}</span></div>` +
            `<div class="info-row"><span class="k">Actualización</span><span class="v">${fmtDate(item.date)}</span></div>` +
            `<div class="info-row"><span class="k">Licencia</span><span class="v">${escapeHtml(item.license)}</span></div>` +
          `</div>` +
          `<div class="detail-info-card"><h3>Compatibilidad</h3><div class="compat-list">${compatHTML || '<span class="muted">—</span>'}</div></div>` +
          `<div class="detail-info-card"><h3>Requisitos</h3><p style="font-size:.85rem">${escapeHtml(item.requirements)}</p></div>` +
          `<div class="detail-info-card">` +
            `<h3>Acciones</h3>` +
            dlHTML +
            `<button class="btn btn-ghost btn-block" data-fav="${item.id}" style="margin-top:.6rem"><i class="fa-solid fa-heart"></i> Favorito</button>` +
            `<a class="btn btn-ghost btn-block" href="${p}index.html" style="margin-top:.6rem"><i class="fa-solid fa-arrow-left"></i> Volver</a>` +
          `</div>` +
        `</aside>` +
      `</div>`;
  }

  // ---------- Favoritos (página favoritos.html) ----------
  function renderFavorites(data) {
    const host = document.querySelector('[data-favorites]');
    if (!host) return;
    const favIds = favs();
    const items = (data.contents || []).filter(i => favIds.indexOf(i.id) !== -1);
    const countEl = document.querySelector('[data-fav-total]');
    if (countEl) countEl.textContent = String(items.length);
    if (items.length === 0) {
      host.innerHTML = '<div class="empty-state"><i class="fa-regular fa-heart"></i>Aún no tienes favoritos.<br><span style="font-size:.85rem">Pulsa el corazón en cualquier contenido para guardarlo aquí.</span></div>';
      return;
    }
    const sorted = items.sort((a, b) => new Date(b.date) - new Date(a.date));
    host.innerHTML = sorted.map(cardHTML).join('');
  }

  // ---------- Perfil (página perfil.html) ----------
  function renderProfile(data) {
    const host = document.querySelector('[data-profile]');
    if (!host) return;
    const u = (window.PORTA_USERS && window.PORTA_USERS.current) ? window.PORTA_USERS.current() : null;
    if (!u) {
      host.innerHTML =
        '<div class="profile-login-prompt">' +
          '<div class="pn-icon"><i class="fa-solid fa-user-astronaut"></i></div>' +
          '<h2>Inicia sesión para ver tu perfil</h2>' +
          '<p>Tu perfil incluye avatar, favoritos, historial de descargas y preferencias. En modo demo, los datos se guardan en tu navegador.</p>' +
          '<div class="cb-actions" style="justify-content:center">' +
            '<a class="btn btn-primary" href="' + prefix() + 'pages/login.html"><i class="fa-solid fa-right-to-bracket"></i> Iniciar sesión</a>' +
            '<a class="btn btn-ghost" href="' + prefix() + 'index.html"><i class="fa-solid fa-house"></i> Volver al inicio</a>' +
          '</div>' +
        '</div>';
      return;
    }

    const favIds = favs();
    const favItems = (data.contents || []).filter(i => favIds.indexOf(i.id) !== -1).slice(0, 4);
    const history = (window.PORTA_USERS && window.PORTA_USERS.history) ? window.PORTA_USERS.history() : [];
    const prefs = (window.PORTA_USERS && window.PORTA_USERS.prefs) ? window.PORTA_USERS.prefs() : { theme: 'dark', defaultSort: 'date' };
    const joined = u.joined ? fmtDate(u.joined) : '—';

    // Favoritos recientes (grid)
    const favGrid = favItems.length
      ? '<div class="cards-grid">' + favItems.map(cardHTML).join('') + '</div>'
      : '<div class="empty-state"><i class="fa-regular fa-heart"></i>Sin favoritos todavía.</div>';

    // Historial de descargas (lista)
    const histList = history.length
      ? '<ul class="history-list">' + history.slice(0, 10).map(h =>
          '<li class="history-item">' +
            '<span class="hi-icon"><i class="fa-solid fa-download"></i></span>' +
            '<div class="hi-info"><a href="' + prefix() + 'pages/detalles.html?id=' + h.id + '">' + escapeHtml(h.name) + '</a>' +
            '<span class="hi-meta">v' + escapeHtml(h.version) + ' · ' + escapeHtml(h.category) + '</span></div>' +
            '<span class="hi-date">' + fmtDate(h.date) + '</span>' +
          '</li>'
        ).join('') + '</ul>'
      : '<div class="empty-state"><i class="fa-solid fa-clock-rotate-left"></i>Sin descargas registradas. Explora el contenido y pulsa "Descargar".</div>';

    host.innerHTML =
      '<div class="profile-dashboard">' +
        // Cabecera del perfil
        '<div class="profile-head">' +
          '<div class="profile-avatar-lg" aria-hidden="true">' + escapeHtml(u.avatar) + '</div>' +
          '<div class="profile-head-info">' +
            '<h1>' + escapeHtml(u.name) + '</h1>' +
            '<p class="profile-email"><i class="fa-solid fa-envelope"></i> ' + escapeHtml(u.email) + ' · <span class="muted">Miembro desde ' + joined + '</span></p>' +
          '</div>' +
          '<button class="btn btn-ghost" data-logout-full><i class="fa-solid fa-right-from-bracket"></i> Cerrar sesión</button>' +
        '</div>' +
        // Stats
        '<div class="profile-stats">' +
          '<div class="stat-mini"><div class="s-val">' + favIds.length + '</div><div class="s-lbl">Favoritos</div></div>' +
          '<div class="stat-mini"><div class="s-val">' + history.length + '</div><div class="s-lbl">Descargas</div></div>' +
        '</div>' +
        // Grid: edición + preferencias
        '<div class="profile-grid">' +
          '<div class="profile-card">' +
            '<h3><i class="fa-solid fa-user-pen"></i> Editar perfil</h3>' +
            '<form data-edit-profile onsubmit="return false">' +
              '<div class="field">' +
                '<label for="dn">Nombre para mostrar</label>' +
                '<div class="input-box"><i class="fa-solid fa-user"></i><input id="dn" type="text" name="display-name" value="' + escapeAttr(u.name) + '" required></div>' +
              '</div>' +
              '<button class="btn btn-primary btn-block" type="submit"><i class="fa-solid fa-floppy-disk"></i> Guardar cambios</button>' +
              '<p class="muted" style="font-size:.78rem;margin-top:.6rem">El avatar se genera automáticamente con tus iniciales.</p>' +
            '</form>' +
          '</div>' +
          '<div class="profile-card">' +
            '<h3><i class="fa-solid fa-sliders"></i> Preferencias</h3>' +
            '<div class="field">' +
              '<label for="pt">Tema</label>' +
              '<div class="input-box"><i class="fa-solid fa-palette"></i>' +
                '<select id="pt" data-pref-theme style="flex:1">' +
                  '<option value="dark">Oscuro</option>' +
                  '<option value="light">Claro</option>' +
                '</select>' +
              '</div>' +
            '</div>' +
            '<div class="field">' +
              '<label for="ps">Orden por defecto</label>' +
              '<div class="input-box"><i class="fa-solid fa-arrow-down-wide-short"></i>' +
                '<select id="ps" data-pref-sort style="flex:1">' +
                  '<option value="date">Más recientes</option>' +
                  '<option value="popular">Más populares</option>' +
                  '<option value="rating">Mejor valorados</option>' +
                  '<option value="az">A - Z</option>' +
                '</select>' +
              '</div>' +
            '</div>' +
            '<p class="muted" style="font-size:.78rem">El tema se aplica al instante. El orden por defecto se usa en las páginas de categoría y búsqueda.</p>' +
          '</div>' +
        '</div>' +
        // Favoritos recientes
        '<div class="profile-section">' +
          '<div class="section-head"><div><span class="eyebrow">Tus favoritos</span><h2>Guardados recientes</h2></div>' +
            '<a class="more" href="' + prefix() + 'pages/favoritos.html">Ver todos (' + favIds.length + ') <i class="fa-solid fa-arrow-right"></i></a></div>' +
          favGrid +
        '</div>' +
        // Historial
        '<div class="profile-section">' +
          '<div class="section-head"><div><span class="eyebrow">Descargas</span><h2>Historial reciente</h2></div>' +
            (history.length ? '<button class="btn btn-ghost" data-clear-history><i class="fa-solid fa-trash"></i> Borrar</button>' : '') +
          '</div>' +
          histList +
        '</div>' +
      '</div>';

    // Enlazar interacciones del perfil (se renderiza asíncrono, users.js no las encuentra en DOMContentLoaded)
    const lo = host.querySelector('[data-logout-full]');
    lo && lo.addEventListener('click', function () { window.PORTA_USERS.logout(); location.href = prefix() + 'index.html'; });

    const editForm = host.querySelector('[data-edit-profile]');
    editForm && editForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const name = editForm.querySelector('[name="display-name"]').value.trim();
      if (!name) return;
      window.PORTA_USERS.updateProfile({ name: name });
      location.reload();
    });

    const themeSel = host.querySelector('[data-pref-theme]');
    if (themeSel) {
      themeSel.value = prefs.theme;
      themeSel.addEventListener('change', function () {
        window.PORTA_USERS.setPref('theme', themeSel.value);
        try { document.documentElement.setAttribute('data-theme', themeSel.value); } catch (e) {}
        try { localStorage.setItem('porta_theme', themeSel.value); } catch (e) {}
      });
    }
    const sortSelP = host.querySelector('[data-pref-sort]');
    if (sortSelP) {
      sortSelP.value = prefs.defaultSort;
      sortSelP.addEventListener('change', function () {
        window.PORTA_USERS.setPref('defaultSort', sortSelP.value);
      });
    }
    const clr = host.querySelector('[data-clear-history]');
    clr && clr.addEventListener('click', function () {
      if (confirm('¿Borrar todo el historial de descargas?')) {
        window.PORTA_USERS.clearHistory();
        location.reload();
      }
    });
  }

  // ---------- Resultados de búsqueda global (buscar.html) ----------
  function renderSearchResults(data, qOverride) {
    const host = document.querySelector('[data-results]');
    if (!host) return;
    const q = ((qOverride != null ? qOverride : getQueryParam('q')) || '').trim().toLowerCase();
    const titleEl = document.querySelector('[data-results-title]');
    let items = (data.contents || []).slice();
    if (q) {
      items = items.filter(i =>
        (i.name + ' ' + i.category + ' ' + i.developer + ' ' + (i.tags || []).join(' ') + ' ' + (i.tag||''))
          .toLowerCase().indexOf(q) !== -1
      );
    }
    if (titleEl) titleEl.textContent = q ? 'Resultados para "' + q + '"' : 'Todo el contenido';
    // Sincroniza el input de búsqueda con el término
    const gInput = document.querySelector('[data-global-search]');
    if (gInput && document.activeElement !== gInput) gInput.value = qOverride != null ? qOverride : (getQueryParam('q') || '');
    if (items.length === 0) {
      host.innerHTML = '<div class="empty-state"><i class="fa-solid fa-magnifying-glass"></i>No se encontraron resultados para "<strong>' + escapeHtml(q) + '</strong>".<br><span style="font-size:.85rem">Prueba con otro término o explora las categorías.</span></div>';
      return;
    }
    const sorted = items.sort((a, b) => b.downloads - a.downloads);
    host.innerHTML = sorted.map(cardHTML).join('');
    // Re-enlaza búsqueda en vivo sobre las nuevas tarjetas
    document.dispatchEvent(new CustomEvent('porta:cards-ready', { detail: data }));
  }

  // Buscador global en vivo (desde search.js)
  document.addEventListener('porta:search-global', function (e) {
    const { q, data } = e.detail || {};
    renderSearchResults(data, q);
  });

  // ---------- Delegación favoritos ----------
  document.addEventListener('click', function (e) {
    const b = e.target.closest('[data-fav]');
    if (b) { e.preventDefault(); toggleFav(b.dataset.fav); return; }
    // Descarga demo: registra historial + tracking en la API + aviso honesto (no simula descarga real)
    const dl = e.target.closest('[data-demo-download]');
    if (dl) {
      e.preventDefault();
      const detailHost = dl.closest('[data-detail]');
      const id = detailHost ? getQueryParam('id') : null;
      // Registra en el historial local (demo)
      if (DATA && window.PORTA_USERS && window.PORTA_USERS.addHistory && detailHost) {
        const item = (DATA.contents || []).find(c => c.id === id);
        if (item) window.PORTA_USERS.addHistory(item);
      }
      // Fase 6: registra la descarga en la API (estadísticas detalladas)
      if (id && window.PORTA_API && window.PORTA_API.available) {
        window.PORTA_API.recordDownload(id).catch(() => {});
      }
      const note = document.querySelector('.download-notice') || (() => {
        const n = document.createElement('div');
        n.className = 'download-notice empty-state';
        n.style.marginTop = '.6rem';
        dl.insertAdjacentElement('afterend', n);
        return n;
      })();
      note.innerHTML = '<i class="fa-solid fa-circle-info"></i>Demostración: las descargas reales se habilitarán con el sistema de enlaces, mirrors y acortadores de la <strong>Fase 4</strong>. El contenido debe contar con autorización de distribución. Se ha registrado esta descarga en tu historial.';
    }
  });

  // ---------- Init ----------
  document.addEventListener('DOMContentLoaded', async function () {
    const data = await load();
    if (!data) {
      const empty = document.querySelector('[data-latest], [data-categories], [data-ranking], [data-detail], [data-results]');
      if (empty) empty.innerHTML = '<div class="empty-state"><i class="fa-solid fa-triangle-exclamation"></i>No se pudo cargar el contenido de demostración.</div>';
      return;
    }
    renderCategories(data.categories || []);
    renderLatest(data.contents || []);
    renderRanking(data.contents || []);
    renderPopular(data.popularSearches || []);
    renderDetail(data);            // detalles.html
    renderSearchResults(data);     // buscar.html
    renderFavorites(data);         // favoritos.html
    renderProfile(data);           // perfil.html
    initSubtabs();
    // Avisa a search.js que ya hay tarjetas
    document.dispatchEvent(new CustomEvent('porta:cards-ready', { detail: data }));
  });

  window.PORTA_CONTENT = { load, cardHTML, fmtNum, fmtDate, stars, prefix, favs, toggleFav, getQueryParam };
})();

/**
 * search.js — Buscador en vivo + búsqueda global.
 *
 * 1. Inputs con [data-search-input] SIN data-nav-search → filtran en vivo las
 *    tarjetas de la página actual (hero del home, filtro de categoría).
 * 2. Input con [data-nav-search] → al pulsar Enter redirige a buscar.html?q=
 *    (búsqueda global en toda la biblioteca).
 * 3. Input con [data-global-search] (buscar.html) → actualiza la URL y pide a
 *    content.js que re-renderice los resultados sin recargar.
 *
 * Mensaje de "sin resultados" cuando proceda.
 */
(function () {
  'use strict';

  let allCards = [];

  function collectCards() {
    allCards = Array.prototype.slice.call(document.querySelectorAll('[data-card]'));
  }

  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  // Filtra las tarjetas visibles en la página actual.
  function runQuery(q) {
    if (!allCards.length) collectCards();
    const query = (q || '').trim().toLowerCase();
    let visible = 0;

    allCards.forEach(card => {
      if (!query) { card.classList.remove('hidden'); visible++; return; }
      const hay = (card.dataset.name + ' ' + card.dataset.category + ' ' + card.dataset.dev + ' ' + (card.dataset.tags || '')).toLowerCase();
      const match = hay.indexOf(query) !== -1;
      card.classList.toggle('hidden', !match);
      if (match) visible++;
    });

    toggleEmpty(visible, query);
  }

  function toggleEmpty(visible, query) {
    const host = document.querySelector('[data-latest]') || document.querySelector('[data-results]');
    if (!host) return;
    let empty = host.querySelector('.search-empty');
    if (visible > 0) { if (empty) empty.remove(); return; }
    if (!empty) {
      empty = document.createElement('div');
      empty.className = 'empty-state search-empty';
      empty.innerHTML = '<i class="fa-solid fa-magnifying-glass"></i>No se encontraron resultados para "<strong>' + escapeHtml(query) + '</strong>".<br><span style="font-size:.85rem">Prueba con otro término o explora las categorías.</span>';
      host.appendChild(empty);
    } else {
      empty.querySelector('strong').textContent = query;
    }
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Profundidad para construir la URL de buscar.html
  function prefix() {
    return (window.location.pathname.includes('/pages/') || window.location.pathname.includes('/admin/')) ? '../' : '';
  }

  // Búsqueda global: redirige a buscar.html?q=
  function goToGlobalSearch(q) {
    const term = (q || '').trim();
    location.href = prefix() + 'pages/buscar.html' + (term ? '?q=' + encodeURIComponent(term) : '');
  }

  // En buscar.html: re-renderiza resultados sin recargar (pide a content.js)
  function liveGlobal(q) {
    const term = (q || '').trim();
    // Actualiza la URL sin recargar
    const url = new URL(location.href);
    if (term) url.searchParams.set('q', term); else url.searchParams.delete('q');
    history.replaceState({}, '', url);
    // Re-renderiza resultados si content.js está cargado
    if (window.PORTA_CONTENT) {
      window.PORTA_CONTENT.load().then(data => {
        if (data && typeof window.PORTA_CONTENT !== 'undefined') {
          // Llama al render interno vía evento personalizado
          document.dispatchEvent(new CustomEvent('porta:search-global', { detail: { q: term, data: data } }));
        }
      });
    }
  }

  function bindInput(input) {
    if (!input || input.dataset.bound) return;
    input.dataset.bound = '1';
    const isNav = input.hasAttribute('data-nav-search');
    const isGlobal = input.hasAttribute('data-global-search');
    let t;

    if (isGlobal) {
      // buscar.html: actualiza resultados en vivo
      input.addEventListener('input', function () {
        clearTimeout(t);
        t = setTimeout(() => liveGlobal(input.value), 200);
      });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); liveGlobal(input.value); }
      });
      return;
    }

    input.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(() => runQuery(input.value), 120);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (isNav) { goToGlobalSearch(input.value); return; }
        runQuery(input.value);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    collectCards();
    document.querySelectorAll('[data-search-input]').forEach(bindInput);
  });

  // Cuando content.js pinta tarjetas nuevas, recogerlas y enlazar.
  document.addEventListener('porta:cards-ready', function () {
    collectCards();
    document.querySelectorAll('[data-search-input]').forEach(bindInput);
  });

  window.PORTA_SEARCH = { runQuery, goToGlobalSearch };
})();

/**
 * filters.js — Filtros y ordenamiento por plataforma / popularidad / fecha / A-Z.
 * Aplica el orden por defecto desde las preferencias del usuario (Fase 3).
 */
(function () {
  'use strict';

  function cards() { return Array.prototype.slice.call(document.querySelectorAll('[data-card]')); }
  function host() { return document.querySelector('[data-latest], [data-results]'); }

  function sortBy(mode) {
    const list = cards();
    const container = host();
    if (!container || !list.length) return;

    list.sort((a, b) => {
      switch (mode) {
        case 'popular':  return (+(b.dataset.downloads)) - (+(a.dataset.downloads));
        case 'date':     return new Date(b.dataset.date) - new Date(a.dataset.date);
        case 'az':       return (a.dataset.name || '').localeCompare(b.dataset.name || '');
        case 'za':       return (b.dataset.name || '').localeCompare(a.dataset.name || '');
        case 'rating':   return (+(b.dataset.rating)) - (+(a.dataset.rating));
        default: return 0;
      }
    });
    list.forEach(c => container.appendChild(c));

    // Sincroniza todos los selects de orden con el modo aplicado
    document.querySelectorAll('[data-sort]').forEach(sel => { if (sel.value !== mode) sel.value = mode; });
  }

  function filterByPlatform(platform) {
    cards().forEach(c => {
      if (!platform || platform === 'all') { c.classList.remove('hidden'); return; }
      // Usa el atributo data-platform de la tarjeta (android/ios/pc/multi)
      const plat = (c.dataset.platform || '').toLowerCase();
      const match = plat === platform.toLowerCase();
      c.classList.toggle('hidden', !match);
    });
  }

  // Aplica el orden por defecto desde preferencias del usuario
  function applyDefaultSort() {
    let mode = 'date';
    if (window.PORTA_USERS && window.PORTA_USERS.prefs) {
      try { mode = window.PORTA_USERS.prefs().defaultSort || 'date'; } catch (e) {}
    }
    // Sólo aplica si no hay un valor explícito ya elegido en un select
    const sel = document.querySelector('[data-sort]');
    if (sel && !sel.dataset.userTouched) {
      sortBy(mode);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-sort]').forEach(sel => {
      sel.addEventListener('change', function () {
        sel.dataset.userTouched = '1';
        sortBy(sel.value);
      });
    });
    document.querySelectorAll('[data-platform-filter]').forEach(sel => {
      sel.addEventListener('change', () => filterByPlatform(sel.value));
    });
  });

  // Cuando content.js pinta tarjetas, aplica el orden por defecto
  document.addEventListener('porta:cards-ready', function () {
    applyDefaultSort();
  });

  window.PORTA_FILTERS = { sortBy, filterByPlatform, applyDefaultSort };
})();

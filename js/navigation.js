/**
 * navigation.js — Navegación: menú móvil off-canvas, enlace activo,
 * ajuste de rutas según la página actual (las subpáginas están en /pages).
 */
(function () {
  'use strict';

  // Detecta profundidad de ruta para reescribir los enlaces centralizados.
  function depth() {
    const p = window.location.pathname;
    if (p.includes('/pages/') || p.includes('/admin/')) return 'sub';
    return 'root';
  }

  // Reescribe un href según profundidad (root → pages/x.html, sub → ../pages/x.html o ../index.html)
  function resolveHref(href) {
    if (!href || href === '#' || href.startsWith('http')) return href;
    const d = depth();
    if (d === 'sub') {
      if (href === 'index.html' || href === '../index.html') return '../index.html';
      if (href.startsWith('pages/')) return '../' + href;
      if (href.startsWith('admin/')) return '../' + href;
      return href;
    }
    return href;
  }

  // Marca el enlace activo comparando el nombre del archivo actual.
  function markActive(links) {
    const file = window.location.pathname.split('/').pop() || 'index.html';
    links.forEach(a => {
      const target = (a.getAttribute('href') || '').split('/').pop();
      if (target === file || (file === '' && target === 'index.html')) {
        a.classList.add('active');
        a.setAttribute('aria-current', 'page');
      }
    });
  }

  function initBurger() {
    const burger = document.querySelector('[data-burger]');
    const panel = document.querySelector('[data-mobile-panel]');
    const overlay = document.querySelector('[data-mobile-overlay]');
    const close = document.querySelector('[data-mobile-close]');
    if (!burger || !panel) return;

    function open() { panel.classList.add('open'); overlay && overlay.classList.add('open'); document.body.style.overflow = 'hidden'; }
    function shut() { panel.classList.remove('open'); overlay && overlay.classList.remove('open'); document.body.style.overflow = ''; }

    burger.addEventListener('click', open);
    overlay && overlay.addEventListener('click', shut);
    close && close.addEventListener('click', shut);
    panel.querySelectorAll('a').forEach(a => a.addEventListener('click', shut));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    // Reescribe enlaces data-nav
    document.querySelectorAll('[data-nav]').forEach(a => {
      a.setAttribute('href', resolveHref(a.getAttribute('data-href') || a.getAttribute('href')));
    });
    markActive(document.querySelectorAll('.nav-menu a, .mobile-menu a'));
    initBurger();
  });

  window.PORTA_NAV = { resolveHref, depth };
})();

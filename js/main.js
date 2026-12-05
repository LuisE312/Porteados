/**
 * main.js — Inicialización global de Porteados.
 * - Inyecta branding (nombre + logo) en elementos [data-brand] / [data-logo].
 * - Muestra el año en el footer.
 * - Marca el enlace de nav activo (lo gestiona navigation.js, aquí sólo logging).
 *
 * Para cambiar el nombre o el logo, edita js/config.js únicamente.
 */
(function () {
  'use strict';

  function injectBrand() {
    const cfg = (window.PORTA_CONFIG || {}).brand || {};
    // Nombre (sólo si la config cargó; si no, se respeta el texto fallback del HTML)
    if (cfg.name) {
      document.querySelectorAll('[data-brand]').forEach(el => { el.textContent = cfg.name; });
      if (document.title && document.title.indexOf(cfg.name) === -1) {
        document.title = document.title + ' · ' + cfg.name;
      }
    }
    // Logo (SVG inline)
    if (cfg.logoSvg || cfg.logoSrc) {
      document.querySelectorAll('[data-logo]').forEach(el => {
        if (cfg.logoSrc) {
          el.innerHTML = '<img src="' + cfg.logoSrc + '" alt="Logo">';
        } else {
          el.innerHTML = cfg.logoSvg || '';
        }
      });
    }
  }

  function injectYear() {
    document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    injectBrand();
    injectYear();
  });
})();

/**
 * branding.js — Configuración centralizada de Porteados
 * ----------------------------------------------------
 * Cambia aquí el nombre, el logo o los colores de acento y se reflejará
 * en TODA la plataforma sin tocar decenas de archivos.
 *
 * El nombre "Porteados" es provisional. Para renombrar la plataforma,
 * modifica únicamente este archivo (window.PORTA_CONFIG.brand.name).
 */

(function (global) {
  'use strict';

  const PORTA_CONFIG = {
    // ---- Identidad de marca (provisional, fácil de cambiar) ----
    brand: {
      name: 'Porteados',
      tagline: 'Tu biblioteca digital de apps, juegos, ports y mods',
      // Logo inyectado en cualquier elemento con [data-logo].
      // Sustituye este SVG por el definitivo o por un <img src="...">
      logoSvg:
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<defs>' +
        '<linearGradient id="lgGlow" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">' +
        '<stop stop-color="#00CFFF"/><stop offset="1" stop-color="#087BFF"/>' +
        '</linearGradient>' +
        '</defs>' +
        '<path d="M18 16h28a10 10 0 0 1 10 10v12a8 8 0 0 1-13.2 6.05L40 42H24l-2.8 2.05A8 8 0 0 1 8 38V26a10 10 0 0 1 10-10Z" ' +
        'stroke="url(#lgGlow)" stroke-width="3" fill="rgba(8,123,255,0.08)"/>' +
        '<circle cx="22" cy="30" r="3.2" fill="#00CFFF"/>' +
        '<circle cx="42" cy="30" r="3.2" fill="#087BFF"/>' +
        '<path d="M30 34h4M28 38h8" stroke="url(#lgGlow)" stroke-width="2.4" stroke-linecap="round"/>' +
        '</svg>',
      logoSrc: '' // Si prefieres un archivo: 'assets/images/logo/logo.svg'
    },

    // ---- Enlaces de navegación (centralizados) ----
    nav: [
      { label: 'Inicio', href: '../index.html' /* se ajusta por página */ },
      { label: 'Apps', href: 'pages/apps.html' },
      { label: 'Juegos', href: 'pages/juegos.html' },
      { label: 'Ports', href: 'pages/ports.html' },
      { label: 'Mods', href: 'pages/mods.html' },
      { label: 'Herramientas', href: 'pages/herramientas.html' },
      { label: 'Nube', href: 'pages/nube.html' }
    ],

    // ---- Paleta (espejo de las variables CSS en global.css) ----
    colors: {
      bgPrimary: '#050B16',
      bgSecondary: '#0A1426',
      card: '#101E33',
      electricBlue: '#087BFF',
      cyan: '#00CFFF',
      textPrimary: '#F4F8FF',
      textSecondary: '#91A5C1',
      border: '#19365B'
    },

    // ---- Ruta base para datos de demostración ----
    dataPath: 'data/demo-content.json'
  };

  global.PORTA_CONFIG = PORTA_CONFIG;
})(window);

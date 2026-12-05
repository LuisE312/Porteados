/**
 * theme.js — Selector de tema claro/oscuro con persistencia.
 * Guarda la preferencia en LocalStorage (clave: porta_theme).
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'porta_theme';

  function apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }

  function current() {
    return document.documentElement.getAttribute('data-theme') || 'dark';
  }

  function toggle() {
    const next = current() === 'dark' ? 'light' : 'dark';
    apply(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch (e) {}
    // Actualiza iconos
    document.dispatchEvent(new CustomEvent('porta:theme', { detail: next }));
  }

  // Carga inicial (antes de pintar para evitar flash)
  function init() {
    let saved = 'dark';
    try { saved = localStorage.getItem(STORAGE_KEY) || 'dark'; } catch (e) {}
    apply(saved);
  }

  // Aplica lo antes posible
  init();

  // Expone API
  window.PORTA_THEME = { toggle, current, apply };

  document.addEventListener('DOMContentLoaded', function () {
    const btn = document.querySelector('[data-theme-toggle]');
    if (btn) btn.addEventListener('click', toggle);
  });
})();

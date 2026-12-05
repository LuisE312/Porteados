/**
 * api.js — Cliente de la API REST de Porteados (Fase 5).
 *
 * Si la API responde, se usa como fuente de datos real (Node/Express/Postgres).
 * Si no está disponible (p.ej. abierto desde file:// o API caída), las funciones
 * lanzan un error y los módulos llamadores (content/users/admin) hacen fallback
 * al modo demo con LocalStorage, manteniendo la app totalmente funcional.
 *
 * Autenticación: el token JWT se guarda en LocalStorage (porta_jwt).
 */
(function () {
  'use strict';

  const BASE = '/api';
  let _available = null; // null = sin probar, true/false tras probe

  function getToken() { try { return localStorage.getItem('porta_jwt') || null; } catch (e) { return null; } }
  function setAuth(token, user) {
    try {
      if (token) localStorage.setItem('porta_jwt', token); else localStorage.removeItem('porta_jwt');
      if (user) localStorage.setItem('porta_api_user', JSON.stringify(user)); else localStorage.removeItem('porta_api_user');
    } catch (e) {}
  }
  function getStoredUser() {
    try { return JSON.parse(localStorage.getItem('porta_api_user') || 'null'); } catch (e) { return null; }
  }
  function clearAuth() { setAuth(null, null); }

  async function probe() {
    if (_available !== null) return _available;
    try {
      const res = await fetch(BASE + '/health', { signal: AbortSignal.timeout ? AbortSignal.timeout(3000) : undefined });
      _available = res.ok;
    } catch (e) { _available = false; }
    return _available;
  }

  async function req(path, opts) {
    opts = opts || {};
    const headers = Object.assign({}, opts.headers || {});
    if (opts.body) headers['Content-Type'] = 'application/json';
    const token = getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const res = await fetch(BASE + path, Object.assign({}, opts, { headers, body: opts.body ? JSON.stringify(opts.body) : undefined }));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || ('HTTP ' + res.status)), { status: res.status, body: data });
    return data;
  }

  const api = {
    BASE, get available() { return _available; },
    probe, getToken, setAuth, clearAuth, getStoredUser,

    // auth
    async register(name, email, password) {
      const d = await req('/auth/register', { method: 'POST', body: { name, email, password } });
      setAuth(d.token, d.user); _available = true; return d;
    },
    async login(email, password) {
      const d = await req('/auth/login', { method: 'POST', body: { email, password } });
      setAuth(d.token, d.user); _available = true; return d;
    },
    async me() { return req('/users/me'); },

    // contents
    async getContents(params) {
      const qs = new URLSearchParams(params || {}).toString();
      const d = await req('/contents' + (qs ? '?' + qs : ''));
      return d.contents || [];
    },
    async getContent(id) {
      const d = await req('/contents/' + encodeURIComponent(id));
      return d; // { content, links }
    },
    async createContent(data) { const d = await req('/contents', { method: 'POST', body: data }); return d.content; },
    async updateContent(id, data) { const d = await req('/contents/' + encodeURIComponent(id), { method: 'PUT', body: data }); return d.content; },
    async deleteContent(id) { return req('/contents/' + encodeURIComponent(id), { method: 'DELETE' }); },

    // categories
    async getCategories() { const d = await req('/categories'); return d.categories || []; },
    async createCategory(data) { const d = await req('/categories', { method: 'POST', body: data }); return d.category; },
    async updateCategory(id, data) { const d = await req('/categories/' + encodeURIComponent(id), { method: 'PUT', body: data }); return d.category; },
    async deleteCategory(id) { return req('/categories/' + encodeURIComponent(id), { method: 'DELETE' }); },

    // links
    async getLinks(contentId) { const d = await req('/contents/' + encodeURIComponent(contentId) + '/links'); return d.links || []; },
    async addLink(contentId, data) { const d = await req('/contents/' + encodeURIComponent(contentId) + '/links', { method: 'POST', body: data }); return d.link; },
    async deleteLink(contentId, linkId) { return req('/contents/' + encodeURIComponent(contentId) + '/links/' + encodeURIComponent(linkId), { method: 'DELETE' }); },

    // reports
    async getReports() { const d = await req('/reports'); return d.reports || []; },
    async resolveReport(id) { const d = await req('/reports/' + encodeURIComponent(id) + '/resolve', { method: 'PATCH' }); return d.report; },
    async deleteReport(id) { return req('/reports/' + encodeURIComponent(id), { method: 'DELETE' }); },

    // stats (Fase 6: incluye descargas detalladas)
    async getStats() { const d = await req('/stats'); return d; },        // { stats, downloads }
    async getDownloadStats() { const d = await req('/stats/downloads'); return d.downloads; },

    // tracking de descargas (Fase 6)
    async recordDownload(id) { return req('/contents/' + encodeURIComponent(id) + '/downloads', { method: 'POST' }); },

    // uploads (Fase 6)
    async uploadFile(file) {
      const fd = new FormData();
      fd.append('file', file);
      const token = getToken();
      const res = await fetch(BASE + '/upload', { method: 'POST', headers: token ? { Authorization: 'Bearer ' + token } : {}, body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(data.error || 'HTTP ' + res.status), { status: res.status });
      return data; // { url, name, size }
    },

    // acortadores (Fase 6)
    async shorten(contentId, targetUrl, label) {
      const d = await req('/shorten', { method: 'POST', body: { contentId, targetUrl, label } });
      return d; // { shortlink, url }
    },
    async listShortLinks() { const d = await req('/shortlinks'); return d.shortlinks || []; }
  };

  window.PORTA_API = api;
})();

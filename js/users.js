/**
 * users.js — Sistema de usuarios (demostración con LocalStorage).
 *
 * Fase 3:
 *  · Sesión: registro / login / logout (demo).
 *  · Perfil: avatar (iniciales), nombre, email, edición inline.
 *  · Historial de descargas: porta_history [{id,name,version,category,date}].
 *  · Preferencias: porta_prefs {theme, defaultSort}.
 *  · Botón de favoritos en la navbar con contador.
 *
 * Fase 5: autenticación segura en backend (Node/Express/PostgreSQL).
 */
(function () {
  'use strict';

  const KEY = 'porta_user';
  const HKEY = 'porta_history';
  const PKEY = 'porta_prefs';

  function safeParse(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback; }
    catch (e) { return fallback; }
  }
  function safeSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  // ---------- Sesión ----------
  // FASE 5: preferimos el usuario de la API (JWT); fallback al demo LocalStorage.
  function current() {
    if (window.PORTA_API && window.PORTA_API.getStoredUser) {
      const u = window.PORTA_API.getStoredUser();
      if (u) return u;
    }
    return safeParse(KEY, null);
  }
  function set(u) {
    if (u) safeSet(KEY, u); else { try { localStorage.removeItem(KEY); } catch (e) {} }
    reflect();
  }
  function initials(name) {
    return (name || 'U').split(/\s+/).slice(0, 2).map(s => s[0] || '').join('').toUpperCase() || 'U';
  }

  // Registro: API primero (JWT + bcrypt en backend). Sólo hace fallback a demo
  // si la API NO está disponible. Si la API responde con error (p.ej. email duplicado),
  // se propaga para mostrarlo al usuario.
  async function register(name, email, pass) {
    if (!name || !email || !pass) throw new Error('Faltan datos');
    if (window.PORTA_API) {
      let apiOk = false;
      try { apiOk = await window.PORTA_API.probe(); } catch (e) { apiOk = false; }
      if (apiOk) {
        const d = await window.PORTA_API.register(name, email, pass); // propaga error si lo hay
        reflect(); return d.user;
      }
    }
    // Fallback demo LocalStorage
    const u = { name: name.trim(), email: email.trim(), pass: pass, joined: new Date().toISOString(), avatar: initials(name) };
    set(u); return u;
  }
  // Login: API primero. Si la API está disponible y devuelve 401 (credenciales
  // incorrectas), se propaga el error. Sólo fallback si la API no está disponible.
  async function login(email, pass) {
    if (window.PORTA_API) {
      let apiOk = false;
      try { apiOk = await window.PORTA_API.probe(); } catch (e) { apiOk = false; }
      if (apiOk) {
        const d = await window.PORTA_API.login(email, pass); // propaga 401
        reflect(); return d.user;
      }
    }
    // Fallback demo
    const u = current();
    if (u && u.email === email.trim() && u.pass === pass) { set(u); return u; }
    return register(email.split('@')[0], email, pass);
  }
  function logout() {
    if (window.PORTA_API) window.PORTA_API.clearAuth();
    set(null);
  }

  // ---------- Edición de perfil ----------
  function updateProfile(updates) {
    const u = current(); if (!u) return null;
    Object.assign(u, updates);
    if (updates.name) u.avatar = initials(updates.name);
    set(u);
    return u;
  }

  // ---------- Historial de descargas ----------
  function history() { return safeParse(HKEY, []); }
  function addHistory(item) {
    const h = history();
    // Evita duplicados consecutivos del mismo id+versión
    const last = h[0];
    if (last && last.id === item.id && last.version === item.version) return;
    h.unshift({
      id: item.id, name: item.name, version: item.version,
      category: item.category, date: new Date().toISOString()
    });
    // Limita a 50 entradas
    if (h.length > 50) h.length = 50;
    safeSet(HKEY, h);
    reflect();
  }
  function clearHistory() { safeSet(HKEY, []); reflect(); }

  // ---------- Preferencias ----------
  const DEFAULT_PREFS = { theme: 'dark', defaultSort: 'date' };
  function prefs() { return Object.assign({}, DEFAULT_PREFS, safeParse(PKEY, {})); }
  function setPref(key, val) {
    const p = prefs(); p[key] = val; safeSet(PKEY, p);
    if (key === 'theme') { try { document.documentElement.setAttribute('data-theme', val); } catch (e) {} }
    return p;
  }

  // ---------- Favoritos (contador para badge) ----------
  function favCount() { return safeParse('porta_favs', []).length; }

  // ---------- Render del slot de usuario en navbar ----------
  function rel(href) {
    return (window.location.pathname.includes('/pages/') || window.location.pathname.includes('/admin/')) ? '../' + href : href;
  }

  function reflect() {
    // Slot de usuario
    const slot = document.querySelector('[data-user-slot]');
    if (slot) {
      const u = current();
      if (u) {
        slot.innerHTML =
          '<a class="btn btn-ghost user-btn" href="' + rel('pages/perfil.html') + '">' +
            '<span class="user-avatar" aria-hidden="true">' + escapeHtml(u.avatar) + '</span> ' + escapeHtml(u.name) +
          '</a>' +
          '<button class="btn btn-ghost" data-logout title="Cerrar sesión" aria-label="Cerrar sesión"><i class="fa-solid fa-right-from-bracket"></i></button>';
        const lo = slot.querySelector('[data-logout]');
        lo && lo.addEventListener('click', function () { logout(); location.href = rel('index.html'); });
      } else {
        slot.innerHTML = '<a class="btn btn-primary" href="' + rel('pages/login.html') + '"><i class="fa-solid fa-right-to-bracket"></i> Iniciar sesión</a>';
      }
    }

    // Badge de favoritos
    document.querySelectorAll('[data-fav-count]').forEach(el => {
      el.textContent = String(favCount());
      el.style.display = favCount() > 0 ? '' : 'none';
    });
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ---------- Init ----------
  document.addEventListener('DOMContentLoaded', function () {
    // Aplica preferencia de tema guardada si no hay override manual
    const p = prefs();
    const storedTheme = (function(){ try { return localStorage.getItem('porta_theme'); } catch(e){ return null; } })();
    if (storedTheme) {
      // theme.js ya gestiona; sincroniza preferencia
      if (p.theme !== storedTheme) setPref('theme', storedTheme);
    } else {
      try { document.documentElement.setAttribute('data-theme', p.theme); } catch (e) {}
    }

    reflect();

    // Formulario de login / registro
    const form = document.querySelector('[data-auth-form]');
    if (form) {
      const toggle = document.getElementById('toggle-reg');
      const nfwrap = document.getElementById('nfwrap');
      const heading = document.querySelector('.auth-card h2');
      if (toggle && nfwrap && heading) {
        toggle.addEventListener('click', function (e) {
          e.preventDefault();
          const isReg = form.dataset.mode === 'register';
          form.dataset.mode = isReg ? 'login' : 'register';
          nfwrap.style.display = isReg ? 'none' : 'block';
          heading.textContent = isReg ? 'Iniciar sesión' : 'Crear cuenta';
          toggle.textContent = isReg ? 'Regístrate (demo)' : 'Volver a iniciar sesión';
        });
      }
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        const email = form.querySelector('[name="email"]').value;
        const pass = form.querySelector('[name="password"]').value;
        const note = form.querySelector('.auth-error');
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) { submitBtn.disabled = true; submitBtn.style.opacity = '.7'; }
        try {
          if (form.dataset.mode === 'register') {
            const name = form.querySelector('[name="name"]').value || email.split('@')[0];
            if (!email || !pass) throw new Error('Faltan datos');
            await register(name, email, pass);
          } else {
            await login(email, pass);
          }
          location.href = rel('index.html');
        } catch (err) {
          if (note) note.textContent = (err && err.message) || 'Revisa los datos introducidos.';
          if (submitBtn) { submitBtn.disabled = false; submitBtn.style.opacity = ''; }
        }
      });
    }

    // Edición de perfil (perfil.html)
    const editForm = document.querySelector('[data-edit-profile]');
    if (editForm) {
      editForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const name = editForm.querySelector('[name="display-name"]').value.trim();
        if (!name) return;
        updateProfile({ name: name });
        // Recarga para reflejar cambios
        location.reload();
      });
    }

    // Preferencias (perfil.html)
    const themeSelect = document.querySelector('[data-pref-theme]');
    if (themeSelect) {
      themeSelect.value = prefs().theme;
      themeSelect.addEventListener('change', function () {
        setPref('theme', themeSelect.value);
      });
    }
    const sortSelect = document.querySelector('[data-pref-sort]');
    if (sortSelect) {
      sortSelect.value = prefs().defaultSort;
      sortSelect.addEventListener('change', function () {
        setPref('defaultSort', sortSelect.value);
      });
    }

    // Limpiar historial
    const clrBtn = document.querySelector('[data-clear-history]');
    if (clrBtn) {
      clrBtn.addEventListener('click', function () {
        if (confirm('¿Borrar todo el historial de descargas?')) {
          clearHistory();
          location.reload();
        }
      });
    }

    // Logout global
    document.addEventListener('click', function (e) {
      const lo = e.target.closest('[data-logout]');
      if (lo && !lo.dataset.bound) {
        lo.dataset.bound = '1';
      }
    });
  });

  window.PORTA_USERS = {
    current, register, login, logout, updateProfile, initials,
    history, addHistory, clearHistory,
    prefs, setPref, favCount
  };
})();

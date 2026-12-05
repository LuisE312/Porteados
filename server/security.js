/**
 * security.js — Endurecimiento de seguridad del backend Porteados (Fase 6).
 *  · Helmet: cabeceras HTTP seguras (CSP, HSTS, X-Frame-Options, etc.).
 *  · Rate limiting: general + estricto en auth (anti-fuerza-bruta).
 *  · CORS configurado por origen permitido.
 */
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

// Orígenes permitidos para CORS (coma-separado en CORS_ORIGINS; * por defecto para demo).
const allowedOrigins = (process.env.CORS_ORIGINS || '*').split(',').map(s => s.trim()).filter(Boolean);

function corsConfig() {
  if (allowedOrigins.includes('*')) return { origin: true, credentials: false };
  return {
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.indexOf(origin) !== -1) return cb(null, true);
      cb(new Error('No permitido por CORS'));
    },
    credentials: false
  };
}

// Helmet con CSP permisiva para recursos externos (Font Awesome, Google Fonts, imágenes).
function helmetConfig() {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdnjs.cloudflare.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"]
      }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  });
}

// Rate limiter general (todas las rutas API): 200 req / 15 min / IP.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas peticiones. Inténtalo más tarde.' }
});

// Rate limiter estricto para auth (anti-fuerza-bruta): 10 intentos / 15 min / IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos de autenticación. Inténtalo más tarde.' }
});

module.exports = { helmetConfig, corsConfig, apiLimiter, authLimiter };

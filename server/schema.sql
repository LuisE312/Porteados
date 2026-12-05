-- ============================================================
-- Porteados — Esquema PostgreSQL (Fase 5)
-- Ejecuta este archivo en tu base de datos:
--   psql "$DATABASE_URL" -f server/schema.sql
-- ============================================================

-- Usuarios
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'user',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Categorías
CREATE TABLE IF NOT EXISTS categories (
  id    TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  icon  TEXT,
  href  TEXT,
  count INTEGER DEFAULT 0,
  alt   BOOLEAN DEFAULT FALSE
);

-- Publicaciones
CREATE TABLE IF NOT EXISTS contents (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  type          TEXT,
  category      TEXT,
  category_id   TEXT,
  developer     TEXT,
  version       TEXT,
  size          TEXT,
  date          TEXT,
  rating        NUMERIC DEFAULT 0,
  downloads     INTEGER DEFAULT 0,
  platform      TEXT,
  cover         TEXT,
  license       TEXT,
  tag           TEXT,
  tags          JSONB DEFAULT '[]',
  description   TEXT,
  requirements  TEXT,
  compatibility JSONB DEFAULT '[]',
  screenshots   INTEGER DEFAULT 3,
  version_history JSONB DEFAULT '[]',
  security      TEXT,
  downloadable  BOOLEAN DEFAULT FALSE
);

-- Enlaces de descarga por publicación
CREATE TABLE IF NOT EXISTS links (
  id         TEXT PRIMARY KEY,
  content_id TEXT NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,           -- direct | mirror | shortener
  url        TEXT NOT NULL,
  label      TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Reportes
CREATE TABLE IF NOT EXISTS reports (
  id         TEXT PRIMARY KEY,
  content    TEXT NOT NULL,
  reason     TEXT,
  status     TEXT DEFAULT 'pendiente',  -- pendiente | resuelto
  date       TEXT
);

-- Favoritos (por usuario)
CREATE TABLE IF NOT EXISTS favorites (
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content_id TEXT NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, content_id)
);

-- Historial de descargas (por usuario)
CREATE TABLE IF NOT EXISTS history (
  id         SERIAL PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content_id TEXT NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  version    TEXT,
  downloaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_contents_type     ON contents(type);
CREATE INDEX IF NOT EXISTS idx_contents_category ON contents(category_id);
CREATE INDEX IF NOT EXISTS idx_links_content     ON links(content_id);
CREATE INDEX IF NOT EXISTS idx_favorites_user    ON favorites(user_id);

-- Descargas (seguimiento detallado, Fase 6)
CREATE TABLE IF NOT EXISTS downloads (
  id            SERIAL PRIMARY KEY,
  content_id    TEXT NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  downloaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_downloads_content ON downloads(content_id);
CREATE INDEX IF NOT EXISTS idx_downloads_time    ON downloads(downloaded_at);

-- Acortadores de enlaces (Fase 6)
CREATE TABLE IF NOT EXISTS shortlinks (
  code        TEXT PRIMARY KEY,
  content_id  TEXT REFERENCES contents(id) ON DELETE CASCADE,
  target_url  TEXT NOT NULL,
  label       TEXT,
  clicks      INTEGER DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_shortlinks_content ON shortlinks(content_id);

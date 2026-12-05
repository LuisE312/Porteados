# Porteados — Documentación

Plataforma web gaming de distribución digital de apps, juegos, ports, mods y
herramientas. Frontend en HTML5/CSS3/JavaScript puro + backend Node.js/Express
con PostgreSQL, JWT, almacenamiento de archivos, acortadores y estadísticas.

**Demo en vivo:** https://porteados-7xqg.zai-ai.site

---

## 1. Visión general

Porteados permite organizar, presentar y distribuir contenido digital
respetando derechos de autor y licencias. Incluye:

- Catálogo navegable por categorías y sub-categorías.
- Buscador global y filtros (plataforma, orden).
- Fichas de contenido completas (descripción, requisitos, capturas, versiones,
  licencia, seguridad, enlaces de descarga).
- Sistema de usuarios (registro, login JWT, perfil, favoritos, historial).
- Panel de administración con CRUD completo.
- Almacenamiento de archivos (portadas/capturas).
- Acortadores de enlaces con redirect.
- Estadísticas detalladas con seguimiento de descargas.
- Seguridad (helmet, rate-limiting, CORS, validación).

El proyecto se desarrolló en 6 fases (Diseño → Navegación → Funcionalidades →
Administración → Backend → Infraestructura), todas completas y verificadas.

---

## 2. Estructura del proyecto

```
porteados/
├── index.html              # Página principal
├── pages/                  # Páginas internas
│   ├── apps.html  juegos.html  ports.html  mods.html
│   ├── herramientas.html  nube.html  buscar.html
│   ├── favoritos.html  perfil.html  login.html  detalles.html
├── admin/index.html        # Panel administrativo
├── css/                    # global, navbar, home, cards, pages, responsive, admin
├── js/                     # api, branding, theme, navigation, content,
│                           #   search, filters, users, admin, main
├── data/demo-content.json  # Datos de demostración (17 contenidos)
├── assets/images/          # logo, banners, placeholders (SVG reemplazables)
└── server/                 # Backend Node/Express
    ├── index.js            # App Express (sirve frontend + API)
    ├── config.js           # Config por entorno
    ├── auth.js             # JWT + bcrypt + middleware
    ├── store.js            # Store dual: PostgreSQL (pg) + adaptador archivo
    ├── security.js         # helmet + rate-limit + CORS
    ├── storage.js          # Almacenamiento de archivos (local + interfaz S3)
    ├── shortener.js        # Lógica de acortadores
    ├── seed.js             # Inicializa datos demo
    ├── schema.sql          # Esquema PostgreSQL completo
    ├── routes/             # auth, contents, categories, links, reports,
    │                       #   users, stats, uploads, shortener
    ├── package.json
    └── .env.example
```

---

## 3. Tecnologías

**Frontend:** HTML5 semántico, CSS3 moderno (variables, grid, flex),
JavaScript ES6+ (módulos IIFE), Font Awesome 6, Google Fonts (Inter + Orbitron),
LocalStorage para preferencias y fallback.

**Backend:** Node.js (≥18), Express 4, `pg` (PostgreSQL), `bcryptjs` (hash),
`jsonwebtoken` (JWT), `helmet` (cabeceras), `express-rate-limit` (rate limiting),
`multer` (uploads), `cors`, `dotenv`.

Sin frameworks pesados en el frontend. El branding (nombre/logo/colores) se
cambia desde `js/branding.js` y `css/global.css` (`:root`).

---

## 4. Cómo usar la página (usuario final)

### Navegación
- Barra superior fija con: Inicio, Apps, Juegos, Ports, Mods, Herramientas,
  Nube, buscador, favoritos (corazón con contador), tema claro/oscuro, sesión.
- En móvil, el menú se transforma en panel off-canvas (botón hamburguesa).

### Búsqueda
- **Buscador de la navbar**: escribe y pulsa Enter → va a
  `pages/buscar.html?q=...` (búsqueda global en toda la biblioteca).
- **Buscador del hero** (inicio) y **filtro de categoría**: filtran en vivo las
  tarjetas visibles sin recargar.
- Soporta buscar por nombre, categoría, desarrollador y etiquetas.

### Categorías y sub-pestañas
- Cada página de categoría (Apps, Juegos…) muestra sólo su contenido y tiene
  sub-pestañas (Android, iOS, RPG, Texturas…) que filtran al pulsarlas.
- Barra de filtros: plataforma + orden (recientes, populares, valorados, A-Z).

### Fichas de contenido
- Al pulsar "Detalles" se abre `pages/detalles.html?id=...` con la ficha
  completa: portada, descripción, versión, desarrollador, requisitos,
  compatibilidad, capturas, historial de versiones, licencia, seguridad y
  enlaces de descarga (directos/mirrors/acortadores).
- Botón "Descargar" sólo si el contenido está autorizado; al pulsarlo se
  registra la descarga en las estadísticas y en tu historial.

### Favoritos
- Pulsa el corazón en cualquier tarjeta para guardarlo. El contador del navbar
  se actualiza al instante.
- Página `pages/favoritos.html` con todos tus favoritos.

### Usuarios
- **Registro/login**: `pages/login.html`. Con el backend activo usa JWT real
  (contraseñas con bcrypt). Si no hay backend, modo demo con LocalStorage.
- **Perfil** (`pages/perfil.html`): avatar (iniciales), edición de nombre,
  preferencias (tema, orden por defecto), favoritos recientes e historial de
  descargas.

### Tema claro/oscuro
- Botón de la navbar o desde el perfil. Se guarda la preferencia.

---

## 5. Panel de administración

**Acceso:** https://porteados-7xqg.zai-ai.site/admin/index.html

App de una sola página con routing por hash (`#/dashboard`, `#/publicaciones`…).
Los cambios hechos aquí se reflejan en el sitio público.

**Vistas:**
1. **Dashboard** — estadísticas generales, publicaciones recientes, reportes.
2. **Publicaciones** — CRUD completo (crear/editar/eliminar con confirmación).
3. **Categorías** — CRUD de categorías.
4. **Enlaces** — por publicación: enlaces directos/mirrors/acortadores + sección
   de acortadores con clicks.
5. **Usuarios** — listado.
6. **Reportes** — resolver/eliminar.
7. **Contenido autorizado** — interruptores para activar/desactivar descargas.
8. **Estadísticas** — top descargas, por tipo, serie de descargas 14 días.

---

## 6. Cómo subir archivos (portadas y capturas)

### Desde el panel admin (recomendado)
1. Inicia sesión (necesario para subir).
2. Ve a **Publicaciones** → **Nueva** (o edita una existente).
3. En el formulario, campo **"Portada (URL o subir archivo)"**:
   - Pulsa el botón **"Subir"**.
   - Selecciona una imagen de tu equipo.
   - La imagen se sube a `POST /api/upload` y se rellena el campo URL con la
     ruta resultante (`/uploads/...`). Verás una vista previa.
4. Guarda la publicación. La portada queda asociada y se muestra en tarjetas y
   ficha.

### Requisitos de los archivos
- **Formatos permitidos:** JPG, JPEG, PNG, WebP, GIF, SVG.
- **Tamaño máximo:** 5 MB.
- Se requiere **autenticación** (token JWT en la cabecera `Authorization`).

### Vía API directamente
```bash
# 1. Obtener token
TOKEN=$(curl -s -X POST https://porteados-7xqg.zai-ai.site/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"tu@email.com","password":"tupass"}' | jq -r .token)

# 2. Subir archivo (multipart, campo "file")
curl -X POST https://porteados-7xqg.zai-ai.site/api/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/ruta/a/tu-portada.png"
# → {"url":"/uploads/abc123-portada.png","name":"...","size":...}
```

Los archivos se sirven desde `/uploads/<nombre>` con cache inmutable (30 días).
En el despliegue demo se guardan en el store local; para producción, conecta un
bucket S3 (ver §10).

> **Nota:** para subirlas a un bucket S3 real, configura las variables de
> almacenamiento (§10) — la interfaz `storage.js` ya está preparada.

---

## 7. Ejecutar localmente

**Requisitos:** Node.js 18 o superior.

```bash
cd porteados/server
npm install
node index.js
```

Esto arranca el servidor en `http://localhost:3000` sirviendo el frontend +
la API (modo demo con store de archivo). Abre `http://localhost:3000` en el
navegador.

Para desarrollo con recarga: `node --watch index.js`.

---

## 8. Desplegar

El proyecto se despliega como una única app Express que sirve frontend estático
+ API. Estructura del paquete:

```
stage/
├── start.sh        # FRONTEND_DIR=public, DATA_DIR, exec node server/index.js
├── server/         # código + node_modules
└── public/         # index.html, css/, js/, pages/, admin/, data/, assets/
```

Variables de entorno relevantes (ver `.env.example`):
`PORT`, `DATABASE_URL`, `DATA_DIR`, `JWT_SECRET`, `JWT_EXPIRES_IN`,
`FRONTEND_DIR`, `STORAGE_DIR`, `PUBLIC_BASE_URL`, `CORS_ORIGINS`,
`SHORTENER_EXTERNAL`.

---

## 9. Referencia de la API REST

Base: `/api`. Las operaciones de escritura requieren `Authorization: Bearer <jwt>`.

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/api/health` | — | Estado + backend + storage |
| POST | `/api/auth/register` | — | Registro (JWT) |
| POST | `/api/auth/login` | — | Login (JWT) |
| GET | `/api/users/me` | ✅ | Perfil autenticado |
| GET | `/api/contents` | — | Lista (filtros `?search=&type=&platform=&sort=`) |
| GET | `/api/contents/:id` | — | Ficha + enlaces |
| POST | `/api/contents` | ✅ | Crear |
| PUT | `/api/contents/:id` | ✅ | Editar |
| DELETE | `/api/contents/:id` | ✅ | Eliminar |
| POST | `/api/contents/:id/downloads` | — | Registrar descarga |
| GET | `/api/contents/:id/links` | — | Enlaces de una publicación |
| POST | `/api/contents/:id/links` | ✅ | Añadir enlace (direct/mirror/shortener) |
| DELETE | `/api/contents/:id/links/:linkId` | ✅ | Eliminar enlace |
| GET/POST/PUT/DELETE | `/api/categories` | ✅ escritura | CRUD categorías |
| GET/PATCH/DELETE | `/api/reports` | ✅ escritura | Listar/resolver/eliminar |
| GET | `/api/stats` | — | Estadísticas + descargas |
| GET | `/api/stats/downloads` | — | Serie 14 días + top |
| POST | `/api/upload` | ✅ | Subir archivo (multipart `file`) |
| POST | `/api/shorten` | ✅ | Crear acortador |
| GET | `/api/shortlinks` | ✅ | Listar acortadores |
| GET | `/s/:code` | — | Redirect 302 al target |

---

## 10. Conectar PostgreSQL y almacenamiento S3

### PostgreSQL
1. Crea una base de datos PostgreSQL.
2. Ejecuta el esquema: `psql "$DATABASE_URL" -f server/schema.sql`
3. Define `DATABASE_URL=postgresql://user:pass@host:5432/porteados`
   (y `JWT_SECRET`).
4. Arranca. El store cambia automáticamente de `file` a `postgres` y hace
   seed la primera vez.

### Almacenamiento S3 (uploads)
`server/storage.js` usa el adaptador local por defecto. Para S3, implementa la
subida en `storage.js` usando las variables `S3_BUCKET`, `S3_REGION`,
`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (interfaz ya preparada).

### Acortador externo
`SHORTENER_EXTERNAL=bit.ly` (u otro) — la lógica de delegación iría en
`server/shortener.js`.

---

## 11. Seguridad

- **Helmet**: cabeceras HTTP seguras (CSP, X-Content-Type-Options, HSTS…).
- **Rate limiting**: 300 req/15min general; 20 intentos/15min en auth.
- **JWT + bcryptjs**: contraseñas hasheadas, tokens firmados.
- **CORS** configurable por origen.
- **Validación** de uploads (tipo + tamaño) y bodies JSON limitados.
- **Confirmaciones** en el panel antes de eliminar registros.

---

## 12. Descargar el código fuente

Todo el proyecto (frontend + backend, sin `node_modules`) está en
**`porteados-source.zip`**. Descomprímelo y:

```bash
cd porteados/server
npm install
node index.js
# → http://localhost:3000
```

Para cambiar el **nombre o el logo** de la plataforma, edita `js/branding.js`
(`window.PORTA_CONFIG.brand`). Para los **colores**, edita `:root` en
`css/global.css`.

---

*Porteados es una plataforma de demostración. El contenido mostrado es ficticio.
Los archivos definitivos deben proceder de fuentes legítimas y contar con los
permisos de distribución correspondientes.*
# Porteados

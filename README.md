-# El Festín de Belcebú · Portal Gastronómico Parrillero

Portal gastronómico con interfaz React y Tailwind CSS (Vite), funciones API en Node.js y Supabase.

## Desarrollo

Requiere Node.js y npm:

```bash
npm run install:frontend
npm run dev
```

`npm run dev` inicia Vite para la interfaz. Las rutas `/api/*` son funciones de Vercel y no las ejecuta Vite; para usar login y administración local, inicia el proyecto con Vercel CLI (`vercel dev`) y configura las variables del archivo `.env.example`.

Genera la salida de producción de Vercel con:

```bash
npm run build
```

## Interfaz

La portada, las secciones públicas y el panel de administración usan React en `frontend/src/` y Tailwind CSS compilado por Vite. Las rutas son `/`, `/recetario`, `/receta?slug=...`, `/catalogo`, `/bar` y `/admin`.

El panel conserva el inicio de sesión Supabase, la administración de recetas, catálogo y bebidas y los respaldos JSON. Reutiliza el `DataManager` y las APIs Node.js existentes. Las páginas `.html` y los scripts anteriores se mantienen por compatibilidad con enlaces existentes.

## Estructura

```text
frontend/            Interfaz (Vite), con su propio package.json
  src/               Aplicación React y estilos Tailwind
  js/data.js         Acceso a Supabase y compatibilidad con páginas antiguas
  css/, *.html       Páginas anteriores
backend/             Código de servidor y base de datos
  api/               Funciones Node.js de administración
  lib/               Lógica compartida de autenticación administrativa
  supabase/          Esquema y migraciones SQL
api/                 Puntos de entrada de Vercel; solo reexportan backend/api/
```

La validación de sesión administrativa se comparte desde `backend/lib/admin-session.js` entre el login y las funciones protegidas del panel.

Vercel solo detecta funciones en `/api` en la raíz del proyecto. Al crear una función en `backend/api/`, añade también su archivo de reexportación en `api/`.

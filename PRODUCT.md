# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Parrilleros aficionados que cocinan en casa. Buscan una receta según el equipo que tienen y la siguen desde el móvil mientras cocinan.

## Product Purpose

Ayudar a decidir qué cocinar con el equipo de fuego disponible y acompañar la preparación hasta servir, incluidos los acompañamientos y las bebidas.

## Positioning

- Se elige primero por equipo de cocción (caja china, cilindro, parrilla, horno de barro, cocina convencional o airfryer) y después por proteína.
- Las recetas son propias o de tradición familiar o regional, probadas por quien publica.
- Cada receta propone un maridaje de salsas, ensaladas y bebidas.
- Modo cocina: se tachan ingredientes y pasos, y el avance queda guardado.

## Operating Context

Uso desde el móvil durante la preparación, con la atención repartida entre la pantalla y el fuego, y consulta previa para elegir receta. Un único administrador publica y edita el contenido desde un panel privado.

## Capabilities and Constraints

- Secciones: inicio, recetario con filtros, detalle de receta, salsas y acompañamientos, bar y coctelería, y panel de administración.
- Proteínas: res, cerdo, pollo, cordero y pescado.
- Interfaz publicada en React con Tailwind CSS (Vite) en `frontend/`; funciones API en Node.js y Supabase; despliegue en Vercel.
- La interfaz sigue en React: la migración a Angular se descartó el 2026-12-23.
- El panel permite gestionar recetas, catálogo y bebidas, subir imágenes y exportar o importar respaldos JSON.
- Se mantienen páginas `.html` antiguas por compatibilidad con enlaces existentes.
- Idioma del contenido y de la interfaz: español.

## Brand Commitments

- Nombre: **El Festín de Belcebú**. Las páginas antiguas todavía dicen «Fuego Real», que es un nombre anterior.
- Identidad de fuego: tono infernal y de brasas. Debe conservarse en cualquier rediseño.

## Evidence on Hand

- Recetas, salsas y bebidas en `frontend/js/data.js` y en Supabase.
- Las imágenes que referencia el código revisado son de Unsplash; no consta fotografía propia.
- No hay testimonios, valoraciones, cifras de uso ni prensa. No inventarlos.

## Product Principles

1. El equipo de cocción es la puerta de entrada.
2. La receta debe poder seguirse cocinando, desde el móvil y sin perder el avance.
3. Se publica cocina propia y probada; no se presenta contenido genérico como tradición.
4. Un plato se entiende completo: con sus acompañamientos y su bebida.

## Accessibility & Inclusion

- Cumplir WCAG AA, incluido el contraste.
- Pensar en el uso mientras se cocina: texto legible a distancia y zonas táctiles de al menos 44 px.
- Respetar la preferencia de movimiento reducido.

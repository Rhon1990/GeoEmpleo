# Results Pagination Implementation Plan

**Goal:** recorrer todas las ofertas en páginas de 50 sin alterar mapa ni filtros.
**Architecture:** módulo compartido pagination.mjs, aplicado antes de proyectar resúmenes; controles accesibles compartidos por la parte final de todas las listas.
**Tech Stack:** JavaScript ESM, Node test, HTML/CSS existentes.

- [x] Prueba de recorrido completo en servidor y estático; fallar antes del cambio. Cubrir parámetros, última página, radio y puntos.
- [x] Implementar selección compartida y metadatos de página. Reutilizar búsqueda geográfica y orden de fechas.
- [x] Integrar controles, URL, reinicio de búsqueda y analíticas; conservar detalle y mapa. Sustituir mensajes del límite de 300.
- [x] Ejecutar pruebas, tipos, build y revisión de navegador. Actualizar contexto y entregar preview.

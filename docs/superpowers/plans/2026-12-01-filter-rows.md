# Distribución de filtros en dos filas

**Goal:** agrupar Empresa/Modalidad/Jornada/Contrato arriba y Áreas/Distancia/Limpiar debajo según la captura del usuario.
**Architecture:** mover elementos HTML existentes, reutilizar la cuadrícula employment-filters y los controles compartidos. Conservar IDs/eventos/consultas. Adaptar expectativas existentes de ubicación del botón móvil, sin nuevas pruebas que dupliquen estilos.
**Tech Stack:** HTML/CSS, ESM y Node tests; navegador integrado.

- [x] En index.html, mover Empresa al inicio de employment-filters y poner esa cuadrícula antes de filter-bar. Mover mobile-clear-filters desde search-actions a filter-bar, conservando el botón desktop.
- [x] En styles.css, cuatro columnas, dos hasta 780 px y una hasta 600 px; etiqueta Empresa arriba, misma altura/márgenes. Retirar regla obsoleta de distribución del botón móvil en search-actions. En app.mjs reflejar activo de Empresa en el estilo compartido.
- [x] Actualizar cache y las expectativas existentes de layout. Ejecutar node --test tests/web-brand-layout.test.ts y npm run typecheck, después npm test.
- [x] Probar DOM/medidas y funcionamiento en 390×844, 768×1024, 1440×900; revisar menús, distancia, filtros, limpieza y mapa. Documentar y mostrar preview sin publicar.

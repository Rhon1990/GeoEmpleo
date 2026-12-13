# Mobile floating clear implementation plan

**Goal:** Facilitar limpiar filtros desde móvil sin abrir el panel.
**Architecture:** Añadir un acceso fuera del panel y reutilizar la detección y acción existentes; CSS solo hasta 780 px. Sin cambios de catálogo ni producción.
**Tech Stack:** HTML, CSS, JavaScript, Node tests, Firebase preview channel.

- [x] Añadir regresión de posición fuera del panel, visibilidad móvil y enlace a clear.
- [x] Añadir botón y CSS; conectar visibilidad y evento al flujo existente.
- [x] Ejecutar pruebas de UI, tipos y revisión responsive en navegador.
- [x] Construir con catálogo completo y desplegar únicamente un canal de vista previa.
- [x] Actualizar contexto y entregar URL para prueba del usuario, sin integrar ni publicar producción.

# Listas uniformes de condiciones de empleo

**Goal:** aplicar el desplegable existente de Empresa a Modalidad/Jornada/Contrato sin campo de búsqueda, según la instrucción visual explícita del usuario.
**Architecture:** opción `searchable: false` en `enhanceSearchableSelect`, manteniendo el select nativo como fuente de valor y sus eventos change. Reutilizar CSS compartido, sin duplicar componente.
**Tech Stack:** ESM JavaScript, CSS, Node tests y navegador integrado.

- [x] Extender el componente: búsqueda condicional; foco en opción seleccionada; flechas/Home/End/Escape para la lista sin búsqueda; método focus para recuperación.
- [x] Instanciar los tres controles con búsqueda desactivada, refrescar selección al sincronizar y usar foco visible en Modificar filtros.
- [x] Aplicar dimensiones responsivas y estado activo con los estilos existentes; renovar claves de recursos afectados.
- [x] Ejecutar suite/tipos y probar selección, teclado, reset, empresa con buscador, anchos 390/768/1440 y sincronización de resultados. Documentar y mostrar preview sin publicar.

Para este ajuste reversible de interfaz se verifica el componente real en navegador y la suite existente; no se añaden pruebas que dupliquen su implementación.

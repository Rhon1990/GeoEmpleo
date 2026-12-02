# Sustituir Modificar filtros por Limpiar filtros

- [x] Cambiar primero las pruebas de la política para exigir `clear` solo con criterios activos y mensajes coherentes.
- [x] Pasar `hasFilters` desde `recoverEmptyMap()` a la política; retirar el manejador `edit` de estos avisos y reutilizar `clear()`.
- [x] Renovar la clave de caché, actualizar contexto y pruebas afectadas.
- [x] Ejecutar pruebas focalizadas y completas, tipos y revisión manual de lista/mapa en ordenador y móvil emulado. Mantener el cambio solo en preview.

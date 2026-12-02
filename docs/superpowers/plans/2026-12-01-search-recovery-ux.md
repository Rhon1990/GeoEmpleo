# Recuperación de búsquedas — implementación y validación

**Objetivo:** mantener lista y mapa sincronizados, con recuperación explícita y sin mover automáticamente la cámara.

- [x] Añadir regresiones de recuperación manual, cámara compartida, contadores, permisos pasivos y recuentos visibles.
- [x] Compartir límites geográficos entre tarjetas y puntos; retirar la lista sin viewport y su acceso desde la pestaña Ofertas.
- [x] Compartir acciones de lista/mapa; reutilizar selector de zona y panel de filtros. Conservar selecciones y enfocar Modalidad al editar.
- [x] Uniformar «Filtros (N)» y «Favoritos (N)» y limitar la rotación al icono de desplegar.
- [x] Evitar solicitudes o modales de ubicación durante la carga pasiva; mantener el flujo explícito.
- [x] Mostrar en el titular el total de ofertas de la zona y separar las coincidencias generales en el contexto.
- [x] Ejecutar 730 pruebas, tipos, build estático y revisión visual 390/768/1440; comprobar detalle y favoritos. Evidencia: docs/qa/2026-12-01-search-recovery-ux.md.
- [x] Actualizar contexto y dejar la vista previa disponible para revisión del usuario.

No integrar en main ni publicar sin autorización posterior a las pruebas del usuario.

## Ajuste de acciones aprobado

- [x] Actualizar regresiones: reemplazar zona por editar; limpiar solo sin coincidencias; sin autoencuadre.
- [x] Actualizar política compartida y explicación de lista sin repetir título, retirando el manejador de zona que deja de usarse.
- [x] Verificar suite/tipos, apertura y conservación de filtros, expansión explícita y cero coincidencias en móvil/tableta/ordenador. Mantener preview sin publicar.

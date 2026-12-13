# Limpieza flotante en móvil

Diseño aprobado por el usuario: botón «× Limpiar filtros» flotante, fuera del panel plegable, en vista compacta hasta 1100 px o táctil sin hover hasta 1366 px y cuando haya filtros activos, incluidos territorio, texto y accesos rápidos. Disponible en Mapa y Ofertas. Mantener el comportamiento de escritorio y reutilizar clear(), hasActiveSearchFilters y la analítica existente.

Ubicación centrada en la parte inferior, con separación del área segura y de la atribución inferior del mapa; controles laterales permanecen libres. Ocultarlo mientras se interactúa con diálogos, selector territorial o consentimiento. Tamaño táctil mínimo 44 px y foco visible. Conservar los botones actuales dentro del panel para tablet/escritorio. Validar visualmente móvil estrecho, tablet y escritorio, limpieza desde ¿Dónde?, accesos rápidos y ausencia cuando no hay filtros. Publicación exclusiva en canal de pruebas; producción requiere aprobación posterior.


Propuesta posterior aprobada por el usuario: asociar el flotante a la visibilidad de Filtros mediante una única regla responsive compartida (ancho <=1100 px o alto <=800 px), siempre que existan filtros activos. Sustituye la condición independiente anterior. Entrega solo en pruebas antes de publicar.

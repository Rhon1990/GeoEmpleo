# Recuperación de búsquedas — diseño vigente

El usuario autorizó los ajustes UX y precisó después que lista y mapa deben permanecer conectados. Este alcance sustituye la propuesta anterior de mostrar una lista fuera del encuadre. Solo vista previa: sin main ni producción.

1. Tarjetas, carrusel, puntos y titular comparten la zona visible y los filtros activos. Las ofertas sin coordenadas verificadas no se convierten en marcadores ni se añaden a la lista de esa zona. El contexto distingue coincidencias del catálogo y puntos verificables; el titular muestra las ofertas visibles.
2. Una búsqueda vacía nunca cambia automáticamente centro o zoom. Si hay coincidencias fuera, ofrece «Ampliar búsqueda» y «Modificar filtros». Ampliar requiere clic y reutiliza exactamente la cámara peninsular de «Ver España». El selector Dónde y el movimiento manual del mapa siguen disponibles para cambiar de zona.
3. Si la cámara ya está en «Ver España», no ofrece ampliar de nuevo: ofrece «Modificar filtros» sin repetir una ampliación sin efecto. Una restricción geográfica explícita solo se libera con «Buscar en toda España», conservando los filtros de empleo. Sin coincidencias, ofrece modificar o limpiar filtros. Sin puntos verificables, explica el motivo y permite modificar filtros, sin sugerir borrar las preferencias. No muestra avisos de confirmación sobre un mapa con puntos.
4. Panel de lista y mapa comparten acciones; la lista no repite en la explicación su propio título. La pestaña Ofertas no omite los límites del mapa. Modificar filtros abre el panel existente, conserva valores y enfoca Modalidad.
5. Contadores consistentes: «Filtros (N)» y «Favoritos (N)». El contador de filtros refleja empresa, sector, modalidad, jornada, contrato y distancia positiva. En cero se omite solo el contador de filtros; al desplegar el panel gira únicamente la flecha.
6. Al cargar, ubicación pasiva solo si el permiso ya está concedido, sin modal ni solicitud nativa. El botón explícito «Usar mi ubicación» conserva la explicación de permisos.

Se reutilizan búsqueda, paneles, cámara y permiso existentes. Validar sincronización, recuperación manual, edición y limpieza, permiso pasivo, contadores y conservación de posición/detalle en móvil, tableta y ordenador emulados. No modificar datos publicados ni credenciales.

Ajuste autorizado el 01/12/2026 tras rechazar «Elegir otra zona»: priorizar editar sin perder preferencias; reservar Limpiar filtros para ausencia de coincidencias en el catálogo consultado. Sin funciones adicionales de retención ni garantías de mejora sin medición real.

El usuario precisa que cualquier botón deshabilitado de estos avisos debe ocultarse; los estados sin acción continúan usando `hidden`, además de la regla visual para `:disabled`.

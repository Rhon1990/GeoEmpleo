# Paginación de resultados

Aprobado por el usuario: 50 ofertas por página, Anterior/Siguiente y Página X de Y solo al final de la lista. Aplicable a búsqueda general, zona de mapa, ofertas del día y sin punto. Un único resultado o cero resultados no muestran controles innecesarios. No hay un límite global de 300.

Servidor y entrega estática compartirán la selección de página. Los filtros y la distancia se aplican antes del corte; el mapa y el carrusel móvil conservan todas las coincidencias con punto. Cambiar búsqueda, filtros o área vuelve a página uno; abrir/cerrar detalle conserva página y posición. La URL conserva el número de página; no expone coordenadas. Las solicitudes antiguas no deben sustituir una página más reciente.

El total de resultados e inventario siguen siendo globales para la búsqueda; las plazas indicadas describen las tarjetas de la página. Corrección posterior explícita del usuario: sin controles al principio, aplicable a todos los paginados. Al cambiar de página, la lectura vuelve al inicio de los resultados y el foco a la primera oferta.

Los controles son accesibles por teclado, tienen estados de carga y límites y se adaptan al móvil. Se miden Anterior/Siguiente con las analíticas consentidas existentes, sin datos de búsqueda.

Verificar paridad servidor/estático, todas las páginas sin duplicados ni omisiones, primera/última/vacía, entradas inválidas, cambio de filtro, radio, detalle y todos los puntos conservados. Validar visualmente móvil/escritorio y ejecutar regresiones.

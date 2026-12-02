# QA — recuperación y sincronización de búsqueda, 01/12/2026

Rama `codex/employment-filters-preview`, servidor local puerto 4310. Sin integración en main ni publicación. Catálogo local real: 29.349 registros, checkedAt `2026-12-01T04:01:12.071Z`.

## Casos verificados en navegador

| Caso | Resultado observado |
| --- | --- |
| Buscar Lanzarote desde la península | Cero tarjetas y puntos locales; no se mueve la cámara. Cambiar a Ofertas mantiene la misma zona. |
| Elegir otra zona desde el aviso | Abre y mantiene abierto el selector. Canarias + Ver mapa conserva Lanzarote y muestra 48 tarjetas/carrusel y 48 ofertas agrupadas en el mapa (42+6). |
| Vista con híbrido, completa e indefinido | 8 tarjetas, «8 ofertas en esta zona», puntos con 7+1 ofertas; sin panel de vacío. |
| Modificar filtros | Abre el panel existente, conserva las tres selecciones y enfoca Modalidad. |
| Contadores | «Filtros (3)» y «Favoritos (0)»; número sin rotación al desplegar. |
| Recarga sin permiso concedido | Sin modal ni petición nativa de ubicación. El botón explícito conserva la explicación de ubicación bloqueada. |
| Detalle y cierre en ordenador | Misma tarjeta y foco; scroll de lista 344,5 antes y después; scroll de ventana 0. |
| Favorito desde menú | Pasa a Favoritos (1); se abre el diálogo y se elimina exclusivamente el favorito creado por la prueba; vuelve a Favoritos (0). |
| Adaptación | 390×844, 768×1024 y 1440×900 sin desbordamiento horizontal. |

## Validación automática

- `npm test`: **730 casos, 730 correctos, 0 fallos/omitidos**.
- Tipos: correctos.
- Pruebas focalizadas de presentación y recuperación: 25 correctas.
- Build estático real: 29.349 ofertas, 55.788 lugares, 1.988 fragmentos; finaliza correctamente.
- Regresiones cubren recuperación solo por acción explícita, ausencia de lista fuera de zona, título según puntos visibles, no repetir ampliación sin efecto, edición, contador, cámara compartida y permiso pasivo.

## Archivos y enfoque

Cambios funcionales concentrados en `apps/web-preview/public/`: `app.mjs`, `map-empty-results.mjs`, `map-search.mjs`, `map-camera.mjs`, `google-map.mjs`, `presentation.mjs`, `location-permission.mjs`, `index.html` y `styles.css`. Se actualizaron pruebas de presentación, recuperación, mapa vacío y marca, además de especificación/plan/contexto. Se reutilizan las consultas, paneles, acciones y cámara existentes; una sola política de recuperación evita divergencias entre mapa y lista.

## Límites

Emulación de tamaños en navegador con Google Maps real, no dispositivos físicos ni gestos táctiles físicos. El snapshot local no acredita vigencia de cada ficha externa. No se modifica el catálogo ni configuración de producción; queda pendiente la revisión del usuario antes de autorizar una publicación.

## Ajuste posterior: listas sin buscador

Modalidad, Jornada y Contrato reutilizan el componente de Empresa con `searchable: false`. Se conserva su fuente select, los eventos y los valores del filtro. Archivos adicionales: `searchable-select.mjs`; integración en `app.mjs`, estilos y renovación de claves en `index.html`, además de contexto/especificación/plan y expectativa de versión en `web-brand-layout.test.ts`.

Comprobación real en navegador:

- No existen inputs de búsqueda en los tres filtros. Empresa sigue filtrando su lista al escribir Randstad.
- Flecha abajo desde Híbrido enfoca Presencial; Enter lo selecciona y actualiza URL/resultado. End en Contrato enfoca No indicado; Escape cierra y devuelve foco al botón.
- Elegir Tiempo parcial actualiza valor, texto visible y cierra el panel; Limpiar restaura las tres etiquetas generales y la URL.
- Clic exterior cierra el menú manteniendo las condiciones.
- 390×844: opciones de Jornada de 44 px; panel de x=19 a x=371 en pantalla de 390, sin desbordamiento. 768×1024 y 1440×900 también sin desbordamiento, selección visible y panel sobre el mapa/lista.
- Al volver al ancho normal se deja Modalidad abierta para revisión. La modificación no cambia el filtrado ni fuerza un movimiento de cámara.

Tipos correctos y suite completa: **730/730, sin fallos ni omitidos**. La primera ejecución del caso HTTP no pudo abrir su socket por el sandbox (EPERM); repetida con permiso de ejecución local, la suite completa pasó. Son tamaños emulados, no prueba en dispositivo físico. No se publica.

## Ajuste final de recuperación

- Reemplazado Elegir otra zona por Modificar filtros. En un mapa local vacío: Ampliar búsqueda / Modificar filtros. En Ver España vacío con coincidencias: solo Modificar filtros. Sin coincidencias: Modificar filtros / Limpiar filtros. Sin ubicaciones verificables: solo editar.
- Lista y mapa comparten política; la lista tiene una explicación sin repetir el título. Se retira el manejador de zona que ya no se usa en los avisos; Dónde y el movimiento del mapa siguen disponibles.
- Modificar desde el mapa conservó consulta Lanzarote y las tres condiciones híbrido/completa/indefinido, abrió el panel y enfocó Modalidad. En móvil también conservó la consulta y enfocó el botón visible, cuya lista se abre correctamente.
- Con Lanzarote, zoom 7 y cero puntos se observaron Ampliar búsqueda y Modificar filtros. Ampliar pasó explícitamente a zoom 6, centro −3,5/39,7, conservando consulta. Al seguir vacío no vuelve a ofrecer ampliación sin efecto. Seleccionar Teletrabajo con Lanzarote produjo cero coincidencias y ofreció editar/limpiar. Limpiar devolvió todos los selectores y la consulta al estado inicial.
- Sin desbordamiento en 390×844, 768×1024 y 1440×900. El aviso en tableta aparece bajo el mapa, con ambas acciones disponibles.
- Suite posterior a la política: **731/731**, tipos correctos. Regresiones verificadas fallando con la política anterior y pasando con la nueva.
- Petición posterior de ocultar botones deshabilitados: regla acotada a `.empty-actions>button:disabled`, sin alterar otros controles. Los botones no disponibles de la política ya usan `hidden`. Cache de aplicación/estilos `20261201-empty-actions`.

Solo preview y tamaños emulados; la mejora de retención requiere medición real después de publicar, no queda acreditada por estas pruebas funcionales.

## Distribución final de filtros

- 1440×900: Empresa, Modalidad, Jornada y Contrato alineados en cuatro columnas de 220 px, con controles de igual altura. La búsqueda de Empresa sigue funcionando; combinar empresa, modalidad, jornada y contrato actualizó lista y mapa. Al fijar una localidad de referencia, Distancia máxima apareció en la fila inferior y respondió a 25 km. Limpiar filtros permaneció en esa fila.
- 768×1024: dos columnas por fila para los cuatro selectores. Áreas, distancia y limpiar quedan debajo; no hubo desbordamiento horizontal.
- 390×844: selectores apilados en el mismo orden y con controles de 44 px. Áreas y Limpiar filtros aparecen debajo; el botón móvil restauró valores, área, radio y URL. No hubo desbordamiento horizontal.
- La prueba visual usó Google Maps real y el catálogo local de 29.349 registros. Se verificaron también el estado vacío tras aplicar un radio de 25 km y el restablecimiento. Las medidas son viewports emulados, no dispositivos físicos. El cambio sigue solo en la vista previa.
- Validación posterior al ajuste: `node --test tests/web-brand-layout.test.ts` 44/44; `npm test` 731/731; `npm run typecheck` y `git diff --check` correctos. La vista local respondió HTTP 200 tras reiniciar el servidor. La primera ejecución de la suite completa falló únicamente al abrir un socket local por el sandbox (EPERM); repetida con permiso de red local, pasó completa.

## Cambio posterior: Limpiar filtros en avisos vacíos

El usuario observó que «Modificar filtros» no tenía un efecto perceptible. Se reprodujo en la página de prueba: con la consulta `zzzzsinofertas`, el clic solo cambiaba `data-expanded` a `true`; la consulta y el resultado seguían iguales. Se reemplaza por la acción existente `clear()`, que limpia los criterios y vuelve a consultar. Cuando no hay criterios, se oculta la acción de limpiar; la ampliación del mapa permanece disponible si todavía puede cambiar el encuadre. Lista y mapa muestran la misma política. Las pruebas nuevas fallaron primero en ocho casos por recibir `edit` y pasaron después del cambio: 63/63 casos focalizados.

La suite completa pasó 732/732, tipos y `git diff --check` correctos. El test HTTP requirió acceso a un socket local; en el sandbox falló con EPERM y con permiso local pasó. En navegador se verificó que el aviso de lista y el del mapa muestran «Limpiar filtros» para una consulta sin coincidencias. Pulsarlo desde ambos avisos borró la consulta y devolvió ofertas, ocultando el aviso. El primer servidor local se había iniciado sin `GEOEMPLEO_CATALOG_PATH` y usaba un fixture antiguo; se reinició con el snapshot previsto de 29.349 registros (`checkedAt` 01/12/2026 04:01:12 UTC). La página muestra 56 fuentes y 18.490 ofertas en el encuadre observado. No se publicó.

En móvil emulado 390×844, la consulta sin coincidencias mostró «Limpiar filtros» en el aviso del mapa; al pulsarlo se borró la consulta, se ocultó el aviso y volvieron 14.066 ofertas en el encuadre móvil. No hubo desbordamiento horizontal. Se restableció el tamaño normal del navegador al terminar. No se ha comprobado en un teléfono físico.

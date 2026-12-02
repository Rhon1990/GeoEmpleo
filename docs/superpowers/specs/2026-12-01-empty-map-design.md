# Mapa sin coincidencias — diseño aprobado

El usuario autorizó implementar y mostrar en pruebas, sin producción. Al cambiar filtros y quedar sin puntos en el encuadre, conservar la cámara y mostrar un aviso informativo con acción explícita para ampliar. No recentrar automáticamente. Un movimiento manual del mapa nunca fuerza un recentrado: ofrece «Ampliar búsqueda».

Una localidad/territorio o radio explícitos se mantienen hasta pulsar «Ampliar búsqueda», que elimina solo esa limitación geográfica. Si las coincidencias carecen de punto, ofrecer «Ver ofertas en la lista» sin límite de encuadre, respetando los demás filtros. Sin coincidencias, mostrar «No hay ofertas con estos filtros» y «Limpiar filtros». Las peticiones fallidas no se interpretan como cero resultados.

La API local y la estática proporcionan el encuadre agregado de coincidencias fuera del viewport; no descargan más fichas. Un controlador pequeño decide la ampliación y el aviso, separado del DOM. El aviso aparece fuera del mapa en móvil y dentro del panel junto a su borde inferior en escritorio, sin cubrir atribuciones. Se mantiene la arquitectura de consultas, cámara animada y filtros compartidos.

Validación: pruebas de decisiones, ampliación única, gestos manuales, restricciones, ausencia de coordenadas, error y paridad local/estática; suite, tipos y build; prueba visual en móvil, tableta y ordenador usando el catálogo real de la copia local.

## Ajuste solicitado: vista «Ver España»

El usuario sustituye el encuadre de coincidencias (que incluía islas) por el mismo encuadre de `mapController.overview()` utilizado por «Ver España». Afecta al botón de ampliación explícita; la ampliación automática se retiró por la instrucción posterior. Conserva el catálogo y los filtros no geográficos. Si las coincidencias quedan fuera de esa vista, se ofrece el botón existente de consulta en lista sin volver a ampliar continuamente. El encuadre se reutiliza sin modificar el control original del mapa.

## Ajuste visual solicitado

No mostrar confirmaciones de ampliación ni botón de lista sobre el mapa cuando haya ofertas visibles. Conservar únicamente ayuda accionable ante ausencia de resultados. La ampliación y los filtros no cambian.

## Instrucción vigente: solo ampliar por decisión del usuario

Ninguna respuesta de búsqueda vacía ordena mover la cámara. Conservar centro/zoom y avisos; ejecutar Ver España únicamente al pulsar Ampliar búsqueda o el control original del mapa. Mantener los filtros no geográficos. Sin coincidencias nacionales, informar y ofrecer limpiar filtros; sin puntos verificables, ofrecer la lista.

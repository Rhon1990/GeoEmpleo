# Michael Page: ofertas factuales enlazadas

Fecha: 30/11/2026. Diseño aprobado por el usuario en esta conversación.

## Alcance y límites

Incorporar al catálogo diario las ofertas españolas publicadas en el buscador de Michael Page. Michael Page es la fuente/intermediaria; no se presentará como empresa contratante cuando la ficha no la identifique. Las tarjetas mostrarán únicamente datos factuales verificables (referencia, puesto, lugar y fecha cuando conste) y enlazarán a la ficha original. El detalle en GeoEmpleo dará una explicación breve redactada por nosotros y remitirá al origen para condiciones y candidatura. No se copiarán descripciones ni textos promocionales. El 30/11/2026 el usuario confirmó que cuenta con autorización para usar el logotipo; se mostrará el SVG de cabecera oficial mediante el registro de marcas existente, con la alternativa neutra si falla la carga.

## Captura

Un conector aislado leerá el listado oficial filtrado por España (`/jobs/espa%C3%B1a`) y las páginas sucesivas mediante el parámetro `page=N` que utiliza el propio listado. La URL aportada `page-index=2` corresponde a la tercera página y puede precargar resultados anteriores en el navegador; la captura HTTP usará páginas de 30 ofertas sin precarga acumulativa. Debe verificar el total, el tamaño de cada página y el avance hasta la última, y deduplicar por referencia estable. Se limitarán número de páginas, tamaño de respuesta y frecuencia de peticiones. No se usarán variantes con parámetros salariales que el `robots.txt` excluye.

Solo se publicarán puestos ubicados en España. Las ubicaciones internacionales, amplias, múltiples o ambiguas no recibirán marcador. El punto municipal se asignará únicamente mediante el resolver nacional existente cuando la localidad y la provincia se puedan comprobar. Cuando el cliente contratante no conste de forma verificable, el campo de empresa dirá «Michael Page (intermediaria)» para evitar atribuirle la contratación. Si no consta una fecha original fiable, la fecha se marcará como primera detección (`dateKind: observed`). Los enlaces HTTPS se validarán contra el dominio y la ruta de fichas de Michael Page. La referencia única y el enlace impedirán atribuir vacantes a empresas no verificadas.

Las páginas reales muestran totales distintos en la misma captura (2600, 2599 y 2596 el 30/11/2026). El usuario aprobó publicar con variación controlada: recorrer la cadena `rel=next` hasta la última página; exigir 30 tarjetas en cada página con sucesora y de 1 a 30 en la final; admitir una variación total máxima de 0,5 % respecto de la primera página, con un mínimo de 10 ofertas; rechazar saltos de página, enlaces incorrectos, variación mayor o recuentos finales incompatibles. Deduplicar referencias y conservar durante siete días las ofertas ausentes temporalmente. Esta política recorre todas las páginas disponibles, aunque el listado vivo no proporciona una instantánea transaccional.

## Integración y fallos

Registrar la fuente en `registry.ts` y `runner.ts`, sin cambiar el flujo diario de GitHub Actions. El conector devolverá un conjunto completo o fallará: no publicará una captura parcial si una página, el total o la validación del listado falla. El runner existente conservará la instantánea anterior de esa fuente y seguirá con las demás. Un cambio significativo de formato, errores HTTP o bloqueo del portal se registrarán como fallo de fuente, sin eludir protecciones.

## Validación

Pruebas con respuestas de varias páginas que incluyan un duplicado, una oferta internacional, ubicación ambigua, último tramo y cambios de total. Comprobar URL de origen, ausencia de texto copiado, fecha observada, marcador solo para municipio verificado y conservación del catálogo ante fallo. Ejecutar pruebas focalizadas, TypeScript y el build estático. Antes de publicar, intentar una captura directa con el ritmo previsto; si el entorno no permite HTTP al portal o el portal lo rechaza, mantener la fuente sin activar y documentar el bloqueo.

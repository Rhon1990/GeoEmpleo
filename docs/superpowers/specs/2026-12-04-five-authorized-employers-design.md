# Grupo Crit, Ferrovial, Moeve, BP y Galp

Fecha: 04/12/2026. Estado: diseño para revisión; implementación pendiente.

## Objetivo y autorización

El usuario confirma autorización de las cinco empresas y solicita incorporarlas a GeoEmpleo360. Elige preparar y mostrar las integraciones en una página de pruebas antes de publicar. Esta entrega no autoriza merge, despliegue ni ejecución del workflow público.

## Enfoque

Se recomienda reutilizar los adaptadores Bizneo, SuccessFactors y Workday cuando el contrato real de cada portal lo permita. Un adaptador específico pequeño cubrirá únicamente diferencias verificadas. Crear cinco extractores completos duplicaría validación y mantenimiento; incorporar capturas manuales estáticas impediría mantener ofertas nuevas y vigencia. Se descartan ambas opciones como solución permanente.

Cada empresa tendrá identidad de fuente independiente, atribución oficial, logotipo local proporcional y enlace original. Se publicarán datos factuales: título, anunciante, localidad, fecha cuando conste, jornada, contrato y modalidad solo si son explícitos. No se copiarán descripciones extensas. La falta de datos se mostrará como no indicada.

## Fuentes y descubrimiento

| Empresa | Evidencia y trabajo necesario |
|---|---|
| Grupo Crit | `jobs.grupo-crit.com/jobs` usa Bizneo y expone paginación. Reutilizar su adaptador factual y validar total, páginas y localidades; sustituir el registro `crit-oficial` sin duplicarlo. |
| Ferrovial | Existe registro `ferrovial-oficial`, todavía sin implementación diaria. Verificar el Workday enlazado desde su web oficial, su filtro España y paginación antes de usar el adaptador común. |
| Moeve | Portal corporativo `jobs.moeveglobal.com`; validar listado y fichas SuccessFactors. Seguir también enlaces oficiales de empleo de estaciones si llevan a otro tablón; cada tablón tendrá cobertura declarada y deduplicación por identidad oficial cuando corresponda. |
| BP | El portal actual `careers.bp.com` enlaza búsqueda y acceso Workday. Verificar el contrato público de búsqueda, país y ficha; adaptar el canal estable sin depender de un acceso de candidato. |
| Galp | `jobs.galp.com/search/` expone filas con país ES/PT. Validar todas las páginas y conservar solo España; la categoría «Oportunidades ES» por sí sola no acredita cobertura completa. |

Los datos observados por buscadores sirven para descubrir portales, no como catálogo publicable ni como conteos definitivos. Una fuente sin acceso estable permanecerá candidata en esta rama, con causa documentada. No se reemplazará por ofertas inventadas, resultados de buscadores ni direcciones de oficinas.

## Integridad y geografía

- Recorrer toda la paginación anunciada, con límites defensivos suficientes y comprobación de IDs, enlaces y total. Una captura parcial no se trata como completa.
- Usar peticiones secuenciales o concurrencia conservadora, pausas y reintentos acotados del cliente HTTP existente; respetar los 429 y no sortear verificaciones interactivas.
- Filtrar país con evidencia oficial. Ubicación ambigua, remota o múltiple queda sin punto salvo resolución inequívoca mediante el nomenclátor existente.
- Conservar identidad estable y política de reconciliación del proyecto. Si falla una fuente, preservar su última instantánea válida sin renovar su fecha de comprobación.
- Mantener intactas las ofertas de otras fuentes en la copia de prueba.

## Integración y vista de prueba

Reutilizar registro, runner, normalización, filtros, tarjetas, detalle y mapa. Añadir logos procedentes de activos oficiales, con alternativa neutra si fallan. No crear una interfaz alternativa.

La captura aislada de cada empresa producirá un informe con recibidas, españolas, publicables, puntos municipales y exclusiones. La vista de prueba combinará las capturas válidas con una copia reciente del catálogo público bajo `var/ingestion/`, ignorada por Git. Usará el puerto autorizado 4310 y la configuración local de Maps sin imprimir secretos.

Actualizar `docs/project-context.md` y `docs/fuentes-de-ofertas.md` para registrar la autorización, cobertura y límites reales; eliminar afirmaciones obsoletas de falta de permiso para estas cinco empresas. Distinguir preparación local de publicación.

## Criterios de validación

1. Pruebas focalizadas de país, ID y URL, paginación completa, duplicados, fecha, condiciones explícitas, localidad ambigua, cero ofertas verificadas y respuesta 429/fallo parcial.
2. Captura real completa de cada fuente habilitada; un fallo queda informado por empresa y no oculta las demás.
3. Tipos y pruebas de regresión de ingesta, catálogo, marcas y proyección. Ejecutar las comprobaciones generales existentes antes de declarar la integración lista.
4. Navegador en móvil, tableta y ordenador: empresa en filtro, logo, conteo, enlace, detalle y coincidencia lista/mapa; ausencia de punto donde no haya municipio verificable.
5. Entregar URL de pruebas y tabla de conteos/estado por empresa. Esperar prueba del usuario y autorización posterior antes de merge o despliegue.

## Fuera de alcance

No se integran nuevas empresas adicionales, empleos internacionales, inscripción propia, CV ni cuentas. No se envían mensajes a las empresas. No se cambia el diseño de filtros, políticas de publicidad ni fuentes anteriores.

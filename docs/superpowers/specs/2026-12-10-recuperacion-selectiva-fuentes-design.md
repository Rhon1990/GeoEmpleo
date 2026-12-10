# Recuperación selectiva de fuentes diarias

## Objetivo

La captura completa comienza a las 01:37 Europe/Madrid. A las 03:37 y 05:37 se vuelven a consultar únicamente las fuentes que sigan pendientes. Cada captura publicable conserva las ofertas previas de las fuentes fallidas y deja un estado verificable para la siguiente ventana.

## Estado y flujo

- Publicar `data/ingestion-status.json` junto a `calls-full.json`, con `checkedAt` idéntico y `pendingSourceIds` sin duplicados. Solo contiene identificadores de fuente ya públicos.
- En la primera ventana de un día, ejecutar todas las fuentes sin depender del estado anterior. Una ejecución manual forzada también hace captura completa para poder reparar un estado roto. Si el catálogo es de hoy y el estado indica pendientes, ejecutar solo esas fuentes. Si no quedan pendientes, omitir la captura. Si falta el estado de una publicación anterior, hacer una captura completa para migrar con seguridad.
- El runner ya admite `sourceIds` y reconcilia cada fuente por separado. El CLI recibirá la selección del paso de preparación, fusionará los resultados con las pendientes anteriores y escribirá el nuevo estado de forma atómica. Si todas las seleccionadas fallan, no habrá despliegue y el siguiente horario leerá el estado publicado anterior.
- Tanto `daily-offers.yml` como `deploy-ui.yml` conservarán el estado publicado. El despliegue de interfaz exige explícitamente recuperar y contrastar el estado remoto anterior, incluso si es un nuevo día; aborta si no es válido. Antes de desplegar validarán la coherencia local y después verificarán el catálogo y el estado en ambos dominios.
- El informe privado de Actions conservará motivos de fallo codificados y seguros (HTTP, timeout, red, respuesta inválida, captura vacía o fallo desconocido), sin URL completa, cuerpo de respuesta ni credenciales.

## Límites

Las dos ventanas de respaldo son los reintentos adicionales del ciclo programado; la publicación ocurre al terminar cada ejecución. El vigilante externo de Apps Script comenzará a las 07:00, después del límite de 45 minutos de la última ventana, y podrá lanzar una ejecución de emergencia si ninguna captura publicó un catálogo del día. Es una excepción explícita al límite de dos respaldos. Un portal que deniegue el acceso o cambie su formato requiere reparar su conector. Se mantiene la política de caducidad existente de cada fuente, incluida la excepción de Burger King.

## Validación

Pruebas de captura completa, recuperación parcial y completa, estado ausente o desfasado, fallo total sin publicación, preservación del estado durante un despliegue de interfaz y códigos diagnósticos sin datos sensibles. Ejecutar tipos, pruebas Node, contratos y revisión de YAML; la publicación real requiere comprobar ambos dominios tras integrar el cambio.

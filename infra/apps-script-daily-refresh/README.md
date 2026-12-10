# Vigilancia diaria externa con Google Apps Script

Este proyecto de Apps Script comprueba el catálogo público de GeoEmpleo360 sin
depender de Codex ni de un ordenador encendido. El disparador ejecuta
`checkAndDispatch` cada 5 minutos. Comprueba las ventanas programadas de
01:37, 03:37 y 05:37 de `Europe/Madrid` desde cinco minutos después de cada
hora prevista. Si GitHub no ha creado una ejecución, la lanza por API. La
recuperación del catálogo desactualizado sigue activa entre las 07:00 y las
12:00.

- Solicita los primeros 1024 bytes del catálogo mediante HTTP Range y lee su `checkedAt`; si es del día, no hace nada. Si el servidor entrega el archivo completo se valida como antes. La validación íntegra del catálogo ocurre en GitHub antes de publicar.
- Si el catálogo está desactualizado, ejecuta por `workflow_dispatch` el
  workflow `daily-offers.yml` de la rama `main`.
- Un enfriamiento de 60 minutos evita ejecuciones repetidas mientras GitHub
  procesa y publica el catálogo.
- GitHub Actions captura todas las fuentes a las 01:37 y reintenta solo las
  pendientes a las 03:37 y 05:37 de Madrid. Apps Script comprueba cada ventana
  en GitHub y suple una ejecución omitida sin duplicar la que ya exista. Los
  respaldos de ventana usan el mismo reintento selectivo que `schedule`.
  Desde las 07:00 conserva la recuperación de emergencia si ninguna ejecución
  consiguió publicar un catálogo del día.

El vigilante comprueba la fecha del catálogo, no el estado de cada fuente. Si
una captura parcial ya publicó hoy, los dos horarios selectivos de GitHub son
los encargados de recuperar las fuentes que siguen pendientes.

## Configuración

Proyecto operativo:
[`GeoEmpleo360 Daily Refresh`](https://script.google.com/home/projects/1PfOL5UhA7LJti8ZOr7nx32O2F6AzLIvZ5aQsy1RyR5aeRvPxwADk1_BJ/edit).

La propiedad privada `GEOEMPLEO_GITHUB_TOKEN` debe contener un token fine-grained
limitado al repositorio `Rhon1990/GeoEmpleo`, con `Actions: Read and write` y
`Metadata: Read`. El valor no se guarda en este repositorio. Por decisión del
titular, el token no caduca: evita renovaciones periódicas, pero aumenta el
impacto de una filtración. Si se sospecha exposición, hay que revocarlo en
GitHub, crear otro con el mismo alcance mínimo y sustituir la propiedad del
script.

`installRecurringTrigger` elimina disparadores anteriores de la misma función y
crea exactamente uno nuevo cada 5 minutos. Para detener la vigilancia basta
con eliminar ese disparador o revocar el token; no es necesario borrar el
catálogo ni modificar Firebase Hosting.

El proyecto de Apps Script es externo al repositorio: después de integrar este
cambio hay que actualizar `Code.gs` en el proyecto operativo. El disparador
existente debe reinstalarse a cada 5 minutos con `installRecurringTrigger`; el horario efectivo lo controla
`windowStartHour` en el código publicado allí.

## Operación y coste

El disparador invoca la función unas 288 veces al día, pero solo consulta GitHub
durante una ventana que requiera respaldo y solo consulta el catálogo durante
la mañana. Apps Script usa
sus cuotas gratuitas y esta arquitectura no activa Blaze, facturación de
Google ni servicios de pago. Los runners estándar del repositorio público de
GitHub se mantienen dentro del modelo gratuito aplicable; si el repositorio se
hiciera privado, habría que revisar los minutos incluidos en su plan.

Una ejecución correcta debe dejar el mismo `checkedAt`, cantidad e IDs únicos
en `geoempleo-49978.web.app` y `geoempleo360.com`. Si GitHub falla, revisar el
log de `daily-offers.yml`: la publicación HTTPS reintenta durante un minuto para
absorber la propagación de caché posterior al despliegue.

# Five authorized employers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Preparar cinco fuentes autorizadas en una vista de pruebas, sin publicar.

**Architecture:** Reutilizar Bizneo, SuccessFactors y Workday, con adaptadores específicos para diferencias reales. Integración por fuente independiente y captura atómica; el catálogo de pruebas vive en var, sin reemplazar producción.

**Tech Stack:** Node 24, TypeScript, node:test, parse5, web estática con Google Maps.

### 1. Contratos y capturas (trabajo independiente)

- [ ] Grupo Crit: configurar `crit-oficial` en `connectors/bizneo.ts`, con modo factual y paginación verificada, sin duplicarlo en registry. Añadir prueba en `tests/ingestion-authorized-crit.test.ts`, observar fallo y después implementar. Validar `node --test tests/ingestion-authorized-crit.test.ts` y captura real completa, con peticiones secuenciales pausadas.
- [ ] Ferrovial/BP: descubrir los enlaces oficiales de listado y contrato España, reutilizar `connectors/workday-official.ts` cuando corresponda; si divergen, aislar en `connectors/authorized-workday.ts`. Añadir regresiones de país, paginación y URL en `tests/ingestion-authorized-workday.test.ts`, observar fallo antes de modificar. Capturar todas las páginas o documentar bloqueo sin activar una fuente no validada.
- [ ] Moeve/Galp: descubrir el contrato SuccessFactors, incluidos tablones de estaciones enlazados oficialmente. Implementar diferencias en `connectors/authorized-energy.ts`, aprovechando parsers existentes. Añadir `tests/ingestion-authorized-energy.test.ts` para España/PT, paginación, fecha, municipio y estados vacíos; observar fallo primero. Guardar capturas completas reales en `var/ingestion/five-authorized/`.

### 2. Integración común

- [ ] Añadir configuraciones validadas a `registry.ts`, adaptadores al `runner.ts`, procedencia/logotipos a `apps/web-preview/public/presentation.mjs` y recursos bajo `brands/`. Mantener candidatas las fuentes bloqueadas; no confundir permiso con disponibilidad técnica.
- [ ] Ejecutar pruebas de registro/runner/normalización/marcas y `npm run typecheck`; revisar que un fallo no elimina catálogos previos ni renueva checkedAt de ofertas retenidas.

### 3. Vista de pruebas y documentación

- [ ] Recuperar una copia íntegra reciente del catálogo público; combinar únicamente las fuentes nuevas validadas y guardar informe con IDs, conteos, ubicaciones, exclusiones y errores bajo `var/ingestion/five-authorized/`.
- [ ] Actualizar `docs/project-context.md` y `docs/fuentes-de-ofertas.md` con autorización confirmada y cobertura/capturas realmente obtenidas. Ejecutar `npm run check` y build estático sin desplegar.
- [ ] Iniciar `GEOEMPLEO_ENV_FILE=/Users/rdelgpad/Documents/personal/GeoEmpleo/.env.local GEOEMPLEO_CATALOG_PATH=<copia-validada> GEOEMPLEO_PREVIEW_PORT=4310 npm run dev:web` y comprobar HTTP, Maps y filtros/links/logos en móvil, tableta y ordenador.
- [ ] Entregar URL, conteos y estado por empresa. No merge, push ni deploy hasta prueba y autorización posterior del usuario.

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

test('la captura completa dispone de margen y reserva tiempo para publicar y verificar',async()=>{
  const workflow=await readFile(new URL('../.github/workflows/daily-offers.yml',import.meta.url),'utf8');
  const jobMinutes=Number(/refresh-and-publish:[\s\S]*?timeout-minutes: (\d+)/.exec(workflow)?.[1]);
  const captureMinutes=Number(/name: Capturar fuentes públicas y validar el catálogo\n\s+timeout-minutes: (\d+)/.exec(workflow)?.[1]);
  // Las ejecuciones #155–157 agotaron 45 minutos, incluso en la verificación HTTPS.
  assert.ok(captureMinutes>=80,'la captura completa debe admitir variaciones sobre los 44 minutos observados');
  assert.ok(jobMinutes>=captureMinutes+10,'reservar al menos diez minutos nominales para preparación y publicación');
  assert.ok(jobMinutes<120,'terminar antes de la siguiente ventana programada');
});

test('la comprobación HTTPS reintenta mientras Firebase propaga el catálogo',async()=>{
  const workflow=await readFile(new URL('../.github/workflows/daily-offers.yml',import.meta.url),'utf8');
  assert.match(workflow,/for attempt in 1 2 3 4 5 6;/);
  assert.match(workflow,/sleep 10/);
  assert.match(workflow,/if \[ "\$attempt" -eq 6 \]; then/);
});

test('la captura diaria reintenta solo fuentes pendientes y publica su estado junto al catálogo',async()=>{
  const workflow=await readFile(new URL('../.github/workflows/daily-offers.yml',import.meta.url),'utf8');
  assert.match(workflow,/cron: '37 1,3,5 \* \* \*'/);
  assert.match(workflow,/timezone: Europe\/Madrid/);
  assert.match(workflow,/GEOEMPLEO_SOURCE_IDS: \$\{\{ steps\.refresh\.outputs\.source_ids \}\}/);
  const ingest=workflow.indexOf('npm run ingest:daily');
  const validate=workflow.indexOf('node tools/validate-ingestion-status.mjs');
  const build=workflow.indexOf('npm run build:web:static');
  const deploy=workflow.indexOf('FirebaseExtended/action-hosting-deploy@v0');
  assert.ok(ingest>=0&&ingest<validate&&validate<build&&build<deploy);
  assert.match(workflow,/--status apps\/web-preview\/public\/data\/ingestion-status\.json[\s\S]*?--report var\/ingestion\/latest\.json/);
  assert.match(workflow,/--status var\/public-site\/data\/ingestion-status\.json/);
  assert.match(workflow,/--matches-url "\$origin\/data\/ingestion-status\.json\?/);
  assert.match(workflow,/source\.reason/);
});

test('el respaldo externo pide reintento selectivo y conserva la captura manual completa',async()=>{
  const workflow=await readFile(new URL('../.github/workflows/daily-offers.yml',import.meta.url),'utf8');
  const prepare=await readFile(new URL('../tools/prepare-daily-refresh.mjs',import.meta.url),'utf8');
  assert.match(workflow,/force_full:/);
  assert.match(workflow,/GEOEMPLEO_FORCE_FULL: \$\{\{ inputs\.force_full \}\}/);
  assert.match(prepare,/process\.env\.GEOEMPLEO_FORCE_FULL!=='false'/);
});

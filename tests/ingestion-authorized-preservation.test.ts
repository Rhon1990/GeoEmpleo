import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {runDaily} from '../packages/ingestion/src/runner.ts';

test('una captura Crit fallida conserva sus ofertas previas y las demás fuentes sin renovar comprobaciones',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'geoempleo-crit-preservation-'));
 try {
  const catalogPath=join(dir,'calls.json'),placesPath=join(dir,'places.json'),nationalPlacesPath=join(dir,'spain.json.gz');
  const base=JSON.parse(await readFile(new URL('../apps/web-preview/public/data/calls.json',import.meta.url),'utf8'));
  const prior={...base.calls[0],sourceId:'crit-oficial',id:'BIZNEO-CRIT-OFICIAL-prior',checkedAt:'2026-12-03T08:00:00Z'};
  const other={...base.calls[0],id:'OTHER-SOURCE',sourceId:'other-source'};
  const calls=[prior,other];
  await writeFile(catalogPath,JSON.stringify({...base,calls}));
  await writeFile(placesPath,JSON.stringify({places:[]}));
  await writeFile(nationalPlacesPath,gzipSync(JSON.stringify({retrievedAt:'2026-12-04',license:'test',places:[]})));
  await assert.rejects(()=>runDaily({catalogPath,placesPath,nationalPlacesPath,reportPath:join(dir,'latest.json'),sourceIds:['crit-oficial'],checkedAt:'2026-12-04T08:00:00Z',fetchImpl:(async()=>new Response('rate limited',{status:429})) as typeof fetch}),/Todas las fuentes/);
  const report=JSON.parse(await readFile(join(dir,'latest.json'),'utf8'));
  assert.equal(report.status,'failed');
  assert.equal(report.sources[0]?.reason,'source_fetch_or_validation_failed');
  assert.deepEqual(JSON.parse(await readFile(catalogPath,'utf8')).calls,calls);
 } finally {await rm(dir,{recursive:true,force:true});}
});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {runDaily} from '../packages/ingestion/src/runner.ts';

test('la ingesta diaria incorpora Grupo AN y Grupo Fuertes y mantiene Barceló en espera',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'geoempleo-seven-sources-'));
 try {
  const checkedAt='2026-11-30T15:00:00Z';
  const catalogPath=join(dir,'calls.json'),nationalPlacesPath=join(dir,'places.json.gz'),reportPath=join(dir,'report.json');
  await writeFile(catalogPath,JSON.stringify({checkedAt,publishedAt:null,mode:'verified_snapshot',sourceConditions:'test',calls:[]}));
  await writeFile(nationalPlacesPath,gzipSync(JSON.stringify({retrievedAt:'2026-11-30',license:'test',places:[]})));
  const listingAN='<div id="job-board"><a class="job-card" href="/jobs/operario-madrid"><div class="title">Operario/a Madrid</div><div class="details"><span>Madrid</span></div></a></div><ul class="pagination"><li><a class="active" href="#">1</a></li><li class="next disabled">Siguiente</li></ul>';
  const listingFuertes='<span class="paginationLabel">Resultados 1 – 1 de 1</span><table><tr class="data-row"><td><a class="jobTitle-link" href="/job/Puesto-101/101/">Puesto 101</a></td><td class="colFacility">Elpozo Alimentación</td></tr></table>';
  const detailFuertes='<link rel="canonical" href="https://jobs.grupofuertes.com/job/Puesto-101/101/"><div class="jobDisplayShell"><meta itemprop="addressCountry" content="ES"><meta itemprop="addressLocality" content="Madrid"><meta itemprop="datePosted" content="2026-11-28"><h1><span itemprop="title">Puesto 101</span></h1></div>';
  const requested:string[]=[];
  const fetchImpl=(async input=>{
   const url=new URL(String(input));requested.push(url.href);
   const html=url.hostname==='empleo.grupoan.com'
    ?url.pathname==='/jobs'?listingAN:'<h1>Operario/a Madrid</h1>'
    :url.pathname==='/search/'?listingFuertes:detailFuertes;
   return new Response(html,{headers:{'content-type':'text/html'}});
  }) as typeof fetch;
  const report=await runDaily({catalogPath,placesPath:'unused',nationalPlacesPath,reportPath,
   sourceIds:['bizneo-grupo-an','successfactors-grupo-fuertes','workday-barcelo'],checkedAt,fetchImpl});
  assert.deepEqual(report.sources.map(source=>[source.sourceId,source.status,source.received]),[
   ['bizneo-grupo-an','success',1],['successfactors-grupo-fuertes','success',1],['workday-barcelo','failed',0],
  ]);
  assert.equal(report.sources[2]?.reason,'source_unavailable');
  assert.equal(requested.some(url=>url.includes('barcelo')),false);
  const catalog=JSON.parse(await readFile(catalogPath,'utf8'));
  assert.deepEqual(new Set(catalog.calls.map((job:{sourceId:string})=>job.sourceId)),new Set(['bizneo-grupo-an','successfactors-grupo-fuertes']));
 } finally {await rm(dir,{recursive:true,force:true});}
});

test('Grupo AN conserva durante siete días una ficha que desaparece del listado',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'geoempleo-grupo-an-retention-'));
 try {
  const catalogPath=join(dir,'calls.json'),nationalPlacesPath=join(dir,'places.json.gz'),reportPath=join(dir,'report.json');
  const checkedAt='2026-11-30T15:00:00Z';
  await writeFile(catalogPath,JSON.stringify({checkedAt,publishedAt:null,mode:'verified_snapshot',sourceConditions:'test',calls:[]}));
  await writeFile(nationalPlacesPath,gzipSync(JSON.stringify({retrievedAt:'2026-11-30',license:'test',places:[]})));
  const options={catalogPath,placesPath:'unused',nationalPlacesPath,reportPath,sourceIds:['bizneo-grupo-an']};
  const capture=(slugs:string[])=>(async input=>{
   const url=new URL(String(input));
   const title='Operario/a Madrid';
   const html=url.pathname==='/jobs'
    ?`<div id="job-board">${slugs.map(slug=>`<a class="job-card" href="/jobs/${slug}"><div class="title">${title}</div><div class="details"><span>Madrid</span></div></a>`).join('')}</div><ul class="pagination"><li><a class="active" href="#">1</a></li><li class="next disabled">Siguiente</li></ul>`
    :`<h1>${title}</h1>`;
   return new Response(html,{headers:{'content-type':'text/html'}});
  }) as typeof fetch;
  await runDaily({...options,checkedAt,fetchImpl:capture(['primera','segunda'])});
  await runDaily({...options,checkedAt:'2026-12-06T15:00:00Z',fetchImpl:capture(['primera'])});
  const retained=JSON.parse(await readFile(catalogPath,'utf8'));
  assert.equal(retained.calls.length,2);
  await runDaily({...options,checkedAt:'2026-12-08T15:00:00Z',fetchImpl:capture(['primera'])});
  const expired=JSON.parse(await readFile(catalogPath,'utf8'));
  assert.equal(expired.calls.length,1);
 } finally {await rm(dir,{recursive:true,force:true});}
});

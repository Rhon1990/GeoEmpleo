import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {runDaily} from '../packages/ingestion/src/runner.ts';

test('el runner incorpora Galp sin borrar el catálogo anterior',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'geoempleo-galp-runner-'));
 try {
  const catalogPath=join(dir,'catalog.json');
  const nationalPlacesPath=join(dir,'spain.json.gz');
  const old={kind:'job',sourceId:'existing',id:'EXISTING-1',title:'Anterior',employer:'Anterior',city:'Madrid',province:'Madrid',region:'Madrid',category:'otros',categoryLabel:'Otros',regime:'Oferta',places:null,paragraphs:['Anterior'],sourceUrl:'https://example.test/1',publishedAt:'2026-12-01',checkedAt:'2026-12-01T00:00:00Z',closingDate:null,salary:null,applicationRegistration:'external_required',selection:null,location:null};
  await writeFile(catalogPath,JSON.stringify({checkedAt:'2026-12-01T00:00:00Z',publishedAt:'2026-12-01',mode:'daily_sources',sourceConditions:'test',calls:[old]}));
  await writeFile(nationalPlacesPath,gzipSync(JSON.stringify({retrievedAt:'2026-12-04',license:'test',places:[]})));
  const html='<table id="searchresults" aria-label="Página 0 de 0, resultados 1 a 1 de 1"><tbody><tr class="data-row"><td><a class="jobTitle-link" href="/job/Tecnico-1/1/">Técnico Galp</a></td><td class="colLocation">ES</td><td class="colDate">03/12/2026</td></tr></tbody></table>';
  const report=await runDaily({catalogPath,placesPath:join(dir,'unused.json'),nationalPlacesPath,reportPath:join(dir,'report.json'),sourceIds:['galp-oficial'],checkedAt:'2026-12-04T12:00:00Z',fetchImpl:(async()=>new Response(html,{headers:{'content-type':'text/html'}})) as typeof fetch});
  assert.equal(report.status,'success');
  assert.equal(report.sources[0]?.received,1);
  const catalog=JSON.parse(await readFile(catalogPath,'utf8'));
  assert.deepEqual(new Set(catalog.calls.map((call:{sourceId:string})=>call.sourceId)),new Set(['existing','galp-oficial']));
  assert.equal(catalog.calls.find((call:{sourceId:string})=>call.sourceId==='existing')?.checkedAt,old.checkedAt);
 } finally {await rm(dir,{recursive:true,force:true});}
});

test('BP acepta cero ofertas españolas verificadas y retira solo sus fichas previas',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'geoempleo-bp-runner-'));
 try {
  const catalogPath=join(dir,'catalog.json');
  const nationalPlacesPath=join(dir,'spain.json.gz');
  const previous={kind:'job',sourceId:'bp-oficial',id:'BP-OLD',title:'Anterior',employer:'BP',city:'Madrid',province:'Madrid',region:'Madrid',category:'otros',categoryLabel:'Otros',regime:'Oferta',places:null,paragraphs:['Anterior'],sourceUrl:'https://careers.bp.com/old',publishedAt:'2026-12-01',checkedAt:'2026-12-01T00:00:00Z',closingDate:null,salary:null,applicationRegistration:'external_required',selection:null,location:null};
  const unrelated={...previous,sourceId:'existing',id:'EXISTING-1'};
  await writeFile(catalogPath,JSON.stringify({checkedAt:'2026-12-01T00:00:00Z',publishedAt:'2026-12-01',mode:'daily_sources',sourceConditions:'test',calls:[previous,unrelated]}));
  await writeFile(nationalPlacesPath,gzipSync(JSON.stringify({retrievedAt:'2026-12-04',license:'test',places:[]})));
  const spain='bd34c524a6a04ae6915f5d96fa086199';
  const response=(filtered:boolean)=>({total:filtered?0:1,facets:[{facetParameter:'locationMainGroup',values:[{facetParameter:'locationCountry',values:[{id:'foreign',descriptor:'France',count:1},...(filtered?[{id:spain,descriptor:'Spain'}]:[])]}]}],jobPostings:filtered?[]:[{title:'Foreign',externalPath:'/job/London/Engineer_RQ118474',locationsText:'London',bulletFields:['RQ118474']}]});
  const report=await runDaily({catalogPath,placesPath:join(dir,'unused.json'),nationalPlacesPath,reportPath:join(dir,'report.json'),sourceIds:['bp-oficial'],checkedAt:'2026-12-04T12:00:00Z',fetchImpl:(async(_input,options)=>new Response(JSON.stringify(response(Object.keys(JSON.parse(String(options?.body)).appliedFacets).length>0)),{headers:{'content-type':'application/json'}})) as typeof fetch});
  assert.equal(report.status,'success');assert.equal(report.sources[0]?.received,0);
  const catalog=JSON.parse(await readFile(catalogPath,'utf8'));
  assert.deepEqual(catalog.calls.map((call:{id:string})=>call.id),['EXISTING-1']);
  assert.equal(catalog.calls[0]?.checkedAt,unrelated.checkedAt);
 } finally {await rm(dir,{recursive:true,force:true});}
});

test('Ferrovial se incorpora al runner solo con una página española completa',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'geoempleo-ferrovial-runner-'));
 try {
  const catalogPath=join(dir,'catalog.json');
  const nationalPlacesPath=join(dir,'spain.json.gz');
  const existing={kind:'job',sourceId:'existing',id:'EXISTING-1',title:'Anterior',employer:'Anterior',city:'Madrid',province:'Madrid',region:'Madrid',category:'otros',categoryLabel:'Otros',regime:'Oferta',places:null,paragraphs:['Anterior'],sourceUrl:'https://example.test/1',publishedAt:'2026-12-01',checkedAt:'2026-12-01T00:00:00Z',closingDate:null,salary:null,applicationRegistration:'external_required',selection:null,location:null};
  await writeFile(catalogPath,JSON.stringify({checkedAt:'2026-12-01T00:00:00Z',publishedAt:'2026-12-01',mode:'daily_sources',sourceConditions:'test',calls:[existing]}));
  await writeFile(nationalPlacesPath,gzipSync(JSON.stringify({retrievedAt:'2026-12-04',license:'test',places:[]})));
  const spain='bd34c524a6a04ae6915f5d96fa086199';
  const report=await runDaily({catalogPath,placesPath:join(dir,'unused.json'),nationalPlacesPath,reportPath:join(dir,'report.json'),sourceIds:['ferrovial-oficial'],checkedAt:'2026-12-04T12:00:00Z',fetchImpl:(async(_input,options)=>{
   const body=JSON.parse(String(options?.body));
   return new Response(JSON.stringify({total:1,facets:[{facetParameter:'locationMainGroup',values:[{facetParameter:'locationCountry',values:[{id:spain,descriptor:'Spain',count:1}]}]}],jobPostings:[{title:'Técnico',externalPath:'/job/Madrid/Tecnico_JR20607',locationsText:'Madrid',postedOn:'Posted 4 Days Ago'}]}),{headers:{'content-type':'application/json'}});
  }) as typeof fetch});
  assert.equal(report.status,'success');assert.equal(report.sources[0]?.received,1);
  const catalog=JSON.parse(await readFile(catalogPath,'utf8'));
  assert.deepEqual(new Set(catalog.calls.map((call:{sourceId:string})=>call.sourceId)),new Set(['existing','ferrovial-oficial']));
 } finally {await rm(dir,{recursive:true,force:true});}
});

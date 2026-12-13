import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createJobStore} from '../apps/web-preview/job-store.mjs';
import {createStaticDataFetch} from '../apps/web-preview/public/static-data.mjs';
import {shareableOfferUrl,offerIdFromUrl} from '../apps/web-preview/public/search-share.mjs';
const job=(id:string,point:number[]|null)=>({id,title:'Técnico de empleo',employer:'Anunciante',city:'Ciudad',province:'Provincia',region:'Región',category:'tecnico',categoryLabel:'Oficios técnicos',paragraphs:['Detalle completo'],source:'Fuente',location:point?{point}:null});
async function fixture(run:(store:ReturnType<typeof createJobStore>,path:string)=>Promise<void>) {
 const dir=await mkdtemp(join(tmpdir(),'geoempleo-store-'));
 try{const path=join(dir,'calls.json');await writeFile(path,JSON.stringify({checkedAt:'2026-10-15',calls:[job('inside',[-1,38]),job('outside',[-3,40]),job('unknown',null)]}));await run(createJobStore(path),path);}
 finally{await rm(dir,{recursive:true,force:true});}
}
test('devuelve solo ofertas del viewport y resúmenes sin descripción',()=>fixture(async store=>{
 const page=await store.query(new URLSearchParams({bounds:'-2,37,0,39',q:'TECNICO'}));
 assert.equal(page.total,1);assert.deepEqual(page.jobs.map(j=>j.id),['inside']);assert.equal('paragraphs' in page.jobs[0],false);
 assert.equal(page.catalogTotal,3);assert.equal(page.catalogMappedTotal,2);
 assert.equal(page.inventoryTotal,3);assert.equal(page.inventoryMappedTotal,2);
 const unbounded=await store.query(new URLSearchParams({q:'TECNICO'}));
 assert.equal(unbounded.total,3);assert.equal(unbounded.catalogTotal,3);assert.equal(unbounded.catalogMappedTotal,2);
 const filtered=await store.query(new URLSearchParams({q:'inexistente'}));
 assert.equal(filtered.catalogTotal,0);assert.equal(filtered.inventoryTotal,3);assert.equal(filtered.inventoryMappedTotal,2);
 assert.deepEqual((await store.detail('inside'))?.paragraphs,['Detalle completo']);assert.equal(await store.detail('missing'),null);
 assert.ok(page.facets.categories.some((c:{id:string})=>c.id==='tecnico'));
}));
test('valida coordenadas, duplicados y tamaño de parámetros antes de consultar',()=>fixture(async store=>{
 for(const value of ['','NaN,37,0,39','-181,37,0,39','-2,40,0,39','-2,37,0','-2,,0,39']) await assert.rejects(store.query(new URLSearchParams({bounds:value})),/Parámetros/);
 await assert.rejects(store.query(new URLSearchParams('q=a&q=b')),/Parámetros/);
 await assert.rejects(store.query(new URLSearchParams({q:'x'.repeat(201)})),/Parámetros/);
}));
test('los IDs oficiales largos abren el detalle local, estático y compartido con un límite común',()=>fixture(async(store,path)=>{
 const id='BIZNEO-'+('puesto-'.repeat(18))+'12345';
 const catalog={checkedAt:'2026-12-13',calls:[job(id,[-1,38])]};
 await writeFile(path,JSON.stringify(catalog));
 assert.deepEqual((await store.detail(id))?.paragraphs,['Detalle completo']);
 const staticFetch=createStaticDataFetch({fetchImpl:async()=>new Response(JSON.stringify(catalog))});
 assert.equal((await (await staticFetch('/api/job?id='+id)).json()).id,id);
 const shared=shareableOfferUrl('https://geoempleo360.com/',id);
 assert.ok(shared);
 assert.equal(offerIdFromUrl(shared!),id);
 await assert.rejects(store.detail('x'.repeat(257)),/Parámetros/);
 await assert.rejects(staticFetch('/api/job?id='+('x'.repeat(257))),/ID inválido/);
 assert.equal(shareableOfferUrl('https://geoempleo360.com/','x'.repeat(257)),null);
}));
test('rechaza un índice de búsqueda sin textos completos antes de servir tarjetas',()=>fixture(async(store,path)=>{
 const indexed={...job('indexed',[-1,38]),paragraphs:undefined};
 await writeFile(path,JSON.stringify({checkedAt:'2026-12-13',calls:[indexed]}));
 await assert.rejects(store.query(new URLSearchParams()),/catálogo completo.*calls-full\.json/i);
 await assert.rejects(store.detail('indexed'),/catálogo completo.*calls-full\.json/i);
}));
test('limita la transferencia y detecta cambios de snapshot sin reiniciar',()=>fixture(async(store,path)=>{
 await writeFile(path,JSON.stringify({checkedAt:'2026-10-16',calls:Array.from({length:350},(_,i)=>job(`job-${i}`,[-1,38]))}));
 const first=await store.query(new URLSearchParams({bounds:'-2,37,0,39'}));assert.equal(first.total,350);assert.equal(first.jobs.length,50);assert.equal(first.truncated,true);
 assert.equal(first.mapJobs.length,350);
 assert.ok(first.mapJobs.every((item:{location?:{point?:number[]}})=>item.location?.point));
 await writeFile(path,JSON.stringify({checkedAt:'2026-10-17',calls:[job('new',[-1,38])]}));
 const next=await store.query(new URLSearchParams());assert.equal(next.total,1);assert.equal(next.jobs[0].id,'new');assert.equal(await store.detail('job-0'),null);
 assert.deepEqual(next.mapJobs.map((item:{id:string})=>item.id),['new']);
}));
test('incluye ofertas directas publicadas en resultados, detalle, fuentes y filtros',()=>fixture(async(_store,path)=>{
 const direct={...job('direct-1',[-4.4,40.8]),sourceId:'direct-employer',source:'Anunciante en GeoEmpleo',region:'Castilla y León',category:'otros',categoryLabel:'Otras oportunidades'};
 const store=createJobStore(path,()=>[direct]);
 const page=await store.query(new URLSearchParams({city:'Castilla y León'}));
 assert.deepEqual(page.jobs.map(item=>item.id),['direct-1']);
 assert.ok(page.sources.includes('Anunciante en GeoEmpleo'));
 assert.ok(page.facets.regions.includes('Castilla y León'));
 assert.ok(page.facets.categories.some(item=>item.id==='otros'&&item.label==='Otras oportunidades'));
 assert.equal((await store.detail('direct-1'))?.sourceId,'direct-employer');
}));
test('el servidor local aplica el filtro de empresa al total nacional y al mapa',()=>fixture(async(_store,path)=>{
 const direct={...job('direct-company',[-4.4,40.8]),employer:'Empresa distinta',sourceId:'direct-employer'};
 const store=createJobStore(path,()=>[direct]);
 const page=await store.query(new URLSearchParams({employer:'empresa-distinta'}));
 assert.equal(page.catalogTotal,1);
 assert.equal(page.catalogMappedTotal,1);
 assert.equal(page.total,1);
 assert.deepEqual(page.jobs.map(item=>item.id),['direct-company']);
 assert.deepEqual(page.facets.employers.find(item=>item.id==='empresa-distinta'),{id:'empresa-distinta',label:'Empresa distinta'});
}));
test('ofertas del día filtra el catálogo completo antes de paginar y actualiza los puntos',()=>fixture(async(_store,path)=>{
 const old=Array.from({length:300},(_,i)=>({...job(`old-${i}`,[-1,38]),publishedAt:'2026-10-01'}));
 const today=[{...job('today-map',[-1,38]),publishedAt:'2026-10-21'},{...job('today-list',null),publishedAt:'2026-10-21T10:00:00Z'}];
 await writeFile(path,JSON.stringify({checkedAt:'2026-10-22',calls:[...old,...today]}));
 const store=createJobStore(path);
 const params=new URLSearchParams({day:'2026-10-21',bounds:'-2,37,0,39'});
 const all=await store.query(params);
 assert.equal(all.total,301);assert.equal(all.todayTotal,1);assert.equal(all.jobs.length,50);
 params.set('onlyToday','1');
 const news=await store.query(params);
 assert.equal(news.total,1);assert.deepEqual(news.jobs.map(item=>item.id),['today-map']);
 assert.deepEqual(news.mapJobs.map((item:{id:string})=>item.id),['today-map']);
 params.delete('bounds');
 const national=await store.query(params);
 assert.equal(national.total,2);assert.deepEqual(national.jobs.map(item=>item.id),['today-list','today-map']);
 await assert.rejects(store.query(new URLSearchParams({onlyToday:'1'})),/día/i);
}));

test('la paginación recorre todas las ofertas sin omisiones y conserva todos los puntos',()=>fixture(async(store,path)=>{
 const calls=Array.from({length:123},(_,i)=>job(`page-${i}`,[-1,38]));
 await writeFile(path,JSON.stringify({checkedAt:'2026-12-13',calls}));
 const staticFetch=createStaticDataFetch({fetchImpl:async()=>new Response(JSON.stringify({checkedAt:'2026-12-13',calls}))});
 for(const query of [async(p:string)=>store.query(new URLSearchParams(p)),async(p:string)=>(await staticFetch('/api/jobs?'+p)).json()]){
  const ids:string[]=[];
  for(let n=1;n<=3;n++){
   const result=await query('page='+n);
   assert.equal(result.page,n);assert.equal(result.pageCount,3);assert.equal(result.pageSize,50);assert.equal(result.total,123);assert.equal(result.mapJobs.length,123);
   assert.equal(result.jobs.length,n===3?23:50);ids.push(...result.jobs.map((x:{id:string})=>x.id));
  }
  assert.deepEqual(ids,calls.map(x=>x.id));assert.equal(new Set(ids).size,123);
  assert.equal((await query('page=999')).page,3);
  assert.equal((await query('q=absent&page=2')).page,1);
  for(const p of ['page=0','page=-1','page=1.5','page=x','page=1&page=2','page=9007199254740992'])await assert.rejects(query(p),/Parámetros/);
 }
}));

test('radio y distancia se aplican antes de paginar y tienen paridad local/estática',()=>fixture(async(store,path)=>{
 const calls=[...Array.from({length:70},(_,i)=>job('far-'+i,[-3,40])),...Array.from({length:61},(_,i)=>job('near-'+i,[-1,38]))];
 const catalog={checkedAt:'2026-12-13',calls};await writeFile(path,JSON.stringify(catalog));
 const staticFetch=createStaticDataFetch({fetchImpl:async()=>new Response(JSON.stringify(catalog))});
 const params='origin=-1,38&radiusKm=10&page=2';
 const local=await store.query(new URLSearchParams(params)),remote=await(await staticFetch('/api/jobs?'+params)).json();
 assert.deepEqual(JSON.parse(JSON.stringify(local)),remote);assert.equal(local.total,61);assert.equal(local.jobs.length,11);assert.equal(local.mapJobs.length,61);assert.equal(local.jobs[0].id,'near-50');
}));

test('sin punto y ofertas del día filtran antes de recorrer sus páginas',()=>fixture(async(store,path)=>{
 const calls=[...Array.from({length:62},(_,i)=>({...job('unknown-'+i,null),publishedAt:'2026-12-13'})),...Array.from({length:80},(_,i)=>({...job('older-'+i,[-1,38]),publishedAt:'2026-12-01'}))];
 const catalog={checkedAt:'2026-12-13',calls};await writeFile(path,JSON.stringify(catalog));
 const staticFetch=createStaticDataFetch({fetchImpl:async()=>new Response(JSON.stringify(catalog))});
 for(const prefix of ['withoutLocation=1','day=2026-12-13&onlyToday=1']){
  const params=prefix+'&page=2';
  const local=await store.query(new URLSearchParams(params)),remote=await(await staticFetch('/api/jobs?'+params)).json();
  assert.deepEqual(JSON.parse(JSON.stringify(local)),remote);assert.equal(local.total,62);assert.equal(local.jobs.length,12);assert.equal(local.rangeStart,51);assert.equal(local.rangeEnd,62);assert.ok(local.jobs.every(j=>String(j.id).startsWith('unknown-')));
 }
 for(const params of ['origin=NaN,38','origin=-1,38&origin=0,0','radiusKm=10','origin=-1,38&radiusKm=-1'])await assert.rejects(store.query(new URLSearchParams(params)),/Parámetros/);
}));

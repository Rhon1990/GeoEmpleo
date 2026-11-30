import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fetchMichaelPageOffers,parseMichaelPageListing} from '../packages/ingestion/src/connectors/michael-page.ts';

const checkedAt='2026-11-30T10:00:00Z';
const base='https://www.michaelpage.es/jobs/espa%C3%B1a';
const card=(id:number,location='Madrid',href=`/job-detail/analista/ref/jn-112026-${id}`)=>
 `<li class="views-row"><div class="job-tile search-job-tile"><div class="job-title"><h3><a id="job-${id}" href="${href}">Analista ${id}</a></h3></div><div class="job-properties"><div class="job-location">${location}</div></div></div></li>`;
const page=(rows:string,total:number,index=0,next=index+1<Math.ceil(total/30))=>
 `<title>España ofertas de empleo en España | Michael Page${index?` (Página ${index+1})`:''}</title><div class="block-mp-theme-page-title">${total} España ofertas de empleo en España</div><ul>${rows}</ul>${next?`<a rel="next" href="/jobs/espa%C3%B1a?page=${index+1}">Siguiente</a>`:''}`;

test('Michael Page extrae campos factuales y valida la ficha oficial',()=>{
 const result=parseMichaelPageListing(page(card(7143474),1),0);
 assert.equal(result.total,1);
 assert.deepEqual(result.offers,[{
  id:'JN-112026-7143474',title:'Analista 7143474',location:'Madrid',
  url:'https://www.michaelpage.es/job-detail/analista/ref/jn-112026-7143474',
 }]);
 assert.throws(()=>parseMichaelPageListing(page(card(7143474,'Madrid','https://evil.test/job-detail/a/ref/jn-112026-7143474'),1),0),/URL|enlace/i);
 assert.throws(()=>parseMichaelPageListing(page(card(7143474,'Madrid','/job-detail/a/ref/invalid'),1),0),/referencia|URL|enlace/i);
});

test('Michael Page captura dos páginas completas y deja España sin marcador',async()=>{
 const rows=Array.from({length:30},(_,index)=>card(7143000+index,'Madrid, Madrid')).join('');
 const requested:string[]=[];
 const fetchImpl=(async url=>{
  requested.push(String(url));
  return new Response(requested.length===1?page(rows,31):page(card(7143030,'España'),31,1),{headers:{'content-type':'text/html'}});
 }) as typeof fetch;
 const resolved={city:'Madrid',province:'Madrid',region:'Comunidad de Madrid',location:{point:[-3.7,40.4] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.org',sourceUpdatedAt:null,note:'Aproximada'}};
 const jobs=await fetchMichaelPageOffers(checkedAt,city=>city==='Madrid'?resolved:null,fetchImpl);
 assert.deepEqual(requested,[base,`${base}?page=1`]);
 assert.equal(jobs.length,31);
 assert.equal(new Set(jobs.map(job=>job.id)).size,31);
 assert.equal(jobs[0]?.sourceId,'michael-page-oficial');
 assert.equal(jobs[0]?.source,'Michael Page · intermediaria');
 assert.equal(jobs[0]?.employer,'Michael Page (intermediaria)');
 assert.equal(jobs[0]?.publishedAt,'2026-11-30');
 assert.equal(jobs[0]?.dateKind,'observed');
 assert.equal(jobs[0]?.applicationRegistration,'external_required');
 assert.equal(jobs[0]?.category,'otros');
 assert.deepEqual(jobs[0]?.location?.point,[-3.7,40.4]);
 assert.equal(jobs[30]?.city,'España');
 assert.equal(jobs[30]?.location,null);
 assert.equal(jobs[30]?.salary,null);
 assert.ok(jobs.every(job=>job.paragraphs.every(paragraph=>!paragraph.includes('Salario'))));
});

test('Michael Page deduplica referencias entre páginas y excluye localizaciones extranjeras explícitas',async()=>{
 const rows=Array.from({length:30},(_,index)=>card(7143000+index)).join('');
 let requests=0;
 const fetchImpl=(async()=>new Response(requests++===0?page(rows,32):page(card(7143000)+card(7143031,'Lisboa, Portugal'),32,1),{headers:{'content-type':'text/html'}})) as typeof fetch;
 const jobs=await fetchMichaelPageOffers(checkedAt,()=>null,fetchImpl);
 assert.equal(requests,2);
 assert.equal(jobs.length,30);
 assert.equal(jobs.filter(job=>job.id==='MICHAEL-PAGE-JN-112026-7143000').length,1);
});

test('Michael Page rechaza una última página ausente o un total cambiante',async()=>{
 const rows=Array.from({length:30},(_,index)=>card(7143000+index)).join('');
 for(const last of [page('',31,1),page(card(7143030),32,1)]) {
  let calls=0;
  const fetchImpl=(async()=>new Response(calls++===0?page(rows,31):last,{headers:{'content-type':'text/html'}})) as typeof fetch;
  await assert.rejects(()=>fetchMichaelPageOffers(checkedAt,()=>null,fetchImpl),/incompleta|total|cambió/i);
 }
});

test('Michael Page valida título, siguiente enlace y límite de páginas',()=>{
 const rows=Array.from({length:30},(_,index)=>card(7143000+index)).join('');
 assert.throws(()=>parseMichaelPageListing(page(rows,31).replace('?page=1','?page=2'),0),/Siguiente/);
 assert.throws(()=>parseMichaelPageListing(page(card(7143030),31,1).replace('Página 2','Página 3'),1),/Título/);
 assert.throws(()=>parseMichaelPageListing(page(card(7143000),4501),0),/Total/);
});

test('Michael Page descarta países ajenos y ciudades extranjeras no verificadas',async()=>{
 const html=page(card(7143000,'Madrid')+card(7143001,'Dublín, Irlanda')+card(7143002,'Dublín')+card(7143003,'España'),4);
 const madrid={city:'Madrid',province:'Madrid',region:'Comunidad de Madrid',location:null};
 const jobs=await fetchMichaelPageOffers(checkedAt,city=>city==='Madrid'?madrid:null,
  (async()=>new Response(html,{headers:{'content-type':'text/html'}})) as typeof fetch);
 assert.deepEqual(jobs.map(job=>job.id),['MICHAEL-PAGE-JN-112026-7143000','MICHAEL-PAGE-JN-112026-7143003']);
 assert.equal(jobs[1]?.location,null);
});

test('Michael Page no sitúa ubicaciones múltiples aunque el resolvedor admita una coincidencia',async()=>{
 const html=page(card(7143000,'Madrid/Barcelona, Madrid'),1);
 const resolved={city:'Madrid',province:'Madrid',region:'Comunidad de Madrid',location:{point:[-3.7,40.4] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.org',sourceUpdatedAt:null,note:'Aproximada'}};
 const jobs=await fetchMichaelPageOffers(checkedAt,city=>['Madrid','Barcelona','Madrid/Barcelona'].includes(city)?resolved:null,
  (async()=>new Response(html,{headers:{'content-type':'text/html'}})) as typeof fetch);
 assert.equal(jobs.length,1);
 assert.equal(jobs[0]?.location,null);
});

test('Michael Page no reintenta inmediatamente una respuesta 429',async()=>{
 let requests=0;
 await assert.rejects(()=>fetchMichaelPageOffers(checkedAt,()=>null,
  (async()=>{requests++;return new Response('',{status:429,headers:{'content-type':'text/html'}})}) as typeof fetch),/limitó|429/i);
 assert.equal(requests,1);
});

test('Michael Page conserva comunidades españolas cuyo nombre contiene y',async()=>{
 const html=page(card(7143000,'Castilla y León'),1);
 const jobs=await fetchMichaelPageOffers(checkedAt,()=>null,
  (async()=>new Response(html,{headers:{'content-type':'text/html'}})) as typeof fetch);
 assert.equal(jobs.length,1);
 assert.equal(jobs[0]?.location,null);
});

test('Michael Page conserva la comunidad seguida de España',async()=>{
 const html=page(card(7143000,'Castilla y León, España'),1);
 const jobs=await fetchMichaelPageOffers(checkedAt,()=>null,
  (async()=>new Response(html,{headers:{'content-type':'text/html'}})) as typeof fetch);
 assert.equal(jobs.length,1);
 assert.equal(jobs[0]?.location,null);
});

test('Michael Page conserva ciudades alternativas españolas sin situarlas',async()=>{
 const html=page(card(7143000,'Madrid o Barcelona, Madrid'),1);
 const resolved={city:'Madrid',province:'Madrid',region:'Comunidad de Madrid',location:{point:[-3.7,40.4] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.org',sourceUpdatedAt:null,note:'Aproximada'}};
 const jobs=await fetchMichaelPageOffers(checkedAt,city=>['Madrid','Barcelona','Madrid o Barcelona'].includes(city)?resolved:null,
  (async()=>new Response(html,{headers:{'content-type':'text/html'}})) as typeof fetch);
 assert.equal(jobs.length,1);
 assert.equal(jobs[0]?.location,null);
});

test('Michael Page espera antes de reintentar HTTP 500 con fetch nativo',async()=>{
 const originalFetch=globalThis.fetch;
 let requests=0;
 globalThis.fetch=(async()=>{
  requests++;
  return new Response(requests===1?'':page(card(7143000,'España'),1),{
   status:requests===1?500:200,headers:{'content-type':'text/html'},
  });
 }) as typeof fetch;
 try {
  const started=performance.now();
  const jobs=await fetchMichaelPageOffers(checkedAt,()=>null);
  assert.equal(requests,2);
  assert.equal(jobs.length,1);
  assert.ok(performance.now()-started>=1_400,'retry nativo debe esperar al menos 1,4 s');
 } finally {globalThis.fetch=originalFetch;}
});

test('Michael Page acepta un municipio homónimo cuando la provincia lo desambigua',async()=>{
 const html=page(card(7143000,'Villa Nueva, Madrid'),1);
 const resolved={city:'Villa Nueva',province:'Madrid',region:'Comunidad de Madrid',location:{point:[-3.7,40.4] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.org',sourceUpdatedAt:null,note:'Aproximada'}};
 const jobs=await fetchMichaelPageOffers(checkedAt,(city,province)=>city==='Villa Nueva'&&province==='Madrid'?resolved:null,
  (async()=>new Response(html,{headers:{'content-type':'text/html'}})) as typeof fetch);
 assert.equal(jobs.length,1);
 assert.equal(jobs[0]?.city,'Villa Nueva');
 assert.deepEqual(jobs[0]?.location?.point,[-3.7,40.4]);
});

test('Michael Page recorre la cadena completa con variación total acotada',async()=>{
 const requested:string[]=[];
 const fetchImpl=(async url=>{
  requested.push(String(url));
  const index=Number(new URL(String(url)).searchParams.get('page')??0);
  const count=index===86?16:30;
  const rows=Array.from({length:count},(_,offset)=>card(7140000+index*30+offset,'Madrid')).join('');
  const total=index===0?2600:index===86?2596:2599;
  return new Response(page(rows,total,index,index<86),{headers:{'content-type':'text/html'}});
 }) as typeof fetch;
 const jobs=await fetchMichaelPageOffers(checkedAt,()=>null,fetchImpl);
 assert.equal(requested.length,87);
 assert.equal(requested[86],`${base}?page=86`);
 assert.equal(jobs.length,2596);
 assert.equal(new Set(jobs.map(job=>job.id)).size,2596);
});

test('Michael Page rechaza variación excesiva aunque la última página cuadre',async()=>{
 const first=page(Array.from({length:30},(_,index)=>card(7140000+index)).join(''),31);
 const last=page(Array.from({length:20},(_,index)=>card(7140030+index)).join(''),50,1,false);
 let calls=0;
 const fetchImpl=(async()=>new Response(calls++===0?first:last,{headers:{'content-type':'text/html'}})) as typeof fetch;
 await assert.rejects(()=>fetchMichaelPageOffers(checkedAt,()=>null,fetchImpl),/variación/i);
});

test('Michael Page rechaza una sucesora ausente y un recuento final incompatible',async()=>{
 const first=page(Array.from({length:30},(_,index)=>card(7140000+index)).join(''),31);
 let calls=0;
 await assert.rejects(()=>fetchMichaelPageOffers(checkedAt,()=>null,
  (async()=>calls++===0?new Response(first,{headers:{'content-type':'text/html'}}):new Response('',{status:404})) as typeof fetch),/404/);
 assert.equal(calls,2);
 assert.throws(()=>parseMichaelPageListing(page(card(7140030)+card(7140031),31,1,false),1),/incompleta|total/i);
});

test('Michael Page limita la variación al 0,5 % exacto sobre 2601 ofertas',async()=>{
 const capture=(finalTotal:number)=>fetchMichaelPageOffers(checkedAt,()=>null,(async url=>{
  const index=Number(new URL(String(url)).searchParams.get('page')??0);
  const count=index===86?finalTotal-86*30:30;
  const rows=Array.from({length:count},(_,offset)=>card(7140000+index*30+offset,'Madrid')).join('');
  return new Response(page(rows,index===86?finalTotal:2601,index,index<86),{headers:{'content-type':'text/html'}});
 }) as typeof fetch);
 assert.equal((await capture(2588)).length,2588);
 await assert.rejects(()=>capture(2587),/variación/i);
});

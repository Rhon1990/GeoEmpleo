import {test} from 'node:test';
import assert from 'node:assert/strict';

const connector=()=>import('../packages/ingestion/src/connectors/authorized-energy.ts').catch(()=>null);
const checkedAt='2026-12-04T12:00:00.000Z';
const city={city:'Alcobendas',province:'Madrid',region:'Comunidad de Madrid',location:{point:[-3.63,40.54] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.org/municipio',sourceUpdatedAt:null,note:'aproximada'}};
const galpPage=(start:number,total:number,rows:{id:number;country:string;title?:string}[])=>`<table id="searchresults" aria-label="Página 0 de 0, resultados ${start+1} a ${Math.min(start+25,total)} de ${total}"><tbody>${rows.map(row=>`<tr class="data-row"><td><a class="jobTitle-link" href="/job/Puesto-${row.id}/${row.id}/">${row.title??`Puesto ${row.id}`}</a></td><td class="colLocation">${row.country}</td><td class="colDate">03/12/2026</td></tr>`).join('')}</tbody></table>`;
const json=(value:unknown)=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});
const html=(value:string)=>new Response(value,{headers:{'content-type':'text/html'}});
const stationId='64f35fbc-3400-4745-ba16-ff725bd86b46';
const station={id:stationId,title:'Comercial',countryCode:'ES',locationCity:'Alcobendas',province:'Madrid',type:'PUBLIC_JOB',createdAt:'2026-12-03T09:00:00Z',expiresAt:'2027-01-03T00:00:00Z'};
const corporate=(id:string)=>({response:{id,unifiedStandardTitle:`Técnico ${id}`,unifiedUrlTitle:`Tecnico-${id}`,supportedLocales:['es_ES'],filter10:['España'],filter11:['Madrid'],unifiedStandardStart:'3/12/26'}});

test('Galp recorre el catálogo entero, filtra país explícito y usa título municipal sin copiar descripciones',async()=>{
 const api=await connector();assert.ok(api,'Falta conector de energía autorizado');
 const calls:string[]=[];
 const fetchImpl:typeof fetch=async input=>{const url=new URL(String(input));calls.push(url.href);return html(url.searchParams.get('startrow')==='25'?galpPage(25,26,[{id:26,country:'ES',title:'Expendedor Galp Alcobendas'}]):galpPage(0,26,Array.from({length:25},(_,i)=>({id:i+1,country:'PT'}))));};
 const result=await api.fetchGalpCapture(checkedAt,name=>name==='Alcobendas'?city:null,fetchImpl);
 assert.equal(calls.length,2);assert.equal(result.jobs.length,1);assert.equal(result.report.received,26);assert.equal(result.report.spanish,1);
 const job=result.jobs[0]!;assert.equal(job.id,'GALP-26');assert.equal(job.publishedAt,'2026-12-03');assert.equal(job.city,'Alcobendas');assert.equal(job.employer,'Galp');assert.ok(job.location);assert.equal(job.paragraphs.length,1);
});

test('Galp rechaza total ausente, país ausente, enlaces ajenos y páginas truncadas',async()=>{
 const api=await connector();assert.ok(api);
 const valid=galpPage(0,1,[{id:1,country:'ES'}]);
 for(const broken of [valid.replace('resultados 1 a 1 de 1','sin total'),valid.replace('>ES<','>Sin indicar<'),valid.replace('/job/Puesto-1/1/','https://evil.example/job/Puesto-1/1/'),galpPage(0,2,[{id:1,country:'ES'}])]) {
  await assert.rejects(api.fetchGalpOffers(checkedAt,()=>null,async()=>html(broken)));
 }
});

test('Galp rechaza repetición, cambio de total y fallo HTTP parcial; cero ES verificado es válido',async()=>{
 const api=await connector();assert.ok(api);
 const first=galpPage(0,26,Array.from({length:25},(_,i)=>({id:i+1,country:'PT'})));
 for(const next of [html(galpPage(25,26,[{id:1,country:'ES'}])),html(galpPage(25,27,[{id:26,country:'ES'},{id:27,country:'ES'}])),new Response('limited',{status:429})]) {
  await assert.rejects(api.fetchGalpOffers(checkedAt,()=>null,async input=>new URL(String(input)).searchParams.has('startrow')?next:html(first)));
 }
 assert.deepEqual(await api.fetchGalpOffers(checkedAt,()=>null,async()=>html(galpPage(0,1,[{id:1,country:'PT'}]))),[]);
});

test('Galp admite solo un listado vacío con total cero verificable',async()=>{
 const api=await connector();assert.ok(api);
 const empty='<table id="searchresults" aria-label="Página 0 de 0, resultados 0 a 0 de 0"><tbody></tbody></table>';
 const result=await api.fetchGalpCapture(checkedAt,()=>null,async()=>html(empty));
 assert.deepEqual(result.jobs,[]);
 assert.equal(result.report.received,0);
 assert.equal(result.report.boards[0]?.pages,1);
 for(const broken of [empty.replace('resultados 0 a 0 de 0','sin total'),empty.replace('</tbody>','<tr class="data-row"></tr></tbody>'),'<table id="searchresults"><tbody></tbody></table>']){
  await assert.rejects(api.fetchGalpCapture(checkedAt,()=>null,async()=>html(broken)));
 }
});

test('Moeve verifica ambos tablones, país, fecha y ficha de estaciones con datos factuales',async()=>{
 const api=await connector();assert.ok(api);
 const fetchImpl:typeof fetch=async (input,init)=>{
  const url=new URL(String(input));
  if(url.hostname==='jobs.moeveglobal.com'){assert.equal(JSON.parse(String(init?.body)).sortBy,'date');return json({totalJobs:1,jobSearchResult:[corporate('59072')]});}
  if(url.pathname.endsWith('/resolve'))return json({mode:'tenant',slug:'moeveglobal'});
  if(url.pathname.endsWith('/landing/moeveglobal'))return json({tenant:{slug:'moeveglobal',name:'Moeve'},jobsCount:1});
  if(url.pathname.endsWith(`/jobs/moeveglobal/${stationId}`))return json({...station,status:'PUBLISHED',company:'Moeve',publishedAt:'2026-12-03T09:00:01Z',contractType:'A tiempo parcial',vacancies:1,description:'NO COPIAR TEXTO'});
  if(url.pathname.endsWith('/jobs/moeveglobal'))return json({data:[station]});
  throw new Error(`URL inesperada: ${url}`);
 };
 const result=await api.fetchMoeveCapture(checkedAt,name=>name==='Alcobendas'?city:null,fetchImpl);
 assert.equal(result.jobs.length,2);assert.equal(result.report.received,2);assert.equal(result.report.spanish,2);
 const job=result.jobs.find(job=>job.id===`MOEVE-STATION-${stationId}`)!;assert.ok(job.location);assert.equal(job.publishedAt,'2026-12-03');assert.equal(job.closingDate,'2027-01-03');assert.equal(job.sourceUrl,`https://moeveglobalempleoestacionesdeservicio.com/verOferta/${stationId}`);assert.ok(!job.paragraphs.join(' ').includes('NO COPIAR'));
 assert.equal(result.jobs.find(job=>job.id==='MOEVE-59072')?.location,null,'Provincia no implica municipio');
});

test('Moeve marca primera observación cuando Filmijob publica la ficha sin fecha de publicación',async()=>{
 const api=await connector();assert.ok(api);
 const fetchImpl:typeof fetch=async input=>{
  const url=new URL(String(input));
  if(url.hostname==='jobs.moeveglobal.com')return json({totalJobs:0,jobSearchResult:[]});
  if(url.pathname.endsWith('/resolve'))return json({mode:'tenant',slug:'moeveglobal'});
  if(url.pathname.endsWith('/landing/moeveglobal'))return json({tenant:{slug:'moeveglobal'},jobsCount:1});
  if(url.pathname.endsWith(`/jobs/moeveglobal/${stationId}`))return json({...station,status:'PUBLISHED',company:'Moeve',publishedAt:null,createdAt:'2025-05-26T10:34:36Z'});
  return json({data:[station]});
 };
 const result=await api.fetchMoeveCapture(checkedAt,()=>null,fetchImpl);
 assert.equal(result.jobs.length,1);
 assert.equal(result.jobs[0]!.publishedAt,'2026-12-04');
 assert.equal(result.jobs[0]!.dateKind,'observed');
});

test('Moeve espacia las solicitudes de fichas de estaciones',async()=>{
 const api=await connector();assert.ok(api);
 const secondId='12c0e135-1500-4196-b6c4-8d4ba35ead42';
 const rows=[station,{...station,id:secondId}];
 const detailTimes:number[]=[];
 const fetchImpl:typeof fetch=async input=>{
  const url=new URL(String(input));
  if(url.hostname==='jobs.moeveglobal.com')return json({totalJobs:0,jobSearchResult:[]});
  if(url.pathname.endsWith('/resolve'))return json({mode:'tenant',slug:'moeveglobal'});
  if(url.pathname.endsWith('/landing/moeveglobal'))return json({tenant:{slug:'moeveglobal'},jobsCount:2});
  if(url.pathname.endsWith('/jobs/moeveglobal'))return json({data:rows});
  detailTimes.push(performance.now());
  const id=url.pathname.split('/').at(-1);
  return json({...station,id,status:'PUBLISHED',company:'Moeve',publishedAt:'2026-12-03'});
 };
 const result=await api.fetchMoeveCapture(checkedAt,()=>null,fetchImpl);
 assert.equal(result.jobs.length,2);
 assert.equal(detailTimes.length,2);
 assert.ok(detailTimes[1]!-detailTimes[0]!>=150,'Las fichas no deben consultarse en ráfaga');
});

test('Moeve espera Retry-After antes de repetir una ficha con HTTP 429',async()=>{
 const api=await connector();assert.ok(api);
 const detailTimes:number[]=[];
 const fetchImpl:typeof fetch=async input=>{
  const url=new URL(String(input));
  if(url.hostname==='jobs.moeveglobal.com')return json({totalJobs:0,jobSearchResult:[]});
  if(url.pathname.endsWith('/resolve'))return json({mode:'tenant',slug:'moeveglobal'});
  if(url.pathname.endsWith('/landing/moeveglobal'))return json({tenant:{slug:'moeveglobal'},jobsCount:1});
  if(url.pathname.endsWith('/jobs/moeveglobal'))return json({data:[station]});
  detailTimes.push(performance.now());
  return detailTimes.length===1?new Response('limited',{status:429,headers:{'retry-after':'1'}}):json({...station,status:'PUBLISHED',company:'Moeve',publishedAt:'2026-12-03'});
 };
 const result=await api.fetchMoeveCapture(checkedAt,()=>null,fetchImpl);
 assert.equal(result.jobs.length,1);
 assert.equal(detailTimes.length,2);
 assert.ok(detailTimes[1]!-detailTimes[0]!>=900,'Un 429 debe respetar Retry-After');
});

test('Moeve rechaza repetición corporativa, total de estaciones discordante, ficha ajena y fecha inválida',async()=>{
 const api=await connector();assert.ok(api);
 for(const mode of ['duplicate','station-count','wrong-detail','bad-date','wrong-tenant']) {
  const fetchImpl:typeof fetch=async (input,init)=>{
   const url=new URL(String(input));
   if(url.hostname==='jobs.moeveglobal.com'){
    const page=JSON.parse(String(init?.body)).pageNumber;
    return json(mode==='duplicate'?{totalJobs:11,jobSearchResult:page===0?Array.from({length:10},(_,i)=>corporate(String(i+1))):[corporate('1')]}:{totalJobs:0,jobSearchResult:[]});
   }
   if(url.pathname.endsWith('/resolve'))return json({mode:'tenant',slug:mode==='wrong-tenant'?'other':'moeveglobal'});
   if(url.pathname.endsWith('/landing/moeveglobal'))return json({tenant:{slug:'moeveglobal'},jobsCount:mode==='station-count'?2:1});
   if(url.pathname.endsWith(`/jobs/moeveglobal/${stationId}`))return json({...station,id:mode==='wrong-detail'?'other':stationId,status:'PUBLISHED',company:'Moeve',publishedAt:mode==='bad-date'?'2026-02-31':'2026-12-03',description:'texto'});
   return json({data:[station]});
  };
  await assert.rejects(api.fetchMoeveOffers(checkedAt,()=>null,fetchImpl),mode);
 }
});

test('Moeve deja sin marcador localidad múltiple, excluye país PT y puestos expirados',async()=>{
 const api=await connector();assert.ok(api);
 const stations=[station,{...station,id:'12c0e135-1500-4196-b6c4-8d4ba35ead42',countryCode:'PT'},{...station,id:'2614d4b5-8d46-4516-a83d-ec51342e68c5',expiresAt:'2026-11-30'}];
 const fetchImpl:typeof fetch=async input=>{
  const url=new URL(String(input));
  if(url.hostname==='jobs.moeveglobal.com')return json({totalJobs:0,jobSearchResult:[]});
  if(url.pathname.endsWith('/resolve'))return json({mode:'tenant',slug:'moeveglobal'});
  if(url.pathname.endsWith('/landing/moeveglobal'))return json({tenant:{slug:'moeveglobal'},jobsCount:3});
  if(url.pathname.endsWith(`/jobs/moeveglobal/${stationId}`))return json({...station,locationCity:'Alcobendas / Madrid',status:'PUBLISHED',company:'Moeve',publishedAt:'2026-12-03'});
  return json({data:stations});
 };
 const result=await api.fetchMoeveCapture(checkedAt,()=>city,fetchImpl);
 assert.equal(result.jobs.length,1);assert.equal(result.jobs[0]!.location,null);assert.equal(result.report.excluded,2);
});

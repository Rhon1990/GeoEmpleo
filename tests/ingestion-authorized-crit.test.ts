import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bizneoBoards,fetchBizneoOffers,parseBizneoListing} from '../packages/ingestion/src/connectors/bizneo.ts';
import {employmentConditions} from '../apps/web-preview/public/employment.mjs';

const checkedAt='2026-12-04T15:00:00.000Z';
const board=()=>{const configured=bizneoBoards.find(item=>item.sourceId==='crit-oficial');assert.ok(configured,'Grupo Crit debe reutilizar su identidad oficial');return configured;};
const card=(slug:string,city:string,modality='Presencial')=>`<a class="job-card" href="https://jobs.grupo-crit.com/jobs/${slug}"><div class="title">${slug}</div><div class="details"><span>${city}</span><span>${modality}</span></div></a>`;
const pager=(current:number,last:number,next=true)=>`<ul class="pagination"><li><a class="active" href="#">${current}</a></li>${current<last?`<li><a href="/jobs?page=${last}">${last}</a></li>${next?`<li><a class="next" href="/jobs?page=${current+1}">Siguiente</a></li>`:''}`:''}</ul>`;
const page=(cards:string,current=1,last=1,next=true)=>`<div id="jobs-header"><h2></h2></div><div id="job-board">${cards}</div>${pager(current,last,next)}`;
const response=(html:string)=>new Response(html,{headers:{'content-type':'text/html'}});
const resolved={city:'Madrid',province:'Madrid',region:'Comunidad de Madrid',location:{point:[-3.7,40.4] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.test/madrid',sourceUpdatedAt:null,note:'Municipio aproximado'}};
const resolver=(city:string)=>city==='Madrid'?resolved:null;

test('Crit recorre el tablón completo, conserva la identidad y no descarga descripciones',async()=>{
 const configured=board();
 assert.equal(configured.hostname,'jobs.grupo-crit.com');
 assert.equal(configured.verifyPager,true);
 assert.equal(configured.factualOnly,true);
 assert.ok((configured.maxPages??0)>=104);
 const urls:string[]=[];
 const jobs=await fetchBizneoOffers(configured,checkedAt,resolver,(async(input)=>{
  const url=new URL(String(input));urls.push(url.href);
  assert.equal(url.pathname,'/jobs','La captura factual no requiere descargar cada descripción');
  return response(url.searchParams.get('page')==='2'?page(card('remoto','Madrid','Remoto'),2,2):page(card('madrid','Madrid')+card('alava','Álava'),1,2));
 }) as typeof fetch);
 assert.equal(urls.length,2);
 assert.equal(jobs.length,3);
 assert.equal(jobs[0]?.sourceId,'crit-oficial');
 assert.equal(jobs[0]?.id,'BIZNEO-CRIT-OFICIAL-madrid');
 assert.deepEqual(jobs[0]?.location?.point,[-3.7,40.4]);
 assert.equal(jobs[1]?.province,'Álava');
 assert.equal(jobs[1]?.region,'País Vasco');
 assert.equal(jobs[1]?.location,null);
 assert.equal(jobs[2]?.location,null);
 assert.equal(jobs[2]?.regime,'Remoto');
 for(const job of jobs){assert.equal(job.dateKind,'observed');assert.equal(job.publishedAt,'2026-12-04');assert.deepEqual(job.paragraphs,['Consulta los detalles y las condiciones en la oferta original de Grupo Crit.']);}
});

test('Crit excluye ubicaciones extranjeras, múltiples o sin evidencia española',async()=>{
 const jobs=await fetchBizneoOffers(board(),checkedAt,resolver,(async()=>response(page(card('es','Madrid')+card('fr','Paris')+card('multiple','Madrid / Barcelona')+card('sin-verificar','Villa Nueva')))) as typeof fetch);
 assert.deepEqual(jobs.map(job=>job.title),['es']);
});

test('Crit rechaza capturas parciales, paginación repetida y enlaces fuera del portal',async()=>{
 const configured=board();
 assert.throws(()=>parseBizneoListing(page(card('uno','Madrid'),1,2,false),configured),/Paginación/);
 assert.throws(()=>parseBizneoListing(page(card('uno','Madrid').replace('jobs.grupo-crit.com','evil.test')),configured),/URL Bizneo/);
 await assert.rejects(()=>fetchBizneoOffers(configured,checkedAt,resolver,(async(input)=>response(page(card('duplicada','Madrid'),new URL(String(input)).search?2:1,2))) as typeof fetch),/repetida|duplicada/);
 await assert.rejects(()=>fetchBizneoOffers(configured,checkedAt,resolver,(async(input)=>new URL(String(input)).search?new Response('error',{status:503}):response(page(card('uno','Madrid'),1,2))) as typeof fetch),/HTTP 503/);
});

test('Crit no convierte un 429 o un tablón sin vacantes acreditadas en una captura válida',async()=>{
 await assert.rejects(()=>fetchBizneoOffers(board(),checkedAt,resolver,(async()=>new Response('rate limited',{status:429})) as typeof fetch),/HTTP 429/);
 await assert.rejects(()=>fetchBizneoOffers(board(),checkedAt,resolver,(async()=>response(page(''))) as typeof fetch),/repetida|Volumen/);
});

test('Crit no sitúa una provincia en un municipio homónimo de otra provincia',async()=>{
 const jobs=await fetchBizneoOffers(board(),checkedAt,()=>({...resolved,city:'Alava',province:'Asturias',region:'Principado de Asturias'}),(async()=>response(page(card('provincia','Álava')))) as typeof fetch);
 assert.equal(jobs[0]?.province,'Álava');
 assert.equal(jobs[0]?.region,'País Vasco');
 assert.equal(jobs[0]?.location,null);
});

test('Crit conserva la modalidad explícita del listado para filtros y detalle',async()=>{
 const jobs=await fetchBizneoOffers(board(),checkedAt,resolver,(async()=>response(page(card('presencial','Madrid')+card('hibrido','Madrid','Semipresencial')+card('no-indicada','Madrid','')))) as typeof fetch);
 assert.equal(jobs[0]?.employmentHints?.modality,'Presencial');
 assert.equal(jobs[1]?.employmentHints?.modality,'Semipresencial');
 assert.equal(employmentConditions(jobs[1]).modality,'hybrid');
 assert.equal(jobs[2]?.employmentHints?.modality,undefined);
});

test('Crit rechaza un paginador que reduce el último número anunciado durante la captura',async()=>{
 await assert.rejects(()=>fetchBizneoOffers(board(),checkedAt,resolver,(async(input)=>{
  const second=new URL(String(input)).searchParams.get('page')==='2';
  return response(second?page(card('dos','Madrid'),2,2):page(card('uno','Madrid'),1,3));
 }) as typeof fetch),/Paginación/);
});

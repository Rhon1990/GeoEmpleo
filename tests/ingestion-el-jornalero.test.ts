import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fetchElJornaleroOffers,parseElJornaleroListing} from '../packages/ingestion/src/connectors/el-jornalero.ts';

const checkedAt='2026-11-30T12:00:00.000Z';
const row=(id:number,title:string,province='Huelva')=>`<article class="job-item"><div class="job-content"><a href="/ofertas-trabajo/${id}-oferta"><h2 class="job-title">${title}</h2></a><div class="job-details"><div class="job-detail">Cultivo</div><div class="job-detail">${province}</div></div><div class="job-foot"><div class="job-conditions"><div class="job-detail">3 vacantes</div></div></div></div></article>`;
const page=(current:number,total:number,rows:string[])=>`<html><strong class="results_count">${total} ofertas disponibles</strong><div class="offers_grid loaded">${rows.join('')}</div><div class="pagination"><div class="page-current">${current}</div></div></html>`;

test('lee una página factual y rechaza enlaces ajenos',()=>{
 const listing=parseElJornaleroListing(page(1,1,[row(1482,'Recolecta - Villablanca (Huelva)')]),1);
 assert.equal(listing.offers[0]?.id,'1482');
 assert.equal(listing.offers[0]?.url,'https://eljornalero.es/ofertas-trabajo/1482-oferta');
 assert.equal(listing.offers[0]?.province,'Huelva');
 assert.throws(()=>parseElJornaleroListing(page(1,1,[row(1,'Oferta').replace('/ofertas-trabajo/1-oferta','https://example.com/ofertas-trabajo/1-oferta')]),1),/URL|enlace/i);
 assert.throws(()=>parseElJornaleroListing(page(2,1,[row(1,'Oferta')]),1),/página/i);
});

test('recorre todas las páginas, descarta Francia y no inventa coordenadas',async()=>{
 const first=page(1,10,Array.from({length:9},(_,index)=>row(index+1,`Recolecta - Villablanca (Huelva)`)));
 const last=page(2,10,[row(10,'Selección de plantas - Piolenc (Francia)','')]);
 const seen:string[]=[];
 const fetchImpl=(async(input:RequestInfo|URL)=>{
  const url=String(input);seen.push(url);
  return new Response(url.includes('page=2')?last:first,{status:200,headers:{'content-type':'text/html'}});
 }) as typeof fetch;
 const offers=await fetchElJornaleroOffers(checkedAt,(city,province)=>city==='Villablanca'&&province==='Huelva'?{city,province,region:'Andalucía',location:null}:null,fetchImpl);
 assert.equal(offers.length,9);
 assert.equal(seen.length,2);
 assert.ok(offers.every(offer=>offer.dateKind==='observed'&&offer.location===null));
 assert.ok(offers.every(offer=>offer.paragraphs.every(paragraph=>!paragraph.includes('requisitos de la oferta copiados'))));
});

test('una página incompleta impide reemplazar la captura anterior',async()=>{
 const incomplete=page(1,10,[row(1,'Recolecta - Villablanca (Huelva)')]);
 const fetchImpl=(async()=>new Response(incomplete,{status:200,headers:{'content-type':'text/html'}})) as typeof fetch;
 await assert.rejects(fetchElJornaleroOffers(checkedAt,()=>null,fetchImpl),/incompleta/i);
});

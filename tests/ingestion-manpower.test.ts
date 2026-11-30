import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fetchManpowerOffers,parseManpowerListing} from '../packages/ingestion/src/connectors/manpower.ts';

const url=(id:number)=>'https://www.manpower.es/es/empleos/industria/oferta-'+id+'/'+id;
const link=(id:number)=>'<a class="seo-job-link" href="'+url(id)+'">Puesto '+id+'</a>';
const page=(links:string[])=>'<html><title>Ver todos los trabajos de Manpower en España | Manpower</title><h1>Encuentra todos los empleos de Manpower</h1><p>Consulta la lista completa de empleos de Manpower en España.</p>'+links.join('')+'</html>';
const full=()=>page(Array.from({length:300},(_,i)=>link(i+10001)));

test('valida el listado español y sus enlaces oficiales',()=>{
 const rows=parseManpowerListing(full());
 assert.equal(rows.length,300);
 assert.equal(rows[0]?.id,'10001');
 assert.equal(rows[0]?.url,url(10001));
 assert.throws(()=>parseManpowerListing(page(Array.from({length:299},(_,i)=>link(i+10001)))),/incomplet/i);
 assert.throws(()=>parseManpowerListing(full().replace(url(10001),'https://example.com/es/empleos/industria/oferta-1/1')),/URL|enlace/i);
 assert.throws(()=>parseManpowerListing(full().replace(link(10002),link(10001))),/duplicad/i);
});

test('una petición produce fichas factuales sin ubicación inventada',async()=>{
 let requests=0;
 const fetchImpl=(async()=>{requests++;return new Response(full(),{status:200,headers:{'content-type':'text/html'}})}) as typeof fetch;
 const offers=await fetchManpowerOffers('2026-11-30T12:00:00Z',fetchImpl);
 assert.equal(requests,1);
 assert.equal(offers.length,300);
 assert.ok(offers.every(offer=>offer.location===null&&offer.province==='Sin verificar'&&offer.dateKind==='observed'));
 assert.ok(offers.every(offer=>new URL(offer.sourceUrl).hostname==='www.manpower.es'));
});

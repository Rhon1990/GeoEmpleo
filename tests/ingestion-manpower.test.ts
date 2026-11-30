import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fetchManpowerOffers,parseManpowerListing} from '../packages/ingestion/src/connectors/manpower.ts';

const url=(id:number)=>'https://www.manpower.es/es/empleos/industria/oferta-'+id+'/'+id;
const link=(id:number)=>'<a class="seo-job-link" href="'+url(id)+'">Puesto '+id+'</a>';
const page=(links:string[])=>'<html><title>Ver todos los trabajos de Manpower en España | Manpower</title><h1>Encuentra todos los empleos de Manpower</h1><p>Consulta la lista completa de empleos de Manpower en España.</p>'+links.join('')+'</html>';
const full=()=>page(Array.from({length:300},(_,i)=>link(i+10001)));
const searchUrl='https://www.manpower.es/api/services/Jobs/searchjobs';
const searchOffer=(id:number,jobLocation='Calahorra')=>({jobID:String(id),jobURL:url(id),jobTitle:`Puesto ${id}`,jobLocation,publishfromDate:'2026-11-27T17:39:14Z',lattitude:'42.3073551',longitude:'-1.9673133',publicDescription:'No copiar esta descripción'});
const searchResults=()=>({jobsItems:Array.from({length:300},(_,i)=>searchOffer(i+10001)),totalNumberOfPosition:0});

test('valida el listado español y sus enlaces oficiales',()=>{
 const rows=parseManpowerListing(full());
 assert.equal(rows.length,300);
 assert.equal(rows[0]?.id,'10001');
 assert.equal(rows[0]?.url,url(10001));
 assert.throws(()=>parseManpowerListing(page(Array.from({length:299},(_,i)=>link(i+10001)))),/incomplet/i);
 assert.throws(()=>parseManpowerListing(full().replace(url(10001),'https://example.com/es/empleos/industria/oferta-1/1')),/URL|enlace/i);
 assert.throws(()=>parseManpowerListing(full().replace(link(10002),link(10001))),/duplicad/i);
});

test('lee las localidades del buscador oficial en una consulta masiva',async()=>{
 let listingRequests=0;
 let searchRequests=0;
 const fetchImpl=(async(input,init)=>{
  if(String(input)===searchUrl){
   searchRequests++;
   assert.equal(init?.method,'POST');
   const body=JSON.parse(String(init?.body));
   assert.equal(body.filter.limit,1000);
   assert.equal(body.filter.offset,0);
   return new Response(JSON.stringify(searchResults()),{status:200,headers:{'content-type':'application/json'}});
  }
  listingRequests++;
  return new Response(full(),{status:200,headers:{'content-type':'text/html'}});
 }) as typeof fetch;
 const resolved={city:'Calahorra',province:'La Rioja',region:'La Rioja',location:{point:[-1.97,42.31] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.org',sourceUpdatedAt:null,note:'Ubicación municipal aproximada'}};
 const offers=await fetchManpowerOffers('2026-11-30T12:00:00Z',fetchImpl,()=>resolved);
 assert.equal(listingRequests,1);
 assert.equal(searchRequests,1);
 assert.equal(offers.length,300);
 assert.equal(offers[0]?.city,'Calahorra');
 assert.equal(offers[0]?.province,'La Rioja');
 assert.deepEqual(offers[0]?.location?.point,[-1.97,42.31]);
 assert.equal(offers[0]?.publishedAt,'2026-11-27');
 assert.equal(offers[0]?.dateKind,undefined);
 assert.ok(offers.every(offer=>offer.paragraphs.every(paragraph=>!paragraph.includes('No copiar esta descripción'))));
 assert.ok(offers.every(offer=>new URL(offer.sourceUrl).hostname==='www.manpower.es'));
});

test('conserva la localidad visible aunque no se pueda resolver un punto municipal',async()=>{
 const rows=Array.from({length:300},(_,i)=>searchOffer(i+10001,i===0?'cordoba':''));
 const fetchImpl=(async input=>String(input)===searchUrl
  ?new Response(JSON.stringify({jobsItems:rows}),{status:200,headers:{'content-type':'application/json'}})
  :new Response(full(),{status:200,headers:{'content-type':'text/html'}})) as typeof fetch;
 const offers=await fetchManpowerOffers('2026-11-30T12:00:00Z',fetchImpl,()=>null);
 assert.equal(offers[0]?.city,'cordoba');
 assert.equal(offers[0]?.location,null);
 assert.equal(offers[1]?.city,'España');
 assert.equal(offers[1]?.location,null);
});

test('rechaza respuestas masivas incompletas o enlaces de empleo ajenos a Manpower',async()=>{
 const short=(async input=>String(input)===searchUrl
  ?new Response(JSON.stringify({jobsItems:Array.from({length:269},(_,i)=>searchOffer(i+10001))}),{status:200,headers:{'content-type':'application/json'}})
  :new Response(full(),{status:200,headers:{'content-type':'text/html'}})) as typeof fetch;
 await assert.rejects(fetchManpowerOffers('2026-11-30T12:00:00Z',short),/incomplet/i);
 const invalid=searchResults();
 invalid.jobsItems[0]!.jobURL='https://example.com/job/10001';
 const unsafe=(async input=>String(input)===searchUrl
  ?new Response(JSON.stringify(invalid),{status:200,headers:{'content-type':'application/json'}})
  :new Response(full(),{status:200,headers:{'content-type':'text/html'}})) as typeof fetch;
 await assert.rejects(fetchManpowerOffers('2026-11-30T12:00:00Z',unsafe),/URL|enlace/i);
});

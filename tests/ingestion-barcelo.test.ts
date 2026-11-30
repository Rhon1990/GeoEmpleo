import {test} from 'node:test';
import assert from 'node:assert/strict';
import {barceloBoard,fetchWorkdayOffers,parseWorkdayListing,workdaySpainId} from '../packages/ingestion/src/connectors/workday-official.ts';

const checkedAt='2026-11-30T12:00:00Z';
const resolved={city:'Madrid',province:'Madrid',region:'Comunidad de Madrid',location:{point:[-3.7,40.4] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.org',sourceUpdatedAt:null,note:'Aproximada'}};
const resolveCity=(city:string)=>city==='Madrid'?resolved:null;
const row=(index:number,city='Madrid')=>({title:`Puesto ${index}`,externalPath:`/job/${city}/Puesto-${index}_JR${10000+index}`,bulletFields:[`JR${10000+index}`],locationsText:city,postedOn:'Posted Today'});
const facet=(count:number)=>[{facetParameter:'locationMainGroup',values:[{facetParameter:'locationCountry',values:[{id:workdaySpainId,descriptor:'Spain',count},{id:'portugal',descriptor:'Portugal',count:2}]}]}];
const json=(data:unknown)=>new Response(JSON.stringify(data),{headers:{'content-type':'application/json'}});

test('Barceló admite identificadores JR y rutas seguras de uno o dos segmentos',()=>{
 const base=row(1);
 assert.equal(parseWorkdayListing({total:1,jobPostings:[base]}).offers[0]?.id,'JR10001');
 assert.equal(parseWorkdayListing({total:1,jobPostings:[{...base,bulletFields:['JR282'],externalPath:'/job/Occidental-Mar-Menor/Cocinero_JR282'}]}).offers[0]?.id,'JR282');
 assert.equal(parseWorkdayListing({total:1,jobPostings:[{...base,externalPath:'/job/Puesto-1_JR10001'}]}).offers[0]?.path,'/job/Puesto-1_JR10001');
 for(const path of ['/job/Madrid/Puesto-1_JR10002','/job/../Puesto-1_JR10001','/job/%2F/Puesto-1_JR10001','https://evil.example/job/Puesto-1_JR10001']) {
  assert.throws(()=>parseWorkdayListing({total:1,jobPostings:[{...base,externalPath:path}]}),/Ruta/);
 }
});

test('Barceló recupera el JR de una ruta oficial cuando falta bulletFields',()=>{
 const base=row(1);
 assert.equal(parseWorkdayListing({total:1,jobPostings:[{...base,bulletFields:undefined}]}).offers[0]?.id,'JR10001');
 assert.throws(()=>parseWorkdayListing({total:1,jobPostings:[{...base,bulletFields:undefined,externalPath:'/job/Madrid/Puesto-1_Req10001'}]}),/inválida/);
 assert.throws(()=>parseWorkdayListing({total:1,jobPostings:[{...base,bulletFields:['JR10002']}]}),/Ruta/);
});

test('Barceló pagina todo el filtro España, comprueba la faceta anidada y publica solo datos factuales',async()=>{
 const requests:number[]=[];
 const jobs=await fetchWorkdayOffers(barceloBoard,checkedAt,resolveCity,async(url,init)=>{
  assert.equal(String(url),'https://barcelo.wd3.myworkdayjobs.com/wday/cxs/barcelo/Barcelo_Careers/jobs');
  const body=JSON.parse(String(init?.body));
  assert.deepEqual(body.appliedFacets,{locationCountry:[workdaySpainId]});
  requests.push(body.offset);
  return json({total:21,facets:facet(21),jobPostings:body.offset===0?Array.from({length:20},(_,index)=>row(index)): [row(20)]});
 });
 assert.deepEqual(requests,[0,20]);
 assert.equal(jobs.length,21);
 assert.equal(new Set(jobs.map(job=>job.id)).size,21);
 assert.equal(jobs[0]?.sourceUrl,'https://barcelo.wd3.myworkdayjobs.com/Barcelo_Careers/job/Madrid/Puesto-0_JR10000');
 assert.equal(jobs[0]?.dateKind,'observed');
 assert.equal(jobs[0]?.publishedAt,'2026-11-30');
 assert.ok(jobs[0]?.paragraphs.every(paragraph=>!paragraph.includes('Posted Today')));
});

test('Barceló no sitúa una ubicación de hotel o provincia aunque el resolvedor acepte el texto',async()=>{
 let resolveCalls=0;
 const jobs=await fetchWorkdayOffers(barceloBoard,checkedAt,()=>{resolveCalls++;return resolved;},async()=>json({total:3,facets:facet(3),jobPostings:[
  {...row(1),locationsText:'Barceló Imagine, Madrid, España'},
  {...row(2),locationsText:'Madrid / Barcelona'},
  {...row(3),locationsText:'Occidental Mar Menor'},
 ]}));
 assert.equal(resolveCalls,0);
 assert.ok(jobs.every(job=>job.location===null));
 assert.equal(jobs[0]?.city,'Barceló Imagine, Madrid, España');
});

test('Barceló rechaza faceta española ausente o incoherente, páginas incompletas y duplicados',async()=>{
 const base={total:1,facets:facet(1),jobPostings:[row(1)]};
 for(const data of [
  {...base,facets:[]},
  {...base,facets:facet(2)},
  {...base,total:2},
 ]) await assert.rejects(fetchWorkdayOffers(barceloBoard,checkedAt,resolveCity,async()=>json(data)));
 await assert.rejects(fetchWorkdayOffers(barceloBoard,checkedAt,resolveCity,async(_url,init)=>{
  const offset=JSON.parse(String(init?.body)).offset;
  return json({total:21,facets:facet(21),jobPostings:offset? [row(0)] : Array.from({length:20},(_,index)=>row(index))});
 }),/duplicad/);
});

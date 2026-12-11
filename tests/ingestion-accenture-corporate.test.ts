import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fetchAccentureCorporateOffers} from '../packages/ingestion/src/connectors/accenture.ts';

const checkedAt='2026-12-11T12:00:00.000Z';
const row=(id:string,location=['Madrid'])=>({guid:`${id}_es`,requisitionId:id,title:`Puesto ${id}`,country:'España',
  jobDetailUrl:`https://www.accenture.com/{0}/careers/jobdetails?id=${id}_es&title=Puesto`,
  jobDescription:'<p>Oferta concreta.</p>',location,remoteType:'',updateDate:'2026-12-10T12:00:00Z'});
const response=(rows:unknown[],total:number)=>new Response(JSON.stringify({data:rows,totalHits:{total}}),{headers:{'content-type':'application/json'}});
const resolveCity=(city:string)=>city==='Madrid'?{province:'Madrid',region:'Comunidad de Madrid',location:{lat:40.42,lng:-3.7}}:null;

test('Accenture captura todas las páginas oficiales y solo sitúa municipios únicos',async()=>{
  const seen:number[]=[];
  const client=async(input:RequestInfo|URL,init?:RequestInit)=>{
    assert.equal(String(input),'https://www.accenture.com/api/accenture/elastic/findjobs');
    const form=init?.body as FormData;
    assert.equal(form.get('jobCountry'),'España');
    assert.equal(form.get('totalHits'),'true');
    const start=Number(form.get('startIndex'));seen.push(start);
    return response(start===0?Array.from({length:100},(_,i)=>row(String(10000+i))):[row('10100',['Madrid','Barcelona'])],101);
  };
  const jobs=await fetchAccentureCorporateOffers(checkedAt,resolveCity as never,client as typeof fetch);
  assert.deepEqual(seen,[0,100]);assert.equal(jobs.length,101);
  assert.equal(jobs[0]?.id,'ACCENTURE-10000');
  assert.equal(jobs[0]?.sourceUrl,'https://www.accenture.com/es-es/careers/jobdetails?id=10000_es&title=Puesto');
  assert.equal(jobs[0]?.dateKind,'observed');
  assert.equal(jobs[100]?.location,null);
});

test('Accenture rechaza páginas incompletas, IDs repetidos y enlaces ajenos',async()=>{
  const run=(rows:unknown[],total:number)=>fetchAccentureCorporateOffers(checkedAt,resolveCity as never,
    (async()=>response(rows,total)) as typeof fetch);
  await assert.rejects(run([row('10000')],2),/incompleta/);
  await assert.rejects(run([row('10000'),row('10000')],2),/repetido/);
  await assert.rejects(run([{...row('10000'),jobDetailUrl:'https://example.org/careers/jobdetails?id=10000_es'}],1),/URL Accenture/);
  await assert.rejects(run([{...row('10000'),country:'Portugal'}],1),/país Accenture/);
});

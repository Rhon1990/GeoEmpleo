import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fetchAccentureCorporateOffers} from '../packages/ingestion/src/connectors/accenture.ts';

const checkedAt='2026-12-11T12:00:00.000Z';
const row=(id:string,location=['Madrid'])=>({guid:`${id}_es`,requisitionId:id,title:`Puesto ${id}`,country:'España',
  jobDetailUrl:`https://www.accenture.com/{0}/careers/jobdetails?id=${id}_es&title=Puesto`,
  jobDescription:'<p>Oferta concreta.</p>',location,remoteType:'',updateDate:'2026-12-10T12:00:00Z'});
const response=(rows:unknown[],total:number)=>new Response(JSON.stringify({data:rows,totalHits:{total}}),{headers:{'content-type':'application/json'}});
const resolveCity=(city:string)=>city==='Madrid'?{city:'Madrid',province:'Madrid',region:'Comunidad de Madrid',location:{point:[-3.7,40.42] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.org/madrid',sourceUpdatedAt:null,note:'municipal'}}:null;

test('Accenture captura todas las páginas oficiales y sitúa cada municipio español verificable',async()=>{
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
  assert.deepEqual(jobs[100]?.location?.point,[-3.7,40.42]);
});

test('Accenture rechaza páginas incompletas, IDs repetidos y enlaces ajenos',async()=>{
  const run=(rows:unknown[],total:number)=>fetchAccentureCorporateOffers(checkedAt,resolveCity as never,
    (async()=>response(rows,total)) as typeof fetch);
  await assert.rejects(run([row('10000')],2),/incompleta/);
  await assert.rejects(run([row('10000'),row('10000')],2),/repetido/);
  await assert.rejects(run([{...row('10000'),jobDetailUrl:'https://example.org/careers/jobdetails?id=10000_es'}],1),/URL Accenture/);
  await assert.rejects(run([{...row('10000'),country:'Portugal'}],1),/país Accenture/);
});

test('Accenture conserva la modalidad remota y el punto municipal de la ciudad publicada',async()=>{
  const jobs=await fetchAccentureCorporateOffers(checkedAt,resolveCity as never,
    (async()=>response([{...row('10000'),remoteType:'Remote'}],1)) as typeof fetch);
  assert.equal(jobs[0]?.regime,'Remoto');
  assert.equal(jobs[0]?.city,'Madrid');
  assert.deepEqual(jobs[0]?.location?.point,[-3.7,40.42]);
});

test('Accenture separa las provincias declaradas dentro de la oferta sin inventar municipios',async()=>{
  const posting={...row('14315454',['Alicante','Murcia']),remoteType:'Remote',
    jobDescription:'<p>Buscamos profesionales que estén localizados en una de estas provincias: Alicante, Castellón o Murcia.</p>'};
  const jobs=await fetchAccentureCorporateOffers(checkedAt,resolveCity as never,
    (async()=>response([posting],1)) as typeof fetch);
  assert.deepEqual(jobs.map(job=>job.city),['Provincia de Alicante','Provincia de Castellón','Provincia de Murcia']);
  assert.deepEqual(jobs.map(job=>job.province),['Alicante','Castellón','Murcia']);
  assert.ok(jobs.every(job=>job.regime==='Remoto'&&job.location?.precision==='region'&&job.sourceUrl===jobs[0]?.sourceUrl));
  assert.deepEqual(jobs.map(job=>job.location?.point),[
    [-0.748411,38.365645],[-0.061776,40.251664],[-1.672115,38.064424],
  ]);
});

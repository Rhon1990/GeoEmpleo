import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bizneoBoards,fetchBizneoOffers} from '../packages/ingestion/src/connectors/bizneo.ts';

const checkedAt='2026-12-12T09:00:00.000Z';
const card='<a class="job-card" href="/jobs/oferta-uno"><div class="title">Oferta uno</div><div class="details"><span>Madrid</span></div></a>';
const html=(sourceId:string)=>`<div id="jobs-header">Tenemos <span>1 ofertas</span> para ti</div><div id="job-board">${card}</div>${sourceId==='bizneo-grupo-an'?'<ul class="pagination"><a class="active">1</a></ul>':''}`;

for(const sourceId of ['bizneo-faster','bizneo-grupo-an']){
  test(`${sourceId} recupera un 429 transitorio y valida la oferta`,async()=>{
    const board=bizneoBoards.find(item=>item.sourceId===sourceId)!;
    let attempts=0;
    const client=(async(input:string|URL|Request)=>{
      attempts++;
      if(attempts===1)return new Response('limitado',{status:429,headers:{'retry-after':'0'}});
      const path=new URL(String(input)).pathname;
      return new Response(path==='/jobs'?html(sourceId):'<h1>Oferta uno</h1><div class="general-content"><p>Trabajo real.</p></div>',{headers:{'content-type':'text/html'}});
    }) as typeof fetch;
    const jobs=await fetchBizneoOffers(board,checkedAt,()=>null,client);
    assert.equal(jobs.length,1);
    assert.equal(attempts,3);
  });
}

test('el 429 de los demás tablones Bizneo conserva su comportamiento',async()=>{
  const board=bizneoBoards.find(item=>item.sourceId==='bizneo-plenergy')!;
  let attempts=0;
  const client=(async()=>{attempts++;return new Response('limitado',{status:429});}) as typeof fetch;
  await assert.rejects(()=>fetchBizneoOffers(board,checkedAt,()=>null,client),/HTTP 429/);
  assert.equal(attempts,1);
});

test('Faster limita a un reintento el 429 persistente y no publica una captura parcial',async()=>{
  const board=bizneoBoards.find(item=>item.sourceId==='bizneo-faster')!;
  let attempts=0;
  const client=(async()=>{attempts++;return new Response('limitado',{status:429,headers:{'retry-after':'0'}});}) as typeof fetch;
  await assert.rejects(()=>fetchBizneoOffers(board,checkedAt,()=>null,client),/HTTP 429/);
  assert.equal(attempts,2);
});

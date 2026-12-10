import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {prepareDailyRefresh} from '../tools/prepare-daily-refresh.mjs';
const now=Date.parse('2026-10-27T07:00:00Z');
const previous={checkedAt:'2026-10-26T15:58:30.000Z',calls:[{id:'published-offer',paragraphs:['Descripción original']}]};
const today={...previous,checkedAt:'2026-10-27T05:00:00.000Z'};
const statusPathFor=(catalogPath:string)=>join(dirname(catalogPath),'ingestion-status.json');
const publishedFetch=(catalog:typeof previous,statusResponse:Response)=>async(url:URL|RequestInfo)=>{
  const parsed=new URL(url instanceof Request?url.url:String(url));
  if(parsed.pathname.endsWith('/calls-full.json'))return new Response(JSON.stringify(catalog));
  if(parsed.pathname.endsWith('/ingestion-status.json'))return statusResponse;
  throw new Error(`Unexpected request: ${parsed.pathname}`);
};
async function setup(){
  const file=join(await mkdtemp(join(tmpdir(),'geoempleo-refresh-')),'calls.json');
  await writeFile(file,JSON.stringify({checkedAt:'2026-10-20T00:00:00Z',calls:[{id:'stale-git-copy'}]}));
  return file;
}
test('uses the published baseline rather than an outdated Git copy',async()=>{
  const catalogPath=await setup();
  const urls:string[]=[];
  const result=await prepareDailyRefresh({catalogPath,now,fetchImpl:async url=>{urls.push(String(url));return publishedFetch(previous,new Response('',{status:404}))(url);}});
  assert.equal(result.required,true);
  assert.match(urls[0],/\/data\/calls-full\.json\?/);
  assert.deepEqual(JSON.parse(await readFile(catalogPath,'utf8')),previous);
});
test('falls back to the legacy full catalog only when the new archive is absent',async()=>{
  const catalogPath=await setup();
  const urls:string[]=[];
  await prepareDailyRefresh({catalogPath,now,fetchImpl:async url=>{
    urls.push(String(url));
    return new Response(urls.length===1?'':JSON.stringify(previous),{status:urls.length===1?404:200});
  }});
  assert.match(urls[0],/\/data\/calls-full\.json\?/);
  assert.match(urls[1],/\/data\/calls\.json\?/);
  assert.equal(urls.length,2);
  assert.deepEqual(JSON.parse(await readFile(catalogPath,'utf8')),previous);
});
test('never uses the reduced search index as an ingestion baseline',async()=>{
  const catalogPath=await setup();
  await assert.rejects(prepareDailyRefresh({catalogPath,now,fetchImpl:async url=>
    new Response(String(url).includes('calls-full.json')?'':JSON.stringify({checkedAt:previous.checkedAt,detailShardSize:100,calls:[{id:'published-offer'}]}),{status:String(url).includes('calls-full.json')?404:200})
  }),/completo/);
});
test('backup skips a catalog already updated today in Madrid',async()=>{
  const catalogPath=await setup();
  const today={...previous,checkedAt:'2026-10-26T23:10:00.000Z'};
  assert.equal((await prepareDailyRefresh({catalogPath,now,fetchImpl:publishedFetch(today,new Response(JSON.stringify({checkedAt:today.checkedAt,pendingSourceIds:[]})))})).required,false);
});
test('manual Actions dispatch explicitly retries today',async()=>{
  const catalogPath=await setup();
  const today={...previous,checkedAt:'2026-10-27T05:00:00.000Z'};
  assert.equal((await prepareDailyRefresh({catalogPath,now,force:true,fetchImpl:publishedFetch(today,new Response('',{status:404}))})).required,true);
});
test('same-day partial state selects only pending sources and copies both files',async()=>{
  const catalogPath=await setup();
  const statusPath=statusPathFor(catalogPath);
  const status={checkedAt:today.checkedAt,pendingSourceIds:['sef-murcia','lanbide-euskadi']};
  const urls:string[]=[];
  const fetchImpl=async(url:URL|RequestInfo)=>{
    urls.push(String(url));
    return publishedFetch(today,new Response(JSON.stringify(status)))(url);
  };
  const result=await prepareDailyRefresh({catalogPath,statusPath,now,fetchImpl});
  assert.deepEqual({required:result.required,sourceIds:result.sourceIds},{required:true,sourceIds:status.pendingSourceIds});
  assert.equal(new URL(urls[0]!).origin,new URL(urls[1]!).origin);
  assert.deepEqual(JSON.parse(await readFile(catalogPath,'utf8')),today);
  assert.deepEqual(JSON.parse(await readFile(statusPath,'utf8')),status);
});
test('same-day complete state skips the backup capture',async()=>{
  const catalogPath=await setup();
  const statusPath=statusPathFor(catalogPath);
  const before=await readFile(catalogPath,'utf8');
  const status={checkedAt:today.checkedAt,pendingSourceIds:[]};
  const result=await prepareDailyRefresh({catalogPath,statusPath,now,fetchImpl:publishedFetch(today,new Response(JSON.stringify(status)))});
  assert.deepEqual({required:result.required,sourceIds:result.sourceIds},{required:false,sourceIds:null});
  assert.equal(await readFile(catalogPath,'utf8'),before);
});
test('same-day catalogue without published state requires a full capture',async()=>{
  const catalogPath=await setup();
  const statusPath=statusPathFor(catalogPath);
  await writeFile(statusPath,'{"checkedAt":"stale"}');
  const result=await prepareDailyRefresh({catalogPath,now,fetchImpl:publishedFetch(today,new Response('',{status:404}))});
  assert.deepEqual({required:result.required,sourceIds:result.sourceIds},{required:true,sourceIds:null});
  await assert.rejects(readFile(statusPath,'utf8'),{code:'ENOENT'});
});
test('a new Madrid day requires a full capture',async()=>{
  const catalogPath=await setup();
  const result=await prepareDailyRefresh({catalogPath,now,fetchImpl:publishedFetch(previous,new Response('',{status:503}))});
  assert.deepEqual({required:result.required,sourceIds:result.sourceIds},{required:true,sourceIds:null});
});
for(const [name,statusResponse] of [
  ['mismatched state',()=>new Response(JSON.stringify({checkedAt:today.checkedAt,pendingSourceIds:['sef-murcia']}))],
  ['HTTP 503',()=>new Response('',{status:503})],
] as const) test(`new-day full capture does not fetch ${name}`,async()=>{
  const catalogPath=await setup();
  const statusPath=statusPathFor(catalogPath);
  await writeFile(statusPath,'{"checkedAt":"stale"}');
  const requested:string[]=[];
  const result=await prepareDailyRefresh({catalogPath,statusPath,now,fetchImpl:async url=>{
    requested.push(String(url));
    return publishedFetch(previous,statusResponse())(url);
  }});
  assert.deepEqual({required:result.required,sourceIds:result.sourceIds},{required:true,sourceIds:null});
  assert.equal(requested.length,1);
  assert.deepEqual(JSON.parse(await readFile(catalogPath,'utf8')),previous);
  await assert.rejects(readFile(statusPath,'utf8'),{code:'ENOENT'});
});
test('manual force does not fetch remote state and clears stale local state',async()=>{
  const catalogPath=await setup();
  const statusPath=statusPathFor(catalogPath);
  await writeFile(statusPath,'{"checkedAt":"stale"}');
  const requested:string[]=[];
  const result=await prepareDailyRefresh({catalogPath,statusPath,now,force:true,fetchImpl:async url=>{
    requested.push(String(url));
    return publishedFetch(today,new Response('',{status:503}))(url);
  }});
  assert.deepEqual({required:result.required,sourceIds:result.sourceIds},{required:true,sourceIds:null});
  assert.equal(requested.length,1);
  await assert.rejects(readFile(statusPath,'utf8'),{code:'ENOENT'});
});
test('preserveState fetches and copies valid state on a new Madrid day',async()=>{
  const catalogPath=await setup();
  const statusPath=statusPathFor(catalogPath);
  const status={checkedAt:previous.checkedAt,pendingSourceIds:['sef-murcia']};
  const result=await prepareDailyRefresh({catalogPath,statusPath,now,preserveState:true,fetchImpl:publishedFetch(previous,new Response(JSON.stringify(status)))});
  assert.deepEqual({required:result.required,sourceIds:result.sourceIds},{required:true,sourceIds:null});
  assert.deepEqual(JSON.parse(await readFile(statusPath,'utf8')),status);
});
test('preserveState copies a same-day complete state for an interface-only deployment',async()=>{
  const catalogPath=await setup();
  const statusPath=statusPathFor(catalogPath);
  const status={checkedAt:today.checkedAt,pendingSourceIds:[]};
  const result=await prepareDailyRefresh({catalogPath,statusPath,now,preserveState:true,fetchImpl:publishedFetch(today,new Response(JSON.stringify(status)))});
  assert.equal(result.required,true);
  assert.deepEqual(JSON.parse(await readFile(statusPath,'utf8')),status);
});
for(const [name,statusResponse] of [
  ['mismatched state',()=>new Response(JSON.stringify({checkedAt:today.checkedAt,pendingSourceIds:['sef-murcia']}))],
  ['HTTP 503',()=>new Response('',{status:503})],
] as const) test(`preserveState aborts on new-day ${name} without local changes`,async()=>{
  const catalogPath=await setup();
  const statusPath=statusPathFor(catalogPath);
  await writeFile(statusPath,'{"checkedAt":"old"}');
  const beforeCatalog=await readFile(catalogPath,'utf8');
  const beforeStatus=await readFile(statusPath,'utf8');
  await assert.rejects(prepareDailyRefresh({catalogPath,statusPath,now,preserveState:true,fetchImpl:publishedFetch(previous,statusResponse())}));
  assert.equal(await readFile(catalogPath,'utf8'),beforeCatalog);
  assert.equal(await readFile(statusPath,'utf8'),beforeStatus);
});
test('mismatched published state aborts without changing either local file',async()=>{
  const catalogPath=await setup();
  const statusPath=statusPathFor(catalogPath);
  await writeFile(statusPath,'{"checkedAt":"old"}');
  const beforeCatalog=await readFile(catalogPath,'utf8');
  const beforeStatus=await readFile(statusPath,'utf8');
  const status={checkedAt:previous.checkedAt,pendingSourceIds:['sef-murcia']};
  await assert.rejects(prepareDailyRefresh({catalogPath,statusPath,now,fetchImpl:publishedFetch(today,new Response(JSON.stringify(status)))}));
  assert.equal(await readFile(catalogPath,'utf8'),beforeCatalog);
  assert.equal(await readFile(statusPath,'utf8'),beforeStatus);
});
test('UI force preserves published state but selects a full capture',async()=>{
  const catalogPath=await setup();
  const statusPath=statusPathFor(catalogPath);
  const status={checkedAt:today.checkedAt,pendingSourceIds:['sef-murcia']};
  const result=await prepareDailyRefresh({catalogPath,statusPath,now,force:true,preserveState:true,fetchImpl:publishedFetch(today,new Response(JSON.stringify(status)))});
  assert.deepEqual({required:result.required,sourceIds:result.sourceIds},{required:true,sourceIds:null});
  assert.deepEqual(JSON.parse(await readFile(statusPath,'utf8')),status);
});
for(const [name,statusResponse] of [
  ['HTTP error',new Response('',{status:503})],
  ['malformed JSON',new Response('{invalid')],
] as const) test(`preserves both local files on published state ${name}`,async()=>{
  const catalogPath=await setup();
  const statusPath=statusPathFor(catalogPath);
  await writeFile(statusPath,'{"checkedAt":"old"}');
  const beforeCatalog=await readFile(catalogPath,'utf8');
  const beforeStatus=await readFile(statusPath,'utf8');
  await assert.rejects(prepareDailyRefresh({catalogPath,statusPath,now,fetchImpl:publishedFetch(today,statusResponse)}));
  assert.equal(await readFile(catalogPath,'utf8'),beforeCatalog);
  assert.equal(await readFile(statusPath,'utf8'),beforeStatus);
});
for(const [name,response] of [
  ['HTTP error',()=>new Response('',{status:503})],
  ['duplicate IDs',()=>new Response(JSON.stringify({...previous,calls:[{id:'dup'},{id:'dup'}]}))],
  ['invalid date',()=>new Response(JSON.stringify({...previous,checkedAt:'invalid'}))],
  ['future date',()=>new Response(JSON.stringify({...previous,checkedAt:'2026-12-01T00:00:00Z'}))],
  ['empty catalog',()=>new Response(JSON.stringify({...previous,calls:[]}))],
] as const) test(`preserves baseline on ${name}`,async()=>{
  const catalogPath=await setup();
  const before=await readFile(catalogPath,'utf8');
  await assert.rejects(prepareDailyRefresh({catalogPath,now,fetchImpl:async()=>response()}));
  assert.equal(await readFile(catalogPath,'utf8'),before);
});

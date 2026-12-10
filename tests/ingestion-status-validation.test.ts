import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {validateLocalIngestionStatus,verifyPublishedIngestionStatus} from '../tools/validate-ingestion-status.mjs';

const checkedAt='2026-12-10T01:37:00.000Z';
const catalog={checkedAt,calls:[{id:'offer-1'}]};
const report={checkedAt,status:'partial',sources:[
  {sourceId:'sef-murcia',status:'failed'},
  {sourceId:'ecyl-castilla-leon',status:'success'},
]};
const status={checkedAt,pendingSourceIds:['sef-murcia']};

test('local state must match catalog and failed report sources',()=>{
  assert.deepEqual(validateLocalIngestionStatus(catalog,status,report),status);
  assert.throws(()=>validateLocalIngestionStatus(catalog,{...status,checkedAt:'2026-12-09T01:37:00.000Z'},report),/fecha|checkedAt/i);
  assert.throws(()=>validateLocalIngestionStatus(catalog,{...status,pendingSourceIds:[]},report),/pendientes|fuentes/i);
  assert.throws(()=>validateLocalIngestionStatus(catalog,{...status,pendingSourceIds:['sef-murcia','sef-murcia']},report),/pendientes|fuentes/i);
  assert.throws(()=>validateLocalIngestionStatus(catalog,status,{...report,checkedAt:'2026-12-09T01:37:00.000Z'}),/fecha|checkedAt/i);
});

test('local state rejects contradictory reports and allows missing state only for legacy UI deploy',()=>{
  assert.throws(()=>validateLocalIngestionStatus(catalog,null,report),/falta|ausente/i);
  assert.equal(validateLocalIngestionStatus(catalog,null,undefined,{allowMissing:true}),null);
  assert.throws(()=>validateLocalIngestionStatus(catalog,null,report,{allowMissing:true}),/falta|ausente/i);
  assert.throws(()=>validateLocalIngestionStatus(catalog,status,{...report,status:'success'}),/informe|fuentes|pendientes/i);
  assert.throws(()=>validateLocalIngestionStatus(catalog,status,{...report,sources:[...report.sources,report.sources[0]]}),/duplicada|fuentes/i);
});

test('HTTPS state must equal local state and be fetched without cache',async()=>{
  let seenRequest:RequestInit|undefined;
  const fetchImpl=(async (_url:string|URL|Request,request?:RequestInit)=>{
    seenRequest=request;
    return new Response(JSON.stringify(status),{headers:{'content-type':'application/json'}});
  }) as typeof fetch;
  await verifyPublishedIngestionStatus(status,'https://geoempleo360.com/data/ingestion-status.json?attempt=1',fetchImpl);
  assert.equal((seenRequest?.headers as Record<string,string>)['cache-control'],'no-cache');
  assert.ok(seenRequest?.signal);
  await assert.rejects(verifyPublishedIngestionStatus(status,'https://geoempleo360.com/data/ingestion-status.json',
    (async()=>new Response(JSON.stringify({...status,pendingSourceIds:[]}),{headers:{'content-type':'application/json'}})) as typeof fetch),/coincide/i);
  await assert.rejects(verifyPublishedIngestionStatus(status,'http://geoempleo360.com/data/ingestion-status.json',fetchImpl),/HTTPS/i);
});

test('legacy UI deploy requires remote 404 when local state is absent',async()=>{
  await verifyPublishedIngestionStatus(null,'https://geoempleo360.com/data/ingestion-status.json',
    (async()=>new Response('',{status:404})) as typeof fetch);
  await assert.rejects(verifyPublishedIngestionStatus(null,'https://geoempleo360.com/data/ingestion-status.json',
    (async()=>new Response(JSON.stringify(status),{headers:{'content-type':'application/json'}})) as typeof fetch),/estado|coincide/i);
  await assert.rejects(verifyPublishedIngestionStatus(status,'https://geoempleo360.com/data/ingestion-status.json',
    (async()=>new Response('',{status:404})) as typeof fetch),/estado|HTTPS/i);
});

test('CLI validates local status and report before deployment',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'geoempleo-status-validation-'));
  try {
    const catalogPath=join(dir,'calls.json'),statusPath=join(dir,'ingestion-status.json'),reportPath=join(dir,'report.json');
    await Promise.all([
      writeFile(catalogPath,JSON.stringify(catalog)),
      writeFile(statusPath,JSON.stringify(status)),
      writeFile(reportPath,JSON.stringify(report)),
    ]);
    const run=()=>spawnSync(process.execPath,['tools/validate-ingestion-status.mjs','--catalog',catalogPath,'--status',statusPath,'--report',reportPath],{encoding:'utf8'});
    assert.equal(run().status,0);
    await writeFile(statusPath,JSON.stringify({...status,pendingSourceIds:[]}));
    assert.notEqual(run().status,0);
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('CLI only allows a truly absent legacy status file',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'geoempleo-legacy-status-'));
  try {
    const catalogPath=join(dir,'calls.json'),statusPath=join(dir,'ingestion-status.json');
    await writeFile(catalogPath,JSON.stringify(catalog));
    const run=()=>spawnSync(process.execPath,['tools/validate-ingestion-status.mjs','--catalog',catalogPath,'--status',statusPath,'--allow-missing'],{encoding:'utf8'});
    assert.equal(run().status,0);
    await writeFile(statusPath,'null');
    assert.notEqual(run().status,0);
  } finally {await rm(dir,{recursive:true,force:true});}
});

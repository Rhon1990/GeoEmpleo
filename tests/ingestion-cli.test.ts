import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runCli} from '../packages/ingestion/src/cli.ts';

const baselineCheckedAt='2026-10-27T05:00:00.000Z';
async function setupState(){
 const directory=await mkdtemp(join(tmpdir(),'geoempleo-cli-'));
 const catalogPath=join(directory,'calls.json');
 const statusPath=join(directory,'ingestion-status.json');
 await writeFile(catalogPath,JSON.stringify({checkedAt:baselineCheckedAt,calls:[{id:'old'}]}));
 return {catalogPath,statusPath};
}
const quietOutput={log:(_line:string)=>{},error:(_line:string)=>{}};

test('CLI comunica fallo parcial aunque publique las fuentes disponibles',async()=>{
 const lines:string[]=[];
 const exitCode=await runCli(async()=>({status:'partial',published:2,sources:[
  {sourceId:'sef-murcia',status:'failed',received:0,mapped:0,reason:'source_fetch_or_validation_failed'},
 ]}),{log:line=>lines.push(line),error:line=>lines.push(line)});
 assert.equal(exitCode,1);
 assert.ok(lines.some(line=>line.startsWith('PARTIAL: catálogo 2')));
 assert.ok(lines.some(line=>line.includes('sef-murcia: failed')));
});

test('CLI solo termina correctamente si la captura es success',async()=>{
 const output={log:(_line:string)=>{},error:(_line:string)=>{}};
 assert.equal(await runCli(async()=>({status:'success',published:1,sources:[]}),output),0);
 assert.equal(await runCli(async()=>({status:'failed',published:1,sources:[]}),output),1);
 const errors:string[]=[];
 assert.equal(await runCli(async()=>{throw new Error('secret');},{...output,error:line=>errors.push(line)}),1);
 assert.equal(errors.length,1);
 assert.ok(!errors[0]?.includes('secret'));
});

test('CLI passes selected sources and merges their results into atomic public state',async()=>{
 const {catalogPath,statusPath}=await setupState();
 await writeFile(statusPath,JSON.stringify({checkedAt:baselineCheckedAt,pendingSourceIds:['sef-murcia','lanbide-euskadi']}));
 let selected:readonly string[]|undefined;
 const checkedAt='2026-10-27T07:00:00.000Z';
 const exitCode=await runCli(async options=>{
  selected=options.sourceIds;
  return {status:'partial',checkedAt,published:2,sources:[
   {sourceId:'sef-murcia',status:'success',received:1,mapped:1,reason:null},
   {sourceId:'lanbide-euskadi',status:'failed',received:0,mapped:0,reason:'source_fetch_or_validation_failed'},
  ]};
 },quietOutput,{catalogPath,statusPath,sourceIds:['sef-murcia','lanbide-euskadi']});
 assert.equal(exitCode,1);
 assert.deepEqual(selected,['sef-murcia','lanbide-euskadi']);
 assert.deepEqual(JSON.parse(await readFile(statusPath,'utf8')),{checkedAt,pendingSourceIds:['lanbide-euskadi']});
});

test('CLI refuses a selective run when local state differs from the baseline catalogue',async()=>{
 const {catalogPath,statusPath}=await setupState();
 const stale='{"checkedAt":"2026-10-26T05:00:00.000Z","pendingSourceIds":["sef-murcia"]}';
 await writeFile(statusPath,stale);
 let ran=false;
 const exitCode=await runCli(async()=>{
  ran=true;
  return {status:'success',checkedAt:baselineCheckedAt,published:1,sources:[]};
 },quietOutput,{catalogPath,statusPath,sourceIds:['sef-murcia']});
 assert.equal(exitCode,1);
 assert.equal(ran,false);
 assert.equal(await readFile(statusPath,'utf8'),stale);
});

test('CLI creates state after a full run using only current failures',async()=>{
 const {catalogPath,statusPath}=await setupState();
 const checkedAt='2026-10-28T05:00:00.000Z';
 const exitCode=await runCli(async options=>{
  assert.equal(options.sourceIds,undefined);
  return {status:'partial',checkedAt,published:2,sources:[
   {sourceId:'sef-murcia',status:'failed',received:0,mapped:0,reason:'source_fetch_or_validation_failed'},
   {sourceId:'lanbide-euskadi',status:'success',received:1,mapped:1,reason:null},
  ]};
 },quietOutput,{catalogPath,statusPath});
 assert.equal(exitCode,1);
 assert.deepEqual(JSON.parse(await readFile(statusPath,'utf8')),{checkedAt,pendingSourceIds:['sef-murcia']});
});

test('CLI leaves previous state untouched when every selected source fails',async()=>{
 const {catalogPath,statusPath}=await setupState();
 const previous=JSON.stringify({checkedAt:baselineCheckedAt,pendingSourceIds:['sef-murcia']});
 await writeFile(statusPath,previous);
 const exitCode=await runCli(async()=>{throw new Error('all sources failed');},quietOutput,{catalogPath,statusPath,sourceIds:['sef-murcia']});
 assert.equal(exitCode,1);
 assert.equal(await readFile(statusPath,'utf8'),previous);
});

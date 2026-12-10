import test from 'node:test';
import assert from 'node:assert/strict';
import {nextIngestionStatus,parseIngestionStatus} from '../packages/ingestion/src/retry-state.ts';

const checkedAt='2026-12-10T12:00:00.000Z';

test('parse accepts a matching status with valid source IDs',()=>{
  assert.deepEqual(parseIngestionStatus({checkedAt,pendingSourceIds:['sef-murcia']},checkedAt),{
    checkedAt,pendingSourceIds:['sef-murcia'],
  });
});

test('parse rejects missing or mismatched checkedAt',()=>{
  assert.throws(()=>parseIngestionStatus({pendingSourceIds:[]},checkedAt));
  assert.throws(()=>parseIngestionStatus({checkedAt:'2026-12-09T12:00:00.000Z',pendingSourceIds:[]},checkedAt));
  assert.throws(()=>parseIngestionStatus({checkedAt:'not-a-date',pendingSourceIds:[]},'not-a-date'));
});

test('parse rejects duplicate and malformed pending source IDs',()=>{
  assert.throws(()=>parseIngestionStatus({checkedAt,pendingSourceIds:['sef-murcia','sef-murcia']},checkedAt));
  assert.throws(()=>parseIngestionStatus({checkedAt,pendingSourceIds:['BAD_ID']},checkedAt));
});

test('parse accepts syntactically valid IDs even when the source is inactive',()=>{
  assert.deepEqual(parseIngestionStatus({checkedAt,pendingSourceIds:['adzuna-es']},checkedAt),{
    checkedAt,pendingSourceIds:['adzuna-es'],
  });
});

test('full run starts pending state from current failures',()=>{
  assert.deepEqual(nextIngestionStatus({checkedAt,status:'partial',published:1,sources:[
    {sourceId:'sef-murcia',status:'success',received:1,mapped:1,reason:null},
    {sourceId:'ecyl-castilla-leon',status:'failed',received:0,mapped:0,reason:'secret error'},
  ]},null,false),{checkedAt,pendingSourceIds:['ecyl-castilla-leon']});
});

test('selective run removes successes and keeps failures and unattempted pending IDs',()=>{
  const previous={checkedAt:'2026-12-09T12:00:00.000Z',pendingSourceIds:['sef-murcia','ecyl-castilla-leon','lanbide-euskadi']};
  assert.deepEqual(nextIngestionStatus({checkedAt,status:'partial',published:2,sources:[
    {sourceId:'sef-murcia',status:'success',received:1,mapped:1,reason:null},
    {sourceId:'ecyl-castilla-leon',status:'failed',received:0,mapped:0,reason:'secret error'},
    {sourceId:'andalucia-entidades',status:'failed',received:0,mapped:0,reason:'secret error'},
  ]},previous,true),{checkedAt,pendingSourceIds:['ecyl-castilla-leon','lanbide-euskadi','andalucia-entidades']});
});

test('selective run requires previous state',()=>{
  assert.throws(()=>nextIngestionStatus({checkedAt,status:'success',published:0,sources:[]},null,true));
});

test('failed inactive source IDs remain pending',()=>{
  assert.deepEqual(nextIngestionStatus({checkedAt,status:'partial',published:0,sources:[
    {sourceId:'adzuna-es',status:'failed',received:0,mapped:0,reason:'safe'},
  ]},null,false),{checkedAt,pendingSourceIds:['adzuna-es']});
});

test('next state rejects malformed IDs and statuses',()=>{
  const invalidId={checkedAt,status:'partial' as const,published:0,sources:[
    {sourceId:'BAD_ID',status:'failed' as const,received:0,mapped:0,reason:null},
  ]};
  const invalidStatus={checkedAt,status:'partial' as const,published:0,sources:[
    {sourceId:'sef-murcia',status:'unknown' as 'failed',received:0,mapped:0,reason:null},
  ]};
  assert.throws(()=>nextIngestionStatus(invalidId,null,false));
  assert.throws(()=>nextIngestionStatus(invalidStatus,null,false));
});

test('next state rejects duplicate source results',()=>{
  assert.throws(()=>nextIngestionStatus({checkedAt,status:'partial',published:0,sources:[
    {sourceId:'sef-murcia',status:'failed',received:0,mapped:0,reason:null},
    {sourceId:'sef-murcia',status:'success',received:1,mapped:1,reason:null},
  ]},null,false));
});

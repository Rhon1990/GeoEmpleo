import test from 'node:test';
import assert from 'node:assert/strict';
import https from 'node:https';
import {EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {fetchWorkdayTransport} from '../packages/ingestion/src/workday-transport.ts';

test('Workday transport keeps the official host, JSON request and response with an honest user agent',async()=>{
 let requestOptions:Record<string,unknown>|null=null;
 let sent='';
 const requestImpl=((_url:unknown,options:Record<string,unknown>,callback:(response:PassThrough)=>void)=>{
  requestOptions=options;
  const request=new EventEmitter() as EventEmitter&{write:(body:string)=>void;end:()=>void};
  request.write=body=>{sent+=body;};
  request.end=()=>{
   const response=new PassThrough() as PassThrough&{statusCode:number;headers:Record<string,string>};
   response.statusCode=200;response.headers={'content-type':'application/json'};
   callback(response);response.end('{"total":1}');
  };
  return request;
 }) as unknown as typeof https.request;
 const response=await fetchWorkdayTransport('https://repsol.wd3.myworkdayjobs.com/wday/cxs/repsol/Repsol/jobs',
  {method:'POST',headers:{accept:'application/json','content-type':'application/json'},body:'{"offset":0}',redirect:'error'},requestImpl);
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{total:1});
 assert.equal(sent,'{"offset":0}');
 const headers=(requestOptions as unknown as {headers:Record<string,string>}).headers;
 assert.match(headers['user-agent']??'',/^GeoEmpleo\//);
 assert.equal(headers['content-length'],String(Buffer.byteLength(sent)));
});

test('Workday transport rejects destinations outside the official CXS API',async()=>{
 for(const url of ['http://repsol.wd3.myworkdayjobs.com/wday/cxs/repsol/Repsol/jobs',
  'https://repsol.wd3.myworkdayjobs.com.evil.test/wday/cxs/repsol/Repsol/jobs',
  'https://repsol.wd3.myworkdayjobs.com/other']){
  await assert.rejects(fetchWorkdayTransport(url),/Workday/);
 }
});

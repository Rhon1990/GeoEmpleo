import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import {fetchHtml,fetchHtmlProbe,fetchStatus,parseRetryAfterMs,retryRateLimited} from '../packages/ingestion/src/http.ts';

test('Retry-After conserva el plazo completo de un proveedor',()=>{
 assert.equal(parseRetryAfterMs('600',0),600_000);
 assert.equal(parseRetryAfterMs('Thu, 01 Jan 1970 00:10:00 GMT',0),600_000);
 assert.equal(parseRetryAfterMs(null,0),60_000);
});

test('un 429 largo se aplaza y registra la etapa sin repetir la petición',async()=>{
 let requests=0;const warnings:string[]=[];const original=console.warn;
 console.warn=(...args:unknown[])=>{warnings.push(args.join(' '));};
 try {
  const result=await retryRateLimited(async()=>{requests++;return new Response('',{status:429,headers:{'retry-after':'120'}});},
   {sourceId:'workday-santander',stage:'listing',offset:20});
  assert.equal(result.status,429);
  assert.equal(requests,1);
  assert.match(warnings.join(' '),/workday-santander.*listing.*20.*120000.*defer/);
 } finally {console.warn=original;}
});

test('el segundo 429 registra el nuevo plazo antes de aplazar la fuente',async()=>{
 let requests=0;const warnings:string[]=[];const original=console.warn;
 console.warn=(...args:unknown[])=>{warnings.push(args.join(' '));};
 try {
  const result=await retryRateLimited(async()=>{
   requests++;
   return new Response('',{status:429,headers:{'retry-after':requests===1?'0':'180'}});
  },{sourceId:'workday-iberdrola',stage:'listing',offset:0});
  assert.equal(result.status,429);
  assert.equal(requests,2);
  assert.match(warnings.at(-1)??'',/180000.*defer/);
 } finally {console.warn=original;}
});

test('un desafío Cloudflare 429 sin Retry-After no consume un reintento de un minuto',async()=>{
 let requests=0;const warnings:string[]=[];const original=console.warn;
 console.warn=(...args:unknown[])=>{warnings.push(args.join(' '));};
 mock.timers.enable({apis:['setTimeout']});
 try {
  const pending=retryRateLimited(async()=>{requests++;return new Response('',{status:429,headers:{'cf-mitigated':'challenge','content-type':'text/html'}});},
   {sourceId:'workday-accenture',stage:'facets',offset:0});
  await Promise.resolve();await Promise.resolve();
  mock.timers.tick(60_000);
  const result=await pending;
  assert.equal(result.status,429);
  assert.equal(requests,1);
  assert.match(warnings.join(' '),/access_challenge source=workday-accenture stage=facets offset=0/);
 } finally {mock.timers.reset();console.warn=original;}
});

test('fetchStatus devuelve el estado y cancela el cuerpo sin descargar la página',async()=>{
 let cancelled=false;
 const body=new ReadableStream({cancel(){cancelled=true;}});
 const fetchImpl=(async()=>new Response(body,{status:404,headers:{'content-type':'text/html'}})) as typeof fetch;
 assert.equal(await fetchStatus('https://empleo.jcyl.es/oferta',{fetchImpl}),404);
 assert.equal(cancelled,true);
});

test('fetchHtmlProbe devuelve una muestra acotada para detectar errores HTML con estado 200',async()=>{
 let cancelled=false;
 const encoder=new TextEncoder();
 const body=new ReadableStream({
  start(controller){controller.enqueue(encoder.encode('<title>404 Error - Junta de Castilla y León</title>'+'.'.repeat(100)));},
  cancel(){cancelled=true;},
 });
 const fetchImpl=(async()=>new Response(body,{status:200,headers:{'content-type':'text/html;charset=utf-8'}})) as typeof fetch;
 const probe=await fetchHtmlProbe('https://empleo.jcyl.es/oferta',{fetchImpl,maxBytes:64});
 assert.equal(probe.status,200);
 assert.match(probe.prefix,/404 Error - Junta de Castilla y León/);
 assert.equal(cancelled,true);
});

test('fetchHtml rechaza UTF-8 que supera el límite de bytes y cancela el cuerpo',async()=>{
 let cancelled=false;
 const encoder=new TextEncoder();
 let reads=0;
 const body=new ReadableStream<Uint8Array>({
  pull(controller){
   if(reads++===0) controller.enqueue(encoder.encode('<p>é'));
   else if(reads===2) controller.enqueue(encoder.encode('é</p>'));
   else controller.close();
  },
  cancel(){cancelled=true;},
 },{highWaterMark:0});
 const fetchImpl=(async()=>new Response(body,{headers:{'content-type':'text/html'}})) as typeof fetch;
 await assert.rejects(()=>fetchHtml('https://empleo.jcyl.es/oferta',{fetchImpl,maxBytes:10}),/HTML demasiado grande/);
 assert.equal(cancelled,true);
});

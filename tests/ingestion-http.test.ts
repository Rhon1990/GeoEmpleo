import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchHtml,fetchHtmlProbe,fetchStatus} from '../packages/ingestion/src/http.ts';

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

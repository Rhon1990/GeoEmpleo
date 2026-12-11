import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchCurlHtml} from '../packages/ingestion/src/curl-html.ts';

const url='https://www.pwc.es/es/carrera-profesional/student-job-search/results.html?wdcountry=ESP';

test('curl transport accepts only the expected HTTPS host and bounded HTML',async()=>{
 let args:string[]=[];let maxBuffer=0;
 const html=await fetchCurlHtml(url,'www.pwc.es',2_000_000,async(input,limit)=>{
  args=input;maxBuffer=limit;
  return {stdout:'<html>ofertas</html>',stderr:'status=200 content_type=text/html; charset=UTF-8\n'};
 });
 assert.equal(html,'<html>ofertas</html>');
 assert.ok(args.includes('--max-filesize'));
 assert.equal(args.at(-1),url);
 assert.ok(maxBuffer>=2_000_000&&maxBuffer<=2_100_000);
 for(const address of ['http://www.pwc.es/jobs','https://www.pwc.es.evil.test/jobs','https://user:pass@www.pwc.es/jobs']){
  await assert.rejects(fetchCurlHtml(address,'www.pwc.es',2_000_000,async()=>{throw Error('must not run');}),/HTTPS|host|URL/);
 }
});

test('curl transport rejects HTTP errors, non HTML and oversized content',async()=>{
 const run=(stdout:string,stderr:string)=>fetchCurlHtml(url,'www.pwc.es',20,async()=>({stdout,stderr}));
 await assert.rejects(run('blocked','status=403 content_type=text/html\n'),/HTTP 403/);
 await assert.rejects(run('{}','status=200 content_type=application/json\n'),/HTML/);
 await assert.rejects(run('<html>'+'.'.repeat(30)+'</html>','status=200 content_type=text/html\n'),/grande/);
});

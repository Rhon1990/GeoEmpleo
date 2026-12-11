import https from 'node:https';

const maxBytes=8_000_000;
const userAgent='GeoEmpleo/1.0 (+https://geoempleo360.com)';

/** Use Node's standard HTTPS client for the public Workday CXS API. */
export async function fetchWorkdayTransport(
 input:Parameters<typeof fetch>[0],init?:RequestInit,requestImpl:typeof https.request=https.request,
):Promise<Response> {
 const url=input instanceof Request?new URL(input.url):new URL(input);
 if(url.protocol!=='https:'||!url.hostname.endsWith('.myworkdayjobs.com')||url.username||url.password||url.port||
  !url.pathname.startsWith('/wday/cxs/')||url.hash) throw new TypeError('URL Workday no autorizada');
 const method=init?.method??'GET';
 if(!['GET','POST'].includes(method)||init?.redirect&&init.redirect!=='error'||
  init?.body!==undefined&&init.body!==null&&typeof init.body!=='string') throw new TypeError('Petición Workday no autorizada');
 const body=typeof init?.body==='string'?init.body:null;
 const headers=new Headers(init?.headers);
 headers.set('user-agent',userAgent);
 if(body!==null) headers.set('content-length',String(Buffer.byteLength(body)));
 return new Promise<Response>((resolve,reject)=>{
  const request=requestImpl(url,{method,headers:Object.fromEntries(headers),signal:init?.signal??undefined},response=>{
   const chunks:Buffer[]=[];let size=0;
   response.on('data',(chunk:Buffer)=>{
    size+=chunk.length;
    if(size>maxBytes){request.destroy(new TypeError('Respuesta Workday demasiado grande'));return;}
    chunks.push(chunk);
   });
   response.on('error',reject);
   response.on('aborted',()=>reject(new Error('Respuesta Workday interrumpida')));
   response.on('end',()=>{
    const responseHeaders=new Headers();
    for(const [name,value] of Object.entries(response.headers)){
     if(typeof value==='string') responseHeaders.set(name,value);
     else if(Array.isArray(value)) for(const item of value) responseHeaders.append(name,item);
    }
    resolve(new Response([204,304].includes(response.statusCode??0)?null:Buffer.concat(chunks),
     {status:response.statusCode??502,headers:responseHeaders}));
   });
  });
  request.on('error',reject);
  if(body!==null) request.write(body);
  request.end();
 });
}

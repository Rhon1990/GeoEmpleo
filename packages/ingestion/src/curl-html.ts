import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const execFileAsync=promisify(execFile);
type CurlRunner=(args:string[],maxBuffer:number)=>Promise<{stdout:string;stderr:string}>;

const runCurl:CurlRunner=(args,maxBuffer)=>execFileAsync('curl',args,{encoding:'utf8',timeout:45_000,maxBuffer});

/** Read public HTML through curl when the provider rejects Node's HTTP client. */
export async function fetchCurlHtml(url:string,hostname:string,maxBytes=2_000_000,runner:CurlRunner=runCurl):Promise<string> {
 const address=new URL(url);
 if(address.protocol!=='https:'||address.hostname!==hostname||address.username||address.password||address.port||address.hash)
  throw new TypeError('URL HTTPS u host no autorizado');
 const args=['--silent','--show-error','--max-time','40','--max-filesize',String(maxBytes),
  '--output','-','--write-out','%{stderr}status=%{http_code} content_type=%{content_type}\n','--',address.href];
 const {stdout,stderr}=await runner(args,maxBytes+16_384);
 const result=[...stderr.matchAll(/status=(\d{3}) content_type=([^\r\n]*)/g)].at(-1);
 if(!result) throw new Error('Respuesta HTTP no verificable');
 const status=Number(result[1]);
 if(status<200||status>=300) throw new Error(`HTTP ${status}`);
 if(!result[2]?.toLowerCase().includes('html')) throw new TypeError('La fuente no devolvió HTML');
 if(Buffer.byteLength(stdout,'utf8')>maxBytes) throw new TypeError('HTML demasiado grande');
 return stdout;
}

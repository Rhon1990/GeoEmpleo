import {appendFile,rm} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseIngestionStatus} from '../packages/ingestion/src/retry-state.ts';
import {writeJsonAtomic} from '../packages/ingestion/src/storage.ts';
import {fetchPublishedFullCatalog} from './validate-daily-catalog.mjs';

const catalogUrl='https://geoempleo-49978.web.app/data/calls-full.json';
const madridDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});

export async function prepareDailyRefresh({catalogPath,statusPath=join(dirname(catalogPath),'ingestion-status.json'),now=Date.now(),force=false,preserveState=false,fetchImpl=fetch}) {
  const catalog=await fetchPublishedFullCatalog(`${catalogUrl}?refreshCheck=${now}`,fetchImpl);
  const checkedAt=Date.parse(catalog.checkedAt);
  if(!Number.isFinite(checkedAt)||checkedAt>now+300_000)throw new TypeError('Fecha del catálogo publicado inválida');
  if(!catalog.calls.length)throw new TypeError('El catálogo publicado está vacío');
  const sameMadridDay=madridDate.format(checkedAt)===madridDate.format(now);
  let status=null;
  if(preserveState||(!force&&sameMadridDay)) {
    const statusUrl=new URL('ingestion-status.json',catalogUrl);
    statusUrl.searchParams.set('refreshCheck',String(now));
    const statusResponse=await fetchImpl(statusUrl.href,{headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(30_000)});
    if(statusResponse.status!==404&&!statusResponse.ok)throw new Error(`No se pudo recuperar el estado publicado: HTTP ${statusResponse.status}`);
    status=statusResponse.status===404?null:parseIngestionStatus(await statusResponse.json(),catalog.checkedAt);
  }
  const sourceIds=!force&&!preserveState&&sameMadridDay&&status?.pendingSourceIds.length?status.pendingSourceIds:null;
  const required=preserveState||force||!sameMadridDay||status===null||sourceIds!==null;
  if(required) {
    await writeJsonAtomic(catalogPath,catalog);
    if(status)await writeJsonAtomic(statusPath,status);
    else await rm(statusPath,{force:true});
  }
  return {required,sourceIds,checkedAt:catalog.checkedAt,offers:catalog.calls.length};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const result=await prepareDailyRefresh({catalogPath:'apps/web-preview/public/data/calls.json',force:process.env.GITHUB_EVENT_NAME==='workflow_dispatch'&&process.env.GEOEMPLEO_FORCE_FULL!=='false',preserveState:process.env.GEOEMPLEO_PRESERVE_STATUS==='1'});
    if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,`required=${result.required}\nsource_ids=${result.sourceIds===null?'':JSON.stringify(result.sourceIds)}\n`);
    const message=result.required?`Se actualizará desde el último catálogo público: ${result.offers} ofertas; ${result.checkedAt}.`:`El catálogo público ya está actualizado hoy: ${result.checkedAt}. Se omite la captura de respaldo.`;
    console.log(message);
    if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,`${message}\n`);
  } catch(error) {
    console.error(`Preparación fallida; se conserva la web pública: ${error.message}`);
    process.exitCode=1;
  }
}

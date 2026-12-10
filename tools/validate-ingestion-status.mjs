import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {parseIngestionStatus} from '../packages/ingestion/src/retry-state.ts';
import {validateCatalog} from './validate-daily-catalog.mjs';

export function validateLocalIngestionStatus(catalog,value,report,{allowMissing=false}={}) {
  validateCatalog(catalog);
  if(value===null||value===undefined) {
    if(allowMissing&&report===undefined)return null;
    throw new TypeError('Falta el estado de ingesta');
  }
  const status=parseIngestionStatus(value,catalog.checkedAt);
  if(report===undefined)return status;
  if(!report||report.checkedAt!==catalog.checkedAt)throw new TypeError('La fecha del informe no coincide con el catálogo');
  if(!['success','partial'].includes(report.status)||!Array.isArray(report.sources)||!report.sources.length)
    throw new TypeError('Informe de ingesta inválido');
  const failed=new Set();
  const seen=new Set();
  for(const source of report.sources) {
    if(!source||typeof source.sourceId!=='string'||seen.has(source.sourceId)||!['success','failed'].includes(source.status))
      throw new TypeError('Fuentes duplicadas o inválidas en el informe');
    seen.add(source.sourceId);
    if(source.status==='failed')failed.add(source.sourceId);
  }
  if((report.status==='success')!==(!failed.size))throw new TypeError('El estado del informe no coincide con sus fuentes');
  if(failed.size!==status.pendingSourceIds.length||status.pendingSourceIds.some(sourceId=>!failed.has(sourceId)))
    throw new TypeError('Las fuentes pendientes no coinciden con el informe');
  return status;
}

export async function verifyPublishedIngestionStatus(localStatus,url,fetchImpl=fetch) {
  if(new URL(url).protocol!=='https:')throw new TypeError('La verificación del estado requiere HTTPS');
  const response=await fetchImpl(url,{headers:{'cache-control':'no-cache'},redirect:'error',signal:AbortSignal.timeout(30_000)});
  if(localStatus===null) {
    if(response.status!==404)throw new TypeError('El estado HTTPS no coincide con el estado local ausente');
    return;
  }
  if(!response.ok)throw new Error(`No se pudo recuperar el estado HTTPS: HTTP ${response.status}`);
  let remote;
  try {remote=parseIngestionStatus(await response.json(),localStatus.checkedAt);}
  catch {throw new TypeError('El estado HTTPS es inválido');}
  if(!isDeepStrictEqual(localStatus,remote))throw new TypeError('El estado HTTPS no coincide con el estado local');
}

function option(name) {
  const index=process.argv.indexOf(name);
  if(index<0)return undefined;
  const value=process.argv[index+1];
  if(!value||value.startsWith('--'))throw new TypeError(`Falta el valor de ${name}`);
  return value;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const catalogPath=option('--catalog');
    const statusPath=option('--status');
    const reportPath=option('--report');
    const matchesUrl=option('--matches-url');
    const allowMissing=process.argv.includes('--allow-missing');
    if(!catalogPath||!statusPath)throw new TypeError('Faltan --catalog o --status');
    const catalog=JSON.parse(await readFile(catalogPath,'utf8'));
    let rawStatus=null;
    try {
      rawStatus=JSON.parse(await readFile(statusPath,'utf8'));
      if(rawStatus===null)throw new TypeError('Estado de ingesta inválido');
    }
    catch(error) {
      if(error.code!=='ENOENT'||!allowMissing)throw error;
    }
    const report=reportPath?JSON.parse(await readFile(reportPath,'utf8')):undefined;
    const status=validateLocalIngestionStatus(catalog,rawStatus,report,{allowMissing});
    if(matchesUrl)await verifyPublishedIngestionStatus(status,matchesUrl);
    console.log(`Estado de ingesta válido: ${status?.pendingSourceIds.length??0} fuentes pendientes; ${catalog.checkedAt}.`);
  } catch(error) {
    console.error(`Validación del estado fallida: ${error.message}`);
    process.exitCode=1;
  }
}

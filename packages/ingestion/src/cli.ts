import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {nextIngestionStatus,parseIngestionStatus} from './retry-state.ts';
import {formatRunReportLines,runDaily,type RunOptions,type RunReportSummary} from './runner.ts';
import {writeJsonAtomic} from './storage.ts';
const path=(relative:string)=>fileURLToPath(new URL(relative,import.meta.url));
interface CliConfig {catalogPath?:string;statusPath?:string;sourceIds?:readonly string[]}

function parseSourceIds(value:unknown):readonly string[]|undefined {
 if(value===undefined)return undefined;
 if(!Array.isArray(value)||value.length===0||value.some(sourceId=>typeof sourceId!=='string'||!(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).test(sourceId))||new Set(value).size!==value.length)throw new TypeError('Selección de fuentes inválida');
 return value as string[];
}

export async function runCli(
 run:(options:RunOptions)=>Promise<RunReportSummary>=runDaily,
 output:Pick<Console,'log'|'error'>=console,
 config:CliConfig={},
):Promise<number> {
 try {
  const catalogPath=config.catalogPath??path('../../../apps/web-preview/public/data/calls.json');
  const sourceIds=parseSourceIds(config.sourceIds);
  let previous=null;
  if(config.statusPath&&sourceIds){
   const baseline=JSON.parse(await readFile(catalogPath,'utf8')) as unknown;
   if(typeof baseline!=='object'||baseline===null||!('checkedAt' in baseline)||typeof baseline.checkedAt!=='string')throw new TypeError('Catálogo base inválido');
   previous=parseIngestionStatus(JSON.parse(await readFile(config.statusPath,'utf8')) as unknown,baseline.checkedAt);
  }
  const report=await run({catalogPath,placesPath:path('../../../apps/web-preview/public/data/places.json'),nationalPlacesPath:path('../../../apps/web-preview/data/spain-places.json.gz'),reportPath:path('../../../var/ingestion/latest.json'),...(sourceIds?{sourceIds}:{})});
  if(config.statusPath&&report.status!=='failed'){
   const checkedAt='checkedAt' in report?report.checkedAt:undefined;
   if(typeof checkedAt!=='string')throw new TypeError('Informe de ingesta sin fecha');
   await writeJsonAtomic(config.statusPath,nextIngestionStatus({...report,checkedAt},previous,sourceIds!==undefined));
  }
  for(const line of formatRunReportLines(report)) output.log(line);
  return report.status==='success'?0:1;
 }catch {
  output.error('La ingesta no terminó correctamente. Consulta var/ingestion/latest.json; revisa la fuente antes de reintentar.');
  return 1;
 }
}

if(import.meta.main){
 try {
  const sourceIds=process.env.GEOEMPLEO_SOURCE_IDS?parseSourceIds(JSON.parse(process.env.GEOEMPLEO_SOURCE_IDS) as unknown):undefined;
  process.exitCode=await runCli(runDaily,console,{statusPath:path('../../../apps/web-preview/public/data/ingestion-status.json'),sourceIds});
 }catch{
  console.error('Selección de fuentes inválida.');
  process.exitCode=1;
 }
}

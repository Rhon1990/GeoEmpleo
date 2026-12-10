import type {RunReportSummary} from './runner.ts';

export interface IngestionStatus {
  checkedAt:string;
  pendingSourceIds:string[];
}

const sourceIdPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isSourceId(value:unknown):value is string {
  return typeof value==='string'&&sourceIdPattern.test(value);
}

function isCanonicalUtcTimestamp(value:unknown):value is string {
  if(typeof value!=='string') return false;
  const timestamp=Date.parse(value);
  return Number.isFinite(timestamp)&&new Date(timestamp).toISOString()===value;
}

export function parseIngestionStatus(value:unknown,expectedCheckedAt:string):IngestionStatus {
  if(typeof value!=='object'||value===null||Array.isArray(value)) throw new TypeError('Estado de ingesta inválido');
  const record=value as Record<string,unknown>;
  if(!isCanonicalUtcTimestamp(record.checkedAt)||record.checkedAt!==expectedCheckedAt) throw new TypeError('Fecha del estado de ingesta inválida');
  if(!Array.isArray(record.pendingSourceIds)) throw new TypeError('Fuentes pendientes inválidas');
  const pendingSourceIds:string[]=[];
  const seen=new Set<string>();
  for(const sourceId of record.pendingSourceIds) {
    if(!isSourceId(sourceId)||seen.has(sourceId)) throw new TypeError('Fuentes pendientes inválidas');
    seen.add(sourceId);
    pendingSourceIds.push(sourceId);
  }
  return {checkedAt:record.checkedAt,pendingSourceIds};
}

export function nextIngestionStatus(
  report:RunReportSummary&{checkedAt:string},
  previous:IngestionStatus|null,
  selective:boolean,
):IngestionStatus {
  if(selective&&previous===null) throw new TypeError('El estado anterior es obligatorio para una ejecución selectiva');
  if(!isCanonicalUtcTimestamp(report.checkedAt)) throw new TypeError('Fecha del informe de ingesta inválida');
  const pending=new Set<string>();
  const sourceResults=new Map<string,'success'|'failed'>();
  const seenSourceIds=new Set<string>();
  for(const source of report.sources) {
    if(!isSourceId(source.sourceId)) throw new TypeError('ID de fuente del informe inválido');
    if(seenSourceIds.has(source.sourceId)) throw new TypeError('Fuente duplicada en el informe');
    seenSourceIds.add(source.sourceId);
    if(source.status!=='success'&&source.status!=='failed') throw new TypeError('Estado de fuente del informe inválido');
    sourceResults.set(source.sourceId,source.status);
  }
  if(selective) {
    for(const sourceId of previous!.pendingSourceIds) {
      if(!isSourceId(sourceId)) throw new TypeError('ID pendiente inválido');
      if(sourceResults.get(sourceId)!=='success') pending.add(sourceId);
    }
  }
  for(const source of report.sources) {
    if(source.status==='failed') pending.add(source.sourceId);
  }
  return {checkedAt:report.checkedAt,pendingSourceIds:[...pending]};
}

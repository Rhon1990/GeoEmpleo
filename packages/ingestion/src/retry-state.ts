import {sourceRegistry} from './registry.ts';
import type {RunReportSummary} from './runner.ts';

export interface IngestionStatus {
  checkedAt:string;
  pendingSourceIds:string[];
}

function isPublicSourceId(value:unknown):value is string {
  return typeof value==='string'&&sourceRegistry.get(value)?.status==='active';
}

export function parseIngestionStatus(value:unknown,expectedCheckedAt:string):IngestionStatus {
  if(typeof value!=='object'||value===null||Array.isArray(value)) throw new TypeError('Estado de ingesta inválido');
  const record=value as Record<string,unknown>;
  if(record.checkedAt!==expectedCheckedAt||typeof record.checkedAt!=='string') throw new TypeError('Fecha del estado de ingesta inválida');
  if(!Array.isArray(record.pendingSourceIds)) throw new TypeError('Fuentes pendientes inválidas');
  const pendingSourceIds:string[]=[];
  const seen=new Set<string>();
  for(const sourceId of record.pendingSourceIds) {
    if(!isPublicSourceId(sourceId)||seen.has(sourceId)) throw new TypeError('Fuentes pendientes inválidas');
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
  const pending=new Set<string>();
  const sourceResults=new Map(report.sources.map(source=>[source.sourceId,source.status]));
  if(selective) {
    for(const sourceId of previous!.pendingSourceIds) {
      if(!isPublicSourceId(sourceId)||sourceResults.get(sourceId)!=='success') pending.add(sourceId);
    }
  }
  for(const source of report.sources) {
    if(source.status==='failed'&&isPublicSourceId(source.sourceId)) pending.add(source.sourceId);
  }
  return {checkedAt:report.checkedAt,pendingSourceIds:[...pending]};
}

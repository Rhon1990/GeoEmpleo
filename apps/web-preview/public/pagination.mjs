import {distanceKm,isPoint} from './geography.mjs';
import {searchCalls} from './catalog.mjs';

export const resultsPageSize=50;

export function requestedResultPage(params) {
  const value=params.get('page')??'1';
  if(params.getAll('page').length>1||!/^[1-9]\d*$/.test(value)||!Number.isSafeInteger(Number(value)))throw new TypeError('Parámetros de página inválidos');
  return Number(value);
}

/** Filter and sort the complete result set before slicing; map matches stay complete.
 * @param {import('./catalog.mjs').Call[]} jobs
 * @param {URLSearchParams} params
 * @param {{withoutLocation?:boolean,onlyToday?:boolean}} options
 */
export function paginateJobs(jobs,params,{withoutLocation=false,onlyToday=false}={}) {
  const requested=requestedResultPage(params);
  let origin=null,radiusKm=null;
  if(params.has('origin')) {
    const raw=params.get('origin').split(',');origin=raw.map(Number);
    if(params.getAll('origin').length!==1||raw.some(x=>!x.trim())||!isPoint(origin))throw new TypeError('Parámetros de origen inválidos');
  }
  if(params.has('radiusKm')) {
    radiusKm=Number(params.get('radiusKm'));
    if(params.getAll('radiusKm').length!==1||!params.get('radiusKm').trim()||!origin||!Number.isFinite(radiusKm)||radiusKm<=0||radiusKm>20000)throw new TypeError('Parámetros de distancia inválidos');
  }
  let matches=withoutLocation?jobs:searchCalls(jobs,{origin,radiusKm});
  if(origin&&!withoutLocation&&!onlyToday)matches=[...matches].sort((a,b)=>distanceKm(origin,a.location?.point)-distanceKm(origin,b.location?.point));
  const total=matches.length,pageCount=Math.max(1,Math.ceil(total/resultsPageSize));
  const page=Math.min(requested,pageCount),start=(page-1)*resultsPageSize;
  return {matches,jobs:matches.slice(start,start+resultsPageSize),metadata:{page,pageSize:resultsPageSize,pageCount,rangeStart:total?start+1:0,rangeEnd:Math.min(start+resultsPageSize,total)}};
}

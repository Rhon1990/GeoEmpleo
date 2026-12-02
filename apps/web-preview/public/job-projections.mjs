import {isPoint} from './geography.mjs';
import {employmentConditions} from './employment.mjs?v=20261201-modality-2';
export const summaryFields=['id','kind','source','sourceId','title','employer','city','province','region','category','categoryLabel','regime','places','sourceUrl','publishedAt','dateKind','checkedAt','closingDate','salary','applicationRegistration','selection','location','employment'];
const mapFields=['id','kind','source','sourceId','title','employer','city','province','category','categoryLabel','places','sourceUrl','publishedAt','dateKind','checkedAt','salary','location','employment'];
const hasMapPoint=job=>Boolean(job.location?.point);

export function projectFields(job,fields) {
  return Object.fromEntries(fields.map(field=>[field,field==='employment'?employmentConditions(job):job[field]]));
}

export function mapSummaries(jobs) {
  return jobs.filter(hasMapPoint).map(job=>projectFields(job,mapFields));
}

export function countMappedJobs(jobs) {
  return jobs.reduce((count,job)=>count+(hasMapPoint(job)?1:0),0);
}

/** Aggregate only valid municipal points, before viewport filtering or pagination. */
export function mappedBounds(jobs) {
  let bounds=null;
  for(const job of jobs){
    const point=job.location?.point;
    if(!isPoint(point))continue;
    const [lng,lat]=point;
    if(!bounds)bounds=[lng,lat,lng,lat];
    else {bounds[0]=Math.min(bounds[0],lng);bounds[1]=Math.min(bounds[1],lat);bounds[2]=Math.max(bounds[2],lng);bounds[3]=Math.max(bounds[3],lat);}
  }
  return bounds;
}

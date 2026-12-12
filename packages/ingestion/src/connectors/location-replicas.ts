import {createHash} from 'node:crypto';
import type {PublicJob} from '../model.ts';
import type {CityResolver} from './bizneo.ts';
import {canonicalSpanishProvince} from '../national-geography.ts';
import {provinceInteriorPoint,provinceInteriorSourceUrl} from '../province-reference-points.ts';

export interface DeclaredLocation {city:string;provinceHint?:string|null}

/** One source posting becomes one catalog entry per distinct declared workplace. */
export function replicateJobAtLocations(job:PublicJob,locations:readonly DeclaredLocation[],resolveCity:CityResolver):PublicJob[] {
  const distinct=new Map<string,DeclaredLocation>();
  for(const location of locations){
    const city=location.city.trim();
    if(!city)continue;
    const key=`${city.toLocaleLowerCase('es-ES')}\u0000${(location.provinceHint??'').toLocaleLowerCase('es-ES')}`;
    if(!distinct.has(key))distinct.set(key,{city,provinceHint:location.provinceHint});
  }
  if(distinct.size===0)return [job];
  return [...distinct.values()].map(location=>{
    const resolved=resolveCity(location.city,location.provinceHint??undefined);
    const declaredProvince=/^Provincia de (.+)$/iu.exec(location.city)?.[1];
    const province=location.provinceHint?canonicalSpanishProvince(location.provinceHint):declaredProvince?canonicalSpanishProvince(declaredProvince):null;
    const provincePoint=declaredProvince&&province&&canonicalSpanishProvince(declaredProvince)?.name===province.name
      ?provinceInteriorPoint(province.name):null;
    const point=provincePoint?{point:provincePoint,precision:'region' as const,sourceUrl:provinceInteriorSourceUrl,
      sourceUpdatedAt:null,note:'Punto interior oficial de la provincia; no es la sede del empleo.'}:resolved?.location??null;
    const suffix=distinct.size>1?`-L${createHash('sha256').update(`${location.city.toLocaleLowerCase('es-ES')}\u0000${(location.provinceHint??'').toLocaleLowerCase('es-ES')}`).digest('hex').slice(0,12)}`:'';
    return {...job,id:`${job.id}${suffix}`,city:resolved?.city??location.city,
      province:resolved?.province??province?.name??'Sin verificar',region:resolved?.region??province?.region??'España',location:point};
  });
}

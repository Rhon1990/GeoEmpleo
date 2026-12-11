import type {PublicJob} from '../model.ts';
import type {CityResolver} from './bizneo.ts';
import {parseRetryAfterMs,retryTransient} from '../http.ts';
import {adaptOfficialListing,parseWorkdayListing,workdaySpainId,type WorkdayBoard} from './workday-official.ts';
import {approximateMunicipalNote} from './shared.ts';
import {fetchWorkdayTransport} from '../workday-transport.ts';

// Both tenants are linked by the employers' corporate careers pages. Only factual list metadata is retained.
export const ferrovialBoard:WorkdayBoard={sourceId:'ferrovial-oficial',host:'ferrovial.wd3.myworkdayjobs.com',tenant:'ferrovial',site:'Ferrovial_Career_Site',facetParameter:'locationCountry',listingUrl:'https://ferrovial.wd3.myworkdayjobs.com/es/Ferrovial_Career_Site?locationCountry='+workdaySpainId,sourcePrefix:'/es',employer:'Ferrovial',category:'construccion',categoryLabel:'Construcción e infraestructuras',cityFromLocation:value=>value,locationIsCity:value=>!/[\/;|]/.test(value)&&!/^ESP\b|\b(?:remote|remoto)\b/i.test(value)};
export const bpBoard:WorkdayBoard={sourceId:'bp-oficial',host:'bpinternational.wd3.myworkdayjobs.com',tenant:'bpinternational',site:'bpCareers',facetParameter:'locationCountry',listingUrl:'https://bpinternational.wd3.myworkdayjobs.com/bpCareers?locationCountry='+workdaySpainId,employer:'BP',category:'industria',categoryLabel:'Industria y producción',cityFromLocation:value=>value.replace(/^Spain\s*-\s*/i,'').replace(/,\s*Spain$/i,'').trim(),locationIsCity:value=>!/[\/;|]/.test(value)&&!/^ESP\b|\b(?:remote|remoto)\b/i.test(value)};
const pageSize=20;
const pageDelayMs=5_000;
const maximumRateLimitDelayMs=300_000;

class WorkdayRateLimitError extends Error {
 readonly delayMs:number;
 constructor(delayMs:number){super('Workday HTTP 429');this.name='WorkdayRateLimitError';this.delayMs=delayMs;}
}

function record(value:unknown):Record<string,unknown> {
 if(!value||typeof value!=='object'||Array.isArray(value)) throw new TypeError('Listado Workday autorizado inválido');
 return value as Record<string,unknown>;
}
function countryValues(data:Record<string,unknown>):Record<string,unknown>[] {
 if(!Array.isArray(data.facets)) throw new TypeError('Facetas de país ausentes');
 const facets=data.facets.map(record);
 const groups=facets.flatMap(facet=>facet.facetParameter==='locationMainGroup'&&Array.isArray(facet.values)?facet.values.map(record):[]);
 const country=[...facets,...groups].filter(facet=>facet.facetParameter==='locationCountry');
 if(country.length!==1||!Array.isArray(country[0]?.values)||!country[0].values.length) throw new TypeError('Faceta de país no verificable');
 const values=country[0].values.map(record);
 if(new Set(values.map(value=>value.id)).size!==values.length) throw new TypeError('Faceta de país duplicada');
 return values;
}
function spanishCount(data:Record<string,unknown>,allowMissingCount:boolean):number {
 const spain=countryValues(data).find(value=>value.id===workdaySpainId);
 if(!spain||!/^(?:Spain|España)$/i.test(String(spain.descriptor))) throw new TypeError('Filtro España no verificable');
 if(allowMissingCount&&spain.count===undefined) return 0;
 if(!Number.isSafeInteger(spain.count)||Number(spain.count)<0) throw new TypeError('Total España no verificable');
 return Number(spain.count);
}
async function request(board:WorkdayBoard,offset:number,filtered:boolean,fetchImpl:typeof fetch):Promise<Record<string,unknown>> {
 for(let attempt=0;;attempt++) {
  try {
   return await retryTransient(async()=>{
    const response=await fetchImpl(`https://${board.host}/wday/cxs/${board.tenant}/${board.site}/jobs`,{method:'POST',headers:{accept:'application/json','content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(40_000),body:JSON.stringify({appliedFacets:filtered?{locationCountry:[workdaySpainId]}:{},limit:pageSize,offset,searchText:''})});
    if(response.status===429){
     const delay=parseRetryAfterMs(response.headers.get('retry-after'));
     await response.body?.cancel();
     console.warn(`rate_limit source=${board.sourceId} stage=${filtered?'listing':'facets'} offset=${offset} retry_after_ms=${delay} action=${attempt>=1||delay>maximumRateLimitDelayMs?'defer':'retry'}`);
     throw new WorkdayRateLimitError(delay);
    }
    if(!response.ok){await response.body?.cancel();throw new Error(`HTTP ${response.status}`);}
    if(!response.headers.get('content-type')?.toLowerCase().includes('json')) throw new TypeError('Workday no devolvió JSON');
    const raw=await response.text();if(raw.length>8_000_000) throw new TypeError('Respuesta Workday demasiado grande');
    return record(JSON.parse(raw));
   });
  } catch(error) {
   if(!(error instanceof WorkdayRateLimitError)||attempt>=1||error.delayMs>maximumRateLimitDelayMs) throw error;
   await new Promise(resolve=>setTimeout(resolve,error.delayMs));
  }
 }
}
async function verifyEmptySpain(board:WorkdayBoard,fetchImpl:typeof fetch):Promise<void> {
 const global=await request(board,0,false,fetchImpl);
 if(!Number.isSafeInteger(global.total)||Number(global.total)<1||!Array.isArray(global.jobPostings)||!global.jobPostings.length) throw new TypeError('Cero España sin catálogo global verificable');
 const countries=countryValues(global);
 if(countries.some(country=>typeof country.id!=='string'||!Number.isSafeInteger(country.count)||Number(country.count)<1||Number(country.count)>Number(global.total))) throw new TypeError('Cero España sin facetas globales válidas');
 if(countries.some(country=>country.id===workdaySpainId)) throw new TypeError('Total España cambió durante la captura');
}
async function fetchAuthorizedOffers(board:WorkdayBoard,checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch):Promise<PublicJob[]> {
 const client=fetchImpl===fetch?fetchWorkdayTransport:fetchImpl;
 const offers=new Map<string,ReturnType<typeof parseWorkdayListing>['offers'][number]>();
 let expected:number|null=null;
 for(let offset=0;offset<(expected??pageSize);offset+=pageSize){
  if(offset&&fetchImpl===fetch) await new Promise(resolve=>setTimeout(resolve,pageDelayMs));
  const data=await request(board,offset,true,client);
  if(!Array.isArray(data.jobPostings)) throw new TypeError('Ofertas Workday ausentes');
  // Ferrovial's bullets contain organization labels; the canonical path carries the requisition ID.
  const rows=data.jobPostings.map(value=>{
   const row=record(value);
   const id=typeof row.externalPath==='string'?/_((?:JR|RQ)\d{4,})(?:-\d+)?$/.exec(row.externalPath)?.[1]:null;
   if(!id) throw new TypeError('Identidad Workday no verificable');
   return {...row,bulletFields:[id]};
  });
  const page=parseWorkdayListing({...data,jobPostings:rows});
  if(expected===null){
   expected=page.total;
   if(spanishCount(data,expected===0)!==expected) throw new TypeError('Filtro España no coincide con el total');
   if(expected===0){
    if(page.offers.length) throw new TypeError('Cero España con ofertas inesperadas');
    await verifyEmptySpain(board,client);
    return [];
   }
  } else if(page.total!==0&&page.total!==expected) throw new TypeError('Total Workday cambió durante la captura');
  // CXS reports total=0 on continuation pages, even while returning the remaining rows.
  if(page.offers.length!==Math.min(pageSize,expected-offset)) throw new TypeError('Paginación Workday incompleta');
  for(const offer of page.offers){
   if(offers.has(offer.id)) throw new TypeError('ID Workday duplicado entre páginas');
   offers.set(offer.id,offer);
  }
 }
 if(expected===null||offers.size!==expected) throw new TypeError('Paginación Workday incompleta');
 return [...offers.values()].map(offer=>{
  const job=adaptOfficialListing(offer,board,checkedAt,resolveCity);
  return {...job,location:job.location?{...job.location,note:approximateMunicipalNote}:null};
 });
}
export function fetchFerrovialOffers(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch):Promise<PublicJob[]> {
 return fetchAuthorizedOffers(ferrovialBoard,checkedAt,resolveCity,fetchImpl);
}
export function fetchBpOffers(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch):Promise<PublicJob[]> {
 return fetchAuthorizedOffers(bpBoard,checkedAt,resolveCity,fetchImpl);
}

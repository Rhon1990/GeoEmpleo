import type {PublicJob} from '../model.ts';
import {dateInSpain,htmlToParagraphs} from '../normalize.ts';
import {fetchJson,retryRateLimited} from '../http.ts';
import type {CityResolver} from './bizneo.ts';
import {replicateJobAtLocations} from './location-replicas.ts';
import {canonicalSpanishProvince} from '../national-geography.ts';

const host='accenture.wd103.myworkdayjobs.com';
const base=`https://${host}`;
const endpoint=`${base}/wday/cxs/accenture/AccentureCareers/jobs`;
export const accentureListingUrl='https://www.accenture.com/es-es/careers/jobsearch';
const corporateEndpoint='https://www.accenture.com/api/accenture/elastic/findjobs';
export interface AccentureListedOffer {readonly id:string;readonly title:string;readonly path:string}

export function accentureFailureReason(error:unknown):string {
  if(!(error instanceof Error)) return 'source_fetch_or_validation_failed';
  const http=/^HTTP (\d{3})$/.exec(error.message);
  if(http) return `accenture_http_${http[1]}`;
  if(error.name==='AbortError'||error.name==='TimeoutError') return 'accenture_timeout';
  if(error instanceof SyntaxError) return 'accenture_json_invalid';
  const known=new Map<string,string>([
    ['Ruta Workday inválida','accenture_listing_path_invalid'],
    ['Formato Workday inválido','accenture_payload_invalid'],
    ['Listado Accenture inválido','accenture_listing_invalid'],
    ['Título Accenture ausente','accenture_listing_title_missing'],
    ['IDs Accenture repetidos','accenture_listing_duplicate_ids'],
    ['Workday no devolvió JSON','accenture_content_type_invalid'],
    ['Respuesta Workday demasiado grande','accenture_response_too_large'],
    ['Facetas Accenture ausentes','accenture_facets_missing'],
    ['Filtro España Accenture ausente','accenture_spain_filter_missing'],
    ['Volumen Accenture inesperado','accenture_volume_unexpected'],
    ['Listado Accenture cambió durante la captura','accenture_listing_changed'],
    ['Página Accenture vacía','accenture_page_empty'],
    ['ID Accenture repetido entre páginas','accenture_pagination_duplicate_id'],
    ['Paginación Accenture incompleta','accenture_pagination_incomplete'],
    ['Detalle Accenture no corresponde al listado','accenture_detail_mismatch'],
    ['URL Accenture no autorizada','accenture_detail_url_invalid'],
    ['Detalle Accenture vacío','accenture_detail_empty'],
    ['No hay ofertas españolas de Accenture','accenture_no_spanish_offers'],
    ['La fuente no devolvió JSON','accenture_content_type_invalid'],
    ['La respuesta supera el tamaño permitido','accenture_response_too_large'],
    ['Respuesta sin cuerpo JSON','accenture_response_body_missing'],
    ['fetch failed','accenture_network_error'],
  ]);
  return known.get(error.message)??'source_fetch_or_validation_failed';
}

function record(value:unknown):Record<string,unknown> {
  if(!value||typeof value!=='object'||Array.isArray(value)) throw new TypeError('Formato Workday inválido');
  return value as Record<string,unknown>;
}

function declaredProvinces(paragraphs:readonly string[]) {
  const text=paragraphs.join(' ');
  const names=/\b(?:localizad[oa]s? en una de estas provincias|ubicad[oa]s? en las provincias):\s*([^.!?]+)/i.exec(text)?.[1];
  if(!names)return [];
  const parts=names.split(/\s*,\s*|\s+o\s+/i).map(value=>canonicalSpanishProvince(value.trim()));
  return parts.length>1&&parts.every(Boolean)?parts.map(value=>value!.name):[];
}

function jobPath(value:unknown):{path:string;id:string} {
  if(typeof value!=='string'||!/^\/job\/[^?#]+_R?\d{5,}(?:-\d+)?$/i.test(value)) throw new TypeError('Ruta Workday inválida');
  const id=value.match(/_(R?\d{5,}(?:-\d+)?)$/i)?.[1];
  if(!id) throw new TypeError('ID Workday ausente');
  return {path:value,id:id.toUpperCase()};
}

export function parseAccentureListing(input:unknown):{total:number;offers:AccentureListedOffer[];unlinkedIds:string[]} {
  const data=record(input);
  if(!Number.isSafeInteger(data.total)||Number(data.total)<0||!Array.isArray(data.jobPostings)) throw new TypeError('Listado Accenture inválido');
  const offers:AccentureListedOffer[]=[],unlinkedIds:string[]=[];
  for(const value of data.jobPostings){
    const item=record(value);
    if(item.externalPath===undefined&&item.title===undefined){
      const id=Array.isArray(item.bulletFields)?item.bulletFields[0]:null;
      if(typeof id!=='string'||!/^R?\d{5,}$/i.test(id)) throw new TypeError('Fila Workday sin enlace inválida');
      unlinkedIds.push(id.toUpperCase());
      continue;
    }
    const {path,id}=jobPath(item.externalPath);
    if(typeof item.title!=='string'||!item.title.trim()) throw new TypeError('Título Accenture ausente');
    offers.push({id,title:item.title.trim(),path});
  }
  const ids=[...offers.map(offer=>offer.id),...unlinkedIds];
  if(new Set(ids).size!==ids.length) throw new TypeError('IDs Accenture repetidos');
  if(unlinkedIds.length>1) throw new TypeError('Demasiadas filas Workday sin enlace');
  return {total:Number(data.total),offers,unlinkedIds};
}

function officialUrl(value:unknown,id:string):string {
  if(typeof value!=='string') throw new TypeError('URL Accenture ausente');
  const url=new URL(value);
  if(url.protocol!=='https:'||url.hostname!==host||url.port||url.username||url.password||url.search||url.hash||
    !new RegExp(`^/AccentureCareers/job/[^?#]+_${id}$`,'i').test(url.pathname)) throw new TypeError('URL Accenture no autorizada');
  return url.href;
}

export function adaptAccentureDetail(offer:AccentureListedOffer,input:unknown,checkedAt:string,resolveCity:CityResolver):PublicJob|null {
  const info=record(record(input).jobPostingInfo);
  if(info.posted!==true) return null;
  if(info.jobReqId!==offer.id.replace(/-\d+$/,'')||info.title!==offer.title||typeof info.jobDescription!=='string') throw new TypeError('Detalle Accenture no corresponde al listado');
  const country=record(info.jobRequisitionLocation);
  if(record(country.country).alpha2Code!=='ES'||record(info.country).descriptor!=='Spain') return null;
  const sourceUrl=officialUrl(info.externalUrl,offer.id);
  const paragraphs=htmlToParagraphs(info.jobDescription);
  if(!paragraphs.length) throw new TypeError('Detalle Accenture vacío');
  const originalLocation=typeof info.location==='string'?info.location.trim():'';
  const city=originalLocation.split(',')[0]?.trim()||'Ubicación no indicada';
  const multiple=Array.isArray(info.additionalLocations)&&info.additionalLocations.length>0;
  const remote=typeof info.remoteType==='string'&&/\bremote\b|\bremoto\b/i.test(info.remoteType);
  const resolved=!multiple&&!remote?resolveCity(city):null;
  const startDate=typeof info.startDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(info.startDate)&&
    info.startDate<=dateInSpain(checkedAt)?info.startDate:null;
  return {kind:'job',sourceId:'workday-accenture',source:'Accenture · portal oficial',id:`ACCENTURE-${offer.id}`,
    title:offer.title,employer:'Accenture',city:originalLocation||city,province:resolved?.province??'Sin verificar',
    region:resolved?.region??'España',category:'tecnologia',categoryLabel:'Tecnología y consultoría',
    regime:remote?'Remoto':'Oferta de empleo',places:null,paragraphs,sourceUrl,
    publishedAt:startDate??dateInSpain(checkedAt),...(startDate?{}:{dateKind:'observed' as const}),checkedAt,
    closingDate:null,salary:null,applicationRegistration:'external_required',selection:null,
    location:resolved?.location??null};
}

function expandedAccentureDetail(offer:AccentureListedOffer,input:unknown,checkedAt:string,resolveCity:CityResolver):PublicJob[] {
  const job=adaptAccentureDetail(offer,input,checkedAt,resolveCity);
  if(!job)return [];
  const info=record(record(input).jobPostingInfo);
  const additional=Array.isArray(info.additionalLocations)?info.additionalLocations:[];
  if(!additional.length||additional.some(value=>typeof value!=='string'))return [job];
  const cities=[String(info.location??''),...additional].map(value=>value.split(',')[0]?.trim()??'').filter(Boolean);
  const spanish=cities.filter(city=>resolveCity(city));
  return spanish.length?replicateJobAtLocations(job,spanish.map(city=>({city})),resolveCity):[job];
}

async function postListing(payload:Record<string,unknown>,fetchImpl:typeof fetch):Promise<unknown> {
  const response=await retryRateLimited(()=>fetchImpl(endpoint,{method:'POST',headers:{accept:'application/json','content-type':'application/json'},
    body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(40_000)}),
    {sourceId:'workday-accenture',stage:payload.appliedFacets&&Object.keys(payload.appliedFacets).length?'listing':'facets',offset:Number(payload.offset)});
  if(!response.ok) throw new Error(`HTTP ${response.status}`);
  if(!response.headers.get('content-type')?.toLowerCase().includes('json')) throw new TypeError('Workday no devolvió JSON');
  const body=await response.text();
  if(body.length>8_000_000) throw new TypeError('Respuesta Workday demasiado grande');
  return JSON.parse(body);
}

function spainFacet(input:unknown):string {
  const facets=record(input).facets;
  if(!Array.isArray(facets)) throw new TypeError('Facetas Accenture ausentes');
  const main=facets.map(record).find(facet=>facet.facetParameter==='locationMainGroup');
  const group=Array.isArray(main?.values)?main.values.map(record).find(value=>value.facetParameter==='locationCountry'):null;
  const value=Array.isArray(group?.values)?group.values.map(record).find(item=>item.descriptor==='Spain'):null;
  if(typeof value?.id!=='string'||!value.id) throw new TypeError('Filtro España Accenture ausente');
  return value.id;
}

async function fetchAccentureSnapshot(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch):Promise<PublicJob[]> {
  const first=await postListing({appliedFacets:{},limit:20,offset:0,searchText:''},fetchImpl);
  const countryId=spainFacet(first);
  const found=new Map<string,AccentureListedOffer>();
  const unlinked=new Set<string>();
  let expected:number|null=null;
  for(let offset=0;offset<(expected??20);offset+=20){
    if(offset&&fetchImpl===fetch)await new Promise(resolve=>setTimeout(resolve,5_000));
    const page=parseAccentureListing(await postListing({appliedFacets:{locationCountry:[countryId]},limit:20,offset,searchText:''},fetchImpl));
    if(expected===null){
      if(page.total<1||page.total>1000) throw new TypeError('Volumen Accenture inesperado');
      expected=page.total;
    } else if(page.total!==0&&page.total!==expected) throw new TypeError('Listado Accenture cambió durante la captura');
    if(!page.offers.length&&!page.unlinkedIds.length) throw new TypeError('Página Accenture vacía');
    for(const offer of page.offers){if(found.has(offer.id)||unlinked.has(offer.id)) throw new TypeError('ID Accenture repetido entre páginas');found.set(offer.id,offer);}
    for(const id of page.unlinkedIds){if(found.has(id)||unlinked.has(id)) throw new TypeError('ID Accenture repetido entre páginas');unlinked.add(id);}
    if(unlinked.size>1) throw new TypeError('Demasiadas filas Workday sin enlace');
  }
  if(found.size+unlinked.size!==expected) throw new TypeError('Paginación Accenture incompleta');
  const jobs:PublicJob[]=[];
  const offers=[...found.values()];
  const rateLimitedFetch:typeof fetch=(input,init)=>retryRateLimited(()=>fetchImpl(input,init),{sourceId:'workday-accenture',stage:'detail'});
  for(let i=0;i<offers.length;i+=2){
    if(i&&fetchImpl===fetch)await new Promise(resolve=>setTimeout(resolve,500));
    const batch=await Promise.all(offers.slice(i,i+2).map(async offer=>{
      const path=`/wday/cxs/accenture/AccentureCareers${offer.path}`;
      return expandedAccentureDetail(offer,await fetchJson(`${base}${path}`,{fetchImpl:rateLimitedFetch,maxBytes:2_000_000}),checkedAt,resolveCity);
    }));
    jobs.push(...batch.flat());
  }
  if(!jobs.length) throw new TypeError('No hay ofertas españolas de Accenture');
  return jobs;
}

export async function fetchAccentureOffers(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch):Promise<PublicJob[]> {
  if(fetchImpl===fetch) return fetchAccentureCorporateOffers(checkedAt,resolveCity);
  try {return await fetchAccentureSnapshot(checkedAt,resolveCity,fetchImpl);}
  catch(error){
    if(!(error instanceof TypeError)) throw error;
    return fetchAccentureSnapshot(checkedAt,resolveCity,fetchImpl);
  }
}

/** Use the listing endpoint called by Accenture's own Spanish job-search page. */
export async function fetchAccentureCorporateOffers(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch):Promise<PublicJob[]> {
  const pageSize=100;
  const jobs:PublicJob[]=[];
  const ids=new Set<string>();
  let total:number|null=null;
  for(let start=0;start<(total??1);start+=pageSize){
    const form=new FormData();
    for(const [key,value] of Object.entries({startIndex:String(start),maxResultSize:String(pageSize),jobKeyword:'',
      jobCountry:'España',jobLanguage:'es',countrySite:'es-es',sortBy:'1',searchType:'vectorSearch',
      enableQueryBoost:'true',minScore:'0.6',getFeedbackJudgmentEnabled:'true',useCleanEmbedding:'true',
      score:'false',totalHits:'true',debugQuery:'false',jobFilters:'[]'})) form.append(key,value);
    const post:typeof fetch=(input,init)=>fetchImpl(input,{...init,method:'POST',body:form});
    const payload=record(await fetchJson(corporateEndpoint,{fetchImpl:post,maxBytes:8_000_000}));
    const count=record(payload.totalHits).total;
    if(!Number.isSafeInteger(count)||Number(count)<1||Number(count)>1000||!Array.isArray(payload.data)) throw new TypeError('Listado Accenture inválido');
    if(total!==null&&total!==count) throw new TypeError('Listado Accenture cambió durante la captura');
    total=Number(count);
    if(payload.data.length!==Math.min(pageSize,total-start)) throw new TypeError('Paginación Accenture incompleta');
    for(const item of payload.data){
      const info=record(item);
      const id=info.requisitionId;
      if(typeof id!=='string'||!/^R?\d{5,}(?:-\d+)?$/i.test(id)||info.guid!==`${id}_es`||
        typeof info.title!=='string'||!info.title.trim()||info.country!=='España'||typeof info.jobDescription!=='string'||
        !Array.isArray(info.location)||!info.location.length||info.location.some(value=>typeof value!=='string'||!value.trim()))
        throw new TypeError('Datos o país Accenture inválidos');
      if(ids.has(id)) throw new TypeError('ID Accenture repetido');
      ids.add(id);
      if(typeof info.jobDetailUrl!=='string') throw new TypeError('URL Accenture inválida');
      const url=new URL(info.jobDetailUrl.replace('{0}','es-es'));
      if(url.protocol!=='https:'||url.hostname!=='www.accenture.com'||url.port||url.username||url.password||url.hash||
        url.pathname!=='/es-es/careers/jobdetails'||url.searchParams.get('id')!==info.guid)
        throw new TypeError('URL Accenture inválida');
      const paragraphs=htmlToParagraphs(info.jobDescription);
      if(!paragraphs.length) throw new TypeError('Detalle Accenture vacío');
      const locations=info.location as string[];
      const city=locations.join(', ');
      const remote=info.remoteType==='Remote';
      const resolved=locations.length===1&&!remote?resolveCity(locations[0]!.trim()):null;
      const job:PublicJob={kind:'job',sourceId:'workday-accenture',source:'Accenture · portal oficial',id:`ACCENTURE-${id}`,
        title:info.title.trim(),employer:'Accenture',city,province:resolved?.province??'Sin verificar',
        region:resolved?.region??'España',category:'tecnologia',categoryLabel:'Tecnología y consultoría',
        regime:remote?'Remoto':'Oferta de empleo',places:null,paragraphs,sourceUrl:url.href,
        publishedAt:dateInSpain(checkedAt),dateKind:'observed',checkedAt,closingDate:null,salary:null,
        applicationRegistration:'external_required',selection:null,location:resolved?.location??null};
      const provinces=declaredProvinces(paragraphs);
      if(provinces.length){
        jobs.push(...replicateJobAtLocations(job,provinces.map(province=>({city:`Provincia de ${province}`,provinceHint:province})),()=>null));
        continue;
      }
      const spanish=locations.map(value=>value.trim()).filter(value=>resolveCity(value));
      jobs.push(...(spanish.length?replicateJobAtLocations(job,spanish.map(city=>({city})),resolveCity):[job]));
    }
  }
  if(ids.size!==total) throw new TypeError('Paginación Accenture incompleta');
  return jobs;
}

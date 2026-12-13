import type { PublicJob } from '../model.ts';
import { dateInSpain, htmlToParagraphs } from '../normalize.ts';
import { fetchHtml, retryRateLimited, retryTransient } from '../http.ts';
import { canonicalSpanishProvince } from '../national-geography.ts';
import { attribute, descendants, documentOf, hasClass, innerHtml, textOf } from './html-dom.ts';
import {declaredLocationFields,resolveLocationFields} from './location-fields.ts';
import {replicateJobAtLocations} from './location-replicas.ts';

export interface BizneoBoard {
  readonly sourceId:string;
  readonly hostname:string;
  readonly employer:string;
  readonly category:string;
  readonly categoryLabel:string;
  readonly excludedTitlePattern?:RegExp;
  readonly maxPages?:number;
  readonly maxJobs?:number;
  readonly detailConcurrency?:number;
  readonly verifyListedTotal?:boolean;
  readonly allowMissingCity?:boolean;
  readonly factualOnly?:boolean;
  readonly verifyPager?:boolean;
  readonly listingOnly?:boolean;
  readonly requireSpanishLocation?:boolean;
  readonly requestDelayMs?:number;
  readonly boundedRateLimitRetry?:boolean;
  readonly status?:'active'|'paused';
}

export interface ResolvedCity {
  readonly city:string;
  readonly province:string;
  readonly region:string;
  readonly location:PublicJob['location'];
}
export type CityResolver = (city:string,provinceHint?:string)=>ResolvedCity|null;
export interface BizneoListedOffer { readonly url:string; readonly title:string; readonly city:string; readonly remote:boolean; readonly modality?:string }

export const bizneoBoards:readonly BizneoBoard[]=[
  {sourceId:'bizneo-burger-king',hostname:'empleo.bkspain.es',employer:'Burger King España',category:'hosteleria',categoryLabel:'Turismo y hostelería'},
  {sourceId:'bizneo-plenergy',hostname:'empleo.plenergy.es',employer:'Plenergy',category:'servicios',categoryLabel:'Servicios y comercio'},
  {sourceId:'bizneo-telepizza',hostname:'ofertas.fooddeliverybrands.com',employer:'Telepizza',category:'hosteleria',categoryLabel:'Turismo y hostelería'},
  {sourceId:'bizneo-coviran',hostname:'jobs.coviran.com',employer:'Covirán',category:'servicios',categoryLabel:'Servicios y comercio',excludedTitlePattern:/^autocandidatura\b/i},
  {sourceId:'bizneo-iss',hostname:'jobs.iss.es',employer:'ISS Facility Services',category:'tecnico',categoryLabel:'Oficios técnicos'},
  {sourceId:'bizneo-iman',hostname:'empleo.imancorp.es',employer:'IMAN',category:'otros',categoryLabel:'Otros sectores',maxPages:300,maxJobs:5_000,verifyListedTotal:true,excludedTitlePattern:/^(?:no_postular|test push)\b/i},
  {sourceId:'bizneo-faster',hostname:'jobs.faster.es',employer:'Faster Empleo',category:'otros',categoryLabel:'Otros sectores',maxPages:50,maxJobs:500,verifyListedTotal:true,detailConcurrency:1,requestDelayMs:500,boundedRateLimitRetry:true},
  {sourceId:'bizneo-grupo-an',hostname:'empleo.grupoan.com',employer:'Grupo AN',category:'otros',categoryLabel:'Otros sectores',maxPages:20,maxJobs:300,allowMissingCity:true,factualOnly:true,verifyPager:true,detailConcurrency:1,requestDelayMs:500,boundedRateLimitRetry:true,status:'active'},
  {sourceId:'crit-oficial',hostname:'jobs.grupo-crit.com',employer:'Grupo Crit',category:'otros',categoryLabel:'Otros sectores',maxPages:300,maxJobs:3_000,allowMissingCity:true,factualOnly:true,verifyPager:true,listingOnly:true,requireSpanishLocation:true,requestDelayMs:1500,status:'active'},
];

function validatedJobUrl(raw:string,board:BizneoBoard):string {
  const url=new URL(raw,`https://${board.hostname}`);
  if(url.protocol!=='https:'||url.hostname!==board.hostname||url.port||url.username||url.password||
    !/^\/jobs\/[a-z0-9][a-z0-9_-]*$/i.test(url.pathname)||url.search||url.hash) throw new TypeError('URL Bizneo no autorizada');
  return url.href;
}

export function parseBizneoListing(html:string,board:BizneoBoard,currentPage=1):{offers:BizneoListedOffer[];nextPage:number|null;lastPage:number|null;listedTotal:number|null;excludedCount:number} {
  const document=documentOf(html);
  const boardNode=descendants(document,element=>attribute(element,'id')==='job-board')[0];
  if(!boardNode) throw new TypeError('Tablón Bizneo no encontrado');
  const cards=descendants(boardNode,element=>element.tagName==='a'&&hasClass(element,'job-card'));
  const offers=cards.map(card=>{
    const raw=attribute(card,'href');
    if(!raw) throw new TypeError('Enlace Bizneo ausente');
    const titleNode=descendants(card,element=>hasClass(element,'title'))[0];
    const detailsNode=descendants(card,element=>hasClass(element,'details'))[0];
    const spans=detailsNode?descendants(detailsNode,element=>element.tagName==='span'):[];
    const title=titleNode?textOf(titleNode):'';
    const citySpan=spans.find(span=>!hasClass(span,'aggregation')&&
      !(board.allowMissingCity&&/^(?:presencial|semipresencial|remot[oa]|h[ií]brid[oa])$/i.test(textOf(span))));
    const city=citySpan?textOf(citySpan):'';
    if(!title||(!city&&!board.allowMissingCity)) throw new TypeError('Oferta Bizneo sin título o localidad');
    if(board.excludedTitlePattern?.test(title)||/^(?:Paris|París|Lisboa|London|Londres)$/i.test(city.trim())) return null;
    const modality=board.listingOnly?spans.map(textOf).find(value=>/^(?:presencial|semipresencial|remot[oa]|h[ií]brid[oa])$/i.test(value)):undefined;
    return {url:validatedJobUrl(raw,board),title,city,remote:spans.some(span=>/\bremot[oa]\b/i.test(textOf(span))),...(modality?{modality}:{})};
  }).filter((offer):offer is BizneoListedOffer=>offer!==null);
  const next=descendants(document,element=>element.tagName==='a'&&hasClass(element,'next'))[0];
  const nextUrl=next?attribute(next,'href'):null;
  const page=nextUrl?new URL(nextUrl,`https://${board.hostname}`).searchParams.get('page'):null;
  const nextPage=page&&/^\d+$/.test(page)?Number(page):null;
  if(nextPage!==null&&(!Number.isSafeInteger(nextPage)||nextPage<2||nextPage>(board.maxPages??20))) throw new TypeError('Paginación Bizneo inválida');
  let lastPage:number|null=null;
  if(board.verifyPager){
    const pager=descendants(document,element=>element.tagName==='ul'&&hasClass(element,'pagination'));
    const anchors=pager[0]?descendants(pager[0],element=>element.tagName==='a'):[];
    const active=anchors.filter(anchor=>hasClass(anchor,'active'));
    const numeric=anchors.map(anchor=>Number(textOf(anchor))).filter(Number.isSafeInteger);
    lastPage=numeric.length?Math.max(...numeric):null;
    if(pager.length!==1||active.length!==1||!numeric.length||Number(textOf(active[0]))!==currentPage||
      numeric.some(value=>value<1||value>(board.maxPages??20))||
      (nextPage===null&&numeric.some(value=>value>Number(textOf(active[0])))))
      throw new TypeError(`Paginación ${board.employer} incompleta`);
  }
  const header=descendants(document,element=>attribute(element,'id')==='jobs-header')[0];
  const listedTotal=header?Number(/\b([\d.]+) ofertas?\b/i.exec(textOf(header))?.[1]?.replace(/\./g,'')):null;
  if(board.verifyListedTotal&&(!Number.isSafeInteger(listedTotal)||!listedTotal||listedTotal>(board.maxJobs??300)))
    throw new TypeError('Total Bizneo ausente o inesperado');
  return {offers,nextPage,lastPage,listedTotal:listedTotal&&Number.isSafeInteger(listedTotal)?listedTotal:null,excludedCount:cards.length-offers.length};
}

export function adaptBizneoDetail(offer:BizneoListedOffer,html:string,checkedAt:string,resolveCity:CityResolver,board:BizneoBoard):PublicJob {
  const document=documentOf(html);
  const heading=descendants(document,element=>element.tagName==='h1')[0];
  if(!heading||textOf(heading)!==offer.title) throw new TypeError('Detalle Bizneo no corresponde al listado');
  const content=board.factualOnly?[]:descendants(document,element=>hasClass(element,'general-content'));
  const paragraphs=board.factualOnly?
    [`Consulta los detalles y las condiciones en la oferta original de ${board.employer}.`]:
    content.flatMap(section=>htmlToParagraphs(innerHtml(section)));
  if(!paragraphs.length) throw new TypeError('Detalle Bizneo vacío');
  const fields=declaredLocationFields(document);
  const detailLocation=fields[0]??'';
  const fieldPlaces=resolveLocationFields(document,resolveCity);
  const place=fieldPlaces[0]??(offer.city?resolveCity(offer.city):null);
  const sameCity=!detailLocation||detailLocation.toLocaleLowerCase('es-ES').includes(offer.city.toLocaleLowerCase('es-ES'));
  const slug=new URL(offer.url).pathname.slice('/jobs/'.length);
  return {
    kind:'job',sourceId:board.sourceId,source:`${board.employer} · portal de empleo`,
    id:`BIZNEO-${board.sourceId.toUpperCase()}-${slug}`,title:offer.title,employer:board.employer,
    city:place?.city??(offer.city||'Ubicación no indicada'),province:place?.province??'Sin verificar',region:place?.region??'España',
    category:board.category,categoryLabel:board.categoryLabel,regime:offer.remote?'Remoto':'Oferta de empleo',
    places:null,paragraphs,sourceUrl:offer.url,publishedAt:dateInSpain(checkedAt),dateKind:'observed',checkedAt,
    closingDate:null,salary:null,applicationRegistration:'external_required',selection:null,
    location:!sameCity&&!fieldPlaces.length?null:place?.location??null,
  };
}

export async function fetchBizneoOffers(board:BizneoBoard,checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch):Promise<PublicJob[]> {
  const found=new Map<string,BizneoListedOffer>();
  let page=1;
  let listedTotal:number|null=null;
  let firstAnnouncedLastPage:number|null=null;
  let excludedCount=0;
  let alreadyRequested=false;
  let lastRequestAt=0;
  let retryAvailable=true;
  const controlledFetch:typeof fetch=async(input,init)=>{
    const request=async()=>{
      if(fetchImpl===fetch&&board.requestDelayMs&&lastRequestAt){
        const remaining=lastRequestAt+board.requestDelayMs-Date.now();
        if(remaining>0) await new Promise(resolve=>setTimeout(resolve,remaining));
      }
      lastRequestAt=Date.now();
      return fetchImpl(input,init);
    };
    if(!retryAvailable) return request();
    let attempts=0;
    const url=new URL(String(input instanceof Request?input.url:input));
    const response=await retryRateLimited(async()=>{attempts++;return request();},
      {sourceId:board.sourceId,stage:url.pathname==='/jobs'?'listing':'detail',offset:Number(url.searchParams.get('page')??0)});
    if(attempts>1) retryAvailable=false;
    return response;
  };
  const boardFetch=board.boundedRateLimitRetry?controlledFetch:fetchImpl;
  while(true){
    if(board.sourceId==='bizneo-iman'&&page>1&&fetchImpl===fetch) await new Promise(resolve=>setTimeout(resolve,1500));
    const url=new URL(`https://${board.hostname}/jobs`);
    if(page>1) url.searchParams.set('page',String(page));
    const fetchPage=async()=>{
      if(board.requestDelayMs&&!board.boundedRateLimitRetry&&alreadyRequested&&fetchImpl===fetch) await new Promise(resolve=>setTimeout(resolve,board.requestDelayMs));
      alreadyRequested=true;
      return fetchHtml(url.href,{fetchImpl:boardFetch});
    };
    const parsed=parseBizneoListing(await (board.listingOnly?retryTransient(fetchPage):fetchPage()),board,page);
    if(page===1){listedTotal=parsed.listedTotal;firstAnnouncedLastPage=parsed.lastPage;}
    if(board.verifyPager&&!parsed.nextPage&&firstAnnouncedLastPage!==null&&page<firstAnnouncedLastPage)
      throw new TypeError('Paginación Bizneo truncada frente a la primera página');
    excludedCount+=parsed.excludedCount;
    let added=0;
    for(const offer of parsed.offers){
      if(found.has(offer.url)){
        if(board.listingOnly) throw new TypeError('Oferta Bizneo duplicada entre páginas');
        continue;
      }
      found.set(offer.url,offer);added++;
    }
    if(!added) throw new TypeError('Paginación Bizneo repetida');
    if(!parsed.nextPage) break;
    if(parsed.nextPage!==page+1) throw new TypeError('Salto de página Bizneo inválido');
    page=parsed.nextPage;
  }
  if(found.size===0||found.size>(board.maxJobs??300)||
    (board.verifyListedTotal&&found.size+excludedCount!==listedTotal)) throw new TypeError('Volumen Bizneo inesperado');
  const offers=[...found.values()];
  if(board.sourceId==='bizneo-iman'||board.listingOnly) return offers.flatMap(offer=>{
    const provinces=board.requireSpanishLocation?offer.city.split(/[\/;|]/).map(canonicalSpanishProvince):[];
    const province=provinces[0]&&provinces.every(value=>value?.name===provinces[0]?.name)?provinces[0]:null;
    const resolved=resolveCity(offer.city);
    const place=province&&resolved?.province!==province.name?null:resolved;
    if(board.requireSpanishLocation&&!place&&!province) return [];
    const slug=new URL(offer.url).pathname.slice('/jobs/'.length);
    return {kind:'job',sourceId:board.sourceId,source:`${board.employer} · portal de empleo`,
      id:`BIZNEO-${board.sourceId.toUpperCase()}-${slug}`,title:offer.title,employer:board.employer,
      city:offer.city||'Ubicación no indicada',province:place?.province??province?.name??'Sin verificar',region:place?.region??province?.region??'España',
      category:board.category,categoryLabel:board.categoryLabel,regime:offer.remote?'Remoto':'Oferta de empleo',
      ...(board.listingOnly&&offer.modality?{employmentHints:{modality:offer.modality}}:{}),
      places:null,paragraphs:[board.factualOnly?`Consulta los detalles y las condiciones en la oferta original de ${board.employer}.`:'Consulta la descripción y las condiciones en la oferta original de IMAN.'],
      sourceUrl:offer.url,publishedAt:dateInSpain(checkedAt),dateKind:'observed',checkedAt,
      closingDate:null,salary:null,applicationRegistration:'external_required',selection:null,
      location:offer.remote?null:place?.location??null};
  });
  const jobs:PublicJob[]=[];
  const concurrency=board.detailConcurrency??4;
  for(let index=0;index<offers.length;index+=concurrency){
    const batch=await Promise.all(offers.slice(index,index+concurrency).map(async offer=>{
      const html=await fetchHtml(offer.url,{fetchImpl:boardFetch});
      const job=adaptBizneoDetail(offer,html,checkedAt,resolveCity,board);
      const locations=resolveLocationFields(documentOf(html),resolveCity);
      return locations.length>1?replicateJobAtLocations(job,locations.map(place=>({city:place.city,provinceHint:place.province})),resolveCity):[job];
    }));
    jobs.push(...batch.flat());
  }
  return jobs;
}

import type {PublicJob} from '../model.ts';
import {fetchHtml,retryTransient} from '../http.ts';
import {canonicalSpanishProvince,listSpanishProvinces} from '../national-geography.ts';
import {dateInSpain} from '../normalize.ts';
import type {CityResolver} from './bizneo.ts';
import {attribute,descendants,documentOf,hasClass,textOf} from './html-dom.ts';
import {approximateMunicipalNote} from './shared.ts';

export const michaelPageListingUrl='https://www.michaelpage.es/jobs/espa%C3%B1a';
const pageSize=30;
const maxPages=150;

interface MichaelPageOffer {id:string;title:string;location:string;url:string}
export interface MichaelPageListing {total:number;offers:MichaelPageOffer[];hasNext:boolean;rows:number}

function detailUrl(raw:string):{id:string;url:string} {
 const url=new URL(raw,michaelPageListingUrl);
 const match=/^\/job-detail\/[a-z0-9](?:[a-z0-9_-]|%[0-9a-f]{2})*\/ref\/(jn-\d{6}-\d{7})$/i.exec(url.pathname);
 if(url.protocol!=='https:'||url.hostname!=='www.michaelpage.es'||url.port||url.username||url.password||url.search||url.hash||!match)
  throw new TypeError('URL de ficha Michael Page no autorizada');
 return {id:match[1]!.toUpperCase(),url:url.href};
}

export function parseMichaelPageListing(html:string,expectedPage:number):MichaelPageListing {
 if(!Number.isSafeInteger(expectedPage)||expectedPage<0||expectedPage>=maxPages) throw new TypeError('Página Michael Page inválida');
 const document=documentOf(html);
 const header=descendants(document,element=>hasClass(element,'block-mp-theme-page-title'))[0];
 const match=header?/^(\d[\d.,]*)\s+España ofertas de empleo en España\b/i.exec(textOf(header)):null;
 const total=Number(match?.[1]?.replace(/[.,]/g,''));
 const totalPages=Math.ceil(total/pageSize);
 if(!Number.isSafeInteger(total)||total<1||totalPages>maxPages||expectedPage>=totalPages)
  throw new TypeError('Total Michael Page inválido');
 const title=descendants(document,element=>element.tagName==='title')[0];
 const titleText=title?textOf(title):'';
 if(expectedPage>0&&!new RegExp(`\\(Página ${expectedPage+1}\\)`).test(titleText))
  throw new TypeError('Título de página Michael Page inválido');
 const cards=descendants(document,element=>element.tagName==='li'&&hasClass(element,'views-row'))
  .flatMap(row=>descendants(row,element=>hasClass(element,'search-job-tile')).slice(0,1));
 const nextLinks=descendants(document,element=>element.tagName==='a'&&(attribute(element,'rel')??'').split(/\s+/).includes('next'));
 if(nextLinks.length>1) throw new TypeError('Siguiente página Michael Page inválida');
 const hasNext=nextLinks.length===1;
 if(hasNext) {
  const expected=new URL(michaelPageListingUrl);expected.searchParams.set('page',String(expectedPage+1));
  if(expectedPage+1>=maxPages||new URL(attribute(nextLinks[0]!,'href')??'',michaelPageListingUrl).href!==expected.href||
    total<=(expectedPage+1)*pageSize||cards.length!==pageSize)
   throw new TypeError('Siguiente página Michael Page inválida o página incompleta');
 } else if(cards.length<1||cards.length>pageSize)
  throw new TypeError('Página Michael Page final incompleta');
 const offers=cards.flatMap(card=>{
  const link=descendants(card,element=>element.tagName==='a'&&/^job-\d+$/.test(attribute(element,'id')??''))[0];
  const locationNode=descendants(card,element=>hasClass(element,'job-location'))[0];
  const title=link?textOf(link):'',location=locationNode?textOf(locationNode):'';
  if(!link||!title||!location) throw new TypeError('Oferta Michael Page incompleta');
  const rawUrl=attribute(link,'href')??'';
  const candidate=new URL(rawUrl,michaelPageListingUrl);
  // El portal aún lista alguna ficha antigua con /ref/1; carece de referencia JN estable.
  if(candidate.protocol==='https:'&&candidate.hostname==='www.michaelpage.es'&&
    /^\/job-detail\/[^/]+\/ref\/\d+$/.test(candidate.pathname)&&!candidate.search&&!candidate.hash) return [];
  const {id,url}=detailUrl(rawUrl);
  return [{id,title,location,url}];
 });
 if(new Set(offers.map(offer=>offer.id)).size!==offers.length)
  throw new TypeError('Página Michael Page duplicada');
 return {total,offers,hasNext,rows:cards.length};
}

function normalized(value:string):string {
 return value.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es').trim();
}

const spanishRegions=new Set(listSpanishProvinces().map(province=>normalized(province.region)));

function isKnownSpanishTerritory(part:string):boolean {
 const key=normalized(part);
 return key==='espana'||spanishRegions.has(key)||canonicalSpanishProvince(part)!==null;
}

function isSpanishLocation(location:string,resolveCity:CityResolver):boolean {
 const segments=location.split(/[,;]/).map(part=>part.trim()).filter(Boolean);
 if(!segments.length) return false;
 const final=segments.at(-1)??'';
 const provinceHint=canonicalSpanishProvince(final)?.name??
  (normalized(final)==='espana'?canonicalSpanishProvince(segments.at(-2)??'')?.name:null);
 return segments.every(segment=>{
  if(isKnownSpanishTerritory(segment)) return true;
  const places=segment.split(/\/|\s+(?:y|o)\s+/i).map(part=>part.trim()).filter(Boolean);
  return places.length>0&&places.every(place=>isKnownSpanishTerritory(place)||resolveCity(place,provinceHint??undefined)!==null||
   (/ ciudad$/i.test(place)&&resolveCity(place.replace(/ ciudad$/i,''),provinceHint??undefined)!==null));
 });
}

function adaptOffer(offer:MichaelPageOffer,checkedAt:string,resolveCity:CityResolver):PublicJob {
 const parts=offer.location.split(',').map(part=>part.trim()).filter(Boolean);
 if(/^Espa(?:ña|na)$/i.test(parts.at(-1)??'')) parts.pop();
 const multiple=/[;/]|\s+(?:y|o)\s+/i.test(offer.location);
 const province=!multiple&&parts.length===2?canonicalSpanishProvince(parts[1]!):null;
 const cityLabel=parts.length===1?/^(.+?) ciudad$/i.exec(parts[0]!):null;
 const cityProvince=cityLabel?canonicalSpanishProvince(cityLabel[1]!):null;
 const resolved=!multiple&&parts.length===1?resolveCity(cityProvince?cityLabel![1]!:parts[0]!):province?resolveCity(parts[0]!,province.name):null;
 const coherent=resolved!==null&&(province===null||resolved.province===province.name)&&(cityProvince===null||resolved.province===cityProvince.name);
 return {
  kind:'job',sourceId:'michael-page-oficial',source:'Michael Page · intermediaria',id:`MICHAEL-PAGE-${offer.id}`,
  title:offer.title,employer:'Michael Page (intermediaria)',city:coherent&&resolved?resolved.city:offer.location,
  province:resolved?.province??province?.name??'Sin verificar',region:resolved?.region??province?.region??'España',
  category:'otros',categoryLabel:'Otros sectores',regime:'Oferta de empleo',places:null,
  paragraphs:[`Oferta de ${offer.title} indicada en ${offer.location} por Michael Page, intermediaria.`,
   'Consulta las condiciones y presenta tu candidatura en la ficha original.'],
  sourceUrl:offer.url,publishedAt:dateInSpain(checkedAt),dateKind:'observed',checkedAt,
  closingDate:null,salary:null,applicationRegistration:'external_required',selection:null,
  location:coherent&&resolved?.location?{...resolved.location,note:approximateMunicipalNote}:null,
 };
}

function fetchPage(url:string,fetchImpl:typeof fetch):Promise<string> {
 let attempts=0;
 return retryTransient(async()=>{
  if(attempts++>0&&fetchImpl===fetch) await new Promise(resolve=>setTimeout(resolve,1_500));
  try {return await fetchHtml(url,{fetchImpl,maxBytes:1_000_000});}
  catch(error) {
   if(error instanceof Error&&error.message==='HTTP 429') throw new TypeError('Michael Page limitó las peticiones (HTTP 429)');
   throw error;
  }
 });
}

export async function fetchMichaelPageOffers(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch):Promise<PublicJob[]> {
 const first=parseMichaelPageListing(await fetchPage(michaelPageListingUrl,fetchImpl),0);
 const allowedDrift=Math.max(10,first.total*0.005);
 const offers=[...first.offers];
 const ids=new Set(offers.map(offer=>offer.id));
 let current=first;
 let rawRows=first.rows;
 for(let index=1;current.hasNext;index++) {
  if(index>=maxPages) throw new TypeError('Límite de páginas Michael Page superado');
  if(fetchImpl===fetch) await new Promise(resolve=>setTimeout(resolve,1_500));
  const url=new URL(michaelPageListingUrl);url.searchParams.set('page',String(index));
  current=parseMichaelPageListing(await fetchPage(url.href,fetchImpl),index);
  if(Math.abs(current.total-first.total)>allowedDrift) throw new TypeError('Variación total Michael Page excesiva');
  rawRows+=current.rows;
  for(const offer of current.offers) {
   if(ids.has(offer.id)) continue;
   ids.add(offer.id);offers.push(offer);
  }
 }
 if(rawRows!==current.total)
  throw new TypeError('Captura Michael Page final incompleta');
 return offers.filter(offer=>isSpanishLocation(offer.location,resolveCity)).map(offer=>adaptOffer(offer,checkedAt,resolveCity));
}

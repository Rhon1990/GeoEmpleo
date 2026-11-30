import type {PublicJob} from '../model.ts';
import {fetchHtml,retryTransient} from '../http.ts';
import {canonicalSpanishProvince} from '../national-geography.ts';
import {dateInSpain} from '../normalize.ts';
import type {CityResolver} from './bizneo.ts';
import {attribute,descendants,documentOf,hasClass,textOf} from './html-dom.ts';
import {approximateMunicipalNote} from './shared.ts';

export const elJornaleroListingUrl='https://eljornalero.es/ofertas-trabajo';
const pageSize=9;
const maxPages=40;

interface ListingOffer {id:string;title:string;province:string;cityHint:string;places:number|null;url:string}
export interface ElJornaleroListing {total:number;offers:ListingOffer[];hasNext:boolean;rows:number}

function detailUrl(raw:string):{id:string;url:string} {
 const url=new URL(raw,elJornaleroListingUrl);
 const match=/^\/ofertas-trabajo\/(\d+)-[a-z0-9-]+$/i.exec(url.pathname);
 if(url.protocol!=='https:'||url.hostname!=='eljornalero.es'||url.port||url.username||url.password||url.search||url.hash||!match)
  throw new TypeError('URL de oferta El Jornalero no autorizada');
 return {id:match[1]!,url:url.href};
}

export function parseElJornaleroListing(html:string,expectedPage:number):ElJornaleroListing {
 if(!Number.isSafeInteger(expectedPage)||expectedPage<1||expectedPage>maxPages)throw new TypeError('Página El Jornalero inválida');
 const document=documentOf(html);
 const count=descendants(document,element=>hasClass(element,'results_count'))[0];
 const total=Number(/^(\d+)\s+ofertas disponibles/i.exec(count?textOf(count):'')?.[1]);
 const current=descendants(document,element=>hasClass(element,'page-current'))[0];
 if(!Number.isSafeInteger(total)||total<1||total>maxPages*pageSize||
  Number(current?textOf(current):NaN)!==expectedPage||expectedPage>Math.ceil(total/pageSize))
  throw new TypeError('Total o página El Jornalero inválida');
 const grid=descendants(document,element=>hasClass(element,'offers_grid'))[0];
 const cards=grid?descendants(grid,element=>element.tagName==='article'&&hasClass(element,'job-item')):[];
 const hasNext=expectedPage*pageSize<total;
 if(cards.length<1||cards.length>pageSize||(hasNext&&cards.length!==pageSize)||
  (!hasNext&&Math.abs((expectedPage-1)*pageSize+cards.length-total)>Math.max(2,Math.ceil(total*.02))))
  throw new TypeError('Página El Jornalero incompleta');
 const offers=cards.map(card=>{
  const link=descendants(card,element=>element.tagName==='a'&&descendants(element,child=>child.tagName==='h2'&&hasClass(child,'job-title')).length>0)[0];
  if(!link)throw new TypeError('Oferta El Jornalero sin enlace');
  const {id,url}=detailUrl(attribute(link,'href')??'');
  const title=textOf(link);
  if(!title)throw new TypeError('Oferta El Jornalero sin título');
  const details=descendants(card,element=>hasClass(element,'job-details'))[0];
  const locationDetails=details?descendants(details,element=>hasClass(element,'job-detail')):[];
  const province=locationDetails[1]?textOf(locationDetails[1]):'';
  const conditions=descendants(card,element=>hasClass(element,'job-conditions'))[0];
  const placesMatch=/(\d+)\s+vacantes?/i.exec(conditions?textOf(conditions):'');
  const places=placesMatch?Number(placesMatch[1]):null;
  const cityHint=title.split(/\s*-\s*/).at(-1)?.replace(/\s*\([^)]*\)\s*$/,'').trim()??'';
  return {id,title,province,cityHint,places,url};
 });
 if(new Set(offers.map(offer=>offer.id)).size!==offers.length)
  throw new TypeError('Ofertas El Jornalero duplicadas');
 return {total,offers,hasNext,rows:cards.length};
}

function adaptOffer(offer:ListingOffer,checkedAt:string,resolveCity:CityResolver):PublicJob|null {
 const province=canonicalSpanishProvince(offer.province);
 if(!province)return null;
 const resolved=offer.cityHint?resolveCity(offer.cityHint,province.name):null;
 const coherent=resolved?.province===province.name;
 return {
  kind:'job',sourceId:'el-jornalero-oficial',source:'El Jornalero · portal de ofertas',id:'EL-JORNALERO-'+offer.id,
  title:offer.title,employer:'El Jornalero (portal de ofertas)',city:coherent&&resolved?resolved.city:province.name,
  province:province.name,region:province.region,category:'otros',categoryLabel:'Agricultura y campo',
  regime:'Oferta de empleo',places:offer.places,
  paragraphs:['Oferta del sector agrario anunciada en El Jornalero.','Consulta las condiciones, la vigencia y la candidatura en la ficha original.'],
  sourceUrl:offer.url,publishedAt:dateInSpain(checkedAt),dateKind:'observed',checkedAt,
  closingDate:null,salary:null,applicationRegistration:'external_required',selection:null,
  location:coherent&&resolved?.location?{...resolved.location,note:approximateMunicipalNote}:null,
 };
}

export async function fetchElJornaleroOffers(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch):Promise<PublicJob[]> {
 const offers:ListingOffer[]=[];
 const ids=new Set<string>();
 let firstTotal=0;
 let current:ElJornaleroListing;
 let page=1;
 do {
  if(page>maxPages)throw new TypeError('Límite de páginas El Jornalero superado');
  if(page>1&&fetchImpl===fetch)await new Promise(resolve=>setTimeout(resolve,800));
  const url=new URL(elJornaleroListingUrl);url.searchParams.set('page',String(page));
  const html=await retryTransient(()=>fetchHtml(url.href,{fetchImpl,maxBytes:500_000}));
  current=parseElJornaleroListing(html,page);
  if(page===1)firstTotal=current.total;
  if(Math.abs(current.total-firstTotal)>Math.max(2,Math.ceil(firstTotal*.02)))
   throw new TypeError('Variación de total El Jornalero excesiva');
  for(const offer of current.offers) {
   if(ids.has(offer.id))throw new TypeError('Ofertas El Jornalero duplicadas entre páginas');
   ids.add(offer.id);offers.push(offer);
  }
  page++;
 } while(current.hasNext);
 if(Math.abs(offers.length-current.total)>Math.max(2,Math.ceil(firstTotal*.02)))
  throw new TypeError('Captura El Jornalero incompleta');
 return offers.flatMap(offer=>{
  const adapted=adaptOffer(offer,checkedAt,resolveCity);
  return adapted?[adapted]:[];
 });
}

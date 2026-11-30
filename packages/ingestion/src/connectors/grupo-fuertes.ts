import type { PublicJob } from '../model.ts';
import { fetchHtml, retryTransient } from '../http.ts';
import { canonicalSpanishProvince } from '../national-geography.ts';
import type { CityResolver } from './bizneo.ts';
import { attribute, descendants, documentOf, hasClass, textOf } from './html-dom.ts';
import { approximateMunicipalNote } from './shared.ts';

export interface GrupoFuertesListedOffer { readonly id:string; readonly url:string; readonly title:string; readonly employer:string }
export interface GrupoFuertesPage { readonly offers:GrupoFuertesListedOffer[]; readonly total:number }

const hostname='jobs.grupofuertes.com';
const pageSize=25;
const maxPages=80;

function validatedJobUrl(raw:string):{id:string;url:string} {
  const url=new URL(raw,`https://${hostname}`);
  const match=/^\/job\/[^/]+\/(\d+)\/$/.exec(url.pathname);
  if(url.protocol!=='https:'||url.hostname!==hostname||url.port||url.username||url.password||
    url.search||url.hash||!match) throw new TypeError('URL Grupo Fuertes no autorizada');
  return {id:match[1]!,url:url.href};
}

export function parseGrupoFuertesListing(html:string,startrow:number):GrupoFuertesPage {
  const document=documentOf(html);
  const label=descendants(document,element=>hasClass(element,'paginationLabel'))[0];
  const match=label?/Resultados\s+(\d+)\s*[–-]\s*(\d+)\s+de\s+(\d+)/iu.exec(textOf(label)):null;
  if(!match) throw new TypeError('Paginación Grupo Fuertes ausente');
  const start=Number(match[1]),end=Number(match[2]),total=Number(match[3]);
  if(!Number.isSafeInteger(startrow)||startrow<0||start!==startrow+1||
    !Number.isSafeInteger(total)||total<1||total>pageSize*maxPages||
    end!==Math.min(startrow+pageSize,total)) throw new TypeError('Paginación Grupo Fuertes inválida');
  const rows=descendants(document,element=>element.tagName==='tr'&&hasClass(element,'data-row'));
  if(rows.length!==end-start+1) throw new TypeError('Página Grupo Fuertes incompleta');
  const ids=new Set<string>();
  const offers=rows.map(row=>{
    const link=descendants(row,element=>element.tagName==='a'&&hasClass(element,'jobTitle-link'))[0];
    const raw=link&&attribute(link,'href');
    const title=link&&textOf(link);
    const facility=descendants(row,element=>element.tagName==='td'&&hasClass(element,'colFacility'))[0];
    const employer=facility?textOf(facility):'';
    if(!raw||!title||!employer) throw new TypeError('Fila Grupo Fuertes incompleta');
    const {id,url}=validatedJobUrl(raw);
    if(ids.has(id)) throw new TypeError('Oferta Grupo Fuertes duplicada');
    ids.add(id);
    return {id,url,title,employer};
  });
  return {offers,total};
}

export function adaptGrupoFuertesDetail(
  offer:GrupoFuertesListedOffer,html:string,checkedAt:string,resolveCity:CityResolver,
):PublicJob|null {
  const document=documentOf(html);
  const canonical=descendants(document,element=>element.tagName==='link'&&attribute(element,'rel')==='canonical')[0];
  if(!canonical||attribute(canonical,'href')!==offer.url) throw new TypeError('URL del detalle Grupo Fuertes no coincide');
  const shell=descendants(document,element=>hasClass(element,'jobDisplayShell'))[0];
  if(!shell) throw new TypeError('Detalle Grupo Fuertes inválido');
  const meta=(name:string)=>descendants(shell,element=>element.tagName==='meta'&&attribute(element,'itemprop')===name)
    .map(element=>attribute(element,'content')?.trim()??'');
  const titleNode=descendants(shell,element=>attribute(element,'itemprop')==='title')[0];
  if(!titleNode||textOf(titleNode)!==offer.title) throw new TypeError('Detalle Grupo Fuertes: título distinto');
  const countries=meta('addressCountry');
  const streetCountries=meta('streetAddress').filter(value=>/^[A-Z]{2}$/.test(value));
  const country=countries.length===1?countries[0]:countries.length===0&&streetCountries.length===1?streetCountries[0]:null;
  if(!country||countries.length>1||streetCountries.some(value=>value!==country))
    throw new TypeError(`País Grupo Fuertes ausente o ambiguo: ${offer.id}`);
  if(country!=='ES') return null;
  const posted=Date.parse(meta('datePosted')[0]??'');
  if(!Number.isFinite(posted)||posted>Date.parse(checkedAt)+86_400_000) throw new TypeError('Fecha Grupo Fuertes inválida');
  const rawCity=meta('addressLocality')[0]??'';
  const cityParts=/^(.+?)\s*\(([^)]+)\)$/.exec(rawCity);
  const city=cityParts?.[1]?.trim()||rawCity||'Sin localidad verificada';
  const provinceHint=cityParts?.[2]?.trim();
  const hintedProvince=provinceHint?canonicalSpanishProvince(provinceHint):null;
  const resolved=city==='Sin localidad verificada'?null:resolveCity(city,hintedProvince?.name);
  const verified=hintedProvince&&resolved?.province!==hintedProvince.name?null:resolved;
  const location=verified?.location?{...verified.location,note:approximateMunicipalNote}:null;
  return {
    kind:'job',sourceId:'successfactors-grupo-fuertes',source:'Grupo Fuertes · empleo oficial',
    id:`GRUPOFUERTES-${offer.id}`,title:offer.title,employer:offer.employer,city,
    province:verified?.province??hintedProvince?.name??'Sin verificar',
    region:verified?.region??hintedProvince?.region??'España',
    category:'otros',categoryLabel:'Otros sectores',regime:'Oferta de empleo',places:null,
    paragraphs:['Consulta la oferta y presenta tu candidatura en la web oficial de Grupo Fuertes.'],
    sourceUrl:offer.url,publishedAt:new Date(posted).toISOString().slice(0,10),checkedAt,
    closingDate:null,salary:null,applicationRegistration:'external_required',selection:null,location,
  };
}

export async function fetchGrupoFuertesOffers(
  checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch,
):Promise<PublicJob[]> {
  const seen=new Set<string>();
  const listed:GrupoFuertesListedOffer[]=[];
  let total:number|null=null;
  for(let startrow=0;total===null||startrow<total;startrow+=pageSize) {
    const url=new URL('/search/',`https://${hostname}`);
    url.searchParams.set('q','');
    url.searchParams.set('sortColumn','referencedate');
    url.searchParams.set('sortDirection','desc');
    if(startrow) url.searchParams.set('startrow',String(startrow));
    const page=parseGrupoFuertesListing(await retryTransient(()=>fetchHtml(url.href,{fetchImpl})),startrow);
    if(total!==null&&page.total!==total) throw new TypeError('Paginación Grupo Fuertes cambió durante la captura');
    total=page.total;
    for(const offer of page.offers) {
      if(seen.has(offer.id)) throw new TypeError('Oferta Grupo Fuertes duplicada entre páginas');
      seen.add(offer.id);
      listed.push(offer);
    }
  }
  if(listed.length!==total) throw new TypeError('Paginación Grupo Fuertes incompleta');
  const jobs:PublicJob[]=[];
  for(let index=0;index<listed.length;index+=5) {
    const batch=await Promise.all(listed.slice(index,index+5).map(async offer=>
      adaptGrupoFuertesDetail(offer,await retryTransient(()=>fetchHtml(offer.url,{fetchImpl})),checkedAt,resolveCity)));
    jobs.push(...batch.filter((job):job is PublicJob=>job!==null));
  }
  if(!jobs.length) throw new TypeError('Sin ofertas Grupo Fuertes en España verificables');
  return jobs;
}

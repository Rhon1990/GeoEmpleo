import type {PublicJob} from '../model.ts';
import {fetchHtml,retryTransient} from '../http.ts';
import {dateInSpain} from '../normalize.ts';
import {attribute,descendants,documentOf,hasClass,textOf} from './html-dom.ts';
import type {CityResolver} from './bizneo.ts';

export const manpowerListingUrl='https://www.manpower.es/es/all-jobs';
const manpowerSearchUrl='https://www.manpower.es/api/services/Jobs/searchjobs';
const manpowerSearchLimit=1000;
interface ManpowerOffer {id:string;title:string;url:string}
interface ManpowerSearchOffer extends ManpowerOffer {city:string|null;publishedAt:string|null}

function validateDetailUrl(raw:string):{id:string;url:string} {
 const url=new URL(raw,manpowerListingUrl);
 const match=/^\/es\/empleos\/[a-z0-9-]+\/[a-z0-9-]+\/(\d{5,8})$/.exec(url.pathname);
 if(url.protocol!=='https:'||url.hostname!=='www.manpower.es'||url.port||url.username||url.password||
  url.search||url.hash||!match)throw new TypeError('URL de oferta Manpower no autorizada');
 return {id:match[1]!,url:url.href};
}

export function parseManpowerListing(html:string):ManpowerOffer[] {
 const document=documentOf(html);
 const title=descendants(document,element=>element.tagName==='title')[0];
 const h1=descendants(document,element=>element.tagName==='h1')[0];
 if(!title||textOf(title)!=='Ver todos los trabajos de Manpower en España | Manpower'||
  !h1||textOf(h1)!=='Encuentra todos los empleos de Manpower')
  throw new TypeError('Listado Manpower no reconocido');
 const links=descendants(document,element=>element.tagName==='a'&&hasClass(element,'seo-job-link'));
 if(links.length<300||links.length>2000)throw new TypeError('Listado Manpower incompleto');
 const offers=links.map(link=>{
  const detail=validateDetailUrl(attribute(link,'href')??'');
  const title=textOf(link);
  if(!title)throw new TypeError('Oferta Manpower sin título');
  return {...detail,title};
 });
 if(new Set(offers.map(offer=>offer.id)).size!==offers.length)
  throw new TypeError('Ofertas Manpower duplicadas');
 return offers;
}

function parseManpowerSearchResults(input:unknown):ManpowerSearchOffer[] {
 if(!input||typeof input!=='object'||Array.isArray(input)) throw new TypeError('Respuesta masiva Manpower inválida');
 const rows=(input as Record<string,unknown>).jobsItems;
 if(!Array.isArray(rows)||rows.length<1||rows.length>=manpowerSearchLimit) throw new TypeError('Respuesta masiva Manpower incompleta');
 const offers=rows.map((value):ManpowerSearchOffer=>{
  if(!value||typeof value!=='object'||Array.isArray(value)) throw new TypeError('Oferta masiva Manpower inválida');
  const row=value as Record<string,unknown>;
  const detail=validateDetailUrl(typeof row.jobURL==='string'?row.jobURL:'');
  if(String(row.jobID)!==detail.id||typeof row.jobTitle!=='string'||!row.jobTitle.trim()) throw new TypeError('Oferta masiva Manpower inválida');
  const city=typeof row.jobLocation==='string'?row.jobLocation.trim():'';
  if(city.length>160) throw new TypeError('Localidad Manpower inválida');
  let publishedAt:string|null=null;
  if(typeof row.publishfromDate==='string'&&row.publishfromDate.trim()){
   const timestamp=Date.parse(row.publishfromDate);
   if(!Number.isFinite(timestamp)) throw new TypeError('Fecha Manpower inválida');
   publishedAt=new Date(timestamp).toISOString().slice(0,10);
  }
  return {...detail,title:row.jobTitle.trim(),city:city||null,publishedAt};
 });
 if(new Set(offers.map(offer=>offer.id)).size!==offers.length) throw new TypeError('Ofertas masivas Manpower duplicadas');
 return offers;
}

async function fetchManpowerSearchResults(fetchImpl:typeof fetch):Promise<ManpowerSearchOffer[]> {
 const response=await retryTransient(()=>fetchImpl(manpowerSearchUrl,{
  method:'POST',headers:{accept:'application/json, text/plain, */*','content-type':'application/json',origin:'https://www.manpower.es',referer:'https://www.manpower.es/es/buscar-trabajo'},
  body:JSON.stringify({filter:{page:'1',searchKeyword:'',offset:0,totalCount:0,limit:manpowerSearchLimit,searchkeyword:'',haslocation:false,language:'es'}}),
  redirect:'error',signal:AbortSignal.timeout(40_000),
 }));
 if(!response.ok){await response.body?.cancel();throw new Error(`HTTP ${response.status}`);}
 if(!response.headers.get('content-type')?.toLowerCase().includes('json')){await response.body?.cancel();throw new TypeError('Manpower no devolvió JSON');}
 const text=await response.text();
 if(text.length>8_000_000) throw new TypeError('Respuesta masiva Manpower demasiado grande');
 let data:unknown;
 try{data=JSON.parse(text);}catch{throw new TypeError('Respuesta masiva Manpower inválida');}
 return parseManpowerSearchResults(data);
}

export async function fetchManpowerOffers(checkedAt:string,fetchImpl:typeof fetch=fetch,resolveCity:CityResolver=()=>null):Promise<PublicJob[]> {
 const html=await retryTransient(()=>fetchHtml(manpowerListingUrl,{fetchImpl,maxBytes:900_000}));
 const listed=parseManpowerListing(html);
 const search=await fetchManpowerSearchResults(fetchImpl);
 const searchById=new Map(search.map(offer=>[offer.id,offer]));
 const matches=listed.filter(offer=>searchById.has(offer.id)).length;
 if(matches<Math.ceil(listed.length*.9)) throw new TypeError('Resultados de búsqueda Manpower incompletos');
 const observed=dateInSpain(checkedAt);
 return listed.map(offer=>{
  const details=searchById.get(offer.id);
  const sourceCity=details?.city??null;
  const resolved=sourceCity?resolveCity(sourceCity):null;
  const publishedAt=details?.publishedAt??observed;
  return {
  kind:'job',sourceId:'manpower-oficial',source:'Manpower · portal oficial',
  id:'MANPOWER-'+offer.id,title:offer.title,employer:'Manpower (intermediaria)',
  city:resolved?.city??sourceCity??'España',province:resolved?.province??'Sin verificar',region:resolved?.region??'España',category:'otros',categoryLabel:'Otros sectores',
  regime:'Oferta de empleo',places:null,
  paragraphs:['Oferta publicada en el portal oficial de Manpower.',...(sourceCity?[`Localidad indicada por Manpower: ${sourceCity}.`]:['La localidad no aparece en los datos del buscador de Manpower.']),'Consulta las condiciones y la vigencia en la ficha original.'],
  sourceUrl:offer.url,publishedAt,...(details?.publishedAt?{}:{dateKind:'observed' as const}),checkedAt,closingDate:null,salary:null,
  applicationRegistration:'external_required' as const,selection:null,location:resolved?.location??null,
 };
 });
}

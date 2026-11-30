import type {PublicJob} from '../model.ts';
import {fetchHtml,retryTransient} from '../http.ts';
import {dateInSpain} from '../normalize.ts';
import {attribute,descendants,documentOf,hasClass,textOf} from './html-dom.ts';

export const manpowerListingUrl='https://www.manpower.es/es/all-jobs';
interface ManpowerOffer {id:string;title:string;url:string}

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

export async function fetchManpowerOffers(checkedAt:string,fetchImpl:typeof fetch=fetch):Promise<PublicJob[]> {
 const html=await retryTransient(()=>fetchHtml(manpowerListingUrl,{fetchImpl,maxBytes:900_000}));
 const observed=dateInSpain(checkedAt);
 return parseManpowerListing(html).map(offer=>({
  kind:'job',sourceId:'manpower-oficial',source:'Manpower · portal oficial',
  id:'MANPOWER-'+offer.id,title:offer.title,employer:'Manpower (intermediaria)',
  city:'España',province:'Sin verificar',region:'España',category:'otros',categoryLabel:'Otros sectores',
  regime:'Oferta de empleo',places:null,
  paragraphs:['Oferta incluida en el listado de empleo de Manpower España.','El listado no indica localidad; consulta ubicación, condiciones y vigencia en la ficha original.'],
  sourceUrl:offer.url,publishedAt:observed,dateKind:'observed',checkedAt,closingDate:null,salary:null,
  applicationRegistration:'external_required',selection:null,location:null,
 }));
}

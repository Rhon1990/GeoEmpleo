import type {PublicJob} from '../model.ts';
import {fetchHtml,retryTransient} from '../http.ts';
import {canonicalSpanishProvince} from '../national-geography.ts';
import {dateInSpain} from '../normalize.ts';
import type {CityResolver} from './bizneo.ts';
import {attribute,descendants,documentOf,textOf} from './html-dom.ts';
import {approximateMunicipalNote} from './shared.ts';

export const tragsaListingUrl='https://www.tragsa.es/es/equipo-humano/unete-a-nuestro-equipo/ofertas-empleo-temporal/Paginas/ofertas-especificas.aspx';
interface ListingOffer {id:string;title:string;employer:'Tragsa'|'Tragsatec';places:number;closingDate:string;url:string}

function isoSpanishDate(raw:string):string {
 const match=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw);
 if(!match)throw new TypeError('Plazo Tragsa inválido');
 const [,day,month,year]=match;
 const date=new Date(Date.UTC(Number(year),Number(month)-1,Number(day)));
 const iso=date.toISOString().slice(0,10);
 if(iso!==year+'-'+month+'-'+day)throw new TypeError('Plazo Tragsa inválido');
 return iso;
}

function detailUrl(raw:string,id:string):string {
 const url=new URL(raw,tragsaListingUrl);
 if(url.protocol!=='https:'||url.hostname!=='www.tragsa.es'||url.port||url.username||url.password||
  url.pathname!=='/_layouts/15/GrupoTragsa/ficha-oferta-empleo.aspx'||url.hash||
  url.searchParams.size!==2||url.searchParams.get('tipo')!=='FTG'||url.searchParams.get('jobid')!==id)
  throw new TypeError('Enlace o ID Tragsa no autorizado');
 return url.href;
}

export function parseTragsaListing(html:string):ListingOffer[] {
 const document=documentOf(html);
 const table=descendants(document,element=>element.tagName==='table').find(table=>{
  const headers=descendants(table,element=>element.tagName==='th').map(textOf);
  return headers.join('|')==='Oferta|Código oferta|Empresa|Nº de puestos|Tipo|Fecha límite envío de CV';
 });
 if(!table)throw new TypeError('Tabla Tragsa incompleta');
 const rows=descendants(table,element=>element.tagName==='tr').filter(row=>descendants(row,element=>element.tagName==='td').length>0);
 if(rows.length<1||rows.length>1000)throw new TypeError('Tabla Tragsa vacía o incompleta');
 const offers=rows.map(row=>{
  const cells=descendants(row,element=>element.tagName==='td');
  if(cells.length!==6)throw new TypeError('Fila Tragsa incompleta');
  const link=descendants(cells[0]!,element=>element.tagName==='a')[0];
  const id=textOf(cells[1]!);
  const title=link?textOf(link):'';
  const employer=textOf(cells[2]!);
  const places=Number(textOf(cells[3]!));
  if(!/^\d+$/.test(id)||!title||!['Tragsa','Tragsatec'].includes(employer)||
   !Number.isSafeInteger(places)||places<1||places>10000||!link)
   throw new TypeError('Fila Tragsa incompleta');
  return {id,title,employer:employer as ListingOffer['employer'],places,
   closingDate:isoSpanishDate(textOf(cells[5]!)),url:detailUrl(attribute(link,'href')??'',id)};
 });
 if(new Set(offers.map(offer=>offer.id)).size!==offers.length)throw new TypeError('Ofertas Tragsa duplicadas');
 return offers;
}

function locationFromTitle(title:string,resolveCity:CityResolver) {
 const hint=/\(([^()]*)\)\s*$/.exec(title)?.[1]?.trim();
 if(!hint||/[;/]|\s+y\s+/i.test(hint))return null;
 const parts=hint.split(',').map(part=>part.trim()).filter(Boolean);
 if(parts.length>2||parts.length===0)return null;
 const province=parts.length===2?canonicalSpanishProvince(parts[1]!):canonicalSpanishProvince(parts[0]!);
 const resolved=parts.length===2
  ?province?resolveCity(parts[0]!,province.name):null
  :province?resolveCity(parts[0]!,province.name):resolveCity(parts[0]!);
 return resolved&&(!province||resolved.province===province.name)?resolved:null;
}

export async function fetchTragsaOffers(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch):Promise<PublicJob[]> {
 const html=await retryTransient(()=>fetchHtml(tragsaListingUrl,{fetchImpl,maxBytes:600_000}));
 return parseTragsaListing(html).filter(offer=>offer.closingDate>=dateInSpain(checkedAt)).map(offer=>{
  const resolved=locationFromTitle(offer.title,resolveCity);
  return {
   kind:'job',sourceId:'tragsa-oficial',source:'Grupo Tragsa · portal oficial',id:'TRAGSA-'+offer.id,
   title:offer.title,employer:offer.employer,city:resolved?.city??'España',
   province:resolved?.province??'Sin verificar',region:resolved?.region??'España',
   category:'otros',categoryLabel:'Otros sectores',regime:'Oferta de empleo',places:offer.places,
   paragraphs:['Oferta temporal publicada por '+offer.employer+'.','Consulta requisitos, plazo y candidatura en la ficha oficial.'],
   sourceUrl:offer.url,publishedAt:dateInSpain(checkedAt),dateKind:'observed' as const,checkedAt,
   closingDate:offer.closingDate,salary:null,applicationRegistration:'external_required' as const,selection:null,
   location:resolved?.location?{...resolved.location,note:approximateMunicipalNote}:null,
  };
 });
}

import type {PublicJob} from '../model.ts';
import {fetchHtml,fetchJson,retryTransient} from '../http.ts';
import {canonicalSpanishProvince} from '../national-geography.ts';
import {dateInSpain} from '../normalize.ts';
import type {CityResolver} from './bizneo.ts';
import {attribute,descendants,documentOf,hasClass,textOf} from './html-dom.ts';
import {approximateMunicipalNote,isoDate,record,requiredText} from './shared.ts';
import {parseSuccessFactorsListing,type SuccessFactorsBoard} from './successfactors.ts';

export const galpListingUrl='https://jobs.galp.com/search/?q=&locationsearch=';
export const moeveListingUrl='https://jobs.moeveglobal.com/search/?q=&locationsearch=';
export const moeveStationsListingUrl='https://moeveglobalempleoestacionesdeservicio.com/ofertas';
const filmijob='https://filmijob.com/api/v1/public';
const maxJobs=2000;
const galpBoard:SuccessFactorsBoard={sourceId:'galp-oficial',hostname:'jobs.galp.com',employer:'Galp',listingPath:'/search/',jobPathPattern:/^\/job\/[^/]+\/\d+\/$/,category:'otros',categoryLabel:'Energía y movilidad',sourceLabel:'Galp · portal oficial',pageSize:25,maxPages:80};

export interface EnergyCaptureReport {
 readonly received:number;readonly spanish:number;readonly published:number;readonly municipalPoints:number;readonly excluded:number;
 readonly boards:readonly {name:string;received:number;spanish:number;published:number;pages:number}[];
}
export interface EnergyCapture {readonly jobs:PublicJob[];readonly report:EnergyCaptureReport}

function capture(jobs:PublicJob[],boards:EnergyCaptureReport['boards']):EnergyCapture {
 const received=boards.reduce((sum,board)=>sum+board.received,0);
 const spanish=boards.reduce((sum,board)=>sum+board.spanish,0);
 return {jobs,report:{received,spanish,published:jobs.length,municipalPoints:jobs.filter(job=>job.location).length,excluded:received-jobs.length,boards}};
}

function portalDate(raw:string,checkedAt:string):string {
 const match=/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(raw.trim());
 const date=match?`${match[3]!.length===2?'20':''}${match[3]}-${match[2]!.padStart(2,'0')}-${match[1]!.padStart(2,'0')}`:raw;
 const valid=isoDate(date,'energía');
 if(Date.parse(valid)>Date.parse(checkedAt)+86_400_000)throw new TypeError('Fecha energía futura');
 return valid;
}

function titleMunicipality(title:string,province:string|undefined,resolveCity:CityResolver) {
 if(/\b(remot[oa]|teletrabajo|remote)\b|\s[\/+&]\s|\s(?:y|or)\s/i.test(title))return null;
 const clean=title.replace(/\s*\([^)]*\)\s*$/,'').trim();
 const words=clean.split(/\s+/);
 for(let length=Math.min(words.length,6);length>=1;length--) {
  const found=resolveCity(words.slice(-length).join(' ').replace(/^[,.;:-]+|[,.;:]+$/g,''),province);
  if(found&&(!province||found.province===province))return found;
 }
 return null;
}

function factualJob(input:{id:string;employer:'Moeve'|'Galp';title:string;url:string;publishedAt:string;dateKind?:'observed';city?:string;province?:string;closingDate?:string|null;places?:number|null;contract?:string},checkedAt:string,resolveCity:CityResolver):PublicJob {
 const remote=/\b(remot[oa]|teletrabajo|remote)\b/i.test(`${input.title} ${input.city??''}`);
 const hint=input.province?canonicalSpanishProvince(input.province):null;
 const rawCity=input.city?.trim();
 const multiple=rawCity&&/[,;/+&]|\s(?:y|or)\s/i.test(rawCity);
 const resolved=remote||multiple?null:rawCity?resolveCity(rawCity,hint?.name):titleMunicipality(input.title,hint?.name,resolveCity);
 const verified=hint&&resolved?.province!==hint.name?null:resolved;
 return {kind:'job',sourceId:input.employer==='Galp'?'galp-oficial':'moeve-oficial',source:`${input.employer} · portal oficial`,id:input.id,title:input.title,employer:input.employer,
  city:verified?.city??rawCity??'Sin localidad verificada',province:verified?.province??hint?.name??'Sin verificar',region:verified?.region??hint?.region??'España',
  category:'otros',categoryLabel:'Energía y movilidad',regime:remote?'Remoto':'Oferta de empleo',places:input.places??null,
  ...(input.contract?{employmentHints:{contract:input.contract}}:{}),
  paragraphs:[`Consulta los requisitos, condiciones y vigencia de esta oferta en el portal oficial de ${input.employer}.`],sourceUrl:input.url,publishedAt:input.publishedAt,...(input.dateKind?{dateKind:input.dateKind}:{}),checkedAt,
  closingDate:input.closingDate??null,salary:null,applicationRegistration:'external_required',selection:null,
  location:verified?.location?{...verified.location,note:approximateMunicipalNote}:null};
}

function galpPage(html:string,start:number) {
 const document=documentOf(html);
 const table=descendants(document,node=>node.tagName==='table'&&attribute(node,'id')==='searchresults')[0];
 const range=/resultados\s+(\d+)\s+a\s+(\d+)\s+de\s+(\d+)/iu.exec(table?attribute(table,'aria-label')??'':'');
 if(!range)throw new TypeError('Paginación Galp sin total verificable');
 const first=Number(range[1]),last=Number(range[2]),total=Number(range[3]);
 const rows=descendants(document,node=>node.tagName==='tr'&&hasClass(node,'data-row'));
 if(total===0){
  if(start!==0||first!==0||last!==0||rows.length)throw new TypeError('Paginación Galp vacía inválida');
  return {total,offers:[],observedUrls:[]};
 }
 if(total<1||total>maxJobs||first!==start+1||last!==Math.min(start+25,total))throw new TypeError('Paginación Galp inválida');
 if(rows.length!==last-first+1)throw new TypeError('Página Galp incompleta');
 const countries=new Map<string,string>();
 for(const row of rows) {
  const link=descendants(row,node=>node.tagName==='a'&&hasClass(node,'jobTitle-link'))[0];
  const location=descendants(row,node=>node.tagName==='td'&&hasClass(node,'colLocation'))[0];
  const raw=location?textOf(location):'';
  const country=/(?:^|,\s*)([A-Z]{2})(?:,\s*[\d-]+)?$/u.exec(raw)?.[1];
  const href=link&&attribute(link,'href');
  if(!href||!country)throw new TypeError('País Galp ausente o ambiguo');
  countries.set(new URL(href,galpListingUrl).href,country);
 }
 // Reuse the shared official URL, duplicate and row validation; Galp country-only cells need the explicit filter above.
 const parsed=parseSuccessFactorsListing(html,galpBoard);
 const offers=parsed.offers.filter(offer=>countries.get(offer.url)==='ES').map(offer=>({...offer,city:/^(?:ES|PT)(?:,.*)?$/.test(offer.city)?'':offer.city}));
 return {total,offers,observedUrls:parsed.observedUrls};
}

export async function fetchGalpCapture(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch):Promise<EnergyCapture> {
 const jobs:PublicJob[]=[];const seen=new Set<string>();let total:number|null=null;let pages=0;
 for(let start=0;total===null||start<total;start+=25) {
  const url=new URL(galpListingUrl);if(start)url.searchParams.set('startrow',String(start));
  const page=galpPage(await retryTransient(()=>fetchHtml(url.href,{fetchImpl})),start);
  if(total!==null&&total!==page.total)throw new TypeError('Total Galp cambió durante la captura');
  total=page.total;pages++;
  for(const url of page.observedUrls){const id=/\/(\d+)\/$/.exec(new URL(url).pathname)![1]!;if(seen.has(id))throw new TypeError('ID Galp duplicado entre páginas');seen.add(id);}
  for(const offer of page.offers)jobs.push(factualJob({id:`GALP-${/\/(\d+)\/$/.exec(new URL(offer.url).pathname)![1]}`,employer:'Galp',title:offer.title,url:offer.url,publishedAt:portalDate(offer.listedDate,checkedAt),city:offer.city||undefined,province:offer.provinceHint??undefined},checkedAt,resolveCity));
 }
 if(seen.size!==total)throw new TypeError('Captura Galp incompleta');
 return capture(jobs,[{name:'Galp SuccessFactors: catálogo completo, país ES',received:seen.size,spanish:jobs.length,published:jobs.length,pages}]);
}

async function corporateMoeve(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch) {
 const jobs:PublicJob[]=[];const seen=new Set<string>();let total:number|null=null;let pages=0;let spanish=0;
 for(let page=0;total===null||page*10<total;page++) {
  const postFetch:typeof fetch=(url,init)=>fetchImpl(url,{...init,method:'POST',headers:{accept:'application/json','content-type':'application/json'},body:JSON.stringify({keywords:'',locale:'es_ES',location:'',pageNumber:page,sortBy:'date'})});
  const data=record(await retryTransient(()=>fetchJson('https://jobs.moeveglobal.com/services/recruiting/v1/jobs',{fetchImpl:postFetch})),'Moeve corporativo');
  const count=data.totalJobs;
  if(typeof count!=='number'||!Number.isSafeInteger(count)||count<0||count>maxJobs||!Array.isArray(data.jobSearchResult)||data.jobSearchResult.length!==Math.min(10,count-page*10))throw new TypeError('Página Moeve corporativa incompleta');
  if(total!==null&&total!==count)throw new TypeError('Total Moeve cambió durante la captura');
  total=count;pages++;
  for(const item of data.jobSearchResult) {
   const offer=record(record(item,'Moeve fila').response,'Moeve oferta');
   const id=requiredText(offer.id,'Moeve ID');if(!/^\d+$/.test(id)||seen.has(id))throw new TypeError('ID Moeve inválido o duplicado');seen.add(id);
   if(!Array.isArray(offer.filter10)||offer.filter10.length!==1||typeof offer.filter10[0]!=='string')throw new TypeError('País Moeve ausente o ambiguo');
   if(offer.filter10[0]!=='España')continue;spanish++;
   const title=requiredText(offer.unifiedStandardTitle,'Moeve título');
   const slug=requiredText(offer.unifiedUrlTitle,'Moeve enlace');
   if(/[\/?#\\]/.test(slug))throw new TypeError('URL Moeve no autorizada');
   const url=new URL(`/job/${slug}/${id}-es_ES/`,'https://jobs.moeveglobal.com');
   const publishedAt=portalDate(requiredText(offer.unifiedStandardStart,'Moeve fecha'),checkedAt);
   const closingDate=offer.unifiedStandardEnd?portalDate(requiredText(offer.unifiedStandardEnd,'Moeve cierre'),'9999-12-30'):null;
   if(closingDate&&closingDate<checkedAt.slice(0,10))continue;
   const province=Array.isArray(offer.filter11)&&offer.filter11.length===1&&typeof offer.filter11[0]==='string'?offer.filter11[0]:undefined;
   const localities=offer.sfstd_jobLocation_obj;
   const city=Array.isArray(localities)&&localities.length===1&&typeof localities[0]==='string'?localities[0]:undefined;
   jobs.push(factualJob({id:`MOEVE-${id}`,employer:'Moeve',title,url:url.href,publishedAt,closingDate,city,province},checkedAt,resolveCity));
  }
 }
 if(seen.size!==total)throw new TypeError('Captura Moeve corporativa incompleta');
 return {jobs,board:{name:'Moeve SuccessFactors Unified: catálogo completo, país España',received:seen.size,spanish,published:jobs.length,pages}};
}

async function stationMoeve(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch) {
 const pause=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
 const read=async(path:string)=>{
  let retryAfterMs=2000;
  const trackedFetch:typeof fetch=async(input,init)=>{
   const response=await fetchImpl(input,init);
   if(response.status===429){
    const header=response.headers.get('retry-after');
    const seconds=header===null?NaN:Number(header);
    const until=header===null?NaN:Date.parse(header);
    retryAfterMs=Number.isFinite(seconds)&&seconds>=0?seconds*1000:Number.isFinite(until)?Math.max(0,until-Date.now()):2000;
   }
   return response;
  };
  const fetchPage=()=>fetchJson(`${filmijob}${path}`,{fetchImpl:trackedFetch});
  try{return await fetchPage();}
  catch(error){
   if(!(error instanceof Error))throw error;
   if(error.message==='HTTP 429'){
    if(retryAfterMs>30_000)throw error;
    await pause(retryAfterMs);
   }else if(!(error.message==='fetch failed'||error.name==='AbortError'||error.name==='TimeoutError'||/^HTTP 5\d\d$/.test(error.message)))throw error;
   return fetchPage();
  }
 };
 const binding=record(await read('/resolve?host=moeveglobalempleoestacionesdeservicio.com'),'Moeve estaciones dominio');
 if(binding.mode!=='tenant'||binding.slug!=='moeveglobal')throw new TypeError('Dominio Moeve estaciones no coincide');
 const landing=record(await read('/landing/moeveglobal'),'Moeve estaciones portada');
 if(record(landing.tenant,'Moeve tenant').slug!=='moeveglobal')throw new TypeError('Tenant Moeve no coincide');
 const data=record(await read('/jobs/moeveglobal'),'Moeve estaciones listado');
 if(!Array.isArray(data.data)||typeof landing.jobsCount!=='number'||!Number.isSafeInteger(landing.jobsCount)||landing.jobsCount<0||landing.jobsCount>maxJobs||data.data.length!==landing.jobsCount)throw new TypeError('Listado Moeve estaciones incompleto');
 const jobs:PublicJob[]=[];const seen=new Set<string>();let spanish=0;let detailRequests=0;
 for(const row of data.data) {
  const offer=record(row,'Moeve estación');const id=requiredText(offer.id,'Moeve estación ID');
  if(!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)||seen.has(id))throw new TypeError('ID estación Moeve inválido o duplicado');seen.add(id);
  if(typeof offer.countryCode!=='string'||!/^[A-Z]{2}$/.test(offer.countryCode))throw new TypeError('País estación Moeve ausente');
  if(offer.countryCode!=='ES')continue;spanish++;
  if(offer.type!=='PUBLIC_JOB')throw new TypeError('Tipo estación Moeve no publicable');
  const listedClosing=offer.expiresAt?isoDate(offer.expiresAt,'Moeve estación cierre'):null;
  if(listedClosing&&listedClosing<checkedAt.slice(0,10))continue;
  if(detailRequests++)await pause(250);
  const detail=record(await read(`/jobs/moeveglobal/${id}`),'Moeve estación ficha');
  if(detail.id!==id||detail.title!==offer.title||detail.countryCode!=='ES'||detail.type!=='PUBLIC_JOB'||detail.status!=='PUBLISHED'||detail.company!=='Moeve')throw new TypeError('Ficha estación Moeve no coincide');
  const observed=detail.publishedAt===null;
  const publishedAt=observed?dateInSpain(checkedAt):portalDate(requiredText(detail.publishedAt,'Moeve estación publicación'),checkedAt);
  const closingDate=detail.expiresAt?isoDate(detail.expiresAt,'Moeve estación cierre'):null;
  if(closingDate&&closingDate<checkedAt.slice(0,10))continue;
  const city=typeof detail.locationCity==='string'&&detail.locationCity.trim()?detail.locationCity:undefined;
  const province=typeof detail.province==='string'?detail.province:undefined;
  const places=typeof detail.vacancies==='number'&&Number.isSafeInteger(detail.vacancies)&&detail.vacancies>0?detail.vacancies:null;
  const contract=typeof detail.contractType==='string'&&detail.contractType.trim()?detail.contractType:undefined;
  jobs.push(factualJob({id:`MOEVE-STATION-${id}`,employer:'Moeve',title:requiredText(detail.title,'Moeve estación título'),url:`https://moeveglobalempleoestacionesdeservicio.com/verOferta/${id}`,publishedAt,...(observed?{dateKind:'observed' as const}:{}),closingDate,city,province,places,contract},checkedAt,resolveCity));
 }
 return {jobs,board:{name:'Moeve estaciones Filmijob: listado público completo contrastado con jobsCount',received:seen.size,spanish,published:jobs.length,pages:1}};
}

export async function fetchMoeveCapture(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch):Promise<EnergyCapture> {
 const corporate=await corporateMoeve(checkedAt,resolveCity,fetchImpl);
 const stations=await stationMoeve(checkedAt,resolveCity,fetchImpl);
 return capture([...corporate.jobs,...stations.jobs],[corporate.board,stations.board]);
}

export async function fetchMoeveOffers(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch):Promise<PublicJob[]> {
 return (await fetchMoeveCapture(checkedAt,resolveCity,fetchImpl)).jobs;
}
export async function fetchGalpOffers(checkedAt:string,resolveCity:CityResolver,fetchImpl:typeof fetch=fetch):Promise<PublicJob[]> {
 return (await fetchGalpCapture(checkedAt,resolveCity,fetchImpl)).jobs;
}

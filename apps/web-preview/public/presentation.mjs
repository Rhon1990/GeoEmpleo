export const placesLabel = call => call.places == null ? 'Plazas no publicadas' : `${call.places} ${call.places === 1 ? 'plaza' : 'plazas'}`;
export const formatDate = value => new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/Madrid'}).format(new Date(value));
export const formatDateTime = value => `${formatDate(value)} · ${new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/Madrid'}).format(new Date(value))} h`;
export function offerDates(call) {
 const observed=call.dateKind==='observed';
 return {
  publication:{label:observed?'Detectada en GeoEmpleo360':'Publicación',short:observed?'Detectada':'Publicada',value:formatDate(call.publishedAt)},
  checked:{label:'Última comprobación en GeoEmpleo360',short:'Comprobada',value:formatDate(call.checkedAt)},
 };
}
/** A recent source check does not make an old publication date recent. */
export function offerAgeWarning(call,now=new Date()) {
 const published=Date.parse(call?.publishedAt??'');
 if(!Number.isFinite(published)||now.getTime()-published<=90*86400000)return null;
 return `${call.dateKind==='observed'?'Detección':'Publicación'} antigua · comprueba la vigencia en el origen`;
}
const employerBrands={
  'crit-oficial':{src:'/brands/crit.png',alt:'Grupo Crit'},
  'ferrovial-oficial':{src:'/brands/ferrovial.png',alt:'Ferrovial'},
  'moeve-oficial':{src:'/brands/moeve.png',alt:'Moeve'},
  'bp-oficial':{src:'/brands/bp.svg',alt:'BP'},
  'galp-oficial':{src:'/brands/galp.png',alt:'Galp'},
  'radancy-primark':{src:'/brands/primark.svg',alt:'Primark'},
  'workday-santander':{src:'/brands/santander.png',alt:'Banco Santander'},
  'workday-iberdrola':{src:'/brands/iberdrola.jpg',alt:'Iberdrola'},
  'workday-repsol':{src:'/brands/repsol.jpg',alt:'Repsol'},
  'successfactors-ey':{src:'/brands/ey.png',alt:'EY'},
  'successfactors-telefonica':{src:'/brands/telefonica.png',alt:'Telefónica'},
  'pwc-campus':{src:'/brands/pwc.svg',alt:'PwC'},
  'talentclue-mcdonalds':{src:'/brands/mcdonalds.svg',alt:'McDonald’s'},
  'bizneo-burger-king':{src:'/brands/burger-king.svg',alt:'Burger King'},
  'amrest-kfc':{src:'/brands/kfc.svg',alt:'KFC'},
  'lever-jobandtalent':{src:'/brands/jobandtalent.png',alt:'Job&Talent'},
  'lever-skydance':{src:'/brands/skydance.jpg',alt:'Skydance'},
  'lever-watchguard':{src:'/brands/watchguard.png',alt:'WatchGuard'},
  'lever-adlook':{src:'/brands/adlook.png',alt:'Adlook'},
  'lever-aleph':{src:'/brands/aleph.png',alt:'Aleph'},
  'bizneo-plenergy':{src:'/brands/plenergy.png',alt:'Plenergy'},
  'bizneo-telepizza':{src:'/brands/telepizza.svg',alt:'Telepizza'},
  'successfactors-vithas':{src:'/brands/vithas.png',alt:'Vithas'},
  'successfactors-mapfre':{src:'/brands/mapfre.png',alt:'MAPFRE'},
  'successfactors-capgemini':{src:'/brands/capgemini.png',alt:'Capgemini'},
  'successfactors-melia':{src:'/brands/melia.svg',alt:'Meliá Hotels International'},
  'successfactors-kpmg':{src:'/brands/kpmg.png',alt:'KPMG'},
  'successfactors-deloitte':{src:'/brands/deloitte.png',alt:'Deloitte'},
  'successfactors-ilunion':{src:'/brands/ilunion.jpg',alt:'ILUNION'},
  'teamtailor-dia':{src:'/brands/dia.png',alt:'DIA'},
  'teamtailor-alsea':{src:'/brands/alsea.png',alt:'Alsea'},
  'teamtailor-leroy':{src:'/brands/leroy-merlin.png',alt:'Leroy Merlin'},
  'talentforjobs-alcampo':{src:'/brands/alcampo.png',alt:'Alcampo'},
  'talentclue-decathlon':{src:'/brands/decathlon.png',alt:'Decathlon'},
  'carrefour-talentforjobs':{src:'/brands/carrefour.svg',alt:'Carrefour'},
  'lidl-search-api':{src:'/brands/lidl.svg',alt:'Lidl'},
  'disa-empleo':{src:'/brands/disa.png',alt:'Grupo DISA'},
  'talentclue-quironsalud':{src:'/brands/quironsalud.jpg',alt:'Quirónsalud'},
  'selectminds-eulen':{src:'/brands/eulen.webp',alt:'Grupo Eulen'},
  'taleo-eulen':{src:'/brands/eulen.webp',alt:'Grupo Eulen'},
  'randstad-oficial':{src:'/brands/randstad.svg',alt:'Randstad'},
  'successfactors-clece':{src:'/brands/clece.png',alt:'Clece'},
  'bizneo-domusvi':{src:'/brands/domusvi.png',alt:'DomusVi'},
  'successfactors-indra':{src:'/brands/indra.png',alt:'Indra'},
  'bizneo-coviran':{src:'/brands/coviran.png',alt:'Covirán'},
  'bizneo-iss':{src:'/brands/iss.png',alt:'ISS Facility Services'},
  'bizneo-iman':{src:'/brands/iman.png',alt:'IMAN'},
  'bizneo-faster':{src:'/brands/faster.png',alt:'Faster Empleo'},
  'synergie-oficial':{src:'/brands/synergie.png',alt:'Synergie'},
  'teamtailor-temporing':{src:'/brands/temporing.png',alt:'Temporing'},
  'workday-accenture':{src:'/brands/accenture.svg',alt:'Accenture'},
  'elcorteingles-oficial':{src:'/brands/el-corte-ingles.svg',alt:'El Corte Inglés'},
  'adecco-oficial':{src:'/brands/adecco.svg',alt:'Adecco'},
  'gigroup-oficial':{src:'/brands/gi-group.jpg',alt:'Gi Group'},
  'sacyr-oficial':{src:'/brands/sacyr.png',alt:'Sacyr'},
  'stef-oficial':{src:'/brands/stef.png',alt:'STEF'},
  'mercadona-oficial':{src:'/brands/mercadona.svg',alt:'Mercadona'},
  'acciona-oficial':{src:'/brands/acciona.svg',alt:'Acciona'},
  'elecnor-oficial':{src:'/brands/elecnor.png',alt:'Elecnor'},
  'michael-page-oficial':{src:'/brands/michael-page.svg',alt:'Michael Page'},
  'bizneo-grupo-an':{src:'/brands/grupo-an.png',alt:'Grupo AN'},
  'successfactors-grupo-fuertes':{src:'/brands/grupo-fuertes.jpg',alt:'Grupo Fuertes'},
  'el-jornalero-oficial':{src:'/brands/el-jornalero.svg',alt:'El Jornalero'},
  'tragsa-oficial':{src:'/brands/tragsa.png',alt:'Grupo Tragsa'},
  'manpower-oficial':{src:'/brands/manpower.svg',alt:'Manpower'},
};
export const neutralBrand={src:'/brands/geoempleo-neutral.svg',alt:'GeoEmpleo360'};
export const employerBrand=job=>employerBrands[job.sourceId]??neutralBrand;
export function setBrandImageFallback(image) {
 image.onerror=()=>{
  image.onerror=null;
  image.src=neutralBrand.src;
  image.alt=neutralBrand.alt;
 };
 return image;
}
export function cardVisualTheme(job) {
  if(job.kind==='public_call'||job.category==='administracion')return 'public';
  if(['tecnico','industria','construccion'].includes(job.category))return 'technical';
  return 'local';
}
export function resultSummary(results) {
 const known=results.reduce((total,call)=>total+(call.places??0),0);
 const unknown=results.filter(call=>call.places==null).length;
 if(known===0)return 'Consulta condiciones y vigencia en cada anuncio';
 const format=value=>new Intl.NumberFormat('es-ES',{useGrouping:'always'}).format(value);
 return `${format(known)} plazas indicadas${unknown?` · ${format(unknown)} ${unknown===1?'oferta sin cifra de plazas':'ofertas sin cifra de plazas'}`:''}`;
}
export function resultSummaryForView(results,mapResults,{withoutLocation=false,mapAvailable=false,paginated=false}={}) {
 return resultSummary(paginated||withoutLocation||!mapAvailable?results:mapResults);
}
/** @param {{total:number,catalogTotal?:number,catalogMappedTotal?:number,inventoryTotal?:number,inventoryMappedTotal?:number,mapJobs?:unknown[]}|null} page @param {{hasBounds?:boolean,radiusKm?:number|null,radiusCount?:number|null,withoutLocation?:boolean}} [options] */
export function resultCountPresentation(page,{hasBounds=false,radiusKm=null,radiusCount=null,withoutLocation=false}={}) {
 if(!page)return {title:'Cargando oportunidades…',scope:''};
 const format=value=>new Intl.NumberFormat('es-ES',{useGrouping:'always'}).format(value);
 const total=page.catalogTotal??page.total;
 const inventoryTotal=page.inventoryTotal??total;
 const inventoryMapped=page.inventoryMappedTotal??page.catalogMappedTotal??page.mapJobs?.length??0;
 const inventoryUnmapped=Math.max(0,inventoryTotal-inventoryMapped);
 const totalLabel=`${format(inventoryTotal)} ${inventoryTotal===1?'oferta':'ofertas'} en total`;
 if(withoutLocation) {
  const parts=[totalLabel,`${format(inventoryMapped)} con ubicación verificable`,`${format(inventoryUnmapped)} sin punto en el mapa`];
  return {title:`${format(page.total)} ${page.total===1?'oferta':'ofertas'} sin punto en el mapa`,scope:parts.join(' · ')};
 }
 if(radiusKm!==null&&radiusCount!==null) {
  const title=`${format(radiusCount)} ${radiusCount===1?'oferta real':'ofertas reales'} a ${format(radiusKm)} km${hasBounds?' en la zona visible':''}`;
  const parts=[totalLabel,`${format(inventoryMapped)} con ubicación verificable`];
  if(inventoryUnmapped)parts.push(`${format(inventoryUnmapped)} sin punto en el mapa`);
  return {title,scope:parts.join(' · ')};
 }
 if(hasBounds){
  const parts=[totalLabel,`${format(inventoryMapped)} con ubicación verificable`];
  if(inventoryUnmapped)parts.push(`${format(inventoryUnmapped)} sin punto en el mapa`);
  return {title:`${format(page.total)} ${page.total===1?'oferta visible':'ofertas visibles'}`,scope:inventoryTotal?parts.join(' · '):''};
 }
 const title=`${format(total)} ${total===1?'oferta real':'ofertas reales'}`;
 if(inventoryTotal===0)return {title,scope:''};
 const parts=[`${format(inventoryMapped)} con ubicación verificable`];
 if(inventoryUnmapped)parts.push(`${format(inventoryUnmapped)} sin punto en el mapa`);
 if(inventoryTotal!==total)parts.unshift(totalLabel);
 return {title,scope:parts.join(' · ')};
}
function salaryLabel(salary) {
 if(!salary)return 'Retribución no publicada';
 const number=value=>new Intl.NumberFormat('es-ES',{minimumFractionDigits:0,maximumFractionDigits:2,useGrouping:'always'}).format(value/100);
 const currency=salary.currency==='EUR'||!salary.currency?'€':salary.currency;
 const values=salary.maxMinor!=null&&salary.maxMinor!==salary.minMinor?`${number(salary.minMinor)}–${number(salary.maxMinor)}`:number(salary.minMinor);
 const amount=`${values} ${currency}`;
 const basis=salary.basis==='net'?'netos':'brutos';
 const period={hour:'por hora',month:'al mes',year:'al año'}[salary.period]??salary.period;
 return `${amount} ${basis} ${period}${salary.period==='month'&&salary.paymentsPerYear?` · ${salary.paymentsPerYear} pagas`:''}`;
}
export function jobPresentation(call) {
 const isPublic=call.kind==='public_call';
 const isDirect=call.sourceId==='direct-employer';
 const isFactualIntermediary=call.sourceId==='michael-page-oficial';
 const isFactualSummary=isFactualIntermediary||['crit-oficial','ferrovial-oficial','moeve-oficial','bp-oficial','galp-oficial'].includes(call.sourceId);
 const source=call.source??'Fuente original';
 return {source,sourceLink:isDirect?null:`Ver ${isPublic?'anuncio':'oferta'} original en ${source} ↗`,
 paragraphHeading:isFactualSummary?'Datos básicos de la oferta':'Texto del anuncio publicado',
 note:isFactualIntermediary?'Este es un resumen elaborado por GeoEmpleo360 a partir de datos básicos del listado de Michael Page. Consulta en el origen los requisitos completos, la vigencia y la candidatura.':isFactualSummary?'Este es un resumen elaborado por GeoEmpleo360 a partir de datos básicos del portal oficial. Consulta en el origen los requisitos completos, la vigencia y la candidatura.':isDirect?'Usa el contacto publicado por el anunciante. GeoEmpleo360 revisa el contenido antes de mostrarlo, pero no verifica de forma independiente la identidad, la ubicación ni las condiciones.':isPublic?'El anuncio remite a las bases del proceso. Consulta allí requisitos, solicitud y posibles cambios. El plazo se reproduce sin calcular una fecha de cierre.':'Mostramos el texto facilitado por la fuente; algunas publicaciones solo incluyen un resumen. Consulta en el origen los requisitos completos y la vigencia. La solicitud se realiza fuera de GeoEmpleo360 y puede requerir identificación o registro.',
 salaryLabel:isDirect?salaryLabel(call.salary):isPublic?'Salario no publicado':'Retribución: consulta la descripción',
 locationLabel:isDirect?'Punto declarado por el anunciante; no verificado por GeoEmpleo360':call.location?.precision==='region'?'Punto de referencia provincial; no es la sede ni una dirección exacta':call.location?'Municipio aproximado; no dirección exacta':'Sin coordenadas verificadas',
 provenance:isDirect?'Contenido y punto facilitados por el anunciante y revisados antes de publicarse.':isPublic?'El título corto y el área son adaptación editorial. Reproducción informativa sin carácter oficial.':`Origen de los datos: ${source}. La etiqueta de anunciante identifica al publicador; no identifica necesariamente a la empresa contratante. Consulta la descripción original. Clasificación de GeoEmpleo360; sin vínculo de patrocinio.`};
}
export const detailBadge=call=>`Oferta real · ${jobPresentation(call).source}`;

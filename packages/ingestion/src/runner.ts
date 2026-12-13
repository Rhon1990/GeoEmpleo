import {readFile,mkdir,open,rm} from 'node:fs/promises';
import {dirname} from 'node:path';
import {adaptAndaluciaOffers} from './connectors/andalucia.ts';
import {adaptCylOffers,filterUnavailableCylOffers} from './connectors/cyl.ts';
import {adaptLanbideOffers} from './connectors/lanbide.ts';
import {adaptLeverOffers,leverBoards} from './connectors/lever.ts';
import {adaptMurciaOffers} from './connectors/murcia.ts';
import {bizneoBoards,fetchBizneoOffers} from './connectors/bizneo.ts';
import {adaptTalentClueListing,fetchTalentClueListing} from './connectors/talentclue.ts';
import {fetchKfcOffers} from './connectors/kfc.ts';
import {fetchDisaOffers} from './connectors/disa.ts';
import {fetchSuccessFactorsOffers} from './connectors/successfactors.ts';
import {fetchDiaOffers} from './connectors/teamtailor.ts';
import {fetchAlseaOffers} from './connectors/alsea.ts';
import {fetchSynergieOffers} from './connectors/synergie.ts';
import {fetchTemporingOffers} from './connectors/temporing.ts';
import {fetchLeroyMerlinOffers} from './connectors/leroy-merlin.ts';
import {fetchAlcampoOffers} from './connectors/alcampo.ts';
import {fetchDecathlonOffers} from './connectors/decathlon.ts';
import {fetchCarrefourOffers} from './connectors/carrefour.ts';
import {fetchLidlOffers} from './connectors/lidl.ts';
import {fetchQuironsaludOffers} from './connectors/quironsalud.ts';
import {fetchEulenTaleoOffers} from './connectors/eulen-taleo.ts';
import {fetchRandstadOffers} from './connectors/randstad.ts';
import {fetchCleceOffers} from './connectors/clece.ts';
import {fetchDomusViOffers} from './connectors/domusvi.ts';
import {fetchIndraOffers} from './connectors/indra.ts';
import {accentureFailureReason,fetchAccentureOffers} from './connectors/accenture.ts';
import {fetchElCorteInglesOffers} from './connectors/el-corte-ingles.ts';
import {fetchAdeccoOffers} from './connectors/adecco.ts';
import {fetchGiGroupOffers} from './connectors/gi-group.ts';
import {fetchCapgeminiOffers} from './connectors/capgemini.ts';
import {fetchSacyrOffers} from './connectors/sacyr.ts';
import {fetchMercadonaOffers} from './connectors/mercadona.ts';
import {fetchAccionaOffers} from './connectors/acciona.ts';
import {loadElecnorObservedOffers} from './connectors/elecnor-observed.ts';
import {fetchRepsolOffers,fetchPwcOffers,fetchWorkdayOffers,santanderBoard,iberdrolaBoard} from './connectors/workday-official.ts';
import {fetchPrimarkOffers} from './connectors/primark.ts';
import {fetchMichaelPageOffers} from './connectors/michael-page.ts';
import {fetchGrupoFuertesOffers} from './connectors/grupo-fuertes.ts';
import {fetchElJornaleroOffers} from './connectors/el-jornalero.ts';
import {fetchTragsaOffers} from './connectors/tragsa.ts';
import {fetchManpowerOffers} from './connectors/manpower.ts';
import {fetchMoeveOffers,fetchGalpOffers} from './connectors/authorized-energy.ts';
import {fetchBpOffers,fetchFerrovialOffers} from './connectors/authorized-workday.ts';
import {successFactorsBoards} from './connectors/successfactors-boards.ts';
import {expireFailedSource,reconcileSource} from './catalog.ts';
import {createPlaceResolver,type PlaceResolver} from './geography.ts';
import {fetchJson,type JsonEncoding} from './http.ts';
import {createNationalCityResolver,createNationalPlaceResolver,loadNationalGazetteer} from './national-geography.ts';
import {sourceRegistry} from './registry.ts';
import {writeJsonAtomic} from './storage.ts';
import type {PublicCatalog,PublicJob} from './model.ts';

const implementedSourceIds=['moeve-oficial','galp-oficial','bp-oficial','ferrovial-oficial','sef-murcia','ecyl-castilla-leon','lanbide-euskadi','andalucia-entidades',...leverBoards.map(board=>board.sourceId),...bizneoBoards.filter(board=>board.status!=='paused').map(board=>board.sourceId),...successFactorsBoards.map(board=>board.sourceId),'synergie-oficial','teamtailor-temporing','talentclue-mcdonalds','amrest-kfc','disa-empleo','teamtailor-dia','teamtailor-alsea','teamtailor-leroy','talentforjobs-alcampo','talentclue-decathlon','carrefour-talentforjobs','lidl-search-api','talentclue-quironsalud','taleo-eulen','randstad-oficial','michael-page-oficial','manpower-oficial','el-jornalero-oficial','tragsa-oficial','successfactors-grupo-fuertes','successfactors-clece','bizneo-domusvi','successfactors-indra','workday-accenture','elcorteingles-oficial','adecco-oficial','gigroup-oficial','sacyr-oficial','mercadona-oficial','acciona-oficial','elecnor-oficial','workday-repsol','pwc-campus','radancy-primark','workday-santander','workday-iberdrola'] as const;
type ImplementedSourceId=string;
export interface SourceRunReport {sourceId:string;status:'success'|'failed';received:number;mapped:number;reason:string|null}
export interface RunReportSummary {status:'success'|'partial'|'failed';published:number;sources:readonly SourceRunReport[]}
export interface RunOptions {catalogPath:string;placesPath:string;nationalPlacesPath?:string;reportPath:string;sourceIds?:readonly string[];checkedAt?:string;fetchImpl?:typeof fetch}

export function formatRunReportLines(report:RunReportSummary):string[] {
  return [
    `${report.status.toUpperCase()}: catálogo ${report.published}`,
    ...report.sources.map(source=>`${source.sourceId}: ${source.status}, ${source.received} ofertas, ${source.mapped} con ubicación${source.reason?`, ${source.reason}`:''}`),
  ];
}

function sourceFailureReason(error:unknown):string {
  if(!(error instanceof Error)) return 'source_fetch_or_validation_failed';
  if(error.name==='WorkdayRateLimitError') return 'source_http_429';
  const http=/^(?:Adecco )?HTTP ([1-5]\d{2})$/.exec(error.message);
  if(http) return Number(http[1])>=400?`source_http_${http[1]}`:'source_response_invalid';
  if(error.name==='AbortError'||error.name==='TimeoutError') return 'source_timeout';
  if(error.message==='fetch failed') return 'source_network_error';
  if(error.message.startsWith('Captura vacía:')||[
    'Listado TalentClue vacío','Listado SuccessFactors vacío','Listado El Corte Inglés vacío',
  ].includes(error.message)) return 'source_empty_snapshot';
  if(error instanceof SyntaxError||[
    'La fuente no devolvió JSON','La fuente no devolvió HTML',
    'Workday no devolvió JSON','El Corte Inglés no devolvió JSON',
    'Respuesta sin cuerpo JSON','La respuesta supera el tamaño permitido','HTML demasiado grande',
  ].includes(error.message)) return 'source_response_invalid';
  if(error.message==='Geografía no disponible') return 'source_geography_unavailable';
  return 'source_fetch_or_validation_failed';
}

function logNetworkFailure(sourceId:string,error:unknown):void {
  if(!(error instanceof Error)||error.message!=='fetch failed') return;
  const cause=error.cause;
  const code=typeof cause==='object'&&cause!==null&&'code' in cause?cause.code:null;
  const safeCode=typeof code==='string'&&/^[A-Z][A-Z0-9_]{2,40}$/.test(code)?code:'UNKNOWN';
  console.warn(`source_network_failure source=${sourceId} cause=${safeCode}`);
}

function isImplementedSourceId(sourceId:string):sourceId is ImplementedSourceId {
  return (implementedSourceIds as readonly string[]).includes(sourceId);
}

async function loadMurciaResolver(placesPath:string):Promise<PlaceResolver> {
  const places=JSON.parse(await readFile(placesPath,'utf8')) as {places?:unknown};
  if(!Array.isArray(places.places)) throw new TypeError('Geografía local inválida');
  return createPlaceResolver(places.places);
}

async function loadNationalResolver(path:string|undefined) {
  if(!path) throw new TypeError('Ruta de geografía nacional requerida');
  const places=(await loadNationalGazetteer(path)).places;
  return {resolve:createNationalPlaceResolver(places),resolveCity:createNationalCityResolver(places)};
}

function adaptSource(sourceId:ImplementedSourceId,input:unknown,checkedAt:string,resolve:PlaceResolver):PublicJob[] {
  const leverBoard=leverBoards.find(board=>board.sourceId===sourceId);
  if(leverBoard) return adaptLeverOffers(input,checkedAt,resolve,leverBoard);
  if(sourceId==='sef-murcia') return adaptMurciaOffers(input,checkedAt,resolve);
  if(sourceId==='ecyl-castilla-leon') return adaptCylOffers(input,checkedAt,resolve);
  if(sourceId==='andalucia-entidades') return adaptAndaluciaOffers(input,checkedAt,resolve);
  if(sourceId==='lanbide-euskadi') return adaptLanbideOffers(input,checkedAt,resolve);
  throw new TypeError('Fuente sin adaptador');
}

function encodingFor(sourceId:ImplementedSourceId):JsonEncoding {
  return sourceId==='lanbide-euskadi'?'windows-1252':'utf-8';
}

async function fetchOpenSource(
  sourceId:ImplementedSourceId,
  endpoint:string,
  checkedAt:string,
  resolve:PlaceResolver,
  fetchImpl:typeof fetch|undefined,
):Promise<PublicJob[]> {
  const input=await fetchJson(endpoint,{fetchImpl,encoding:encodingFor(sourceId)});
  const jobs=adaptSource(sourceId,input,checkedAt,resolve);
  return sourceId==='ecyl-castilla-leon'?filterUnavailableCylOffers(jobs,fetchImpl):jobs;
}

export async function runDaily(options:RunOptions) {
  const {catalogPath,placesPath,reportPath}=options;
  const checkedAt=options.checkedAt??new Date().toISOString();
  await mkdir(dirname(reportPath),{recursive:true});
  let lock;
  try {lock=await open(reportPath+'.lock','wx',0o600);}
  catch(error){if((error as NodeJS.ErrnoException).code==='EEXIST') throw new Error('Ya hay una ejecución de ingesta en curso');throw error;}
  let failedReportWritten=false;
  try {
    const catalog=JSON.parse(await readFile(catalogPath,'utf8')) as PublicCatalog;
    if(!Array.isArray(catalog.calls)) throw new TypeError('Catálogo local inválido');
    if(catalog.calls.some(job=>!Array.isArray(job.paragraphs)))throw new TypeError('Se requiere el catálogo completo: usa calls-full.json, no el índice de búsqueda.');
    const sourceIds=options.sourceIds??implementedSourceIds;
    const needsMurcia=sourceIds.includes('sef-murcia');
    const needsNational=sourceIds.some(sourceId=>sourceId!=='sef-murcia');
    const [murciaResolver,nationalResolver]=await Promise.allSettled([
      needsMurcia?loadMurciaResolver(placesPath):Promise.resolve(null),
      needsNational?loadNationalResolver(options.nationalPlacesPath):Promise.resolve(null),
    ]);
    const sources:SourceRunReport[]=[];
    let next=catalog;
    let successes=0;
    for(const sourceId of sourceIds) {
      const source=sourceRegistry.get(sourceId);
      if(!source?.endpoint||source.status!=='active'||!isImplementedSourceId(sourceId)) {
        sources.push({sourceId,status:'failed',received:0,mapped:0,reason:'source_unavailable'});
        continue;
      }
      const sourceStartedAt=Date.now();
      console.info(`source_start source=${sourceId} index=${sources.length+1} total=${sourceIds.length}`);
      try {
        const resolverResult=sourceId==='sef-murcia'?murciaResolver:nationalResolver;
        if(resolverResult.status==='rejected'||resolverResult.value===null) throw new TypeError('Geografía no disponible');
        const board=bizneoBoards.find(item=>item.sourceId===sourceId);
        const successFactorsBoard=successFactorsBoards.find(item=>item.sourceId===sourceId);
        const national=nationalResolver.status==='fulfilled'?nationalResolver.value:null;
        const jobs=board
          ? await fetchBizneoOffers(board,checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='moeve-oficial'
            ? await fetchMoeveOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='galp-oficial'
            ? await fetchGalpOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='bp-oficial'
            ? await fetchBpOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='ferrovial-oficial'
            ? await fetchFerrovialOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='synergie-oficial'
            ? await fetchSynergieOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='teamtailor-temporing'
            ? await fetchTemporingOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='workday-repsol'
            ? await fetchRepsolOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='pwc-campus'
            ? await fetchPwcOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='radancy-primark'
            ? await fetchPrimarkOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='workday-santander'
            ? await fetchWorkdayOffers(santanderBoard,checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='workday-iberdrola'
            ? await fetchWorkdayOffers(iberdrolaBoard,checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='successfactors-grupo-fuertes'
            ? await fetchGrupoFuertesOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='successfactors-capgemini'
            ? await fetchCapgeminiOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : successFactorsBoard
            ? await fetchSuccessFactorsOffers(successFactorsBoard,checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
          : sourceId==='talentclue-mcdonalds'
            ? adaptTalentClueListing(await fetchTalentClueListing(options.fetchImpl),checkedAt,national?.resolve??(()=>null))
            : sourceId==='amrest-kfc'
              ? await fetchKfcOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='disa-empleo'
              ? await fetchDisaOffers(checkedAt,national?.resolve??(()=>null),options.fetchImpl)
            : sourceId==='teamtailor-dia'
              ? await fetchDiaOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='teamtailor-alsea'
              ? await fetchAlseaOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='teamtailor-leroy'
              ? await fetchLeroyMerlinOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='talentforjobs-alcampo'
              ? await fetchAlcampoOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='talentclue-decathlon'
              ? await fetchDecathlonOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='carrefour-talentforjobs'
              ? await fetchCarrefourOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='lidl-search-api'
              ? await fetchLidlOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='talentclue-quironsalud'
              ? await fetchQuironsaludOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='taleo-eulen'
              ? await fetchEulenTaleoOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='randstad-oficial'
              ? await fetchRandstadOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='michael-page-oficial'
              ? await fetchMichaelPageOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='el-jornalero-oficial'
              ? await fetchElJornaleroOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='tragsa-oficial'
              ? await fetchTragsaOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='manpower-oficial'
              ? await fetchManpowerOffers(checkedAt,options.fetchImpl,national?.resolveCity??(()=>null))
            : sourceId==='successfactors-clece'
              ? await fetchCleceOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='bizneo-domusvi'
              ? await fetchDomusViOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='successfactors-indra'
              ? await fetchIndraOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='workday-accenture'
              ? await fetchAccentureOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='elcorteingles-oficial'
              ? await fetchElCorteInglesOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='adecco-oficial'
              ? await fetchAdeccoOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='gigroup-oficial'
              ? await fetchGiGroupOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='sacyr-oficial'
              ? await fetchSacyrOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='mercadona-oficial'
              ? await fetchMercadonaOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='acciona-oficial'
              ? await fetchAccionaOffers(checkedAt,national?.resolveCity??(()=>null),options.fetchImpl)
            : sourceId==='elecnor-oficial'
              ? await loadElecnorObservedOffers(checkedAt,national?.resolveCity??(()=>null))
            : await fetchOpenSource(sourceId,source.endpoint,checkedAt,
              sourceId==='sef-murcia'?murciaResolver.status==='fulfilled'&&murciaResolver.value!==null?murciaResolver.value:()=>null
                :national?.resolve??(()=>null),options.fetchImpl);
        const removeMissingImmediately=source.kind==='ats'||source.kind==='observed_listing'||sourceId==='ecyl-castilla-leon'||sourceId==='lanbide-euskadi';
        next=reconcileSource(next,sourceId,jobs,checkedAt,sourceId==='sef-murcia'?{}:{
          missingRetentionDays:sourceId==='michael-page-oficial'||sourceId==='bizneo-grupo-an'||sourceId==='el-jornalero-oficial'||sourceId==='tragsa-oficial'||sourceId==='manpower-oficial'?7:removeMissingImmediately?0:7,
          ...(source.kind==='observed_listing'||sourceId==='bp-oficial'||sourceId==='galp-oficial'||sourceId==='moeve-oficial'?{allowEmptySnapshot:true}:{}),
          ...(sourceId==='adecco-oficial'?{retainMissingUntilClosingDate:false}:{}),
          ...(sourceId==='taleo-eulen'?{supersededSourceIds:['selectminds-eulen']}:{}),
        });
        sources.push({sourceId,status:'success',received:jobs.length,mapped:jobs.filter(job=>job.location!==null).length,reason:null});
        successes+=1;
      } catch(error) {
        if(sourceId==='bizneo-burger-king') next=expireFailedSource(next,sourceId,checkedAt,3);
        logNetworkFailure(sourceId,error);
        const reason=sourceId==='workday-accenture'?accentureFailureReason(error):sourceFailureReason(error);
        sources.push({sourceId,status:'failed',received:0,mapped:0,reason});
      }
      const result=sources.at(-1)!;
      console.info(`source_complete source=${sourceId} status=${result.status} duration_ms=${Date.now()-sourceStartedAt} received=${result.received} reason=${result.reason??'none'}`);
    }
    if(successes===0) {
      const report={status:'failed' as const,checkedAt,sources,published:catalog.calls.length};
      await writeJsonAtomic(reportPath,report);
      failedReportWritten=true;
      throw new Error('Todas las fuentes de ingesta fallaron');
    }
    await writeJsonAtomic(catalogPath,next);
    const status=successes===sources.length?'success' as const:'partial' as const;
    const legacy=sources.length===1?{sourceId:sources[0]?.sourceId,received:sources[0]?.received,mapped:sources[0]?.mapped}:{};
    const report={status,checkedAt,sources,published:next.calls.length,...legacy};
    await writeJsonAtomic(reportPath,report);
    return report;
  }catch(error){
    if(!failedReportWritten) await writeJsonAtomic(reportPath,{status:'failed',checkedAt,sources:[],reason:'catalog_or_publication_failed'});
    throw error;
  }finally {await lock.close();await rm(reportPath+'.lock',{force:true});}
}

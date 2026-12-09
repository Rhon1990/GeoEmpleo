import type { SourceDefinition } from './model.ts';
import { leverBoards } from './connectors/lever.ts';
import { bizneoBoards } from './connectors/bizneo.ts';
import { talentClueListingUrl } from './connectors/talentclue.ts';
import { kfcListingUrl } from './connectors/kfc.ts';
import { disaEndpoint } from './connectors/disa.ts';
import { successFactorsBoards } from './connectors/successfactors-boards.ts';
import { diaListingUrl } from './connectors/teamtailor.ts';
import {synergieListingUrl} from './connectors/synergie.ts';
import {temporingListingUrl} from './connectors/temporing.ts';
import {leroyMerlinListingUrl} from './connectors/leroy-merlin.ts';
import {alcampoListingUrl} from './connectors/alcampo.ts';
import {decathlonListingUrl} from './connectors/decathlon.ts';
import { carrefourListingUrl } from './connectors/carrefour.ts';
import { lidlSearchEndpoint } from './connectors/lidl.ts';
import {quironsaludListingUrl} from './connectors/quironsalud.ts';
import {eulenListingUrl} from './connectors/eulen.ts';
import {eulenTaleoListingUrl} from './connectors/eulen-taleo.ts';
import {randstadListingUrl} from './connectors/randstad.ts';
import {cleceListingUrl} from './connectors/clece.ts';
import {domusViListingUrl} from './connectors/domusvi.ts';
import {indraListingUrl} from './connectors/indra.ts';
import {accentureListingUrl} from './connectors/accenture.ts';
import {elCorteInglesListingUrl} from './connectors/el-corte-ingles.ts';
import {adeccoListingUrl} from './connectors/adecco.ts';
import {giGroupListingUrl} from './connectors/gi-group.ts';
import {mercadonaListingUrl} from './connectors/mercadona.ts';
import {accionaListingUrl} from './connectors/acciona.ts';
import {capgeminiListingUrl} from './connectors/capgemini.ts';
import {elecnorListingUrl} from './connectors/elecnor-observed.ts';
import {repsolListingUrl,pwcListingUrl,santanderListingUrl,iberdrolaListingUrl} from './connectors/workday-official.ts';
import {primarkListingUrl} from './connectors/primark.ts';
import {michaelPageListingUrl} from './connectors/michael-page.ts';

const definitions: readonly SourceDefinition[] = [
  {
    id: 'aragon-empleo-publico', name: 'Gobierno de Aragón · Empleo público',
    countryCode: 'ES', kind: 'open_data', status: 'candidate',
    endpoint: 'https://opendata.aragon.es/GA_OD_Core/download?resource_id=309&formato=json',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    id: 'andalucia-entidades', name: 'Junta de Andalucía · Entidades instrumentales',
    countryCode: 'ES', kind: 'open_data', status: 'active',
    endpoint: 'https://datos.juntadeandalucia.es/api/v0/job-offering-public-sector/search?announcement_status=En%20curso&job_official_degree_requirements=-&announcement_type=-&provinces=-&job_agreement=-&order_by=id&mode=DESC&format=json&size=0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    id: 'sef-murcia',
    name: 'SEF Murcia',
    countryCode: 'ES',
    kind: 'open_data',
    status: 'active',
    endpoint: 'https://sefapps.carm.es/sefApps/rest/ofertas/ofertas',
    licenseUrl: 'https://datosabiertos.regiondemurcia.es/avisolegal',
  },
  {
    id: 'ecyl-castilla-leon',
    name: 'ECYL Castilla y León',
    countryCode: 'ES',
    kind: 'open_data',
    status: 'active',
    endpoint: 'https://analisis.datosabiertos.jcyl.es/api/explore/v2.1/catalog/datasets/ofertas-de-empleo/exports/json',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    id: 'lanbide-euskadi',
    name: 'Lanbide',
    countryCode: 'ES',
    kind: 'open_data',
    status: 'active',
    endpoint: 'https://apps.lanbide.euskadi.net/apps/OF_OFERTAS_ODE_JSON',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    id: 'infojobs',
    name: 'InfoJobs',
    countryCode: 'ES',
    kind: 'partner_api',
    status: 'credentials_required',
    endpoint: 'https://api.infojobs.net/api/1/offer',
    licenseUrl: 'https://developer.infojobs.net/',
  },
  {
    id: 'adzuna-es',
    name: 'Adzuna España',
    countryCode: 'ES',
    kind: 'partner_api',
    // 2026-10-15: account provides 25 trial calls; full access requires £8/month.
    // Paused under the user's zero-cost requirement, even when credentials exist.
    status: 'paused',
    endpoint: 'https://api.adzuna.com/v1/api/jobs/es/search/1',
    licenseUrl: 'https://developer.adzuna.com/',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    countryCode: 'ES',
    kind: 'agreement',
    status: 'authorization_required',
    endpoint: null,
    licenseUrl: 'https://learn.microsoft.com/en-us/linkedin/talent/',
  },
  ...leverBoards.map(board => ({
    id: board.sourceId,
    name: `${board.employer} · Lever`,
    countryCode: 'ES' as const,
    kind: 'ats' as const,
    status: 'active' as const,
    endpoint: `https://api.lever.co/v0/postings/${board.boardToken}?mode=json`,
    licenseUrl: 'https://github.com/lever/postings-api',
  })),
  ...bizneoBoards.map(board=>({
    id:board.sourceId,name:`${board.employer} · portal de empleo`,countryCode:'ES' as const,
    kind:'ats' as const,status:board.status??'active' as const,endpoint:`https://${board.hostname}/jobs`,licenseUrl:null,
  })),
  {id:'synergie-oficial',name:'Synergie · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:synergieListingUrl,licenseUrl:null},
  {id:'teamtailor-temporing',name:'Temporing · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:temporingListingUrl,licenseUrl:null},
  {id:'nortempo-oficial',name:'Nortempo · portal oficial',countryCode:'ES',kind:'ats',status:'credentials_required',
    endpoint:'https://empleo.nortempo.com/search_offers/0/',licenseUrl:null},
  ...successFactorsBoards.map(board=>({
    id:board.sourceId,name:board.sourceLabel,countryCode:'ES' as const,
    kind:'ats' as const,status:'active' as const,
    endpoint:board.sourceId==='successfactors-capgemini'
      ?capgeminiListingUrl:new URL(board.listingPath,`https://${board.hostname}`).href,licenseUrl:null,
  })),
  {id:'teamtailor-dia',name:'DIA · Teamtailor',countryCode:'ES',kind:'ats',status:'active',
    endpoint:diaListingUrl,licenseUrl:null},
  {id:'teamtailor-alsea',name:'Alsea · Teamtailor',countryCode:'ES',kind:'ats',status:'active',
    endpoint:'https://alseaespana.teamtailor.com/jobs',licenseUrl:null},
  {id:'workday-repsol',name:'Repsol · portal oficial',countryCode:'ES',kind:'ats',status:'active',endpoint:repsolListingUrl,licenseUrl:null},
  {id:'pwc-campus',name:'PwC · Campus España',countryCode:'ES',kind:'ats',status:'active',endpoint:pwcListingUrl,licenseUrl:null},
  {id:'radancy-primark',name:'Primark · portal oficial',countryCode:'ES',kind:'ats',status:'active',endpoint:primarkListingUrl,licenseUrl:null},
  {id:'workday-santander',name:'Banco Santander · portal oficial',countryCode:'ES',kind:'ats',status:'active',endpoint:santanderListingUrl,licenseUrl:null},
  {id:'workday-iberdrola',name:'Iberdrola · portal oficial',countryCode:'ES',kind:'ats',status:'active',endpoint:iberdrolaListingUrl,licenseUrl:null},
  {id:'teamtailor-leroy',name:'Leroy Merlin · Teamtailor',countryCode:'ES',kind:'ats',status:'active',
    endpoint:leroyMerlinListingUrl,licenseUrl:null},
  {id:'talentforjobs-alcampo',name:'Alcampo · TalentForJobs',countryCode:'ES',kind:'ats',status:'active',
    endpoint:alcampoListingUrl,licenseUrl:null},
  {id:'talentclue-decathlon',name:'Decathlon · TalentClue',countryCode:'ES',kind:'ats',status:'active',
    endpoint:decathlonListingUrl,licenseUrl:null},
  {id:'talentclue-mcdonalds',name:"McDonald's · TalentClue",countryCode:'ES',kind:'ats',status:'active',
    endpoint:talentClueListingUrl,licenseUrl:null},
  {id:'amrest-kfc',name:'KFC · AmRest',countryCode:'ES',kind:'ats',status:'active',
    endpoint:kfcListingUrl,licenseUrl:null},
  {id:'disa-empleo',name:'Grupo DISA · estaciones de servicio',countryCode:'ES',kind:'ats',status:'active',
    endpoint:disaEndpoint,licenseUrl:null},
  {id:'carrefour-talentforjobs',name:'Carrefour · TalentForJobs',countryCode:'ES',kind:'ats',status:'active',
    endpoint:carrefourListingUrl,licenseUrl:null},
  {id:'lidl-search-api',name:'Lidl España · buscador oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:lidlSearchEndpoint,licenseUrl:null},
  {id:'talentclue-quironsalud',name:'Quirónsalud · empleo oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:quironsaludListingUrl,licenseUrl:null},
  {id:'selectminds-eulen',name:'Grupo Eulen · empleo oficial',countryCode:'ES',kind:'ats',status:'retired',
    endpoint:eulenListingUrl,licenseUrl:null},
  {id:'taleo-eulen',name:'Grupo Eulen · Taleo oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:eulenTaleoListingUrl,licenseUrl:null},
  {id:'randstad-oficial',name:'Randstad · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:randstadListingUrl,licenseUrl:null},
  {id:'michael-page-oficial',name:'Michael Page · intermediaria',countryCode:'ES',kind:'ats',status:'active',
    endpoint:michaelPageListingUrl,licenseUrl:'https://www.michaelpage.es/terminos-condiciones'},
  {id:'successfactors-clece',name:'Clece · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:cleceListingUrl,licenseUrl:null},
  {id:'bizneo-domusvi',name:'DomusVi · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:domusViListingUrl,licenseUrl:null},
  {id:'successfactors-indra',name:'Indra · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:indraListingUrl,licenseUrl:null},
  {id:'workday-accenture',name:'Accenture · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:accentureListingUrl,licenseUrl:null},
  {id:'elcorteingles-oficial',name:'El Corte Inglés · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:elCorteInglesListingUrl,licenseUrl:null},
  {id:'adecco-oficial',name:'Adecco · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:adeccoListingUrl,licenseUrl:null},
  {id:'gigroup-oficial',name:'Gi Group · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:giGroupListingUrl,licenseUrl:null},
  {id:'mercadona-oficial',name:'Mercadona · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:mercadonaListingUrl,licenseUrl:null},
  {id:'sacyr-oficial',name:'Sacyr · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:'https://sacyrpeople.sacyr.com/jobs?country=Spain&query=&split_view=true',licenseUrl:null},
  {id:'acciona-oficial',name:'Acciona · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:accionaListingUrl,licenseUrl:null},
  {id:'elecnor-oficial',name:'Elecnor · portal oficial',countryCode:'ES',kind:'observed_listing',status:'active',
    endpoint:elecnorListingUrl,licenseUrl:null},
  {id:'ferrovial-oficial',name:'Ferrovial · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:'https://www.ferrovial.com/es-es/empleo/ofertas/',licenseUrl:'https://www.ferrovial.com/es/aviso-legal/'},
  {id:'moeve-oficial',name:'Moeve · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:'https://jobs.moeveglobal.com/search/?q=&locationsearch=',licenseUrl:null},
  {id:'bp-oficial',name:'BP · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:'https://careers.bp.com/listing',licenseUrl:null},
  {id:'galp-oficial',name:'Galp · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:'https://jobs.galp.com/search/?q=&locationsearch=',licenseUrl:null},
  {id:'manpower-oficial',name:'Manpower · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:'https://www.manpower.es/es/all-jobs',licenseUrl:'https://www.manpower.es/es/terminos-y-condiciones'},
  {id:'el-jornalero-oficial',name:'El Jornalero · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:'https://eljornalero.es/ofertas-trabajo?page=1',licenseUrl:'https://eljornalero.es/aviso-legal'},
  {id:'vall-companys-oficial',name:'Vall Companys · portal oficial',countryCode:'ES',kind:'ats',status:'candidate',
    endpoint:'https://vallcompanys.es/personas/trabaja-con-nosotros-2/',licenseUrl:'https://vallcompanys.es/aviso-legal/'},
  {id:'tragsa-oficial',name:'Tragsa · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:'https://www.tragsa.es/es/equipo-humano/unete-a-nuestro-equipo/ofertas-empleo-temporal/Paginas/ofertas-especificas.aspx',licenseUrl:'https://www.tragsa.es/es/Paginas/aviso-legal.aspx'},
  {id:'workday-barcelo',name:'Barceló Hotel Group · portal oficial',countryCode:'ES',kind:'ats',status:'candidate',
    endpoint:'https://barcelo.wd3.myworkdayjobs.com/en-US/Barcelo_Careers',licenseUrl:'https://www.barcelo.com/es-us/informacion-general/barcelo-pro/aviso-legal/'},
  {id:'successfactors-grupo-fuertes',name:'Grupo Fuertes · portal oficial',countryCode:'ES',kind:'ats',status:'active',
    endpoint:'https://jobs.grupofuertes.com/search/?q=&sortColumn=referencedate&sortDirection=desc',licenseUrl:'https://jobs.grupofuertes.com/content/Aviso-Legal/?locale=es_ES'},
  {id:'amazon-jobs',name:'Amazon España · portal oficial',countryCode:'ES',kind:'ats',status:'candidate',
    endpoint:'https://www.amazon.jobs/es/search?country%5B%5D=ESP',licenseUrl:null},
  {id:'ikea-jobs',name:'IKEA España · portal oficial',countryCode:'ES',kind:'agreement',status:'authorization_required',
    endpoint:'https://jobs.ikea.com/es/buscar-trabajo/ESPA%C3%91A/22908/1',licenseUrl:'https://jobs.ikea.com/en/terms'},
  {id:'dhl-empleo',name:'DHL España · portal oficial',countryCode:'ES',kind:'ats',status:'candidate',
    endpoint:'https://careers.dhl.com/eu/es/dhl-espana',licenseUrl:null},
  {id:'mango-empleo',name:'Mango · portal oficial',countryCode:'ES',kind:'agreement',status:'authorization_required',
    endpoint:'https://jobs.mango.com/es/work',licenseUrl:null},
  {id:'renfe-empleo',name:'Renfe · convocatorias de empleo',countryCode:'ES',kind:'observed_listing',status:'candidate',
    endpoint:'https://empleo.renfe.com/viewalljobs/',licenseUrl:null},
  {id:'aena-empleo',name:'Aena · empleo público',countryCode:'ES',kind:'observed_listing',status:'candidate',
    endpoint:'https://empleo.aena.es/empleo/sede/Inicio.jsp',licenseUrl:null},
  {id:'correos-empleo',name:'Correos · portal de empleo',countryCode:'ES',kind:'ats',status:'candidate',
    endpoint:'https://empleo.correos.com/content/Gestiona-tu-perfil/?locale=es_ES',licenseUrl:null},
];

export interface SourceRegistry {
  readonly size: number;
  get(id: string): Readonly<SourceDefinition> | undefined;
  values(): IterableIterator<Readonly<SourceDefinition>>;
}

export function createSourceRegistry(
  sourceDefinitions: readonly Readonly<SourceDefinition>[],
): SourceRegistry {
  const sourceById = new Map<string, Readonly<SourceDefinition>>();
  for (const source of sourceDefinitions) {
    if (sourceById.has(source.id)) throw new Error(`Fuente duplicada: ${source.id}`);
    sourceById.set(source.id, Object.freeze({ ...source }));
  }

  return Object.freeze({
    size: sourceById.size,
    get: (id: string) => sourceById.get(id),
    values: () => sourceById.values(),
  });
}

export const sourceRegistry = createSourceRegistry(definitions);

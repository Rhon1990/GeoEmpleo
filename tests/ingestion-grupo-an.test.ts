import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adaptBizneoDetail,bizneoBoards,fetchBizneoOffers,parseBizneoListing} from '../packages/ingestion/src/connectors/bizneo.ts';

const checkedAt='2026-11-30T14:00:00.000Z';
const board=()=>{
  const configured=bizneoBoards.find(item=>item.sourceId==='bizneo-grupo-an');
  assert.ok(configured);
  return configured;
};
const card=(slug:string,title:string,city?:string)=>`<a class="job-card" href="https://empleo.grupoan.com/jobs/${slug}"><div class="title">${title}</div><div class="details"><span class="aggregation">Nuevo proceso completo</span>${city===undefined?'':`<span>${city}</span>`}<span>Presencial</span></div></a>`;
const pager=(current:number,last:number,next=true)=>`<ul class="pagination">${current>1?'<li><a href="/jobs?page=1">1</a></li>':''}<li><a class="active" href="#">${current}</a></li>${current<last?`<li><a href="/jobs?page=${current+1}">${current+1}</a></li>`:''}${current<last&&next?`<li><a class="next" href="/jobs?page=${current+1}">Siguiente</a></li>`:'<li class="next disabled">Siguiente</li>'}</ul>`;
const page=(cards:string,next='')=>`<div id="jobs-header"><h2>Ofertas de empleo</h2></div><div id="job-board">${cards}</div>${next||pager(1,1)}`;
const response=(html:string)=>new Response(html,{headers:{'content-type':'text/html; charset=utf-8'}});
const resolved={city:'Tudela',province:'Navarra',region:'Comunidad Foral de Navarra',location:{point:[-1.6,42.06] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.org/tudela',sourceUpdatedAt:null,note:'approx'}};

test('Grupo AN recorre dos páginas oficiales y publica únicamente datos factuales',async()=>{
  assert.equal(board().status,'active');
  const requests:string[]=[];
  const fetchImpl=(async(input:string|URL|Request)=>{
    const url=new URL(input instanceof Request?input.url:String(input));
    requests.push(url.href);
    if(url.pathname==='/jobs'&&url.searchParams.get('page')==='2')return response(page(card('mantenimiento-dantza','TÉCNICO/A DE MANTENIMIENTO CONSERVAS DANTZA'),pager(2,2)));
    if(url.pathname==='/jobs')return response(page(card('operarios-tudela','OPERARIOS/AS CENTRO HORTOFRUTÍCOLA, TUDELA','Tudela'),pager(1,2)));
    if(url.pathname==='/jobs/operarios-tudela')return response('<h1>OPERARIOS/AS CENTRO HORTOFRUTÍCOLA, TUDELA</h1><div title="Ubicación">Tudela</div><div class="general-content"><p>Contenido extenso del empleador que no se copia.</p></div>');
    if(url.pathname==='/jobs/mantenimiento-dantza')return response('<h1>TÉCNICO/A DE MANTENIMIENTO CONSERVAS DANTZA</h1><div class="general-content"><p>Otra descripción privada.</p></div>');
    throw new Error(`URL inesperada: ${url.href}`);
  }) as typeof fetch;
  const resolvedCities:string[]=[];
  const jobs=await fetchBizneoOffers(board(),checkedAt,city=>{resolvedCities.push(city);return city==='Tudela'?resolved:null;},fetchImpl);
  assert.deepEqual(jobs.map(job=>job.sourceUrl),[
    'https://empleo.grupoan.com/jobs/operarios-tudela',
    'https://empleo.grupoan.com/jobs/mantenimiento-dantza',
  ]);
  assert.equal(requests.filter(url=>new URL(url).pathname==='/jobs').length,2);
  assert.deepEqual([...new Set(resolvedCities)],['Tudela']);
  assert.deepEqual(jobs[0]?.location?.point,[-1.6,42.06]);
  assert.equal(jobs[1]?.city,'Ubicación no indicada');
  assert.equal(jobs[1]?.location,null);
  for(const job of jobs){
    assert.deepEqual(job.paragraphs,['Consulta los detalles y las condiciones en la oferta original de Grupo AN.']);
    assert.equal(job.dateKind,'observed');
    assert.equal(job.employer,'Grupo AN');
  }
});

test('Grupo AN rechaza enlaces externos y páginas repetidas',async()=>{
  const configured=board();
  assert.throws(()=>parseBizneoListing(page('<a class="job-card" href="https://evil.test/jobs/falso"><div class="title">Falso</div><div class="details"><span>Tudela</span></div></a>'),configured),/URL Bizneo/);
  const fetchImpl=(async()=>response(page(card('mismo','Oferta repetida','Tudela'),pager(1,2)))) as typeof fetch;
  await assert.rejects(()=>fetchBizneoOffers(configured,checkedAt,()=>null,fetchImpl),/Paginación Grupo AN incompleta|Paginación Bizneo repetida/);
});

test('Grupo AN rechaza una página que anuncia otra pero omite el enlace siguiente',()=>{
  const html=page(card('primera','Primera oferta','Tudela'),pager(1,2,false));
  assert.throws(()=>parseBizneoListing(html,board()),/Paginación Grupo AN incompleta/);
  assert.throws(()=>parseBizneoListing(page(card('segunda','Segunda oferta','Tudela'),pager(2,2)),board(),1),/Paginación Grupo AN incompleta/);
});

test('la localidad ausente sigue invalidando los demás tablones Bizneo',()=>{
  const other=bizneoBoards.find(item=>item.sourceId==='bizneo-plenergy');
  assert.ok(other);
  assert.throws(()=>parseBizneoListing('<div id="job-board"><a class="job-card" href="/jobs/sin-ciudad"><div class="title">Oferta sin ciudad</div><div class="details"></div></a></div>',other),/sin título o localidad/);
});

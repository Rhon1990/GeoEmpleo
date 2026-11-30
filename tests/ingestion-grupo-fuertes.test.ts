import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  adaptGrupoFuertesDetail,
  fetchGrupoFuertesOffers,
  parseGrupoFuertesListing,
} from '../packages/ingestion/src/connectors/grupo-fuertes.ts';

const checkedAt='2026-11-30T12:00:00.000Z';
const listing=(start:number,end:number,total:number,ids:number[])=>`
  <span class="paginationLabel">Resultados <b>${start} – ${end}</b> de <b>${total}</b></span>
  <table><tbody>${ids.map(id=>`<tr class="data-row"><td class="colTitle"><a class="jobTitle-link" href="/job/Puesto-${id}/${id}/">Puesto ${id}</a></td><td class="colFacility"><span class="jobFacility">Elpozo Alimentación</span></td></tr>`).join('')}</tbody></table>`;
const detail=(title:string,country:string|null='ES',city='Benidorm (Alicante)',id='101',streetCountry:string|null=null)=>`
  <link rel="canonical" href="https://jobs.grupofuertes.com/job/Puesto-${id}/${id}/">
  <div class="jobDisplayShell" itemscope itemtype="http://schema.org/JobPosting">
    <span itemprop="jobLocation"><span itemprop="address">
      ${country===null?'':`<meta itemprop="addressCountry" content="${country}">`}
      ${streetCountry===null?'':`<meta itemprop="streetAddress" content="${streetCountry}">`}
      <meta itemprop="addressLocality" content="${city}">
    </span></span>
    <meta itemprop="datePosted" content="Sat Nov 28 02:00:00 UTC 2026">
    <h1><span itemprop="title">${title}</span></h1>
    <span itemprop="description">Texto editorial del portal que no debe copiarse.</span>
  </div>`;

test('Grupo Fuertes valida rango, total, enlaces e IDs del listado oficial',()=>{
  const page=parseGrupoFuertesListing(listing(1,2,2,[101,102]),0);
  assert.equal(page.total,2);
  assert.deepEqual(page.offers.map(offer=>offer.id),['101','102']);
  assert.deepEqual(page.offers.map(offer=>offer.url),[
    'https://jobs.grupofuertes.com/job/Puesto-101/101/',
    'https://jobs.grupofuertes.com/job/Puesto-102/102/',
  ]);
  assert.throws(()=>parseGrupoFuertesListing(listing(1,1,1,[101]).replace('/job/Puesto-101/101/','https://evil.example/job/Puesto-101/101/'),0),/URL Grupo Fuertes/);
  assert.throws(()=>parseGrupoFuertesListing(listing(1,1,1,[101]).replace('/job/Puesto-101/101/','/job/Puesto-101/101/?redirect=evil'),0),/URL Grupo Fuertes/);
  assert.throws(()=>parseGrupoFuertesListing(listing(1,2,2,[101,101]),0),/duplicad/);
  assert.throws(()=>parseGrupoFuertesListing(listing(1,2,2,[101]),0),/incomplet/);
});

test('Grupo Fuertes publica solo fichas con país ES y datos factuales propios',()=>{
  const listed=parseGrupoFuertesListing(listing(1,1,1,[101]),0).offers[0]!;
  const resolved={city:'Benidorm',province:'Alicante',region:'Comunitat Valenciana',location:{point:[-0.13,38.54] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.org/benidorm',sourceUpdatedAt:null,note:'aproximada'}};
  const job=adaptGrupoFuertesDetail(listed,detail('Puesto 101'),checkedAt,city=>city==='Benidorm'?resolved:null);
  assert.equal(job?.sourceId,'successfactors-grupo-fuertes');
  assert.equal(job?.employer,'Elpozo Alimentación');
  assert.equal(job?.id,'GRUPOFUERTES-101');
  assert.equal(job?.sourceUrl,listed.url);
  assert.equal(job?.publishedAt,'2026-11-28');
  assert.deepEqual(job?.paragraphs,['Consulta la oferta y presenta tu candidatura en la web oficial de Grupo Fuertes.']);
  assert.deepEqual(job?.location?.point,[-0.13,38.54]);
  assert.equal(adaptGrupoFuertesDetail(listed,detail('Puesto 101','PT'),checkedAt,()=>resolved),null);
  assert.throws(()=>adaptGrupoFuertesDetail(listed,detail('Puesto 101',null),checkedAt,()=>resolved),/País/);
  const multiRegion=adaptGrupoFuertesDetail(listed,detail('Puesto 101',null,'','101','ES'),checkedAt,()=>resolved);
  assert.equal(multiRegion?.city,'Sin localidad verificada');
  assert.equal(multiRegion?.location,null);
  assert.equal(adaptGrupoFuertesDetail(listed,detail('Puesto 101',null,'','101','PT'),checkedAt,()=>resolved),null);
  const conflicting=detail('Puesto 101','ES','Benidorm (Alicante)','101','ES').replace('<meta itemprop="streetAddress" content="ES">','<meta itemprop="streetAddress" content="ES"><meta itemprop="streetAddress" content="PT">');
  assert.throws(()=>adaptGrupoFuertesDetail(listed,conflicting,checkedAt,()=>resolved),/País/);
  const unknown=adaptGrupoFuertesDetail(listed,detail('Puesto 101','ES','Zona no reconocida'),checkedAt,()=>null);
  assert.equal(unknown?.location,null);
  assert.throws(()=>adaptGrupoFuertesDetail(listed,detail('Otra oferta'),checkedAt,()=>null),/título/);
  assert.throws(()=>adaptGrupoFuertesDetail(listed,detail('Puesto 101','ES','Benidorm (Alicante)','999'),checkedAt,()=>null),/URL.*detalle/);
});

test('Grupo Fuertes recorre páginas completas y descarta fichas fuera de España',async()=>{
  const requests:string[]=[];
  const firstIds=Array.from({length:25},(_,index)=>index+101);
  const fetchImpl=(async(input:string|URL|Request)=>{
    const url=new URL(input instanceof Request?input.url:String(input));
    requests.push(url.href);
    if(url.pathname==='/search/') return new Response(
      url.searchParams.get('startrow')==='25'?listing(26,26,26,[126]):listing(1,25,26,firstIds),
      {headers:{'content-type':'text/html'}},
    );
    const id=/\/(\d+)\/$/.exec(url.pathname)?.[1];
    return new Response(detail(`Puesto ${id}`,id==='126'?'PT':'ES','Benidorm (Alicante)',id),{headers:{'content-type':'text/html'}});
  }) as typeof fetch;
  const jobs=await fetchGrupoFuertesOffers(checkedAt,()=>null,fetchImpl);
  assert.equal(jobs.length,25);
  assert.equal(new Set(jobs.map(job=>job.id)).size,25);
  assert.equal(requests.filter(url=>url.includes('/search/')).length,2);
  assert.ok(requests.some(url=>url.includes('startrow=25')));
});

test('Grupo Fuertes falla ante una segunda página incompleta',async()=>{
  const firstIds=Array.from({length:25},(_,index)=>index+101);
  const fetchImpl=(async(input:string|URL|Request)=>{
    const url=new URL(input instanceof Request?input.url:String(input));
    return new Response(url.searchParams.get('startrow')==='25'
      ?listing(26,26,26,[125]):listing(1,25,26,firstIds),{headers:{'content-type':'text/html'}});
  }) as typeof fetch;
  await assert.rejects(()=>fetchGrupoFuertesOffers(checkedAt,()=>null,fetchImpl),/duplicad|incomplet/);
});

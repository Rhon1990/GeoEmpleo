import test from 'node:test';
import assert from 'node:assert/strict';
import {cardVisualTheme,detailBadge,formatDateTime,offerAgeWarning,offerDates,placesLabel,jobPresentation,resultCountPresentation,resultSummary,resultSummaryForView} from '../apps/web-preview/public/presentation.mjs';

test('Michael Page identifica sus datos como resumen factual propio',()=>{
 const view=jobPresentation({kind:'job',sourceId:'michael-page-oficial',source:'Michael Page · intermediaria'});
 assert.equal(view.paragraphHeading,'Datos básicos de la oferta');
 assert.match(view.note,/resumen elaborado por GeoEmpleo360/);
 assert.doesNotMatch(view.note,/texto facilitado por la fuente/);
});

test('el detalle distingue la referencia provincial de una sede municipal',()=>{
 const province=jobPresentation({kind:'job',sourceId:'workday-accenture',location:{precision:'region'}});
 assert.match(province.locationLabel,/referencia provincial/);
 assert.match(province.locationLabel,/no es la sede/);
});

test('las cinco fuentes autorizadas distinguen datos factuales de una descripción copiada',()=>{
 for(const sourceId of ['crit-oficial','ferrovial-oficial','moeve-oficial','bp-oficial','galp-oficial']) {
  const view=jobPresentation({kind:'job',sourceId,source:'Portal oficial'});
  assert.equal(view.paragraphHeading,'Datos básicos de la oferta',sourceId);
  assert.match(view.note,/resumen elaborado por GeoEmpleo360/);
  assert.doesNotMatch(view.note,/Michael Page|texto facilitado por la fuente/);
 }
});

test('una fecha de publicación antigua avisa aunque la fuente se comprobara ayer',()=>{
 const now=new Date('2026-11-08T10:00:00Z');
 assert.match(offerAgeWarning({publishedAt:'2023-09-12',checkedAt:'2026-11-07T08:00:00Z'},now)??'',/Publicación antigua/);
 assert.equal(offerAgeWarning({publishedAt:'2026-11-06',checkedAt:'2026-11-07T08:00:00Z'},now),null);
});
import {markerGroups,expandedZoom,popupPanDelta} from '../apps/web-preview/public/google-map.mjs';
test('presenta desconocidos y fuentes sin atribuir ofertas privadas al BOE',()=>{
 assert.equal(placesLabel({places:null}),'Plazas no publicadas');
 assert.equal(placesLabel({places:1}),'1 plaza');
 const job={kind:'job',source:'SEF Murcia',closingDate:'2026-10-26',applicationRegistration:'external_required'};
 assert.equal(jobPresentation(job).source,'SEF Murcia');
 assert.equal(jobPresentation(job).sourceLink,'Ver oferta original en SEF Murcia ↗');
 assert.ok(!jobPresentation(job).note.includes('bases del proceso'));
 assert.match(resultSummary([{places:null},{places:2}]),/2 plazas indicadas.*1 oferta/);
 assert.equal(resultSummary([{places:12345},...Array.from({length:1234},()=>({places:null}))]),'12.345 plazas indicadas · 1.234 ofertas sin cifra de plazas');
 assert.equal(resultSummary([{places:null},{places:null}]),'Consulta condiciones y vigencia en cada anuncio');
});
test('identifica ECYL y Lanbide sin atribuir su procedencia a Murcia',()=>{
 for(const [sourceId,source] of [['ecyl-castilla-leon','ECYL Castilla y León'],['lanbide-euskadi','Lanbide']]) {
  const view=jobPresentation({kind:'job',sourceId,source});
  assert.ok(view.provenance.includes(source));
  assert.ok(!view.provenance.includes('Murcia'));
  assert.ok(view.provenance.includes('no identifica'));
 }
 const unknown=jobPresentation({kind:'job',source:'Otra fuente'});
 assert.ok(unknown.provenance.includes('Otra fuente'));
 assert.ok(!unknown.provenance.includes('Murcia'));
});
test('la etiqueta del detalle siempre procede de la oferta que se está abriendo',()=>{
 assert.equal(detailBadge({kind:'job',source:'Lanbide'}),'Oferta real · Lanbide');
 assert.equal(detailBadge({kind:'job',source:'ECYL Castilla y León'}),'Oferta real · ECYL Castilla y León');
});
test('distingue la primera detección de la última comprobación individual en hora de España',()=>{
 const dates=offerDates({dateKind:'observed',publishedAt:'2026-10-19',checkedAt:'2026-10-25T23:30:00Z'});
 assert.deepEqual(dates.publication,{label:'Detectada en GeoEmpleo360',short:'Detectada',value:'19 oct 2026'});
 assert.deepEqual(dates.checked,{label:'Última comprobación en GeoEmpleo360',short:'Comprobada',value:'26 oct 2026'});
 const published=offerDates({publishedAt:'2026-10-20',checkedAt:'2026-10-21T12:00:00Z'});
 assert.deepEqual(published.publication,{label:'Publicación',short:'Publicada',value:'20 oct 2026'});
 assert.equal(published.checked.value,'21 oct 2026');
});
test('muestra la hora real de actualización del catálogo en Europe/Madrid',()=>{
 assert.equal(formatDateTime('2026-10-28T08:36:59.596Z'),'28 oct 2026 · 09:36 h');
 assert.equal(formatDateTime('2026-06-01T08:36:00Z'),'1 jun 2026 · 10:36 h');
});
test('el titular muestra las ofertas visibles y se actualiza con el mapa y los filtros',()=>{
 const page={inventoryTotal:30029,inventoryMappedTotal:25835,catalogTotal:20136,catalogMappedTotal:17972,total:875};
 const desktop=resultCountPresentation(page,{hasBounds:true});
 const mobile=resultCountPresentation({...page,total:20136},{hasBounds:false});
 assert.equal(desktop.title,'875 ofertas visibles');
 assert.equal(mobile.title,'20.136 ofertas reales');
 assert.match(mobile.scope,/30\.029 ofertas en total/);
 assert.equal(desktop.scope,'30.029 ofertas en total · 25.835 con ubicación verificable · 4.194 sin punto en el mapa');
 assert.doesNotMatch(mobile.scope,/zona visible/);
 assert.equal(resultCountPresentation({...page,total:300},{hasBounds:true}).title,'300 ofertas visibles');
 assert.deepEqual(resultCountPresentation({inventoryTotal:30029,inventoryMappedTotal:25835,catalogTotal:60,catalogMappedTotal:40,total:8},{hasBounds:true}),{
  title:'8 ofertas visibles',
  scope:'30.029 ofertas en total · 25.835 con ubicación verificable · 4.194 sin punto en el mapa',
 });
 assert.deepEqual(resultCountPresentation({catalogTotal:3,catalogMappedTotal:2,total:1},{hasBounds:true}),{
  title:'1 oferta visible',
  scope:'3 ofertas en total · 2 con ubicación verificable · 1 sin punto en el mapa',
 });
 assert.equal(resultCountPresentation({catalogTotal:0,catalogMappedTotal:0,total:0},{hasBounds:false}).scope,'');
 assert.deepEqual(resultCountPresentation(null),{title:'Cargando oportunidades…',scope:''});
});
test('el radio muestra el resultado cercano y conserva el total nacional como contexto',()=>{
 const page={inventoryTotal:30029,inventoryMappedTotal:25835,catalogTotal:20136,catalogMappedTotal:17972,total:17972};
 const result=resultCountPresentation(page,{hasBounds:true,radiusKm:5,radiusCount:0});
 assert.equal(result.title,'0 ofertas reales a 5 km en la zona visible');
 assert.match(result.scope,/30\.029 ofertas en total/);
 assert.doesNotMatch(result.scope,/17\.972 en la zona visible/);
});
test('el filtro sin punto conserva el resumen del catálogo bajo su propio titular',()=>{
 const page={inventoryTotal:31733,inventoryMappedTotal:28858,catalogTotal:2875,catalogMappedTotal:0,total:2875};
 assert.deepEqual(resultCountPresentation(page,{withoutLocation:true}),{
  title:'2.875 ofertas sin punto en el mapa',
  scope:'31.733 ofertas en total · 28.858 con ubicación verificable · 2.875 sin punto en el mapa',
 });
 assert.equal(resultSummary([{places:2},{places:null}]),'2 plazas indicadas · 1 oferta sin cifra de plazas');
});
test('el resumen sin punto usa las tarjetas de lista aunque el mapa ya esté cargado',()=>{
 const listJobs=[{places:2},{places:null}];
 const mapJobs=[{places:7}];
 assert.equal(resultSummaryForView(listJobs,mapJobs,{withoutLocation:true,mapAvailable:true}),'2 plazas indicadas · 1 oferta sin cifra de plazas');
 assert.equal(resultSummaryForView(listJobs,mapJobs,{withoutLocation:false,mapAvailable:true}),'7 plazas indicadas');
});
test('presenta ofertas directas sin inventar un enlace externo ni degradar salario y ubicación',()=>{
 const direct={kind:'job',sourceId:'direct-employer',source:'Anunciante en GeoEmpleo360',salary:{minMinor:150000,maxMinor:170000,currency:'EUR',period:'month',basis:'gross',paymentsPerYear:14},location:{precision:'employer_declared'}};
 const view=jobPresentation(direct);
 assert.equal(view.sourceLink,null);
 assert.equal(view.salaryLabel,'1.500–1.700 € brutos al mes · 14 pagas');
 assert.equal(view.locationLabel,'Punto declarado por el anunciante; no verificado por GeoEmpleo360');
 assert.match(view.note,/contacto publicado/);
});
test('deriva un tema decorativo estable sin inventar una imagen',()=>{
 assert.equal(cardVisualTheme({category:'tecnico',kind:'job'}),'technical');
 assert.equal(cardVisualTheme({category:'tecnologia',kind:'public_call'}),'public');
 assert.equal(cardVisualTheme({category:'unknown',kind:'job'}),'local');
});
test('agrupa posiciones iguales sin desplazar puntos y conserva todas las ofertas',()=>{
 const calls=[{id:'a',location:{point:[-1,38]}},{id:'b',location:{point:[-1,38]}},{id:'c',location:{point:[-2,39]}},{id:'d',location:null}];
 const groups=markerGroups(calls);assert.equal(groups.length,2);
 assert.deepEqual(groups[0].calls.map((x:{id:string})=>x.id),['a','b']);assert.deepEqual(groups[0].point,[-1,38]);
 assert.deepEqual(calls[0].location?.point,[-1,38]);
});
test('agrupa puntos cercanos al alejar y los separa al ampliar, sin perder ofertas',()=>{
 const calls=[{id:'a',location:{point:[-1.13,37.99]}},{id:'b',location:{point:[-1.12,38]}},{id:'c',location:{point:[2.17,41.38]}}];
 assert.equal(markerGroups(calls,6).length,2);
 assert.equal(markerGroups(calls,15).length,3);
 assert.equal(markerGroups(calls,6).flatMap((g:{calls:unknown[]})=>g.calls).length,3);
});

test('agrupa un mapa nacional sin recorrer cada punto contra todos los anteriores',()=>{
 const calls=Array.from({length:10000},(_,index)=>({id:`offer-${index}`,location:{point:[-9+(index%100)*.1,36+Math.floor(index/100)*.07]}}));
 const started=performance.now();
 const groups=markerGroups(calls,20);
 assert.equal(groups.length,calls.length);
 assert.ok(performance.now()-started<300);
});

test('un grupo siempre permite ampliar aunque el encuadre automático mantenga el zoom',()=>{
 assert.equal(expandedZoom(8,8),9);assert.equal(expandedZoom(8,7),9);assert.equal(expandedZoom(8,11),11);
});

test('centra la ventana de ofertas dentro del mapa en cualquier tamaño de pantalla',()=>{
 assert.deepEqual(popupPanDelta(
  {left:0,top:0,width:390,height:420},
  {left:25,top:38,width:340,height:300},
 ),{x:0,y:-22});
 assert.deepEqual(popupPanDelta(
  {left:520,top:160,width:900,height:720},
  {left:610,top:210,width:420,height:330},
 ),{x:-150,y:-145});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createEmptyMapRecovery} from '../apps/web-preview/public/map-empty-results.mjs';
import {resultCountPresentation} from '../apps/web-preview/public/presentation.mjs';

const empty={visibleCount:0,total:65,mappedTotal:48,restricted:false,atOverview:false,hasFilters:true};
test('el vacío local permite ampliar el mapa pero nunca cargar fichas fuera del encuadre',()=>{
 const state=createEmptyMapRecovery().resolve(empty);
 assert.equal(state.action,'expand');assert.equal(state.label,'Ampliar búsqueda');
 assert.equal(state.secondaryAction,'clear');assert.equal(state.secondaryLabel,'Limpiar filtros');
});
test('en Ver España se permite limpiar filtros sin repetir encuadre ni separar lista y mapa',()=>{
 const state=createEmptyMapRecovery().resolve({...empty,atOverview:true});
 assert.equal(state.action,'clear');assert.equal(state.secondaryAction,undefined);
 assert.notEqual(state.secondaryAction,'list');
});
test('cero coincidencias ofrece limpiar los filtros sin duplicar la acción',()=>{
 const state=createEmptyMapRecovery().resolve({...empty,total:0,mappedTotal:0});
 assert.equal(state.action,'clear');assert.equal(state.secondaryAction,undefined);
});
test('el titular distingue cero visibles del total general cuando la búsqueda encuentra ofertas',()=>{
 const result=resultCountPresentation({inventoryTotal:100,inventoryMappedTotal:80,catalogTotal:65,catalogMappedTotal:48,total:0},{hasBounds:true});
 assert.equal(result.title,'0 ofertas visibles');assert.match(result.scope,/100 ofertas en total/);
 assert.match(result.scope,/20.*sin punto/);
});
test('el contador avanzado incluye condiciones y distancia pero omite controles que están fuera del panel',async()=>{
 const {activeAdvancedFilterCount}=await import('../apps/web-preview/public/map-search.mjs');
 assert.equal(activeAdvancedFilterCount({modality:'remote',schedule:'full_time',contract:'permanent'}),3);
 assert.equal(activeAdvancedFilterCount({employer:'demo',category:'tech',radius:'5'}),3);
 assert.equal(activeAdvancedFilterCount({query:'Madrid',territory:'Madrid',originSource:'manual',todayOnly:true,radius:'0'}),0);
});
test('la ubicación pasiva no solicita permisos ni localiza cuando no están concedidos',async()=>{
 const {requestPassiveLocation}=await import('../apps/web-preview/public/location-permission.mjs');
 let located=0;const locate=async()=>{located++;return {status:'located',point:[-3,40]};};
 assert.equal((await requestPassiveLocation({permission:async()=>'denied',locate})).status,'denied');
 assert.equal((await requestPassiveLocation({permission:async()=>'prompt',locate})).status,'idle');
 assert.equal((await requestPassiveLocation({permission:async()=>{throw Error('unsupported');},locate})).status,'idle');
 assert.equal(located,0);
 assert.equal((await requestPassiveLocation({permission:async()=>'granted',locate})).status,'located');assert.equal(located,1);
});
test('reconoce el mismo encuadre de España sin confundir una vista local',async()=>{
 const {isSpainOverviewCamera}=await import('../apps/web-preview/public/map-camera.mjs');
 assert.equal(isSpainOverviewCamera({center:[-3.5,39.7],zoom:6}),true);
 assert.equal(isSpainOverviewCamera({center:[-3.681959,40.396325],zoom:7}),false);
});

test('lista y puntos usan exactamente el mismo encuadre y excluyen ofertas sin punto',async()=>{
 const {searchCalls}=await import('../apps/web-preview/public/catalog.mjs');
 const {visibleMapJobs}=await import('../apps/web-preview/public/map-search.mjs');
 const base={employer:'Demo',city:'Madrid',province:'Madrid',region:'Madrid',category:'tech',categoryLabel:'Tecnología'};
 const jobs=[{id:'inside',title:'Analista',location:{point:[-3.7,40.4]}},{id:'outside',title:'Analista',location:{point:[-15.5,28]}},{id:'unknown',title:'Analista',location:null}].map(j=>({...base,...j}));
 const bounds=[-4,40,-3,41];
 const cards=searchCalls(jobs,{bounds}).map(j=>j.id);
 const markers=visibleMapJobs({mapJobs:jobs},null,null,bounds).map((j:{id:string})=>j.id);
 assert.deepEqual(cards,['inside']);assert.deepEqual(markers,cards);
});

test('el resumen distingue las ofertas filtradas de las ocho visibles en el mapa',()=>{
 const view=resultCountPresentation({inventoryTotal:100,inventoryMappedTotal:80,catalogTotal:17,catalogMappedTotal:11,total:8},{hasBounds:true});
 assert.equal(view.title,'8 ofertas visibles');assert.match(view.scope,/100 ofertas en total/);
});

test('la recuperación ofrece limpiar cuando hay filtros y la ayuda de lista no repite el título',()=>{
 const recovery=createEmptyMapRecovery();
 for(const input of [empty,{...empty,atOverview:true},{...empty,mappedTotal:0}]){
  const state=recovery.resolve(input);
  assert.ok(state.action==='clear'||state.secondaryAction==='clear');
  assert.ok(state.description);assert.doesNotMatch(state.description,/No hay ofertas/);
 }
 const none=recovery.resolve({...empty,total:0,mappedTotal:0});
 assert.equal(none.action,'clear');assert.equal(none.secondaryAction,undefined);
});
test('sin filtros activos se oculta limpiar y se mantiene solo una ampliación útil',()=>{
 const recovery=createEmptyMapRecovery();
 const local=recovery.resolve({...empty,hasFilters:false});
 assert.equal(local.action,'expand');assert.equal(local.secondaryAction,undefined);
 const overview=recovery.resolve({...empty,hasFilters:false,atOverview:true});
 assert.equal(overview.action,undefined);assert.equal(overview.secondaryAction,undefined);
 const none=recovery.resolve({...empty,hasFilters:false,total:0,mappedTotal:0});
 assert.equal(none.action,undefined);assert.equal(none.secondaryAction,undefined);
});

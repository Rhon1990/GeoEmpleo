import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createJobStore} from '../apps/web-preview/job-store.mjs';
import {createStaticDataFetch} from '../apps/web-preview/public/static-data.mjs';

const outside={visibleCount:0,total:2,mappedTotal:2,restricted:false,hasFilters:true};
test('los cambios de filtros sin resultados solo ofrecen ampliar y nunca ordenan mover la cámara',async()=>{
 const {createEmptyMapRecovery}=await import('../apps/web-preview/public/map-empty-results.mjs');
 const recovery=createEmptyMapRecovery();
 for(let change=0;change<8;change++){
  recovery.filterChanged();
  assert.equal(recovery.resolve(outside).action,'expand');
  assert.equal(recovery.resolve(outside).action,'expand');
 }
 recovery.overviewShown();assert.equal(recovery.resolve(outside).action,'clear');
 recovery.navigate();assert.equal(recovery.resolve(outside).action,'expand');
});
test('no amplía automáticamente límites explícitos, fallos ni resultados sin punto',async()=>{
 const {createEmptyMapRecovery}=await import('../apps/web-preview/public/map-empty-results.mjs');
 const recovery=createEmptyMapRecovery();
 for(const restricted of [true,false]){
  recovery.filterChanged();
  assert.notEqual(recovery.resolve({...outside,restricted}).action,'fit');
 }
 recovery.filterChanged();assert.equal(recovery.resolve({...outside,restricted:true}).action,'expand');
 recovery.filterChanged();assert.equal(recovery.resolve({...outside,total:0,mappedTotal:0}).action,'clear');
 recovery.filterChanged();assert.equal(recovery.resolve({...outside,mappedTotal:0}).action,'clear');
 recovery.filterChanged();assert.equal(recovery.resolve({...outside,failed:true}).kind,'hidden');
 assert.equal(recovery.resolve(outside).action,'expand');
 recovery.filterChanged();assert.equal(recovery.resolve({...outside,visibleCount:1}).kind,'hidden');
 assert.equal(recovery.resolve(outside).action,'expand');
});
test('la recuperación con territorio o radio vacíos permite ampliar explícitamente, sin quitar filtros sola',async()=>{
 const {createEmptyMapRecovery}=await import('../apps/web-preview/public/map-empty-results.mjs');
 const recovery=createEmptyMapRecovery();recovery.filterChanged();
 assert.equal(recovery.resolve({...outside,restricted:true,total:0,mappedTotal:0}).action,'expand');
});
test('ambas API encuadran todas las coincidencias fuera del viewport y respetan modalidad, territorio y fecha',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'empty-map-'));
 try{
  const base={kind:'job',employer:'Demo',source:'Demo',sourceId:'demo',category:'tech',categoryLabel:'Tecnología',title:'Analista',province:'Madrid',region:'Madrid',city:'Madrid',publishedAt:'2026-12-01',checkedAt:'2026-12-01T04:00:00Z',employmentHints:{modality:'Teletrabajo'}};
  const calls=[{...base,id:'a',location:{point:[-3.7,40.4]}},{...base,id:'b',region:'Andalucía',province:'Sevilla',city:'Sevilla',location:{point:[-5.9,37.4]}},{...base,id:'c',location:null},{...base,id:'old',publishedAt:'2026-11-01',location:{point:[-15,28]}},{...base,id:'onsite',employmentHints:{modality:'Presencial'},location:{point:[2,42]}}];
  const data={checkedAt:'2026-12-01T04:00:00Z',calls:calls.map(job=>({...job,paragraphs:['Detalle de prueba']}))};const path=join(dir,'calls.json');await writeFile(path,JSON.stringify(data));
  const local=createJobStore(path),staticFetch=createStaticDataFetch({fetchImpl:async()=>new Response(JSON.stringify(data))});
  for(const [suffix,expected,total]of [['',[-15,28,-3.7,40.4],4],['&day=2026-12-01&onlyToday=1',[-5.9,37.4,-3.7,40.4],3],['&city=Madrid&day=2026-12-01&onlyToday=1',[-3.7,40.4,-3.7,40.4],2],['&q=missing',null,0]] as const){
   const params=new URLSearchParams('modality=remote&bounds=0,0,1,1'+suffix);
   const a=await local.query(params),b=await(await staticFetch('/api/jobs?'+params)).json();
   for(const result of [a,b]){
    assert.equal(result.total,0);assert.equal(result.catalogTotal,total);
    assert.deepEqual(result.nationalMapBounds,expected);
   }
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('una localidad o punto elegidos manualmente son un límite explícito aunque no tengan radio',async()=>{
 const {hasActiveSearchFilters}=await import('../apps/web-preview/public/map-search.mjs');
 assert.equal(hasActiveSearchFilters({originSource:'manual',radius:'0'}),true);
 assert.equal(hasActiveSearchFilters({originSource:'device',radius:'0'}),false);
 assert.equal(hasActiveSearchFilters({originSource:'device',radius:'10'}),true);
 assert.equal(hasActiveSearchFilters({territory:'Madrid',radius:'0'}),true);
});

test('ampliar reutiliza la misma vista Ver España incluso si las ofertas son de las islas',async()=>{
 const {frameRecoveryResults}=await import('../apps/web-preview/public/map-empty-results.mjs');
 const actions:string[]=[];
 const map={overview:()=>actions.push('overview'),focus:()=>actions.push('focus'),fitArea:()=>actions.push('fit')};
 frameRecoveryResults(map);
 assert.deepEqual(actions,['overview']);
});
test('ampliar no separa la lista de los puntos: si sigue vacío permite limpiar filtros',async()=>{
 const {createEmptyMapRecovery}=await import('../apps/web-preview/public/map-empty-results.mjs');
 const recovery=createEmptyMapRecovery();recovery.overviewShown();
 assert.equal(recovery.resolve(outside).action,'clear');
 assert.equal(recovery.resolve({...outside,visibleCount:2}).kind,'hidden');
 recovery.navigate();assert.equal(recovery.resolve(outside).action,'expand');
});
test('no muestra confirmación ni botón de lista encima del mapa cuando ya hay ofertas visibles',async()=>{
 const {createEmptyMapRecovery}=await import('../apps/web-preview/public/map-empty-results.mjs');
 const recovery=createEmptyMapRecovery();
 recovery.overviewShown();
 assert.deepEqual(recovery.resolve({...outside,visibleCount:37}),{kind:'hidden'});
 recovery.filterChanged();assert.deepEqual(recovery.resolve({...outside,visibleCount:37}),{kind:'hidden'});
});

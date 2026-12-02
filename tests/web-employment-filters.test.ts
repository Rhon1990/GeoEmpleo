import test from 'node:test';
import assert from 'node:assert/strict';
import {searchCalls} from '../apps/web-preview/public/catalog.mjs';
import {projectFields,summaryFields} from '../apps/web-preview/public/job-projections.mjs';
const base={id:'a',title:'Analista',employer:'Empresa',city:'Madrid',province:'Madrid',region:'Madrid',category:'tecnologia',categoryLabel:'Tecnología',regime:'Oferta de empleo',location:null};
const offer=(id:string,text:string)=>({...base,id,paragraphs:[text]});
const jobs=[offer('remote','Modalidad: teletrabajo. Jornada completa. Contrato indefinido.'),offer('hybrid','Modalidad híbrida. Media jornada. Contrato temporal.'),offer('unknown','Consulta las condiciones en origen.')];
test('combina modalidad, jornada y contrato sin incluir ofertas desconocidas',()=>{
 assert.deepEqual(searchCalls(jobs,{modality:'remote',schedule:'full_time',contract:'permanent'}).map(x=>x.id),['remote']);
 assert.deepEqual(searchCalls(jobs,{modality:'hybrid',schedule:'part_time',contract:'temporary'}).map(x=>x.id),['hybrid']);
 assert.deepEqual(searchCalls(jobs,{modality:'unknown'}).map(x=>x.id),['unknown']);
 assert.deepEqual(searchCalls(jobs,{modality:'remote',contract:'temporary'}),[]);
});
test('no convierte negaciones, posibilidades ni condiciones contradictorias en hechos',()=>{
 const uncertain=[offer('a','No se ofrece teletrabajo.'),offer('b','Posibilidad de teletrabajo.'),offer('c','Contrato temporal o indefinido.'),offer('d','Experiencia previa con contratos indefinidos.')];
 assert.equal(searchCalls(uncertain,{modality:'remote'}).length,0);
 assert.equal(searchCalls(uncertain,{contract:'permanent'}).length,0);
});
test('fijo discontinuo no coincide con indefinido y jornada completa prevalece sobre su horario intensivo',()=>{
 const items=[offer('a','Contrato fijo discontinuo. Jornada completa e intensiva.')];
 assert.equal(searchCalls(items,{contract:'permanent'}).length,0);
 assert.equal(searchCalls(items,{contract:'fixed_discontinuous',schedule:'full_time'}).length,1);
 assert.equal(searchCalls(items,{schedule:'full_time'}).length,1);
});
test('la proyección conserva la clasificación antes de descartar descripciones',()=>{
 const summary=projectFields(jobs[0],summaryFields);
 assert.deepEqual(searchCalls([{...base,...summary}],{modality:'remote',contract:'permanent'}).map(x=>x.id),['remote']);
});

test('la búsqueda local y estática filtran antes de paginar y proyectan los mismos puntos',async()=>{
 const {createJobStore}=await import('../apps/web-preview/job-store.mjs');
 const {createStaticDataFetch}=await import('../apps/web-preview/public/static-data.mjs');
 const {mkdtemp,writeFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const dir=await mkdtemp(join(tmpdir(),'employment-'));
 try{
  const calls=Array.from({length:310},(_,i)=>({...jobs[i%3],id:String(i),location:{point:[-3.7,40.4]}}));
  const catalog={checkedAt:'2026-12-01T10:00:00Z',calls};
  const path=join(dir,'calls.json');await writeFile(path,JSON.stringify(catalog));
  const local=createJobStore(path);
  const staticFetch=createStaticDataFetch({fetchImpl:async()=>new Response(JSON.stringify({...catalog,calls:calls.map(job=>projectFields(job,summaryFields))}))});
  const filters=new URLSearchParams('modality=hybrid&schedule=part_time&contract=temporary');
  const a=await local.query(filters),b=await(await staticFetch('/api/jobs?'+filters)).json();
  assert.equal(a.total,103);assert.equal(a.total,b.total);
  assert.deepEqual(a.jobs.map(x=>x.id),b.jobs.map((x:{id:string})=>x.id));
  assert.deepEqual(a.mapJobs.map((x:{id:string})=>x.id),b.mapJobs.map((x:{id:string})=>x.id));
  for(const query of ['contract=invalid','modality=remote&modality=hybrid']){
   await assert.rejects(local.query(new URLSearchParams(query)),TypeError);
   await assert.rejects(staticFetch('/api/jobs?'+query),TypeError);
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('los filtros se comparten y se consideran activos sin contar la ubicación del dispositivo',async()=>{
 const {shareableSearchUrl}=await import('../apps/web-preview/public/search-share.mjs');
 const {hasActiveSearchFilters}=await import('../apps/web-preview/public/map-search.mjs');
 assert.match(shareableSearchUrl('https://geoempleo360.com/?modality=remote&schedule=full_time&contract=permanent')??'',/contract=permanent/);
 assert.equal(hasActiveSearchFilters({modality:'remote',originSource:'device'}),true);
 assert.equal(hasActiveSearchFilters({originSource:'device'}),false);
});

test('remoto como tarea y presencial como formación no describen la modalidad del puesto',()=>{
 const calls=[offer('support','Soporte remoto a usuarios para actualización de dispositivos.'),offer('training','Impartir formaciones en formato presencial y online.'),offer('future','Teletrabajo dos días a partir del sexto mes.'),offer('title','Trabajo en modalidad presencial.')];
 assert.deepEqual(searchCalls(calls,{modality:'remote'}),[]);
 assert.deepEqual(searchCalls(calls,{modality:'onsite'}).map(x=>x.id),['title']);
});

test('una etiqueta remota antigua no prevalece sobre teletrabajo parcial o futuro del texto',()=>{
 const calls=[{...offer('partial','Teletrabajo dos días a partir del sexto mes.'),regime:'Remoto'},{...offer('negative','No se ofrece teletrabajo.'),regime:'Remoto'}];
 assert.deepEqual(searchCalls(calls,{modality:'remote'}),[]);
});

test('Randstad Contable: teletrabajar los viernes no es teletrabajo completo',()=>{
 const job={...offer('RANDSTAD-3025302','Jornada de lunes a viernes (9:30 a 18:00), con viernes de jornada intensiva en modalidad de teletrabajo.'),title:'Contable'};
 assert.equal(searchCalls([job],{modality:'remote'}).length,0);
 assert.equal(searchCalls([job],{modality:'hybrid'}).length,1);
});
test('la modalidad estructurada presencial prevalece sobre menciones de teletrabajo en la descripción',()=>{
 const job={...offer('source-onsite','Modalidad de teletrabajo los viernes.'),employmentHints:{modality:'Presencial'}};
 assert.equal(searchCalls([job],{modality:'remote'}).length,0);
 assert.equal(searchCalls([job],{modality:'onsite'}).length,1);
});
test('teletrabajo algunos días, porcentaje parcial o combinado con oficina es híbrido',()=>{
 for(const text of ['Modalidad: teletrabajo 2 días por semana y 3 días presenciales.','Trabajo 80% remoto y 20% presencial.','Modalidad de teletrabajo los viernes.']){
  assert.equal(searchCalls([offer('mixed',text)],{modality:'remote'}).length,0,text);
  assert.equal(searchCalls([offer('mixed',text)],{modality:'hybrid'}).length,1,text);
 }
 for(const text of ['Posibilidad de teletrabajo los viernes.','Teletrabajo dos días a partir del sexto mes.','Modalidad presencial inicialmente, después remoto.'])assert.equal(searchCalls([offer('future',text)],{modality:'remote'}).length,0,text);
});

test('la fuente estructurada prevalece también sobre una clasificación anterior',()=>{
 const job={...offer('old','Modalidad presencial.'),employment:{modality:'remote'},employmentHints:{modality:'Presencial'}};
 assert.equal(searchCalls([job],{modality:'remote'}).length,0);
 assert.equal(searchCalls([job],{modality:'onsite'}).length,1);
});
test('API local y estática entregan en el detalle la misma modalidad que usaron en la búsqueda',async()=>{
 const {createJobStore}=await import('../apps/web-preview/job-store.mjs');
 const {createStaticDataFetch}=await import('../apps/web-preview/public/static-data.mjs');
 const {mkdtemp,writeFile,rm}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const directory=await mkdtemp(join(tmpdir(),'employment-detail-'));
 try{
  const job={...offer('onsite','Modalidad de teletrabajo los viernes.'),employmentHints:{modality:'Presencial'}};
  const catalog={checkedAt:'2026-12-01T04:01:12Z',calls:[job]};const path=join(directory,'calls.json');await writeFile(path,JSON.stringify(catalog));
  const local=createJobStore(path);const fetchData=createStaticDataFetch({fetchImpl:async()=>new Response(JSON.stringify(catalog))});
  const results=await local.query(new URLSearchParams('modality=onsite'));
  assert.deepEqual((await local.detail(job.id))?.employment,results.jobs[0].employment);
  const staticResults=await(await fetchData('/api/jobs?modality=onsite')).json();const detail=await(await fetchData('/api/job?id='+job.id)).json();
  assert.deepEqual(detail.employment,staticResults.jobs[0].employment);
  assert.equal(detail.employment.modality,'onsite');
  assert.equal((await local.query(new URLSearchParams('modality=remote'))).total,0);
 }finally{await rm(directory,{force:true,recursive:true});}
});

test('una etiqueta antigua Remoto sin evidencia de modalidad no convierte en remoto un puesto',()=>{
 const raw={...offer('legacy','Operar el puente grúa en la fábrica. Jornada completa en turnos rotativos.'),regime:'Remoto'};
 assert.equal(searchCalls([raw],{modality:'remote'}).length,0);
 assert.equal(searchCalls([raw],{modality:'unknown'}).length,1);
 assert.equal(searchCalls([{...raw,employmentHints:{modality:'Teletrabajo'}}],{modality:'remote'}).length,1);
});

test('la proyección conserva desconocidos explícitos y no reclasifica solo por el título',()=>{
 const raw={...offer('conflict','Jornada completa. Modalidad presencial. Contrato temporal.'),title:'Administrativo - Tiempo parcial - Modalidad 100% remoto - Contrato indefinido'};
 const summary=projectFields(raw,summaryFields);
 for(const dimension of ['modality','schedule','contract']){
  assert.equal(searchCalls([raw],{[dimension]:'unknown'}).length,1,dimension+' raw');
  assert.equal(searchCalls([{...base,...summary}],{[dimension]:'unknown'}).length,1,dimension+' summary');
 }
});


test('Jornada ofrece solo completa, parcial y no indicado, sin inferir duración de un horario intensivo',async()=>{
 const {employmentOptions,readEmploymentFilters}=await import('../apps/web-preview/public/employment.mjs');
 assert.deepEqual(employmentOptions.schedule.map(([id])=>id),['full_time','part_time']);
 assert.equal(searchCalls([offer('intensive-only','Jornada intensiva de mañanas.')],{schedule:'unknown'}).length,1);
 assert.throws(()=>readEmploymentFilters(new URLSearchParams('schedule=intensive')),TypeError);
 const {readFile}=await import('node:fs/promises');
 const html=await readFile(new URL('../apps/web-preview/public/index.html',import.meta.url),'utf8');
 const selector=html.match(/<select id="schedule-filter">([\s\S]*?)<\/select>/)?.[1]??'';
 assert.deepEqual([...selector.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map(x=>x[1]),['Todas las jornadas','Tiempo completo','Tiempo parcial','No indicado']);
});

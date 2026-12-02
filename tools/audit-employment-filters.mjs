import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createJobStore} from '../apps/web-preview/job-store.mjs';
import {createStaticDataFetch} from '../apps/web-preview/public/static-data.mjs';
import {employerFacet} from '../apps/web-preview/public/catalog.mjs';
import {employmentConditions,employmentOptions} from '../apps/web-preview/public/employment.mjs';
import {projectFields,summaryFields} from '../apps/web-preview/public/job-projections.mjs';

// Read-only audit: caller supplies a full catalog; no crawling or production writes.
const [catalogPath,reportDirectory]=process.argv.slice(2);
if(!catalogPath||!reportDirectory)throw new TypeError('Uso: node tools/audit-employment-filters.mjs CATALOGO DIRECTORIO_INFORME');
const catalog=JSON.parse(await readFile(resolve(catalogPath),'utf8'));
assert.ok(Array.isArray(catalog.calls));
assert.equal(new Set(catalog.calls.map(job=>job.id)).size,catalog.calls.length);
const temporary=await mkdtemp(join(tmpdir(),'employment-audit-'));
const byEmployer=new Map(),bySource=new Map();
const dimensions=Object.keys(employmentOptions);
const known=(job,key)=>{const value=employmentConditions(job)[key];return Array.isArray(value)?value.length>0:Boolean(value);};
const values=(job,key)=>{const value=employmentConditions(job)[key];return Array.isArray(value)?value:value?[value]:[];};
const matches=(job,filters)=>dimensions.every(key=>!filters[key]||(filters[key]==='unknown'?values(job,key).length===0:values(job,key).includes(filters[key])));
const cases=[{}];
for(const key of dimensions)for(const value of [...employmentOptions[key].map(([value])=>value),'unknown'])cases.push({[key]:value});
for(const modality of [...employmentOptions.modality.map(([v])=>v),'unknown'])for(const schedule of [...employmentOptions.schedule.map(([v])=>v),'unknown'])for(const contract of [...employmentOptions.contract.map(([v])=>v),'unknown'])cases.push({modality,schedule,contract});
const failures=[],employers=[];
let requests=0,detailChecks=0,recordsChecked=0;
for(const job of catalog.calls){
 const facet=employerFacet(job.employer,job.sourceId);
 if(!byEmployer.has(facet.id))byEmployer.set(facet.id,{facet,jobs:[]});
 byEmployer.get(facet.id).jobs.push(job);
 if(!bySource.has(job.sourceId))bySource.set(job.sourceId,[]);
 bySource.get(job.sourceId).push(job);
 const summary=projectFields(job,summaryFields);
 assert.deepEqual(summary.employment,employmentConditions(job));recordsChecked++;
}
try{
 for(const [index,{facet,jobs}]of [...byEmployer.values()].entries()){
  const path=join(temporary,`${index}.json`),data={...catalog,calls:jobs};await writeFile(path,JSON.stringify(data));
  const store=createJobStore(path);
  const fetchData=createStaticDataFetch({fetchImpl:async()=>new Response(JSON.stringify({...data,calls:jobs.map(job=>projectFields(job,summaryFields))}))});
  const detailIds=new Set();
  for(const filters of cases){
   const params=new URLSearchParams({...filters,employer:facet.id});
   try{
    const expected=jobs.filter(job=>matches(job,filters));
    const local=await store.query(params),statik=await(await fetchData('/api/jobs?'+params)).json();requests+=2;
    for(const result of [local,statik]){
     assert.equal(result.total,expected.length);
     assert.deepEqual(result.jobs.map(job=>job.id),expected.slice(0,300).map(job=>job.id));
     assert.deepEqual(result.mapJobs.map(job=>job.id),expected.filter(job=>job.location?.point).map(job=>job.id));
    }
    if(Object.keys(filters).length===1&&expected[0])detailIds.add(expected[0].id);
   }catch(error){failures.push({employer:facet.id,filters,message:error.message});}
  }
  for(const id of detailIds){
   const job=jobs.find(job=>job.id===id);
   const local=await store.detail(id);
   const staticDetail=createStaticDataFetch({fetchImpl:async()=>new Response(JSON.stringify(data))});
   const statik=await(await staticDetail('/api/job?id='+encodeURIComponent(id))).json();
   for(const detail of [local,statik]){assert.deepEqual(detail.employment,employmentConditions(job));detailChecks++;}
  }
  employers.push({id:facet.id,name:facet.label,total:jobs.length,sources:[...new Set(jobs.map(x=>x.sourceId))],known:Object.fromEntries(dimensions.map(key=>[key,jobs.filter(x=>known(x,key)).length])),cases:cases.length});
  if((index+1)%10===0)console.log(`Comprobadas ${index+1}/${byEmployer.size} empresas`);
 }
}finally{await rm(temporary,{recursive:true,force:true});}
const sources=[...bySource].map(([id,jobs])=>({id,total:jobs.length,known:Object.fromEntries(dimensions.map(key=>[key,jobs.filter(x=>known(x,key)).length]))}));
const report={checkedAt:new Date().toISOString(),catalogCheckedAt:catalog.checkedAt,total:catalog.calls.length,sourceCount:sources.length,employerCount:employers.length,recordsChecked,requests,detailChecks,failures,employers,sources,limitations:['Prueba exhaustiva del snapshot y de ambas vías de búsqueda; no verifica en vivo cada ficha externa.','Ausencia de modalidad, jornada o contrato no se interpreta como una condición concreta.','No sustituye la revisión visual tras reiniciar el servidor local con el código actual.']};
await mkdir(reportDirectory,{recursive:true});await writeFile(join(reportDirectory,'employment-audit.json'),JSON.stringify(report,null,2));
const rows=employers.sort((a,b)=>a.name.localeCompare(b.name,'es')).map(e=>`| ${e.name.replaceAll('|','/')} | ${e.total} | ${e.known.modality} | ${e.known.schedule} | ${e.known.contract} | ${failures.some(f=>f.employer===e.id)?'FALLO':'OK'} |`);
await writeFile(join(reportDirectory,'employment-audit.md'),`# Auditoría de filtros de empleo\n\nCatálogo: ${catalog.checkedAt}. ${report.total} ofertas, ${sources.length} fuentes y ${employers.length} grupos de empresas.\n\n${requests} consultas local/estática; ${detailChecks} comprobaciones de detalle; ${recordsChecked} proyecciones de ofertas. ${failures.length} fallos. Cada empresa se prueba con todos los filtros individuales y las 112 combinaciones de modalidad/jornada/contrato, incluyendo desconocidos.\n\nLos recuentos de condiciones conocidas reflejan la información que se puede clasificar, no una validación de su veracidad en cada portal. Los vacíos permanecen sin indicar.\n\n| Empresa | Ofertas | Modalidad conocida | Jornada conocida | Contrato conocido | Consultas |\n|---|---:|---:|---:|---:|---|\n${rows.join('\n')}\n\n## Límites\n\n${report.limitations.map(x=>'- '+x).join('\n')}\n`);
console.log(JSON.stringify({total:report.total,sources:sources.length,employers:employers.length,requests,detailChecks,recordsChecked,failures:failures.length,report:join(reportDirectory,'employment-audit.md')}));
if(failures.length)process.exitCode=1;

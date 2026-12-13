import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {searchCalls} from '../apps/web-preview/public/catalog.mjs';
import {createJobStore} from '../apps/web-preview/job-store.mjs';
import {createStaticDataFetch} from '../apps/web-preview/public/static-data.mjs';

const base={title:'Analista',employer:'Faster',city:'Madrid',province:'Madrid',region:'Comunidad de Madrid',category:'tecnologia',categoryLabel:'Tecnología',source:'Faster',sourceId:'faster',paragraphs:['Detalle de prueba']};
const jobs=[
  {...base,id:'mapped',location:{point:[-3.7,40.4]}},
  {...base,id:'unmapped',location:null},
  {...base,id:'unmapped-other',city:'Sevilla',province:'Sevilla',region:'Andalucía',location:null},
];

test('el filtro muestra solo ofertas sin punto y conserva los filtros de empresa y territorio',()=>{
  assert.deepEqual(searchCalls(jobs,{withoutLocation:true}).map(job=>job.id),['unmapped','unmapped-other']);
  assert.deepEqual(searchCalls(jobs,{withoutLocation:true,city:'Madrid',employer:'faster'}).map(job=>job.id),['unmapped']);
  assert.equal(searchCalls(jobs,{withoutLocation:true,bounds:[-4,40,-3,41]}).length,2);
});

test('las consultas local y estática incluyen ofertas sin punto fuera del mapa visible',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'geo-without-location-'));
  try{
    const path=join(directory,'calls.json');
    await writeFile(path,JSON.stringify({checkedAt:'2026-12-12T00:00:00Z',calls:jobs}));
    const local=createJobStore(path);
    const staticFetch=createStaticDataFetch({fetchImpl:async()=>new Response(JSON.stringify({checkedAt:'2026-12-12T00:00:00Z',calls:jobs}))});
    const params=new URLSearchParams('withoutLocation=1&bounds=-4,40,-3,41');
    const results=[await local.query(params),await (await staticFetch('/api/jobs?'+params)).json()];
    for(const result of results){
      assert.deepEqual(result.jobs.map((job:{id:string})=>job.id),['unmapped','unmapped-other']);
      assert.equal(result.total,2);
      assert.deepEqual(result.mapJobs,[]);
    }
  }finally{await rm(directory,{recursive:true,force:true});}
});

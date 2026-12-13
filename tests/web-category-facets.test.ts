import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createJobStore} from '../apps/web-preview/job-store.mjs';
import {createStaticDataFetch} from '../apps/web-preview/public/static-data.mjs';
import {bizneoBoards} from '../packages/ingestion/src/connectors/bizneo.ts';

test('Oficios técnicos presenta una sola área e incluye los códigos históricos en ambas entregas',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'geo-category-'));
  const jobs=[
    {id:'iss',title:'Mantenimiento',employer:'ISS',city:'Madrid',province:'Madrid',region:'Madrid',category:'oficios',categoryLabel:'Oficios técnicos',location:{point:[-3.7,40.4]}},
    {id:'boe',title:'Electricista',employer:'BOE',city:'Madrid',province:'Madrid',region:'Madrid',category:'tecnico',categoryLabel:'Oficios técnicos',location:{point:[-3.7,40.4]}},
  ];
  const catalog={checkedAt:'2026-12-01T04:01:12Z',calls:jobs.map(job=>({...job,paragraphs:['Detalle de prueba']}))};
  try{
    const path=join(directory,'calls.json');
    await writeFile(path,JSON.stringify(catalog));
    const local=createJobStore(path);
    const staticFetch=createStaticDataFetch({fetchImpl:async()=>new Response(JSON.stringify(catalog))});
    const localAll=await local.query(new URLSearchParams());
    const staticAll=await(await staticFetch('/api/jobs')).json();
    for(const result of [localAll,staticAll])assert.deepEqual(result.facets.categories,[{id:'tecnico',label:'Oficios técnicos'}]);
    for(const category of ['tecnico','oficios']){
      const filters=new URLSearchParams({category});
      const localResult=await local.query(filters);
      const staticResult=await(await staticFetch(`/api/jobs?${filters}`)).json();
      for(const result of [localResult,staticResult]){
        assert.equal(result.total,2);
        assert.deepEqual(result.jobs.map((job:{id:string})=>job.id),['iss','boe']);
        assert.equal(result.mapJobs.length,2);
      }
    }
  }finally{await rm(directory,{recursive:true,force:true});}
});

test('la próxima captura de ISS usa el mismo código canónico',()=>{
  assert.equal(bizneoBoards.find(board=>board.sourceId==='bizneo-iss')?.category,'tecnico');
});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {replicateJobAtLocations} from '../packages/ingestion/src/connectors/location-replicas.ts';
import type {PublicJob} from '../packages/ingestion/src/model.ts';

const base={kind:'job',sourceId:'example',source:'Example',id:'EXAMPLE-123',title:'Puesto',employer:'Example',
  city:'Madrid, Barcelona',province:'Sin verificar',region:'España',category:'otros',categoryLabel:'Otros',regime:'Oferta de empleo',
  places:null,paragraphs:['Descripción'],sourceUrl:'https://example.org/job/123',publishedAt:'2026-12-12',
  checkedAt:'2026-12-12T10:00:00Z',closingDate:null,salary:null,applicationRegistration:'external_required',selection:null,location:null} satisfies PublicJob;
const resolved=(city:string,province?:string)=>city==='Madrid'?{city:'Madrid',province:'Madrid',region:'Comunidad de Madrid',location:{point:[-3.7,40.4] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.org/madrid',sourceUpdatedAt:null,note:'Municipio aproximado'}}
  :city==='Barcelona'?{city:'Barcelona',province:'Barcelona',region:'Cataluña',location:{point:[2.17,41.38] as [number,number],precision:'municipality' as const,sourceUrl:'https://example.org/barcelona',sourceUpdatedAt:null,note:'Municipio aproximado'}}:null;

test('replica una oferta por sede con ID estable y enlace compartido',()=>{
  const jobs=replicateJobAtLocations(base,[{city:'Madrid'},{city:'Barcelona'},{city:'Madrid'}],resolved);
  assert.equal(jobs.length,2);
  assert.deepEqual(jobs.map(job=>job.city),['Madrid','Barcelona']);
  assert.deepEqual(jobs.map(job=>job.location?.point),[[-3.7,40.4],[2.17,41.38]]);
  assert.equal(new Set(jobs.map(job=>job.id)).size,2);
  assert.ok(jobs.every(job=>job.id.startsWith('EXAMPLE-123-L')&&job.sourceUrl===base.sourceUrl));
  assert.deepEqual(replicateJobAtLocations(base,[{city:'Barcelona'},{city:'Madrid'}],resolved).map(job=>job.id).sort(),jobs.map(job=>job.id).sort());
});

test('no inventa coordenadas para una sede ambigua y conserva el ID de sede única',()=>{
  const jobs=replicateJobAtLocations(base,[{city:'Madrid'},{city:'Zona Norte'}],resolved);
  assert.equal(jobs.length,2);
  assert.equal(jobs[1]?.location,null);
  assert.equal(jobs[1]?.city,'Zona Norte');
  assert.equal(replicateJobAtLocations(base,[{city:'Madrid'}],resolved)[0]?.id,base.id);
});

test('conserva la comunidad de una sede sin punto cuando la provincia está declarada',()=>{
  const [job]=replicateJobAtLocations(base,[{city:'Zona Norte',provinceHint:'Sevilla'}],resolved);
  assert.equal(job?.province,'Sevilla');
  assert.equal(job?.region,'Andalucía');
  assert.equal(job?.location,null);
});

test('sitúa cada provincia declarada en un punto interior oficial sin atribuir municipio',()=>{
  const jobs=replicateJobAtLocations(base,[
    {city:'Provincia de Murcia',provinceHint:'Murcia'},
    {city:'Provincia de Valencia',provinceHint:'Valencia'},
  ],resolved);
  assert.deepEqual(jobs.map(job=>job.city),['Provincia de Murcia','Provincia de Valencia']);
  assert.deepEqual(jobs.map(job=>job.location?.precision),['region','region']);
  assert.deepEqual(jobs.map(job=>job.location?.point),[[-1.672115,38.064424],[-0.789512,39.334191]]);
});

test('la modalidad remota conserva cada municipio declarado y su punto municipal aproximado',()=>{
  const jobs=replicateJobAtLocations({...base,regime:'Remoto'},[{city:'Madrid'},{city:'Barcelona'}],resolved);
  assert.equal(jobs[0]?.regime,'Remoto');
  assert.deepEqual(jobs.map(job=>job.city),['Madrid','Barcelona']);
  assert.deepEqual(jobs.map(job=>job.location?.point),[[-3.7,40.4],[2.17,41.38]]);
});

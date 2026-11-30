import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sourceRegistry} from '../packages/ingestion/src/registry.ts';

const requestedSourceIds=[
  'mercadona-oficial',
  'crit-oficial',
  'sacyr-oficial',
  'acciona-oficial',
  'ferrovial-oficial',
  'stef-oficial',
] as const;

test('las seis fuentes empresariales solicitadas quedan inventariadas con URL HTTPS oficial',()=>{
  for(const sourceId of requestedSourceIds) {
    const source=sourceRegistry.get(sourceId);
    assert.ok(source,`${sourceId} debe quedar inventariada`);
    assert.match(source.endpoint??'',/^https:\/\//);
    assert.ok(['active','candidate','authorization_required'].includes(source.status));
  }
});

test('Mercadona, Sacyr, Acciona y STEF están activas tras comprobar su contrato completo',()=>{
  assert.equal(sourceRegistry.get('sacyr-oficial')?.status,'active');
  assert.equal(sourceRegistry.get('mercadona-oficial')?.status,'active');
  assert.equal(sourceRegistry.get('crit-oficial')?.status,'authorization_required');
  assert.equal(sourceRegistry.get('acciona-oficial')?.status,'active');
  assert.equal(sourceRegistry.get('ferrovial-oficial')?.status,'authorization_required');
  assert.equal(sourceRegistry.get('stef-oficial')?.status,'active');
});

test('Elecnor queda activa como instantánea oficial observada',()=>{
 const source=sourceRegistry.get('elecnor-oficial');
 assert.equal(source?.status,'active');
 assert.equal(source?.kind,'observed_listing');
 assert.equal(source?.endpoint,'https://elecnor.epreselec.com/Ofertas/Ofertas.aspx');
});

test('las siete fuentes adicionales figuran con enlace oficial y estado de acceso correcto',()=>{
  const restricted={
    'manpower-oficial':'https://www.manpower.es/es/all-jobs',
    'el-jornalero-oficial':'https://eljornalero.es/ofertas-trabajo?page=1',
    'vall-companys-oficial':'https://vallcompanys.es/personas/trabaja-con-nosotros-2/',
    'tragsa-oficial':'https://www.tragsa.es/es/equipo-humano/unete-a-nuestro-equipo/ofertas-empleo-temporal/Paginas/ofertas-especificas.aspx',
  } as const;
  for(const [id,endpoint] of Object.entries(restricted)) {
    const source=sourceRegistry.get(id);
    assert.equal(source?.status,['manpower-oficial','el-jornalero-oficial','tragsa-oficial'].includes(id)?'active':'candidate',id);
    assert.equal(source.endpoint,endpoint,id);
  }
  for(const [id,endpoint] of Object.entries({
    'bizneo-grupo-an':'https://empleo.grupoan.com/jobs',
    'workday-barcelo':'https://barcelo.wd3.myworkdayjobs.com/en-US/Barcelo_Careers',
    'successfactors-grupo-fuertes':'https://jobs.grupofuertes.com/search/?q=&sortColumn=referencedate&sortDirection=desc',
  })) {
    const source=sourceRegistry.get(id);
    assert.ok(source,id);
    assert.equal(source.endpoint,endpoint,id);
    assert.ok(['candidate','active'].includes(source.status),id);
  }
  assert.equal(sourceRegistry.get('bizneo-grupo-an')?.status,'active');
  assert.equal(sourceRegistry.get('successfactors-grupo-fuertes')?.status,'active');
  assert.equal(sourceRegistry.get('workday-barcelo')?.status,'candidate');
});

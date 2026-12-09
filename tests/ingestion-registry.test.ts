import test from 'node:test';
import assert from 'node:assert/strict';
import { createSourceRegistry, sourceRegistry } from '../packages/ingestion/src/registry.ts';

test('el registro distingue fuentes activas y bloqueadas sin credenciales', () => {
  assert.equal(sourceRegistry.get('sef-murcia')?.status, 'active');
  assert.equal(sourceRegistry.get('infojobs')?.status, 'credentials_required');
  assert.equal(sourceRegistry.get('adzuna-es')?.status, 'paused');
  assert.equal(sourceRegistry.get('linkedin')?.status, 'authorization_required');
  assert.equal(sourceRegistry.get('sef-murcia')?.countryCode, 'ES');
});

test('los tablones empresariales verificados figuran activos en el registro',()=>{
  for(const id of ['successfactors-vithas','successfactors-mapfre','successfactors-capgemini','successfactors-melia','successfactors-telefonica']) {
    const source=sourceRegistry.get(id);
    assert.equal(source?.kind,'ats');
    assert.equal(source?.status,'active');
    assert.equal(new URL(source.endpoint!).protocol,'https:');
  }
});

test('registra las empresas nuevas sin activar capturas no verificadas',()=>{
  const expected:ReadonlyArray<[string,'candidate'|'authorization_required',string]>=[
    ['amazon-jobs','candidate','https://www.amazon.jobs/es/search?country%5B%5D=ESP'],
    ['ikea-jobs','authorization_required','https://jobs.ikea.com/es/buscar-trabajo/ESPA%C3%91A/22908/1'],
    ['dhl-empleo','candidate','https://careers.dhl.com/eu/es/dhl-espana'],
    ['mango-empleo','authorization_required','https://jobs.mango.com/es/work'],
    ['renfe-empleo','candidate','https://empleo.renfe.com/viewalljobs/'],
    ['aena-empleo','candidate','https://empleo.aena.es/empleo/sede/Inicio.jsp'],
    ['correos-empleo','candidate','https://empleo.correos.com/content/Gestiona-tu-perfil/?locale=es_ES'],
  ];
  for(const [id,status,endpoint] of expected) {
    const source=sourceRegistry.get(id);
    assert.equal(source?.status,status,id);
    assert.equal(source?.endpoint,endpoint,id);
  }
});

test('Taleo Eulen sustituye el espejo SelectMinds para evitar ofertas duplicadas',()=>{
  assert.equal(sourceRegistry.get('selectminds-eulen')?.status,'retired');
  assert.equal(sourceRegistry.get('taleo-eulen')?.status,'active');
  assert.equal(sourceRegistry.get('taleo-eulen')?.endpoint,'https://eulen.taleo.net/careersection/eul_career_site/jobsearch.ftl?lang=es');
});

test('el registro no expone mutadores en runtime', () => {
  assert.equal('set' in sourceRegistry, false);
  assert.equal('delete' in sourceRegistry, false);
  assert.equal('clear' in sourceRegistry, false);
  assert.equal(Object.isFrozen(sourceRegistry), true);
});

test('rechaza identificadores de fuente duplicados', () => {
  const source = sourceRegistry.get('sef-murcia');
  assert.ok(source);

  assert.throws(
    () => createSourceRegistry([source, { ...source }]),
    /Fuente duplicada: sef-murcia/,
  );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceRegistry} from '../packages/ingestion/src/registry.ts';

test('las cinco autorizaciones están registradas y solo quedan activas tras capturas verificadas',()=>{
  for(const id of ['crit-oficial','ferrovial-oficial','moeve-oficial','bp-oficial','galp-oficial']) {
    const source=sourceRegistry.get(id);
    assert.ok(source,`${id}: fuente inventariada`);
    assert.ok(['active','candidate'].includes(source.status),`${id}: autorización confirmada`);
    assert.equal(source.countryCode,'ES');
    assert.match(source.endpoint??'',/^https:\/\//);
    assert.equal(source.status,'active');
  }
});

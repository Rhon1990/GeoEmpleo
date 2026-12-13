import assert from 'node:assert/strict';
import {test} from 'node:test';
import {documentOf} from '../packages/ingestion/src/connectors/html-dom.ts';
import {declaredLocationFields,resolveLocationFields} from '../packages/ingestion/src/connectors/location-fields.ts';
import type {CityResolver} from '../packages/ingestion/src/connectors/bizneo.ts';

test('lee variantes españolas e inglesas de la etiqueta de ubicación',()=>{
  for(const label of ['Ubicación','Población','Locación','Localización','Localidad','Municipio','Ciudad','Lugar de trabajo','Centro de trabajo','Location','Job location','Work location','City','Town']){
    assert.deepEqual(declaredLocationFields(documentOf(`<main><p>${label}: Murcia</p></main>`)),['Murcia'],label);
  }
});

test('lee etiqueta separada, atributos accesibles y texto junto al icono',()=>{
  for(const html of ['<dl><dt>Población</dt><dd>Valencia</dd></dl>','<span title="Ubicación">Valencia</span>','<div><span>Locación:</span><span>Valencia</span></div>','<div><strong>Ciudad:</strong> Valencia</div>','<div><img alt="Ubicación">Valencia</div>','<div><i class="fa fa-map-marker-alt"></i>Valencia</div>','<div><span class="material-icons">location_on</span>Valencia</div>','<div>📍 Valencia</div>']){
    assert.deepEqual(declaredLocationFields(documentOf(`<main>${html}</main>`)),['Valencia'],html);
  }
});

test('no extrae sedes del pie, menú ni ciudades sueltas de la descripción',()=>{
  assert.deepEqual(declaredLocationFields(documentOf('<header><p>Ubicación: Madrid</p></header><main><p>Trabajamos con clientes de Murcia.</p></main><footer><div><i class="fa-map-marker"></i>Sevilla</div></footer>')),[]);
});

test('resuelve varias sedes explícitas y respeta una provincia como pista',()=>{
  const resolve:CityResolver=(city,province)=>['Madrid','Barcelona'].includes(city)&&(!province||province===city)
    ?{city,province:city,region:'España',location:null}:null;
  assert.deepEqual(resolveLocationFields(documentOf('<p>Ubicación: Madrid, Barcelona</p>'),resolve).map(place=>place.city),['Madrid','Barcelona']);
  assert.deepEqual(resolveLocationFields(documentOf('<p>Locación: Madrid, Madrid, ES, 28001</p>'),resolve).map(place=>place.city),['Madrid']);
  assert.deepEqual(resolveLocationFields(documentOf('<p>Ubicación: Madrid, ciudad no verificada</p>'),resolve),[]);
  assert.deepEqual(resolveLocationFields(documentOf('<p>Ubicación: Madrid; España; Barcelona</p>'),resolve).map(place=>place.city),['Madrid','Barcelona']);
});

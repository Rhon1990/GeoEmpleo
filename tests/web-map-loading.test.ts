import test from 'node:test';
import assert from 'node:assert/strict';
import {createMapLoadingState,tryMapModuleReload,resetMapModuleReload} from '../apps/web-preview/public/map-loading.mjs';

test('la primera carga espera mapa y catálogo; las siguientes no tapan el mapa',() => {
  const states:string[]=[];
  const loading=createMapLoadingState((state:string)=>states.push(state));
  assert.equal(states.at(-1),'initial');

  loading.searchStarted();
  loading.searchFinished();
  assert.equal(states.at(-1),'initial');
  loading.mapReady();
  assert.equal(states.at(-1),'hidden');

  loading.searchStarted();
  assert.equal(states.at(-1),'refresh');
  loading.searchFinished();
  assert.equal(states.at(-1),'hidden');
});

test('el fallo retira el indicador y el reintento reinicia la carga',() => {
  const states:string[]=[];
  const loading=createMapLoadingState((state:string)=>states.push(state));
  loading.searchStarted();
  loading.fail();
  assert.equal(states.at(-1),'hidden');
  loading.searchFinished();
  assert.equal(states.at(-1),'hidden');
  loading.retry();
  assert.equal(states.at(-1),'initial');
});

test('un módulo de Google Maps fallido exige reiniciar el SDK al reintentar',() => {
  const states:string[]=[];
  const loading=createMapLoadingState((state:string)=>states.push(state));
  loading.fail({reloadRequired:true});
  assert.equal(loading.retry(),'reload');
  assert.equal(states.at(-1),'hidden');
});

test('un fallo del módulo permite como máximo dos recargas automáticas por pestaña',() => {
  const values=new Map<string,string>();
  const storage={
    getItem:(key:string)=>values.get(key)??null,
    setItem:(key:string,value:string)=>{values.set(key,value);},
    removeItem:(key:string)=>{values.delete(key);},
  };
  assert.equal(tryMapModuleReload(storage),true);
  assert.equal(tryMapModuleReload(storage),true);
  assert.equal(tryMapModuleReload(storage),false);
  resetMapModuleReload(storage);
  assert.equal(tryMapModuleReload(storage),true);
});

test('sin almacenamiento de sesión se conserva el error y el reintento manual',() => {
  const storage={getItem:()=>{throw new Error('bloqueado');}};
  assert.equal(tryMapModuleReload(storage),false);
});

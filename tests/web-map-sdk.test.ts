import test from 'node:test';
import assert from 'node:assert/strict';
import {loadSdk} from '../apps/web-preview/public/google-map.mjs';

test('Google Maps puede volver a cargarse después de un fallo de red',async () => {
  const previousWindow=globalThis.window;
  const previousDocument=globalThis.document;
  const scripts: Array<{onerror?:()=>void}> = [];
  const mockWindow={google:{},geoEmpleoMapsReady:()=>{}};
  globalThis.window=mockWindow as unknown as Window & typeof globalThis;
  globalThis.document={
    createElement:()=>({src:'',async:false,nonce:'',onerror:undefined}),
    querySelector:()=>null,
    head:{append:(script:{onerror?:()=>void})=>scripts.push(script)},
  } as unknown as Document;
  try {
    const first=loadSdk('test-key');
    assert.equal(scripts.length,1);
    scripts[0].onerror?.();
    await assert.rejects(first,/No se pudo cargar Google Maps/);

    const second=loadSdk('test-key');
    assert.equal(scripts.length,2);
    mockWindow.geoEmpleoMapsReady();
    assert.equal(await second,mockWindow.google);
  } finally {
    globalThis.window=previousWindow;
    globalThis.document=previousDocument;
  }
});

test('el fallo del módulo marker se informa sin mostrar detalles internos',async () => {
  const moduleUrl=new URL('../apps/web-preview/public/google-map.mjs?marker-failure',import.meta.url);
  const {createGoogleMap}=await import(moduleUrl.href);
  const previousWindow=globalThis.window;
  const previousDocument=globalThis.document;
  const mockWindow={
    google:{maps:{importLibrary:async (name:string) => {
      if(name==='marker')throw new Error("Loader.provide not called by module 'marker'");
      return {Map:class {}};
    }}},
    geoEmpleoMapsReady:()=>{},
  };
  globalThis.window=mockWindow as unknown as Window & typeof globalThis;
  globalThis.document={
    createElement:()=>({src:'',async:false,nonce:'',onerror:undefined}),
    querySelector:()=>null,
    head:{append:()=>queueMicrotask(()=>mockWindow.geoEmpleoMapsReady())},
  } as unknown as Document;
  try {
    await assert.rejects(createGoogleMap({} as HTMLElement,{googleMapsApiKey:'test-key'},{}),error =>
      error instanceof Error &&
      error.name==='MapLibraryLoadError' &&
      error.message==='No se pudo completar la carga del mapa. Revisa la conexión y vuelve a intentarlo.' &&
      error.cause instanceof Error && error.cause.message.includes("module 'marker'"));
  } finally {
    globalThis.window=previousWindow;
    globalThis.document=previousDocument;
  }
});

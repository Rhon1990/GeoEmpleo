import test from 'node:test';
import assert from 'node:assert/strict';
import { createAnalyticsController,isAdministrativeReferrer,isProductionAnalyticsHost } from '../apps/web-preview/public/analytics.mjs';

test('la analítica de producción no se habilita en localhost ni en vistas de prueba',()=>{
  assert.equal(isProductionAnalyticsHost('geoempleo360.com'),true);
  assert.equal(isProductionAnalyticsHost('geoempleo-49978.web.app'),false);
  assert.equal(isProductionAnalyticsHost('localhost'),false);
  assert.equal(isProductionAnalyticsHost('127.0.0.1'),false);
  assert.equal(isAdministrativeReferrer('https://console.firebase.google.com/project/geoempleo'),true);
  assert.equal(isAdministrativeReferrer('https://www.google.com/search?q=geoempleo'),false);
});

function createHarness(initial='') {
  const values=new Map(initial?[["geoempleo-analytics-consent",initial]]:[]);
  const calls:any[][]=[];
  const storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
  const sdk={
    init:async(options:unknown)=>{calls.push(['init',options]);return {analytics:{id:'test'}};},
    setConsent:(analytics:unknown,status:unknown)=>calls.push(['consent',analytics,status]),
    setCollectionEnabled:(analytics:unknown,enabled:boolean)=>calls.push(['collection',analytics,enabled]),
    logEvent:(analytics:unknown,name:string,params:unknown)=>calls.push(['event',analytics,name,params]),
  };
  return {values,calls,storage,sdk};
}

const config={apiKey:'test',appId:'test-app',projectId:'test-project',measurementId:'G-TEST'};

test('no inicia ni emite eventos antes del consentimiento afirmativo',async()=>{
  const h=createHarness();
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/',search:'?q=privado'} as Location});
  await controller.initializeFromPreference();
  controller.track('page_view');
  assert.deepEqual(h.calls,[]);
});

test('un rechazo persistido impide cargar el SDK y emitir eventos',async()=>{
  const h=createHarness('rejected');
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/'} as Location});
  await controller.initializeFromPreference();
  await controller.reject();
  controller.track('search_submitted');
  assert.equal(h.values.get('geoempleo-analytics-consent'),'rejected');
  assert.deepEqual(h.calls,[]);
});

test('aceptar inicializa una sola vez y registra consentimiento analítico',async()=>{
  const h=createHarness();
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/'} as Location});
  await controller.accept(); await controller.accept();
  assert.equal(h.calls.filter(([kind])=>kind==='init').length,1);
  assert.ok(h.calls.some(([kind,,status])=>kind==='consent'&&status.analytics_storage==='granted'));
  assert.equal(h.values.get('geoempleo-analytics-consent'),'accepted');
});

test('revocar persiste rechazo, deniega consentimiento y detiene colección',async()=>{
  const h=createHarness('accepted');
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/'} as Location});
  await controller.initializeFromPreference();
  await controller.revoke();
  controller.track('page_view');
  assert.equal(h.values.get('geoempleo-analytics-consent'),'rejected');
  assert.ok(h.calls.some(([kind,,status])=>kind==='consent'&&status.analytics_storage==='denied'));
  assert.ok(h.calls.some(([kind,,enabled])=>kind==='collection'&&enabled===false));
  assert.equal(h.calls.filter(([kind])=>kind==='event').length,0);
});

test('revocar mientras Firebase se inicializa no concede consentimiento al resolver',async()=>{
  const h=createHarness();
  let markInitStarted:(()=>void)|undefined;
  let finishInit:((value:{analytics:{id:string}})=>void)|undefined;
  const initStarted=new Promise<void>(resolve=>{markInitStarted=resolve;});
  const sdk={...h.sdk,init:async(options:unknown)=>{
    h.calls.push(['init',options]);markInitStarted?.();
    return new Promise<{analytics:{id:string}}>(resolve=>{finishInit=resolve;});
  }};
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>sdk,location:{pathname:'/'} as Location});
  const accepting=controller.accept();
  await initStarted;
  await controller.reject();
  finishInit?.({analytics:{id:'test'}});
  await accepting;
  assert.equal(h.values.get('geoempleo-analytics-consent'),'rejected');
  assert.ok(h.calls.some(([kind,,status])=>kind==='consent'&&status.analytics_storage==='denied'));
  assert.ok(h.calls.some(([kind,,enabled])=>kind==='collection'&&enabled===false));
  assert.equal(h.calls.some(([kind,,status])=>kind==='consent'&&status.analytics_storage==='granted'),false);
  assert.equal(h.calls.filter(([kind])=>kind==='event').length,0);
});

test('page_view solo transmite ruta permitida y nunca query ni geolocalización',async()=>{
  const h=createHarness();
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/',search:'?q=panaderia&city=Sevilla'} as Location});
  await controller.accept();
  controller.track('page_view');
  const event=h.calls.find(([kind])=>kind==='event');
  assert.deepEqual(event?.[3],{page_path:'/'});
  assert.doesNotMatch(JSON.stringify(event),/panaderia|Sevilla|latitude|longitude|coordinates/);
});

test('solo permite eventos y valores categóricos definidos, nunca texto libre',async()=>{
  const h=createHarness();
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/'} as Location});
  await controller.accept();
  controller.track('filter_used',{filter_type:'employer',employer:'DIA'});
  controller.track('filter_used',{filter_type:'employer'});
  controller.track('map_action',{action:'search_visible_area'});
  controller.track('map_action',{action:'use_my_location',latitude:40.1,longitude:-3.7});
  controller.track('unknown_event');
  assert.deepEqual(h.calls.filter(([kind])=>kind==='event').map(([, ,name,params])=>[name,params]),[
    ['filter_used',{filter_type:'employer'}],
    ['map_action',{action:'search_visible_area'}],
  ]);
});

test('las selecciones jerárquicas de zona se miden sin nombres ni coordenadas',async()=>{
  const h=createHarness();
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/'} as Location});
  await controller.accept();
  for(const filter_type of ['community','province','locality'])assert.equal(await controller.track('filter_used',{filter_type}),true);
  assert.equal(await controller.track('filter_used',{filter_type:'locality',place:'Madrid'}),false);
  assert.deepEqual(h.calls.filter(([kind])=>kind==='event').map(([, ,name,params])=>[name,params]),[
    ['filter_used',{filter_type:'community'}],
    ['filter_used',{filter_type:'province'}],
    ['filter_used',{filter_type:'locality'}],
  ]);
});

test('los controles nuevos emiten solo acciones permitidas y con consentimiento',async()=>{
  const h=createHarness();
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/'} as Location});
  assert.equal(await controller.track('ui_action',{action:'open_location_filter'}),false);
  await controller.accept();
  for(const action of ['open_location_filter','open_distance_filter','open_mobile_filters','open_favorites','show_today_offers','hide_today_offers','clear_filters','show_map_view','show_offers_view']){
    assert.equal(await controller.track('ui_action',{action}),true);
  }
  assert.equal(await controller.track('ui_action',{action:'open_location_filter',place:'Madrid'}),false);
  assert.equal(await controller.track('ui_action',{action:'unknown'}),false);
  assert.equal(h.calls.filter(([kind,,name])=>kind==='event'&&name==='ui_action').length,9);
  await controller.reject();
  assert.equal(await controller.track('ui_action',{action:'clear_filters'}),false);
});

test('la salida a la oferta original se mide solo con consentimiento y sin datos de la oferta',async()=>{
  const h=createHarness();
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/'} as Location});
  assert.equal(await controller.track('offer_original_clicked'),false);
  await controller.accept();
  assert.equal(await controller.track('offer_original_clicked',{url:'https://origen.example/oferta'}),false);
  assert.equal(await controller.track('offer_original_clicked'),true);
  assert.deepEqual(h.calls.filter(([kind])=>kind==='event').map(([, ,name,params])=>[name,params]),[['offer_original_clicked',{}]]);
});

test('distingue resultados vacíos manuales y del mapa sin enviar la búsqueda',async()=>{
  const h=createHarness();
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/'} as Location});
  await controller.accept();
  assert.equal(await controller.track('search_no_results'),true);
  assert.equal(await controller.track('map_no_results'),true);
  assert.equal(await controller.track('map_no_results',{query:'Madrid'}),false);
  assert.deepEqual(h.calls.filter(([kind])=>kind==='event').map(([, ,name])=>name),['search_no_results','map_no_results']);
});

test('los eventos de novedades desde la última visita ya no se emiten',async()=>{
  const h=createHarness();
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/'} as Location});
  await controller.accept();
  assert.equal(await controller.track('new_offer_detail_opened'),false);
  assert.equal(await controller.track('new_offers_viewed'),false);
  assert.deepEqual(h.calls.filter(([kind])=>kind==='event'),[]);
});

test('las acciones de ofertas y publicación están permitidas sin datos privados',async()=>{
  const h=createHarness();
  const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/gestionar',hash:'#token=secreto'} as Location});
  await controller.accept();
  assert.equal(await controller.track('filter_used',{filter_type:'without_location'}),true);
  for(const action of ['save_offer','remove_saved_offer','share_offer','share_offer_completed','share_offer_failed','open_offer_location','open_offer_options','open_help','start_exploring','open_about','open_site_menu','open_privacy','open_sources','open_publish','close_detail','recover_results','publish_search_locality','publish_select_locality','publish_open_map','publish_submit','publish_success','publish_error','publish_copy_link','manage_loaded','manage_error','manage_withdraw','manage_withdraw_success']){
    assert.equal(await controller.track('ui_action',{action}),true);
    assert.equal(await controller.track('ui_action',{action,token:'secreto'}),false);
  }
  const init=h.calls.find(([kind])=>kind==='init')?.[1];
  assert.equal(init.analyticsConfig.page_location,'https://geoempleo360.com/gestionar');
  assert.equal(init.analyticsConfig.page_referrer,'');
  assert.doesNotMatch(JSON.stringify(h.calls),/secreto/);
});

test('páginas secundarias respetan consentimiento y exclusión de pruebas',async()=>{
  const {initializeConsentedPageAnalytics}=await import('../apps/web-preview/public/analytics.mjs');
  for(const [hostname,preference] of [['geoempleo360.com','rejected'],['127.0.0.1','accepted']]){
    const h=createHarness(preference);
    const controller=await initializeConsentedPageAnalytics({location:{hostname,pathname:'/publicar'} as Location,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,fetchImpl:async()=>{throw new Error('No debe solicitar configuración');}});
    assert.equal(await controller.track('ui_action',{action:'publish_submit'}),false);
    assert.deepEqual(h.calls,[]);
  }
});

test('la página secundaria mide su vista una vez y omite consultas y tokens',async()=>{
  const {initializeConsentedPageAnalytics}=await import('../apps/web-preview/public/analytics.mjs');
  const h=createHarness('accepted');
  const controller=await initializeConsentedPageAnalytics({location:{hostname:'geoempleo360.com',pathname:'/gestionar',search:'?email=privado',hash:'#token=privado'} as Location,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,fetchImpl:async()=>new Response(JSON.stringify({firebaseAnalytics:config}),{headers:{'content-type':'application/json'}})});
  assert.equal(await controller.track('ui_action',{action:'manage_loaded'}),true);
  assert.deepEqual(h.calls.filter(([kind])=>kind==='event').map(([, ,name,params])=>[name,params]),[['page_view',{page_path:'/gestionar'}],['ui_action',{action:'manage_loaded'}]]);
  assert.doesNotMatch(JSON.stringify(h.calls),/privado|token|email/);
});

test('la navegación de páginas se mide sin números ni consultas privadas',async()=>{
 const h=createHarness();const controller=createAnalyticsController({config,storage:h.storage as unknown as Storage,loadSdk:async()=>h.sdk,location:{pathname:'/'} as Location});
 await controller.accept();
 for(const action of ['next_results_page','previous_results_page'])assert.equal(await controller.track('ui_action',{action}),true);
 assert.equal(await controller.track('ui_action',{action:'next_results_page',query:'privada'}),false);
});

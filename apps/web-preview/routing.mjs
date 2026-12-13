const previewAssets = new Map([
  ['/pagination.mjs', ['pagination.mjs','text/javascript; charset=utf-8']],
  ['/privacy.html', ['privacy.html','text/html; charset=utf-8']],
  ['/privacy.css', ['privacy.css','text/css; charset=utf-8']],
  ['/page-analytics.mjs', ['page-analytics.mjs','text/javascript; charset=utf-8']],
  ['/employment.mjs', ['employment.mjs','text/javascript; charset=utf-8']],
  ['/publicar', ['publish.html','text/html; charset=utf-8']],
  ['/gestionar', ['manage.html','text/html; charset=utf-8']],
  ['/publish.mjs', ['publish.mjs','text/javascript; charset=utf-8']],
  ['/manage.mjs', ['manage.mjs','text/javascript; charset=utf-8']],
  ['/submission.css', ['submission.css','text/css; charset=utf-8']],
  ['/', ['index.html','text/html; charset=utf-8']],
  ['/index.html', ['index.html','text/html; charset=utf-8']],
  ['/favicon.png', ['favicon.png','image/png']],
  ['/favicon.svg', ['favicon.svg','image/svg+xml']],
  ['/geoempleo360-logo.png', ['geoempleo360-logo.png','image/png']],
  ['/robots.txt', ['robots.txt','text/plain; charset=utf-8']],
  ['/styles.css', ['styles.css','text/css; charset=utf-8']],
  ['/select-controls.css', ['select-controls.css','text/css; charset=utf-8']],
  ['/navigation.mjs', ['navigation.mjs','text/javascript; charset=utf-8']],
  ['/navigation.css', ['navigation.css','text/css; charset=utf-8']],
  ['/app.mjs', ['app.mjs','text/javascript; charset=utf-8']],
  ['/searchable-select.mjs', ['searchable-select.mjs','text/javascript; charset=utf-8']],
  ['/place-hierarchy.mjs', ['place-hierarchy.mjs','text/javascript; charset=utf-8']],
  ['/place-suggestions.mjs', ['place-suggestions.mjs','text/javascript; charset=utf-8']],
  ['/job-interaction.mjs', ['job-interaction.mjs','text/javascript; charset=utf-8']],
  ['/workspace-view.mjs', ['workspace-view.mjs','text/javascript; charset=utf-8']],
  ['/analytics.mjs', ['analytics.mjs','text/javascript; charset=utf-8']],
  ['/search-share.mjs', ['search-share.mjs','text/javascript; charset=utf-8']],
  ['/retention.mjs', ['retention.mjs','text/javascript; charset=utf-8']],
  ['/today-offers.mjs', ['today-offers.mjs','text/javascript; charset=utf-8']],
  ['/static-data.mjs', ['static-data.mjs','text/javascript; charset=utf-8']],
  ['/mobile-offer-carousel.mjs', ['mobile-offer-carousel.mjs','text/javascript; charset=utf-8']],
  ['/map-loading.mjs', ['map-loading.mjs','text/javascript; charset=utf-8']],
  ['/adsense.mjs', ['adsense.mjs','text/javascript; charset=utf-8']],
  ['/ad-toggle.mjs', ['ad-toggle.mjs','text/javascript; charset=utf-8']],
  ['/territories.mjs', ['territories.mjs','text/javascript; charset=utf-8']],
  ['/territory-views.mjs', ['territory-views.mjs','text/javascript; charset=utf-8']],
  ['/job-projections.mjs', ['job-projections.mjs','text/javascript; charset=utf-8']],
  ['/presentation.mjs', ['presentation.mjs','text/javascript; charset=utf-8']],
  ['/catalog.mjs', ['catalog.mjs','text/javascript; charset=utf-8']],
  ['/geography.mjs', ['geography.mjs','text/javascript; charset=utf-8']],
  ['/google-map.mjs', ['google-map.mjs','text/javascript; charset=utf-8']],
  ['/map-camera.mjs', ['map-camera.mjs','text/javascript; charset=utf-8']],
  ['/camera-preview.mjs', ['camera-preview.mjs','text/javascript; charset=utf-8']],
  ['/map-empty-results.mjs', ['map-empty-results.mjs','text/javascript; charset=utf-8']],
  ['/map-search.mjs', ['map-search.mjs','text/javascript; charset=utf-8']],
  ['/location-permission.mjs', ['location-permission.mjs','text/javascript; charset=utf-8']],
  ['/map-action-hints.mjs', ['map-action-hints.mjs','text/javascript; charset=utf-8']],
  ['/reference-places.mjs', ['reference-places.mjs','text/javascript; charset=utf-8']],
  ['/map-state.mjs', ['map-state.mjs','text/javascript; charset=utf-8']],
  ['/data/calls.json', ['data/calls.json','application/json; charset=utf-8']],
  ['/data/places.json', ['data/places.json','application/json; charset=utf-8']],
]);

const brandAssets = [
  'primark.svg','santander.png','iberdrola.jpg','repsol.jpg','ey.png','pwc.svg','telefonica.png','watchguard.png','adlook.png','aleph.png',
  'accenture.svg','acciona.svg','adecco.svg','alsea.png','alcampo.png','bp.svg','burger-king.svg','capgemini.png','carrefour.svg','clece.png','coviran.png','crit.png','decathlon.png','deloitte.png','dia.png','disa.png','domusvi.png','el-corte-ingles.svg','el-jornalero.svg','elecnor.png','eulen.webp','faster.png','ferrovial.png','galp.png','geoempleo-neutral.svg','gi-group.jpg','grupo-an.png','grupo-fuertes.jpg','ilunion.jpg','iman.png','indra.png','iss.png','jobandtalent.png','kfc.svg','kpmg.png','leroy-merlin.png','lidl.svg','manpower.svg','mapfre.png','mcdonalds.svg','melia.svg','mercadona.svg','michael-page.svg','moeve.png','plenergy.png','quironsalud.jpg','randstad.svg','sacyr.png','skydance.jpg','stef.png','synergie.png','telepizza.svg','temporing.png','tragsa.png','vithas.png',
];
const materialSymbolAssets = ['menu.svg','arrow-back-ios.svg','arrow-forward-ios.svg','close.svg','favorite-filled.svg','favorite-outline.svg','location-on.svg','more-vert.svg','progress-activity.svg','share.svg'];
const imageContentType = name => name.endsWith('.svg') ? 'image/svg+xml' : name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
const visualAssets = new Map([
  ...brandAssets.map(name=>[`/brands/${name}`,[`brands/${name}`,imageContentType(name)]]),
  ...materialSymbolAssets.map(name=>[`/icons/material-symbols/${name}`,[`icons/material-symbols/${name}`,'image/svg+xml']]),
]);

export function previewAsset(path) {return previewAssets.get(path)??visualAssets.get(path);}

export function resolvePreviewPath(target) {
  try { return new URL(target, 'http://127.0.0.1').pathname; }
  catch { return null; }
}

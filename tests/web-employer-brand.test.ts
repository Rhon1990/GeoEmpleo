import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {employerBrand,neutralBrand,setBrandImageFallback} from '../apps/web-preview/public/presentation.mjs';

const publicBrands={
  'crit-oficial':['/brands/crit.png','Grupo Crit'],
  'ferrovial-oficial':['/brands/ferrovial.png','Ferrovial'],
  'moeve-oficial':['/brands/moeve.png','Moeve'],
  'bp-oficial':['/brands/bp.svg','BP'],
  'galp-oficial':['/brands/galp.png','Galp'],
  'radancy-primark':['/brands/primark.svg','Primark'],
  'workday-santander':['/brands/santander.png','Banco Santander'],
  'workday-iberdrola':['/brands/iberdrola.jpg','Iberdrola'],
  'workday-repsol':['/brands/repsol.jpg','Repsol'],
  'successfactors-ey':['/brands/ey.png','EY'],
  'successfactors-telefonica':['/brands/telefonica.png','Telefónica'],
  'pwc-campus':['/brands/pwc.svg','PwC'],
  'talentclue-mcdonalds':['/brands/mcdonalds.svg','McDonald’s'],
  'bizneo-burger-king':['/brands/burger-king.svg','Burger King'],
  'amrest-kfc':['/brands/kfc.svg','KFC'],
  'lever-jobandtalent':['/brands/jobandtalent.png','Job&Talent'],
  'lever-skydance':['/brands/skydance.jpg','Skydance'],
  'lever-watchguard':['/brands/watchguard.png','WatchGuard'],
  'lever-adlook':['/brands/adlook.png','Adlook'],
  'lever-aleph':['/brands/aleph.png','Aleph'],
  'bizneo-plenergy':['/brands/plenergy.png','Plenergy'],
  'bizneo-telepizza':['/brands/telepizza.svg','Telepizza'],
  'bizneo-iman':['/brands/iman.png','IMAN'],
  'bizneo-faster':['/brands/faster.png','Faster Empleo'],
  'synergie-oficial':['/brands/synergie.png','Synergie'],
  'teamtailor-temporing':['/brands/temporing.png','Temporing'],
  'successfactors-vithas':['/brands/vithas.png','Vithas'],
  'successfactors-mapfre':['/brands/mapfre.png','MAPFRE'],
  'successfactors-capgemini':['/brands/capgemini.png','Capgemini'],
  'successfactors-melia':['/brands/melia.svg','Meliá Hotels International'],
  'successfactors-kpmg':['/brands/kpmg.png','KPMG'],
  'successfactors-deloitte':['/brands/deloitte.png','Deloitte'],
  'successfactors-ilunion':['/brands/ilunion.jpg','ILUNION'],
  'teamtailor-dia':['/brands/dia.png','DIA'],
  'teamtailor-leroy':['/brands/leroy-merlin.png','Leroy Merlin'],
  'talentforjobs-alcampo':['/brands/alcampo.png','Alcampo'],
  'talentclue-decathlon':['/brands/decathlon.png','Decathlon'],
  'carrefour-talentforjobs':['/brands/carrefour.svg','Carrefour'],
  'lidl-search-api':['/brands/lidl.svg','Lidl'],
  'disa-empleo':['/brands/disa.png','Grupo DISA'],
  'talentclue-quironsalud':['/brands/quironsalud.jpg','Quirónsalud'],
  'selectminds-eulen':['/brands/eulen.webp','Grupo Eulen'],
  'taleo-eulen':['/brands/eulen.webp','Grupo Eulen'],
  'randstad-oficial':['/brands/randstad.svg','Randstad'],
  'successfactors-clece':['/brands/clece.png','Clece'],
  'bizneo-domusvi':['/brands/domusvi.png','DomusVi'],
  'successfactors-indra':['/brands/indra.png','Indra'],
  'bizneo-coviran':['/brands/coviran.png','Covirán'],
  'bizneo-iss':['/brands/iss.png','ISS Facility Services'],
  'workday-accenture':['/brands/accenture.svg','Accenture'],
  'elcorteingles-oficial':['/brands/el-corte-ingles.svg','El Corte Inglés'],
  'adecco-oficial':['/brands/adecco.svg','Adecco'],
  'gigroup-oficial':['/brands/gi-group.jpg','Gi Group'],
  'sacyr-oficial':['/brands/sacyr.png','Sacyr'],
  'stef-oficial':['/brands/stef.png','STEF'],
  'mercadona-oficial':['/brands/mercadona.svg','Mercadona'],
  'acciona-oficial':['/brands/acciona.svg','Acciona'],
  'elecnor-oficial':['/brands/elecnor.png','Elecnor'],
  'michael-page-oficial':['/brands/michael-page.svg','Michael Page'],
  'bizneo-grupo-an':['/brands/grupo-an.png','Grupo AN'],
  'successfactors-grupo-fuertes':['/brands/grupo-fuertes.jpg','Grupo Fuertes'],
  'el-jornalero-oficial':['/brands/el-jornalero.svg','El Jornalero'],
  'tragsa-oficial':['/brands/tragsa.png','Grupo Tragsa'],
  'manpower-oficial':['/brands/manpower.svg','Manpower'],
};

test('cada portal empresarial verificado muestra un asset local de su marca', () => {
  for(const [sourceId,[src,alt]] of Object.entries(publicBrands)) {
    assert.deepEqual(employerBrand({sourceId}),{src,alt});
    const asset=resolve('apps/web-preview/public',`.${src}`);
    assert.ok(existsSync(asset),`${sourceId} debe tener ${src}`);
    const content=readFileSync(asset);
    if(src.endsWith('.svg'))assert.match(content.toString('utf8'),/<svg[\s>]/u);
    else if(src.endsWith('.png'))assert.deepEqual([...content.subarray(0,8)],[137,80,78,71,13,10,26,10],`${sourceId} debe ser PNG válido`);
    else if(src.endsWith('.webp'))assert.equal(content.toString('ascii',8,12),'WEBP',`${sourceId} debe ser WebP válido`);
    else assert.deepEqual([...content.subarray(0,3)],[255,216,255],`${sourceId} debe ser JPEG válido`);
  }
});

test('el logotipo blanco de KPMG conserva contraste en tarjetas y detalle',()=>{
  const css=readFileSync(resolve('apps/web-preview/public/styles.css'),'utf8');
  assert.match(css,/\.job-visual:has\(img\[src\$="kpmg\.png"\]\)\{background:#[0-9a-f]{6}\}/);
  assert.match(css,/\.detail-brand img\[src\$="kpmg\.png"\]\{background:#[0-9a-f]{6}/);
});

test('Ferrovial usa un logotipo horizontal y no un icono cuadrado genérico',()=>{
 const image=readFileSync(resolve('apps/web-preview/public/brands/ferrovial.png'));
 const width=image.readUInt32BE(16);
 const height=image.readUInt32BE(20);
 assert.ok(width>height*2,`Ferrovial debe tener una marca horizontal, imagen actual ${width}×${height}`);
 const css=readFileSync(resolve('apps/web-preview/public/styles.css'),'utf8');
 assert.match(css,/\.job-visual:has\(img\[src\$="ferrovial\.png"\]\)\{background:#fff\}/);
 assert.match(css,/\.detail-brand img\[src\$="ferrovial\.png"\]\{width:112px\}/);
});

test('los logotipos claros de Adecco y Deloitte conservan contraste en tarjetas y detalle',()=>{
 const css=readFileSync(resolve('apps/web-preview/public/styles.css'),'utf8');
 for(const asset of ['adecco.svg','deloitte.png']) {
  assert.match(css,new RegExp(`\\.job-visual:has\\(img\\[src\\$="${asset.replace('.','\\.')}"\\]\\)\\{background:#[0-9a-f]{6}\\}`));
  assert.match(css,new RegExp(`\\.detail-brand img\\[src\\$="${asset.replace('.','\\.')}"\\]\\{background:#[0-9a-f]{6}`));
 }
});

test('el logotipo blanco de Telefónica se ve sobre fondo azul en tarjetas y detalle',()=>{
 const css=readFileSync(resolve('apps/web-preview/public/styles.css'),'utf8');
 assert.match(css,/\.job-visual:has\(img\[src\$="telefonica\.png"\]\)\{background:#0066ff\}/);
 assert.match(css,/\.detail-brand img\[src\$="telefonica\.png"\]\{width:112px;background:#0066ff;border-color:#0066ff\}/);
});

test('el logotipo blanco de Sacyr conserva contraste en tarjetas y detalle',()=>{
 const css=readFileSync(resolve('apps/web-preview/public/styles.css'),'utf8');
 assert.match(css,/\.job-visual:has\(img\[src\$="sacyr\.png"\]\)\{background:#[0-9a-f]{6}\}/);
 assert.match(css,/\.detail-brand img\[src\$="sacyr\.png"\]\{background:#[0-9a-f]{6}/);
});

test('el logotipo blanco de STEF conserva contraste en tarjetas y detalle',()=>{
 const css=readFileSync(resolve('apps/web-preview/public/styles.css'),'utf8');
 assert.match(css,/\.job-visual:has\(img\[src\$="stef\.png"\]\)\{background:#005aaa\}/);
 assert.match(css,/\.detail-brand img\[src\$="stef\.png"\]\{width:112px;background:#005aaa;border-color:#005aaa\}/);
});

test('el logotipo blanco de El Jornalero conserva contraste en tarjetas y detalle',()=>{
 const css=readFileSync(resolve('apps/web-preview/public/styles.css'),'utf8');
 assert.match(css,/\.job-visual:has\(img\[src\$="el-jornalero\.svg"\]\)\{background:#00774b\}/);
 assert.match(css,/\.detail-brand img\[src\$="el-jornalero\.svg"\]\{[^}]*background:#00774b/);
});

test('la página atribuye las ofertas de Adecco al portal oficial',()=>{
 const html=readFileSync(resolve('apps/web-preview/public/index.html'),'utf8');
 assert.match(html,/href="https:\/\/www\.adecco\.com\/es-es\/ofertas-trabajo"[^>]*>Adecco<\/a>/);
});

test('la página atribuye Gi Group a su listado oficial',()=>{
 const html=readFileSync(resolve('apps/web-preview/public/index.html'),'utf8');
 assert.match(html,/href="https:\/\/es\.gigroup\.com\/ofertas-de-trabajo\/"[^>]*>Gi Group<\/a>/);
});

test('fuentes públicas y anuncios directos muestran la identidad neutra de GeoEmpleo360', () => {
  assert.deepEqual(employerBrand({sourceId:'ecyl-castilla-leon',employer:'McDonald’s'}),neutralBrand);
  assert.deepEqual(employerBrand({sourceId:'direct-employer',employer:'KFC'}),neutralBrand);
});

test('la página atribuye Elecnor a su portal oficial',()=>{
 const html=readFileSync(resolve('apps/web-preview/public/index.html'),'utf8');
 assert.match(html,/href="https:\/\/elecnor\.epreselec\.com\/Ofertas\/Ofertas\.aspx"[^>]*>Elecnor<\/a>/);
});
test('la página atribuye Primark, Santander e Iberdrola a sus portales oficiales',()=>{
 const html=readFileSync(resolve('apps/web-preview/public/index.html'),'utf8');
 assert.match(html,/href="https:\/\/careers\.primark\.com\/es\/buscar-trabajo\/Espa/);
 assert.match(html,/href="https:\/\/santander\.wd3\.myworkdayjobs\.com\/es\/SantanderCareers\/jobs/);
 assert.match(html,/href="https:\/\/iberdrola\.wd3\.myworkdayjobs\.com\/es\/Iberdrola\/jobs/);
});

test('un error al cargar un logo cambia una sola vez a la marca neutral local',()=>{
 const image:{src:string;alt:string;onerror:(()=>void)|null}={src:'/brands/dia.png',alt:'',onerror:null};
 setBrandImageFallback(image);
 image.onerror?.();
 assert.deepEqual(image,{src:neutralBrand.src,alt:neutralBrand.alt,onerror:null});
});

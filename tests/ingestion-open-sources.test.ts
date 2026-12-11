import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptCylOffers,filterUnavailableCylOffers } from '../packages/ingestion/src/connectors/cyl.ts';
import { adaptLanbideOffers } from '../packages/ingestion/src/connectors/lanbide.ts';
import { sourceRegistry } from '../packages/ingestion/src/registry.ts';

const checkedAt = '2026-10-15T05:30:00Z';
const location = {
  point: [-3.47787, 41.27826] as [number, number],
  precision: 'municipality' as const,
  sourceUrl: 'https://www.geonames.org/3111867',
  sourceUpdatedAt: '2012-03-04',
  note: 'Ubicación municipal aproximada; no es la dirección exacta del puesto.',
};
const cylIdentifier = '1285689059828';
const cylPath = `/web/jcyl/Empleo/es/Plantilla100Detalle/1284216458054/OfertasEmpleo/${cylIdentifier}/Empleo`;
const cylOfficialUrl = `https://empleo.jcyl.es${cylPath}`;

const cylRaw = {
  titulo: 'Técnico/a de mantenimiento',
  provincia: 'SEGOVIA',
  fecha_publicacion: '2026-09-15T09:45:00+02:00',
  descripcion: '<p>Revisión de equipos.</p><script>alert(1)</script><p>Contrato estable.</p>',
  fuente_contenido: 'ECYL',
  localidad_asset: '1179297860755',
  localidad_asset0: 'RIAZA',
  identificador: cylIdentifier,
  actualizacionmetadatos: '2026-10-14T08:00:00+02:00',
  enlace_al_contenido: `https://gestorcontenidos.jcyl.es${cylPath}`,
  geografico: { lon: -3.47787, lat: 41.27826 },
};

function cylOffer(
  identifier: string,
  overrides: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    ...cylRaw,
    identificador: identifier,
    enlace_al_contenido: `https://gestorcontenidos.jcyl.es/web/jcyl/Empleo/es/Plantilla100Detalle/1284216458054/OfertasEmpleo/${identifier}/Empleo`,
    ...overrides,
  };
}

const lanbideRaw = {
  codigo: '162026012345',
  desEmpleo: 'Auxiliar administrativo/a',
  desPuesto: 'Atención al público.\r\n\u0007Gestión documental completa.',
  pais: 'ESPAÑA',
  provincia: 'GIPUZKOA',
  municipio: 'DONOSTIA/SAN SEBASTIÁN',
  fecMod: '14/10/2026',
  fecPub: '15/09/2026',
  url: 'https://web.lanbide.eus/apps/OF_DETALLE_OFERTA_TRABAJO?LG=C&ML=OFEMEN1&MS=Eaaa&IDRG=162026012345&CTRG=1',
};

function lanbideOffer(
  code: string,
  overrides: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    ...lanbideRaw,
    codigo: code,
    url: `https://web.lanbide.eus/apps/OF_DETALLE_OFERTA_TRABAJO?LG=C&ML=OFEMEN1&MS=Eaaa&IDRG=${code}&CTRG=1`,
    ...overrides,
  };
}

test('adapta ECYL reciente con texto completo seguro, procedencia y punto publicado', () => {
  const jobs = adaptCylOffers([cylRaw], checkedAt, (city, province) => {
    assert.equal(city, 'RIAZA');
    assert.equal(province, 'Segovia');
    return location;
  });

  assert.equal(jobs.length, 1);
  assert.deepEqual(jobs[0], {
    kind: 'job', sourceId: 'ecyl-castilla-leon', source: 'ECYL Castilla y León',
    id: `ECYL-${cylIdentifier}`, title: 'Técnico/a de mantenimiento',
    employer: 'Oferta publicada por ECYL', city: 'RIAZA', province: 'Segovia',
    region: 'Castilla y León', category: 'otros', categoryLabel: 'Otros',
    regime: 'Oferta de empleo', places: null,
    paragraphs: ['Revisión de equipos.', 'Contrato estable.'],
    sourceUrl: cylOfficialUrl, publishedAt: '2026-09-15',
    checkedAt, closingDate: null, salary: null,
    applicationRegistration: 'external_required', selection: null,
    location: {
      point: [-3.47787, 41.27826], precision: 'municipality',
      sourceUrl: cylOfficialUrl, sourceUpdatedAt: '2026-10-14',
      note: 'Ubicación municipal aproximada; no es la dirección exacta del puesto.',
    },
  });
});

test('ECYL acepta el nuevo dominio oficial de datos abiertos y conserva el enlace canónico verificable', () => {
  const sourceUrl=`https://datosabiertos.jcyl.es${cylPath}`;
  const jobs=adaptCylOffers([{...cylRaw,enlace_al_contenido:sourceUrl}],checkedAt,()=>location);
  assert.equal(jobs[0]?.sourceUrl,cylOfficialUrl);
  assert.equal(jobs[0]?.location?.sourceUrl,cylOfficialUrl);
});

test('ECYL prefiere el enlace explícito de inscripción cuando la ficha incluye uno', () => {
  const applicationUrl='https://www.infojobs.net/segovia/oficial-electromecanico-edar-segovia-indefinido/of-ib0ee1024764931bb66c397fb5449d1';
  const jobs=adaptCylOffers([{...cylRaw,descripcion:`<p>Oferta.</p><a href="${applicationUrl}">Más información e inscripción a la oferta en la oficina virtual</a>`}],checkedAt,()=>location);

  assert.equal(jobs[0]?.sourceUrl,applicationUrl);
  assert.equal(jobs[0]?.location?.sourceUrl,cylOfficialUrl);
});

test('ECYL actualiza a HTTPS el enlace HTTP de Oficina Virtual antes de usar una ficha caducada', () => {
  const applicationUrl='http://empleocastillayleon.jcyl.es/oficinavirtual/buscoEmpleoPub.do?srvc=ver&scope=reg&cod=396251';
  const jobs=adaptCylOffers([{...cylRaw,descripcion:`<p>Para más información acuda a <a href="${applicationUrl}">Oficina Virtual</a></p>`}],checkedAt,()=>location);

  assert.equal(jobs[0]?.sourceUrl,applicationUrl.replace('http:','https:'));
  assert.equal(jobs[0]?.location?.sourceUrl,cylOfficialUrl);
});

test('ECYL ignora enlaces de inscripción con dominio no verificado', () => {
  const jobs=adaptCylOffers([{...cylRaw,descripcion:'<a href="https://untrusted.example/oferta">Más información e inscripción</a>'}],checkedAt,()=>location);

  assert.equal(jobs[0]?.sourceUrl,cylOfficialUrl);
});

test('ECYL retira fichas canónicas 404 y conserva destinos oficiales utilizables',async()=>{
  const application='https://empleocastillayleon.jcyl.es/oficinavirtual/buscoEmpleoPub.do?srvc=ver&scope=reg&cod=396251';
  const adapted=adaptCylOffers([
    cylOffer('1285689059829',{descripcion:`<a href="${application}">Oficina Virtual</a>`}),
    cylOffer('1285689059830'),
    cylOffer('1285689059831'),
  ],checkedAt,()=>location);
  const requested:string[]=[];
  const fetchImpl=(async(input:string|URL|Request)=>{
    const url=new URL(input instanceof Request?input.url:String(input));
    requested.push(url.href);
    return new Response(null,{status:url.pathname.includes('1285689059831')?404:200});
  }) as typeof fetch;
  const jobs=await filterUnavailableCylOffers(adapted,fetchImpl);
  assert.deepEqual(jobs.map(job=>job.id),['ECYL-1285689059829','ECYL-1285689059830']);
  assert.equal(requested.length,2);
});

test('ECYL retira la página de error 404 que el portal devuelve con estado HTTP 200',async()=>{
  const adapted=adaptCylOffers([cylOffer('1285690969239')],checkedAt,()=>location);
  const fetchImpl=(async()=>new Response(
    '<!doctype html><title>404 Error - Junta de Castilla y León</title><h1>Página no encontrada</h1>',
    {status:200,headers:{'content-type':'text/html;charset=utf-8'}},
  )) as typeof fetch;
  await assert.rejects(()=>filterUnavailableCylOffers(adapted,fetchImpl),/Sin ofertas ECYL con destino verificable/);
});

test('ECYL no interpreta un bloqueo de un destino externo como oferta retirada',async()=>{
  const application='https://www.infojobs.net/segovia/oferta/of-123';
  const adapted=adaptCylOffers([cylOffer('1285689059832',{descripcion:`<a href="${application}">Inscripción</a>`})],checkedAt,()=>location);
  const jobs=await filterUnavailableCylOffers(adapted,(async()=>new Response(null,{status:403})) as typeof fetch);
  assert.equal(jobs[0]?.sourceUrl,application);
});

test('ECYL resuelve nacionalmente solo cuando no publica geográfico', () => {
  const withoutPoint = { ...cylRaw, geografico: null };
  const jobs = adaptCylOffers([withoutPoint], checkedAt, (city, province) => {
    assert.equal(city, 'RIAZA');
    assert.equal(province, 'Segovia');
    return location;
  });

  assert.deepEqual(jobs[0]?.location, location);
});

test('ECYL no publica un punto oficial alejado del municipio resuelto', () => {
  const conflictingPoint = {
    ...cylRaw,
    geografico: { lon: -3.7, lat: 40.8 },
  };
  const jobs = adaptCylOffers([conflictingPoint], checkedAt, (city, province) => {
    assert.equal(city, 'RIAZA');
    assert.equal(province, 'Segovia');
    return location;
  });

  assert.equal(jobs.length, 1);
  assert.equal(jobs[0]?.location, null);
});

test('ECYL conserva la oferta sin ubicación si no resuelve el municipio publicado', () => {
  const jobs = adaptCylOffers([cylRaw], checkedAt, () => null);

  assert.equal(jobs.length, 1);
  assert.equal(jobs[0]?.location, null);
});

test('ECYL admite el extremo occidental publicado de Valladolid', () => {
  const edge = {
    ...cylOffer('1285689962112'),
    provincia: 'VALLADOLID',
    localidad_asset0: 'Villavicencio de los Caballeros',
    geografico: { lon: -5.237418, lat: 42.05893 },
  };

  assert.equal(adaptCylOffers([edge], checkedAt, () => null).length, 1);
});

test('ECYL admite la coordenada oficial de Mayorga en el norte de Valladolid', () => {
  const mayorga = cylOffer('1285701902342', {
    provincia: 'Valladolid',
    localidad_asset0: 'Mayorga',
    geografico: { lon: -5.265741, lat: 42.164665 },
  });
  const jobs = adaptCylOffers([mayorga], checkedAt, () => ({
    ...location, point: [-5.26304, 42.16687],
  }));

  assert.equal(jobs.length, 1);
  assert.deepEqual(jobs[0]?.location?.point, [-5.265741, 42.164665]);
});

test('ECYL filtra historial anterior a 30 días y ofertas futuras', () => {
  const jobs = adaptCylOffers([
    cylRaw,
    cylOffer('1285689000001', { fecha_publicacion: '2026-09-14' }),
    cylOffer('1285689000002', { fecha_publicacion: '2026-10-16' }),
    cylOffer('1285689000003', {
      provincia: 'Otra',
      localidad_asset: null,
      localidad_asset0: null,
      geografico: null,
    }),
    cylOffer('1285689000004', {
      provincia: 'Palencia',
      localidad_asset: null,
      localidad_asset0: null,
      geografico: null,
    }),
  ], checkedAt, () => null);

  assert.deepEqual(jobs.map((job) => job.id), [`ECYL-${cylIdentifier}`]);
});

test('ECYL invalida la captura por identidad, URL o geografía publicada malformada', () => {
  const invalidInputs = [
    [cylRaw, cylRaw],
    [cylOffer('X')],
    [cylOffer('1')],
    [cylOffer('../oferta')],
    [{ ...cylRaw, enlace_al_contenido: 'http://empleo.jcyl.es/oferta' }],
    [{ ...cylRaw, enlace_al_contenido: 'https://example.com/oferta' }],
    [{ ...cylRaw, enlace_al_contenido: `https://empleo.jcyl.es:444${cylPath}` }],
    [{ ...cylRaw, enlace_al_contenido: `https://empleo.jcyl.es/web/jcyl/Empleo/arbitraria/${cylIdentifier}/Empleo` }],
    [{ ...cylRaw, enlace_al_contenido: `https://empleo.jcyl.es/web/jcyl/Empleo/es/SegmentoFalso/1284216458054/OfertasEmpleo/${cylIdentifier}/Empleo` }],
    [{ ...cylRaw, provincia: 'MADRID' }],
    [{ ...cylRaw, geografico: { lon: -3.7038, lat: 40.4168 } }],
    [{ ...cylRaw, geografico: { lon: -0.12, lat: 51.5 } }],
  ];
  for (const input of invalidInputs) {
    assert.throws(() => adaptCylOffers(input, checkedAt, () => null));
  }
});

test('ECYL rechaza URL canónica duplicada y vínculo URL-ID incoherente', () => {
  const duplicateUrl = {
    ...cylOffer('1285689059829'),
    enlace_al_contenido: cylOfficialUrl,
  };
  assert.throws(
    () => adaptCylOffers([cylRaw, duplicateUrl], checkedAt, () => null),
    /URL ECYL duplicada/,
  );
  assert.throws(
    () => adaptCylOffers([duplicateUrl], checkedAt, () => null),
    /URL ECYL no corresponde al identificador/,
  );
});

test('adapta Lanbide reciente con texto completo sanitizado y resolución nacional', () => {
  const jobs = adaptLanbideOffers([lanbideRaw], checkedAt, (city, province) => {
    assert.equal(city, 'DONOSTIA/SAN SEBASTIÁN');
    assert.equal(province, 'Guipúzcoa');
    return location;
  });

  assert.deepEqual(jobs[0], {
    kind: 'job', sourceId: 'lanbide-euskadi', source: 'Lanbide',
    id: 'LANBIDE-162026012345', title: 'Auxiliar administrativo/a',
    employer: 'Oferta gestionada por Lanbide', city: 'DONOSTIA/SAN SEBASTIÁN',
    province: 'Guipúzcoa', region: 'País Vasco', category: 'otros', categoryLabel: 'Otros',
    regime: 'Oferta de empleo', places: null,
    paragraphs: ['Atención al público.', 'Gestión documental completa.'],
    sourceUrl: lanbideRaw.url, publishedAt: '2026-09-15', checkedAt,
    closingDate: null, salary: null, applicationRegistration: 'external_required',
    selection: null, location,
  });
});

test('Lanbide conserva ofertas españolas fuera de Euskadi con su región real', () => {
  const navarra = lanbideOffer('162026011032', {
    provincia: 'NAVARRA',
    municipio: 'LARRAUN',
  });
  const jobs = adaptLanbideOffers([navarra], checkedAt, (city, province) => {
    assert.equal(city, 'LARRAUN');
    assert.equal(province, 'Navarra');
    return null;
  });

  assert.equal(jobs[0]?.province, 'Navarra');
  assert.equal(jobs[0]?.region, 'Comunidad Foral de Navarra');
});

test('Lanbide aplica 30 días, no publica futuras e invalida identidad, fecha o URL', () => {
  const jobs = adaptLanbideOffers([
    lanbideRaw,
    lanbideOffer('162026000001', { fecPub: '14/09/2026' }),
    lanbideOffer('162026000002', { fecPub: '16/10/2026' }),
  ], checkedAt, () => null);
  assert.deepEqual(jobs.map((job) => job.id), ['LANBIDE-162026012345']);

  for (const input of [
    [lanbideRaw, lanbideRaw],
    [lanbideOffer('X')],
    [{ ...lanbideRaw, codigo: 'código inválido' }],
    [{ ...lanbideRaw, pais: 'FRANCIA' }],
    [{ ...lanbideRaw, fecPub: '2026-10-15' }],
    [{ ...lanbideRaw, url: 'http://web.lanbide.eus/oferta' }],
    [{ ...lanbideRaw, url: 'https://example.com/oferta' }],
    [{ ...lanbideRaw, url: lanbideRaw.url.replace('web.lanbide.eus', 'web.lanbide.eus:444') }],
    [{ ...lanbideRaw, url: lanbideRaw.url.replace('OF_DETALLE_OFERTA_TRABAJO', 'RUTA_ARBITRARIA') }],
  ]) {
    assert.throws(() => adaptLanbideOffers(input, checkedAt, () => null));
  }
});

test('Lanbide rechaza URL canónica duplicada y vínculo IDRG-codigo incoherente', () => {
  const duplicateUrl = {
    ...lanbideOffer('162026012346'),
    url: 'https://WEB.LANBIDE.EUS:443/apps/OF_DETALLE_OFERTA_TRABAJO?CTRG=1&IDRG=162026012345&MS=Eaaa&ML=OFEMEN1&LG=C',
  };
  assert.throws(
    () => adaptLanbideOffers([lanbideRaw, duplicateUrl], checkedAt, () => null),
    /URL Lanbide duplicada/,
  );
  assert.throws(
    () => adaptLanbideOffers([duplicateUrl], checkedAt, () => null),
    /URL Lanbide no corresponde al código/,
  );
});

test('registra ECYL y Lanbide activas con endpoints y licencias oficiales', () => {
  assert.deepEqual(sourceRegistry.get('ecyl-castilla-leon'), {
    id: 'ecyl-castilla-leon', name: 'ECYL Castilla y León', countryCode: 'ES',
    kind: 'open_data', status: 'active',
    endpoint: 'https://analisis.datosabiertos.jcyl.es/api/explore/v2.1/catalog/datasets/ofertas-de-empleo/exports/json',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  });
  assert.deepEqual(sourceRegistry.get('lanbide-euskadi'), {
    id: 'lanbide-euskadi', name: 'Lanbide', countryCode: 'ES',
    kind: 'open_data', status: 'active',
    endpoint: 'https://apps.lanbide.euskadi.net/apps/OF_OFERTAS_ODE_JSON',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  });
});

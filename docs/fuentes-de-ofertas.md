> Verificación 11/12/2026: el [run #140](https://github.com/Rhon1990/GeoEmpleo/actions/runs/48700764374) publicó 30.559 ofertas y dejó 14 fuentes pendientes; el [#141](https://github.com/Rhon1990/GeoEmpleo/actions/runs/48715748724) no publicó porque ninguna de esas 14 fuentes se recuperó. Las capturas aisladas mencionadas en esta página no acreditan publicación. Véase `docs/project-context.md`.

# Fuentes de ofertas de GeoEmpleo

Inventario operativo revisado el **09/12/2026**. El registro ejecutable es
[`packages/ingestion/src/registry.ts`](../packages/ingestion/src/registry.ts) y la
lista que recorre la ingesta diaria está en
[`packages/ingestion/src/runner.ts`](../packages/ingestion/src/runner.ts).
Esta página explica esas fuentes; por sí sola no activa ningún portal.

## Conectores diarios activos

El registro tiene 49 identificadores marcados como `active`, con adaptador
en el runner. La tercera ejecución del 24/11/2026 actualizó por HTTPS el catálogo
público a 24.178 ofertas; la comprobación pública posterior mostró el mismo total
y el sello 21:25 h. Sus resultados por fuente están en el artifact del
[run 45470777688](https://github.com/Rhon1990/GeoEmpleo/actions/runs/45470777688).
Fallaron Lanbide, Burger King, Faster, Accenture (HTTP 429), Gi Group, PwC,
Santander e Iberdrola; se conservan los datos anteriores cuando aplica y el
reporte no especifica la causa de los fallos genéricos. Randstad sí se actualizó
en este intento. La columna de ejecución de las demás fuentes recoge capturas históricas. «Actualizada»
y «fallida» describen solo la ejecución indicada, no el estado permanente del portal. Ante un
fallo se conservan las publicaciones anteriores de esa fuente, sin certificar
que sigan abiertas.

| ID de fuente | Portal de origen | Canal | Evidencia de ejecución |
|---|---|---|---|
| `sef-murcia` | [SEF Murcia](https://sefapps.carm.es/sefApps/rest/ofertas/ofertas) | Datos públicos | Fallida; catálogo anterior conservado |
| `ecyl-castilla-leon` | [ECYL Castilla y León](https://analisis.datosabiertos.jcyl.es/api/explore/v2.1/catalog/datasets/ofertas-de-empleo/exports/json) | Datos públicos; valida fichas canónicas y páginas 404 servidas con HTTP 200 | La captura aislada del 10/12/2026 obtuvo 356 ofertas tras admitir la latitud real de Mayorga; publicación pendiente de verificar |
| `lanbide-euskadi` | [Lanbide](https://apps.lanbide.euskadi.net/apps/OF_OFERTAS_ODE_JSON) | Datos públicos; retira ausentes tras captura completa | Falló en el run 45470777688; la captura aislada 06/11/2026 (618 ofertas, 595 con punto) es histórica, no acredita el estado actual |
| `andalucia-entidades` | [Junta de Andalucía, entidades instrumentales](https://datos.juntadeandalucia.es/api/v0/job-offering-public-sector/search?announcement_status=En%20curso&job_official_degree_requirements=-&announcement_type=-&provinces=-&job_agreement=-&order_by=id&mode=DESC&format=json&size=0) | Datos públicos; las vacantes provinciales sin localidad no reciben marcador | Captura aislada 10/12/2026: 6 ofertas; publicación pendiente de verificar |
| `lever-jobandtalent` | [Job&Talent](https://api.lever.co/v0/postings/jobandtalent?mode=json) | Lever | Actualizada |
| `lever-skydance` | [Skydance Animation Madrid](https://api.lever.co/v0/postings/skydance?mode=json) | Lever | Actualizada |
| `lever-watchguard` | [WatchGuard](https://jobs.lever.co/watchguard) | Lever; solo ubicaciones españolas explícitas | Captura local 09/12/2026: 2 ofertas, 1 con punto; pendiente de publicación pública |
| `lever-adlook` | [Adlook](https://jobs.lever.co/adlook) | Lever; solo ubicaciones españolas explícitas | Captura local 09/12/2026: 2 ofertas, 2 con punto; pendiente de publicación pública |
| `lever-aleph` | [Aleph](https://jobs.lever.co/aleph) | Lever; solo ubicaciones españolas explícitas | Captura local 09/12/2026: 4 ofertas, 4 con punto; pendiente de publicación pública |
| `bizneo-burger-king` | [Burger King España · trabaja con nosotros](https://www.burgerking.es/es/trabaja-con-nosotros) | Tablón Bizneo enlazado desde la web oficial | El 10/12/2026, los tres enlaces de vacantes del sitio oficial siguen apuntando a `empleo.bkspain.es/jobs`, que responde 404. La fuente sigue reintentándose; no hay captura publicable mientras el proveedor no restaure el tablón o publique otro destino oficial. |
| `bizneo-plenergy` | [Plenergy](https://empleo.plenergy.es/jobs) | Tablón Bizneo | Actualizada |
| `bizneo-telepizza` | [Telepizza](https://ofertas.fooddeliverybrands.com/jobs) | Tablón Bizneo | Actualizada |
| `successfactors-vithas` | [Vithas](https://empleo.vithas.es/search/?createNewAlert=false&q=&locationsearch=) | SuccessFactors | Actualizada |
| `successfactors-mapfre` | [MAPFRE](https://jobs.mapfre.com/go/PROFESIONALES/3296401/) | SuccessFactors | Actualizada |
| `successfactors-capgemini` | [Capgemini España · búsqueda de empleo](https://www.capgemini.com/es-es/talento/trabaja-en-capgemini/busqueda-de-empleo/?page=1&size=11&country_code=es-es) | API JSON utilizada por el buscador oficial español; fichas finales en SuccessFactors | El endpoint WordPress antiguo devuelve 404. La API actual devolvió 84 ofertas españolas con `count=total=84`; el [run #136](https://github.com/Rhon1990/GeoEmpleo/actions/runs/48626278905) publicó la captura. |
| `successfactors-melia` | [Meliá Hotels International](https://careers.melia.com/go/Profesionales-de-hotel/8861001/) | SuccessFactors | Actualizada |
| `successfactors-telefonica` | [Telefónica España](https://jobs.telefonica.com/TelefonicaEspana/go/Telef%C3%B3nica-Espa%C3%B1a/5138101) | SuccessFactors; listado y fichas oficiales con fecha, ubicación y descripción | Captura directa 09/12/2026: 36 ofertas, 25 con punto municipal verificado; primera observación del conector, aún sin publicación en catálogo |
| `successfactors-kpmg` | [KPMG](https://carreras.kpmg.es/search/) | SuccessFactors | Captura aislada 04/11/2026: 177 fichas completas, 132 con punto; cuatro descripciones vacías y una ficha cubierta excluidas |
| `successfactors-deloitte` | [Deloitte](https://empleo.es.deloitte.com/search/) | SuccessFactors, tarjetas | Captura aislada 04/11/2026: 314 fichas únicas, 279 con punto |
| `successfactors-ilunion` | [ILUNION](https://empleo.ilunion.com/Ilunion/go/TODAS-LAS-OFERTAS-ILUNION/9135102/) | SuccessFactors, tarjetas | Captura aislada 04/11/2026: 439 fichas únicas, 205 con punto; tres fichas de Fundación ONCE y una cubierta excluidas |
| `teamtailor-dia` | [DIA](https://empleo.dia.es/jobs) | Teamtailor | Actualizada; 118 publicaciones, 95 con punto |
| `teamtailor-leroy` | [Leroy Merlin](https://empleo.leroymerlin.es/jobs) | Teamtailor | Captura aislada 04/11/2026: 263 fichas únicas, 200 con municipio confirmado en título |
| `talentforjobs-alcampo` | [Alcampo](https://talentforjobs.com/particular/alcampo/ofertas-empleo.aspx) | TalentForJobs | Captura aislada 05/11/2026: 633 fichas únicas y 605 con punto municipal; ID estable tomado de la ficha, no del enlace temporal |
| `talentclue-decathlon` | [Decathlon](https://trabajaconnosotros.decathlon.es/ofertas/) | TalentClue | Captura aislada 05/11/2026: 395 fichas españolas únicas, 378 con punto; el listado no publica fecha ni descripción completa, se enlaza la ficha y la fecha es primera observación |
| `carrefour-talentforjobs` | [Carrefour](https://www.carrefour.es/trabaja-en-carrefour/envia-tu-curriculum/mas-info/) | TalentForJobs | Actualización diaria 24/11/2026: 1.041 ofertas, 815 con municipio verificado ([run](https://github.com/Rhon1990/GeoEmpleo/actions/runs/45470777688)) |
| `lidl-search-api` | [Lidl España](https://empleo.lidl.es/buscar-empleo) | Buscador oficial JSON | Captura directa 27/10/2026: 259 publicaciones, 224 con punto municipal |
| `talentclue-mcdonalds` | [McDonald's](https://careers.talentclue.com/es/company/6285677f44a78f103ce17087c20ecee7/jsoffers/modal?order=Fecha&sort=asc) | TalentClue | Actualizada |
| `amrest-kfc` | [KFC / AmRest](https://careers.amrest.eu/KFC/go/Jobs-KFC-ES/9158355/) | Portal AmRest | Actualizada |
| `disa-empleo` | [Grupo DISA](https://empleo.disagrupo.es/offer/getofferlistdata) | Portal empresarial | Actualizada |
| `talentclue-quironsalud` | [Quirónsalud](https://empleo.quironsalud.es/) | TalentClue | Captura directa: 263 publicaciones, 260 con punto |
| `selectminds-eulen` | [Grupo Eulen](https://eulen.referrals.selectminds.com/grupoeulenespana/latest-jobs) | SelectMinds | Retirada: espejo parcial sustituido por Taleo; sus filas se eliminan solo después de una captura válida de la fuente sucesora |
| `taleo-eulen` | [Grupo Eulen](https://eulen.taleo.net/careersection/eul_career_site/jobsearch.ftl?lang=es) | Taleo oficial | Captura aislada 03/11/2026: 493 vacantes únicas y 455 con punto municipal; el contador de 1.395 corresponde a resultados expandidos por ubicación, no a 1.395 requisiciones distintas |
| `randstad-oficial` | [Randstad](https://www.randstad.es/candidatos/ofertas-empleo/) | API pública del portal oficial | Run 45470777688: 7.117 ofertas recibidas, 6.597 con municipio resuelto; captura paginada completa |
| `michael-page-oficial` | [Michael Page](https://www.michaelpage.es/jobs/espa%C3%B1a) | Listado español de la intermediaria, recorrido por páginas; solo título, ubicación, referencia y enlace original, sin descripción copiada | Fecha de primera detección cuando no consta publicación; logotipo oficial autorizado por el usuario. Admite variación del total hasta 0,5 % (mínimo 10), verifica la última página y conserva siete días las ausentes. Una página fallida conserva la instantánea anterior. |
| `successfactors-clece` | [Clece](https://canaldeempleo.es/CLECE) | SuccessFactors | Captura directa: 355 publicaciones, 335 con punto |
| `bizneo-domusvi` | [DomusVi](https://empleo.domusvi.es/jobs) | Tablón Bizneo | Captura directa: 340 publicaciones, 280 con punto |
| `successfactors-indra` | [Indra](https://careers.indragroup.com/) | SuccessFactors | Publicación 27/10/2026: 562 publicaciones, 437 con punto |
| `bizneo-coviran` | [Covirán](https://jobs.coviran.com/jobs) | Tablón Bizneo | Captura directa 28/10/2026: 6 vacantes concretas, 6 con punto; autocandidaturas excluidas |
| `bizneo-iss` | [ISS Facility Services](https://jobs.iss.es/jobs) | Tablón Bizneo | Captura directa 28/10/2026: 13 vacantes, 9 con punto |
| `bizneo-iman` | [IMAN](https://empleo.imancorp.es/jobs) | Tablón Bizneo; paginación hasta 274 páginas, excluye una tarjeta de prueba | Publicación 25/11/2026 ([run 45565940929](https://github.com/Rhon1990/GeoEmpleo/actions/runs/45565940929)): 4.099 ofertas, 3.560 localidades resueltas. Se leen las páginas del listado con pausas, se verifica el total y se enlaza cada ficha original; un error conserva el catálogo anterior |
| `bizneo-faster` | [Faster Empleo](https://jobs.faster.es/jobs) | Tablón Bizneo; pagina y contrasta el total anunciado | La captura aislada previa de 211 ofertas (186 con municipio) nunca se publicó. Volvió a fallar el run 45470777688; Faster no aparece en el catálogo público ([run](https://github.com/Rhon1990/GeoEmpleo/actions/runs/45470777688)) |
| `synergie-oficial` | [Synergie](https://www.synergie.es/busco-trabajo/) | Listado público oficial Astro con fecha, localidad y enlace; si la tarjeta no incluye descripción, conserva solo hechos verificables; excluye ofertas caducadas y autocandidaturas | Captura aislada 10/12/2026: 1.308 ofertas; publicación pendiente de verificar |
| `teamtailor-temporing` | [Temporing](https://empleo.temporing.es/jobs) | Teamtailor; fichas `JobPosting`; separa localidades y valida municipios del título o del campo de ubicación | Actualización diaria 24/11/2026: 440 fichas, 510 ofertas tras separar localidades, 333 con punto verificado ([run](https://github.com/Rhon1990/GeoEmpleo/actions/runs/45470777688)) |
| `workday-accenture` | [Accenture](https://www.accenture.com/es-es/careers/jobsearch) | Workday oficial | Run 45470777688: HTTP 429; se conserva el catálogo anterior. Captura del 28/10/2026: 274 fichas españolas, 131 con punto |
| `elcorteingles-oficial` | [El Corte Inglés](https://empleo.elcorteingles.es/ep/ofertas) | Listado paginado del frontend oficial, filtro `ES` | Actualización diaria 24/11/2026: 350 ofertas, 283 con municipio verificado ([run](https://github.com/Rhon1990/GeoEmpleo/actions/runs/45470777688)) |
| `adecco-oficial` | [Adecco](https://www.adecco.com/es-es/ofertas-trabajo) | Endpoint del buscador oficial; filtro de cierre y país; ficha pública individual por `jobId`; retira ausentes tras captura completa | Captura 05/11/2026 12:19 UTC: 3.775 ofertas con ID único y 3.584 con municipio verificado; se publica solo título, localidad, fecha, enlace y datos factuales mínimos |
| `gigroup-oficial` | [Gi Group](https://es.gigroup.com/ofertas-de-trabajo/) | Listado y fichas `JobPosting` del portal oficial | Falló al obtener o validar la fuente en el run 45470777688; el runner conserva la instantánea publicada anterior. La captura aislada de 427 fichas (415 con municipio) del 05/11/2026 no representa el conteo vigente ([run](https://github.com/Rhon1990/GeoEmpleo/actions/runs/45470777688)) |
| `sacyr-oficial` | [Sacyr](https://sacyrpeople.sacyr.com/jobs?country=Spain&query=&split_view=true) | Teamtailor; listado con filtro España y fichas `JobPosting` | Publicada el 12/11/2026: 97 fichas, 63 con municipio verificado |
| `stef-oficial` | [STEF](https://apply.stef.jobs/search/?createNewAlert=false&q=&locationsearch=) | SuccessFactors; listado global paginado y fichas completas; conserva solo `ES` | Publicada el 12/11/2026: 43 fichas españolas, 18 con municipio verificado |
| `mercadona-oficial` | [Mercadona](https://mercadona.avature.net/es_ES/Careers/SearchJobs/?2307=243&2307_format=2105&listFilterMode=1&jobRecordsPerPage=6) | Avature; listado oficial paginado con filtro España, ID, municipio, descripción y enlace de solicitud | Publicada el 12/11/2026: 337 fichas españolas, 216 con municipio verificado |
| `acciona-oficial` | [Acciona](https://www.acciona.com/es/nuestro-proposito/trabaja-con-nosotros/ofertas-empleo) | Listado oficial con todos los empleos incrustados; filtra país `ESP`, valida ID, fecha, texto y enlace de detalle | Publicada el 12/11/2026: 242 fichas españolas, 211 con municipio verificado |
| `teamtailor-alsea` | [Alsea Europa](https://alseaespana.teamtailor.com/jobs) | Teamtailor; ficha oficial JobPosting, ID, fecha y localidades; IDs separados por municipio | Captura validada el 18/11/2026: 11 ofertas y 11 municipios resueltos; logotipo servido por el portal oficial |

El conector de El Corte Inglés envía `country: ["ES"]` al listado paginado. La
ficha Workday sirve una aplicación sin `JobPosting` legible, así que el listado
es la evidencia de país, título, localidad y enlace. Solo sitúa municipios
españoles resueltos inequívocamente; códigos internos y ubicaciones no resueltas
quedan sin marcador. La fecha se marca como primera observación y una captura
fallida conserva la instantánea anterior.
El endpoint del frontend no es una API documentada para terceros y puede cambiar.

La captura de Adecco usa únicamente metadatos factuales y enlaces oficiales, sin
copiar el texto completo de las fichas. Las [condiciones de uso de Adecco](https://www.adecco.com/es-es/condiciones-de-uso)
restringen la extracción y reutilización del contenido; el canal técnico no
equivale a una licencia de distribución y sigue existiendo riesgo contractual.

El catálogo incluye además **cuatro anuncios BOE** (`sourceId: boe`)
incorporados como selección estática. `npm run ingest:daily` **no** los consulta
ni comprueba su vigencia. Tampoco hay un conector Shell independiente: algunas
fichas de Grupo DISA pueden corresponder a estaciones de esa marca.

## Fuentes registradas o estudiadas, todavía sin actualización diaria

| Fuente | Situación comprobada en el proyecto | Requisito antes de activarla |
|---|---|---|
| Aragón, empleo público | `candidate` en el registro | Resolver completitud, duplicados y plazos frente al anuncio original |
| InfoJobs | `credentials_required` | Acceso autorizado y condiciones de uso verificadas |
| Adzuna España | `paused` por el objetivo de coste cero | No activar un plan de pago; revisar condiciones si cambia la oferta |
| LinkedIn | `authorization_required` | Acuerdo o canal autorizado |
| Correos | [Portal oficial](https://empleo.correos.com/content/Gestiona-tu-perfil/?locale=es_ES); `candidate`, sin captura diaria | Validar un canal completo y obtener localidad laboral verificable en cada publicación |
| Amazon España | [Portal oficial](https://www.amazon.jobs/es/search?country%5B%5D=ESP) responde; la vista consultada es dinámica | Validar captura completa, identificadores, enlaces y localidades antes de activar |
| IKEA España | [Portal oficial](https://jobs.ikea.com/es/buscar-trabajo/ESPA%C3%91A/22908/1); sus [condiciones](https://jobs.ikea.com/en/terms) restringen robots y reutilización automática | Permiso escrito para automatizar y reutilizar las ofertas |
| DHL España | [Portal oficial](https://careers.dhl.com/eu/es/dhl-espana) responde; usa una plataforma dinámica | Validar canal estable, captura completa, identificadores y municipios |
| Mango | [Portal oficial](https://jobs.mango.com/es/work) devuelve HTTP 403 a la captura directa | Canal accesible y autorizado; no se elude el bloqueo |
| Renfe | [Portal oficial de convocatorias](https://empleo.renfe.com/viewalljobs/) | Validar vigencia, plazos, IDs y localidades de cada convocatoria |
| Aena | [Portal oficial de empleo público](https://empleo.aena.es/empleo/sede/Inicio.jsp) | Validar convocatorias vigentes, plazos, IDs y localidades |
| Unide | Los enlaces aportados son búsquedas por palabra clave en InfoJobs | Encontrar catálogo oficial público con ID, vigencia y localidad |
| Farmacia | Es un sector, no una empresa canónica | Integrar fuentes verificables del sector sin atribuir una marca ficticia |
| Lupa Supermercados | [Portal oficial](https://lupa.epreselec.com/Ofertas/Ofertas.aspx) devuelve HTTP 405 y una verificación interactiva a la captura programada | Obtener un canal permitido y estable, sin eludir la verificación |
| Grupo Crit | Autorización confirmada por el usuario el 04/12/2026; captura local completa del [portal oficial](https://jobs.grupo-crit.com/jobs): 980 ofertas españolas de 104 páginas, 968 con punto | Conector `crit-oficial` activo en la rama de pruebas; pendiente de revisión del usuario antes de producción |
| Nortempo | El [buscador oficial](https://empleo.nortempo.com/search_offers/0/) es una aplicación sin listado HTML; las fichas individuales son públicas, pero el listado usa una API con clave del proveedor incorporada al cliente web | Obtener un canal de listado estable y autorizado para automatizar la actualización sin distribuir ni depender de esa clave |
| Ferrovial | Autorización confirmada; el [portal oficial](https://www.ferrovial.com/es-es/empleo/ofertas/) anunció 124 vacantes españolas. Captura completa: 124 IDs únicos, 99 con punto municipal; Workday respondió 429 en una petición y permitió reanudarla tras enfriamiento | Conector activo en la rama de prueba; las páginas se espacian y se respeta `Retry-After` |
| Inditex | El [portal oficial](https://www.inditexpeople.com/es/es/joinus/offers) bloquea la captura automatizada con HTTP 403 | Conseguir un canal público autorizado y estable |
| SEUR | Sin conector oficial verificable | Conseguir un canal público autorizado y estable |
| NTT DATA | El [portal oficial](https://careers.emeal.nttdata.com/s/?language=es) muestra 32 resultados al filtrar España en navegador; su página es dinámica y aún no hay un canal de captura diario verificado | Validar un endpoint público estable y fichas con localidad española |
| Elecnor | [Portal oficial ePreSelec](https://elecnor.epreselec.com/Ofertas/Ofertas.aspx) | 76 fichas observadas el 17/11/2026; fuente incluida en el ejecutor diario. Captura automática bloqueada (HTTP 405); revisión manual antes del 01/12/2026 |
| Manpower | [Listado oficial](https://www.manpower.es/es/all-jobs) y buscador público; el usuario confirmó autorización el 30/11/2026 | Conector diario: conserva las fichas enlazadas y las enriquece por ID con `jobLocation` y fecha del buscador masivo. Captura real del 30/11: 687 coincidencias, 659 localidades y 529 puntos municipales aproximados verificados; prioriza nombres municipales oficiales frente a alias coincidentes. No usa coordenadas exactas del portal ni copia descripciones. Logo horizontal oficial |
| El Jornalero | [Listado oficial](https://eljornalero.es/ofertas-trabajo) con diez páginas HTML públicas; el usuario confirmó autorización el 30/11/2026 | Conector activo: 88 fichas españolas en captura aislada de 89 visibles; una oferta francesa excluida. Datos factuales y logo oficial, pendiente de publicación pública |
| Vall Companys | Su [portal](https://vallcompanys.es/personas/trabaja-con-nosotros-2/) incluye vacantes fuera de España; el usuario confirmó autorización el 30/11/2026 | Captura directa devolvió HTTP 403; obtener acceso estable antes de activar |
| Tragsa | La [tabla oficial](https://www.tragsa.es/es/equipo-humano/unete-a-nuestro-equipo/ofertas-empleo-temporal/Paginas/ofertas-especificas.aspx) publica código, empresa, puestos y plazo; el usuario confirmó autorización el 30/11/2026 | Conector activo: 185 fichas vigentes, 128 con municipio verificado en captura aislada; logo oficial de Grupo Tragsa, pendiente de publicación pública |
| Grupo AN | [Tablón Bizneo](https://empleo.grupoan.com/jobs) de dos páginas observadas el 30/11/2026 | Conector activo: 13 fichas en captura aislada; datos factuales y logo oficial autorizado |
| Barceló Hotel Group | API Workday filtrada por España respondió el 30/11/2026 con 225 IDs; el usuario confirmó autorización | Conector preparado pero candidato: el `fetch` de Node recibe HTTP 429 en la primera página; no activar hasta tener acceso diario estable |
| Grupo Fuertes | [Portal SuccessFactors](https://jobs.grupofuertes.com/viewalljobs/) con ofertas de España y Portugal; el usuario confirmó autorización | Conector activo: 33 fichas españolas en captura aislada; logo corporativo oficial sin «RRHH» |
| Triangle Solutions | El [portal Viterbit](https://trianglerrhh.viterbit.site/) muestra ofertas en navegador, pero la captura programada recibe HTTP 403 | Conseguir un feed o acceso oficial estable; no publicar fichas ni puntos no verificados |

Otros portales y empresas solicitados se documentan en la
[auditoría nacional](planning/2026-10-19-ampliacion-nacional-fuentes.md) y el
[diseño de portales empresariales](superpowers/specs/2026-10-26-portales-empresariales-oficiales-design.md).
Que una empresa tenga sedes o un portal público no crea una oferta en GeoEmpleo.
InfoJobs y LinkedIn siguen sin conector activo verificado. Moeve, BP y Galp
tienen conectores activos en la rama de pruebas; los resultados de esta preparación
se describen arriba y aún no están en producción.

### Repsol, EY y PwC (18/11/2026)

| Fuente | Alcance | Captura local |
|---|---|---|
| `workday-repsol` | Workday Repsol, filtro Country España; metadatos y enlace; fecha de primera detección | Primera respuesta: 18 anuncios. La actualización posterior recibe HTTP 429/verificación antibot; pendiente de captura automática completa |
| `successfactors-ey` | SuccessFactors EY, país ES, paginación y fichas oficiales | 213 ofertas españolas, 171 con punto municipal |
| `pwc-campus` | Página corporativa Campus España aportada; metadatos y fecha original | Falló en el run 45470777688; la captura anterior de 118 ofertas (97 puntos) es histórica y se conserva el catálogo anterior |

Destinos múltiples o ambiguos quedan sin punto. Los detalles Workday no se consultan ni se elude su verificación antibot. Ante fallos se conserva el catálogo anterior sin renovar su fecha de comprobación. Los logos proceden de los propios portales; su procedencia no supone licencia abierta de marca.

La ejecución de GitHub Actions [`40658043000`](https://github.com/Rhon1990/GeoEmpleo/actions/runs/40658043000),
terminada el 28/10/2026, actualizó las 28 fuentes con estado `success` y publicó
6.145 ofertas con 6.145 IDs únicos. Covirán aportó 6 ofertas (6 puntos), ISS 13
(9 puntos) y Accenture 274 (131 puntos). El catálogo público se contrastó por HTTPS
con el mismo `checkedAt=2026-10-28T08:36:59.596Z`. De la lista de empresas aportada por el usuario están activas
Randstad, Quirónsalud, Vithas, DomusVi, Indra, Capgemini, Grupo Eulen, Clece, Covirán, Accenture e ISS.
Las demás permanecen en esta tabla hasta disponer de un canal oficial,
autorizado y estable; los enlaces de búsqueda de InfoJobs se conservan como
referencia de descubrimiento, pero no se extraen ni se republican.

### Matriz de empresas solicitadas y referencias de descubrimiento

| Empresa o búsqueda solicitada | Referencia aportada | Estado en GeoEmpleo |
|---|---|---|
| Randstad | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=RANDSTAD&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Activa mediante portal oficial |
| Unide | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=unide&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Pendiente de canal oficial verificable |
| Covirán | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=coviran&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Activa mediante portal oficial Bizneo |
| Farmacia | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=farmacia&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Pendiente; es una categoría, no una empresa |
| Lupa Supermercados | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=lupa&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Pendiente de canal oficial verificable |
| Mercadona | [Portal oficial](https://mercadona.avature.net/es_ES/Careers/SearchJobs/?2307=243&2307_format=2105&listFilterMode=1&jobRecordsPerPage=6) | Activa mediante listado oficial Avature con filtro España |
| Inditex | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=inditex&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Pendiente; el portal oficial bloquea la captura automatizada |
| SEUR | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=SEUR&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Pendiente de canal oficial verificable |
| Quirónsalud | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=Quir%C3%B3nsalud&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Activa mediante portal oficial |
| Vithas | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=Vithas&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Activa mediante portal oficial |
| DomusVi | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=DomusVi&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Activa mediante portal oficial |
| Indra | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=Indra&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Activa mediante portal oficial |
| NTT DATA | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=NTT%20DATA&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Pendiente de conector oficial estable |
| Accenture | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=Accenture&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Activa mediante Workday oficial |
| Capgemini | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=Capgemini&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Activa mediante portal oficial |
| Grupo Eulen | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=Grupo%20Eulen&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Activa mediante portal oficial |
| ISS | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=ISS&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Activa mediante portal oficial Bizneo |
| Clece | [Búsqueda en InfoJobs](https://www.infojobs.net/ofertas-trabajo/bp?keyword=Clece&referer=search-filtered&page=1&sortBy=RELEVANCE&onlyForeignCountry=false&sinceDate=ANY) | Activa mediante portal oficial |
| Elecnor | [Portal oficial ePreSelec](https://elecnor.epreselec.com/Ofertas/Ofertas.aspx) | Instantánea revisada manualmente de 76 fichas con URL individual; no descubre nuevas vacantes automáticamente. La ingesta diaria conserva la fecha de revisión y retira las fichas al caducar |

## Cómo actualizar y comprobar

Desde el directorio de trabajo de `web-preview`:

1. Ejecutar `npm run ingest:daily`. El proceso recorre todos los conectores
   activos implementados; un resultado `partial` devuelve código 1 aunque sí
   publique las fuentes correctas. No lanzar otra ejecución si existe
   `var/ingestion/latest.json.lock` sin comprobar antes si hay un proceso vivo.
2. Leer `var/ingestion/latest.json`: `checkedAt`, `status` y cada `sourceId`
   indican qué se comprobó. Contrastar ese instante con
   `apps/web-preview/public/data/calls.json`, verificar JSON válido, IDs únicos,
   enlaces de origen y puntos. Si `status=failed`, no desplegar: el catálogo
   anterior debe conservarse.
3. Si el resultado es `success` o `partial`, generar la entrega estática con
   `GEOEMPLEO_ENV_FILE=/ruta/privada/.env.local npm run build:web:static`.
   Comprobar que `var/public-site/data/calls.json` mantiene el mismo
   `checkedAt` y que el formulario local `/publicar` no se incluye.
4. Publicar con `firebase deploy --only hosting --project geoempleo-49978` y
   verificar por HTTPS que
   [`/data/calls.json`](https://geoempleo-49978.web.app/data/calls.json)
   conserva `checkedAt`, cantidad e IDs únicos. GitHub Actions ejecuta este
   flujo sin depender del equipo local ni de Codex; Firebase Hosting Spark no
   ejecuta la ingesta por sí solo.

## Actualización autónoma sin Codex

GitHub Actions ejecuta `daily-offers.yml` a las 01:37, 03:37 y 05:37 de
`Europe/Madrid`. La primera ventana captura todas las fuentes; las dos
siguientes consultan solo las que sigan pendientes. Google Apps Script comprueba
cada 5 minutos si GitHub creó la ejecución de cada ventana y la despacha si
falta tras cinco minutos de margen. También vigila el `checkedAt` público entre
las 07:00 y las 12:00 y puede lanzar una ejecución de emergencia si ninguna
ventana publicó un catálogo del día. Su enfriamiento de 60 minutos evita
disparos duplicados de emergencia. También se puede
ejecutar manualmente desde Actions. La configuración y revocación están en
[`infra/apps-script-daily-refresh`](../infra/apps-script-daily-refresh/README.md).

El workflow captura únicamente los conectores ya activos; acepta `success` o
`partial` si al menos una fuente se actualizó, y rechaza `failed`, un `checkedAt`
antiguo, un catálogo inconsistente o IDs duplicados. Solo después compila,
despliega Hosting y compara por HTTPS el catálogo y su estado de pendientes en
ambos dominios. Una fuente fallida conserva su catálogo anterior, como en la
ingesta normal. El vigilante externo comprueba solo la fecha del catálogo;
cuando una captura parcial ya publicó ese día, la recuperación de sus fuentes
pendientes corresponde a las dos ventanas selectivas.

El workflow está operativo en `main`. Los dos secretos obligatorios están
configurados en el repositorio y la ejecución `40658043000` confirmó captura,
build, despliegue y validación HTTPS. El ID del mapa es opcional;
`GITHUB_TOKEN` lo proporciona automáticamente GitHub:

| Secreto | Uso |
|---|---|
| `GEOEMPLEO_GOOGLE_MAPS_API_KEY` | Build estático; sigue siendo una clave pública restringida por referrer y API, nunca una credencial de despliegue |
| `GEOEMPLEO_GOOGLE_MAPS_MAP_ID` | ID de mapa, opcional |
| `FIREBASE_SERVICE_ACCOUNT_GEOEMPLEO_49978` | JSON de cuenta de servicio con permiso de despliegue de Firebase Hosting |

No guardar esos valores en el código ni en archivos del repositorio. La clave
de Maps termina en la configuración pública del navegador y debe mantener sus
restricciones de HTTP referrer. La clave de la cuenta de servicio solo se usa
durante la acción de despliegue. Firebase documenta la integración oficial
con GitHub y la creación/custodia del secreto de servicio. Para repositorios
públicos, los runners estándar de GitHub Actions son gratuitos; en repositorios
privados se aplican los minutos incluidos en el plan y el exceso puede cobrarse.
No activar facturación de Google ni Blaze para esta arquitectura. Apps Script
usa sus cuotas gratuitas y GitHub Actions ejecuta la captura y el despliegue;
ninguno depende de Codex ni de un ordenador encendido.

La prueba automática [`41026123338`](https://github.com/Rhon1990/GeoEmpleo/actions/runs/41026123338)
fue iniciada por Apps Script el 30/10/2026 a las 09:23 Europe/Madrid. Capturó,
compiló y desplegó **12.553 publicaciones con 12.553 IDs únicos** y
`checkedAt=2026-10-30T08:23:46.918Z`; ambos dominios públicos sirvieron después
ese mismo catálogo. La acción quedó marcada como fallida porque la primera
lectura HTTPS recibió temporalmente el catálogo anterior desde caché. La
validación final ahora reintenta seis veces, con diez segundos entre intentos,
antes de declarar un fallo de publicación.

La captura del 28/10/2026 a las 08:36:59 UTC terminó `success`: **28 fuentes
actualizadas**, **6.145 publicaciones con ID único**. El catálogo está desplegado
y verificado por HTTPS con el mismo instante de captura. Son publicaciones de origen real, no vacantes
deduplicadas entre portales ni una garantía de que las fichas conservadas sigan
abiertas. Las ubicaciones son municipales aproximadas salvo que la fuente
acredite otra precisión. Al investigar un fallo, reparar solo su conector y
repetir la ingesta antes de declarar la fuente actualizada.

Al incorporar una fuente nueva, actualizar `registry.ts`, añadir su adaptador al
runner, probar identidad/URL/fecha/ubicación y fallos de red, verificar una
captura real, **y actualizar este inventario y la automatización diaria**. El
workflow llama al runner que recorre el registro; una fuente integrada en el
runner entra en las capturas programadas sin una lista adicional en el workflow. No inferir empleos a partir de
establecimientos ni colocar puntos arbitrarios.

### Verificación de Carrefour y Lidl — 27/10/2026

Las capturas de solo lectura desde sus portales oficiales devolvieron 887 ofertas
de Carrefour y 259 de Lidl, con IDs únicos por fuente. El gazetteer nacional
reconoció 716 y 224 localidades, respectivamente, para el mapa. GeoEmpleo
conserva el texto de zona que publica cada tarjeta; si el dato es regional,
ambiguo o no coincide con una localidad única, la oferta permanece sin marcador
municipal. En Carrefour, los filtros del formulario son multiselección: el
postback del paginador ya no envía sus primeras opciones como filtros
seleccionados. Estas cifras son una captura de prueba, no un resultado de la
ingesta pública diaria ni una garantía de vigencia futura.

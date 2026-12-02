# Filtros de modalidad, jornada y contrato

## Objetivo y entrega

Añadir tres filtros combinables en GeoEmpleo360 y entregar una web de pruebas con catálogo real para revisión del usuario. La producción y main quedan fuera de esta entrega; publicarlos requerirá autorización posterior. Diseño funcional aprobado mediante «continua» el 01/12/2026.

## Interfaz

Reutilizar los selectores y el panel de filtros existentes, conservando el orden de empresa y áreas. Agregar una fila compacta de tres campos etiquetados, adaptable sin desbordamiento: tres columnas cuando quepan y una columna en pantallas estrechas. En móvil permanecen dentro del panel desplegable, para no aumentar la altura de la portada cerrada.

- Modalidad: Todas, Teletrabajo, Híbrido, Presencial, No indicado.
- Jornada: Todas, Tiempo completo, Tiempo parcial, No indicado.
- Contrato: Todos, Indefinido, Temporal, Fijo discontinuo, Prácticas, Formación, Otros, No indicado.

Jornada contiene únicamente tiempo completo o parcial. Una mención a horario intensivo no determina su duración y queda sin indicar salvo que también se publique completa o parcial. El usuario retiró la opción Intensiva el 01/12/2026. Los tres selectores se combinan con AND y cada uno permite elegir una opción. «Todos» no restringe; «No indicado» selecciona únicamente ausencia de información verificable de esa dimensión. «Otros» exige un tipo explícito que no encaje en las categorías anteriores.

Los cambios actualizan tarjetas, carrusel, puntos del mapa y contadores de la misma búsqueda. Las ofertas remotas sin punto mantienen el comportamiento geográfico vigente: aparecen en búsquedas nacionales, sin inventar coordenadas. Cada selector activo cuenta como un filtro; la ubicación de referencia por sí misma sigue sin contar. Limpiar restaura las tres opciones generales. Los enlaces compartibles conservan los criterios mediante parámetros validados. El detalle muestra las condiciones conocidas con los estilos existentes.

### Ajuste visual solicitado — 01/12/2026

El usuario prescribe el diseño de las listas existentes de Dónde/Empresa, sin buscador, para Modalidad, Jornada y Contrato. Reutilizar `enhanceSearchableSelect` con búsqueda opcional; Empresa mantiene su buscador. Mantener opciones, selección, filtros y URL; permitir apertura, selección por teclado, Escape y cierre exterior. Refrescar el botón en reset/URL y enfocar el botón visible al modificar filtros. Mismos estilos de panel/opción, tamaño táctil de 44 px y panel dentro del ancho disponible. Sin main ni producción.

### Distribución solicitada — 01/12/2026

Reordenar el DOM para que Empresa, Modalidad, Jornada y Contrato formen la primera fila, con etiqueta encima y controles del mismo tamaño. Empresa conserva su buscador. La segunda fila contiene Áreas, Distancia máxima y Limpiar filtros. Ambos botones de limpieza responsivos se conservan con sus IDs/eventos, pero se sitúan en esa segunda fila, sin duplicación visible. Cuatro columnas en ordenador, dos en tableta de 601–780 px y una en móvil hasta 600 px. El panel móvil sigue cerrado inicialmente; no cambian valores, consultas ni lógica de recuperación. Renovar caché y verificar apertura de Empresa, otros desplegables, distancia y limpieza sin desbordamientos. Solo preview.

## Datos y veracidad

El modelo actual solo tiene `regime` como texto genérico y muchos conectores descartan los campos específicos. Incorporar metadatos opcionales de modalidad, jornada y contrato conservando compatibilidad con los catálogos anteriores. Mantener una normalización compartida entre proyección y búsqueda, con valores permitidos explícitos.

Prioridad: campos estructurados del portal oficial; después etiquetas explícitas del anuncio ya capturadas legalmente. Conservar evidencia suficiente del campo o fragmento utilizado para revisar la clasificación. No deducir modalidad a partir de disponer de localidad ni contrato a partir de la fecha de cierre. No asignar presencial o indefinido por defecto. Texto negado, contradictorio o meramente promocional («posibilidad de teletrabajo») no acredita teletrabajo completo; híbrido requiere evidencia explícita o combinación inequívoca de presencial y remoto. Si falta certeza, dejar sin indicar.

En catálogos antiguos se podrán reconocer valores explícitos de `regime` o del título. Las descripciones solo se usan si forman parte del contenido ya autorizado y capturado, sin nuevas copias de portales con integración factual. Revisar los adaptadores existentes y conservar los campos estructurados disponibles en las fuentes que los expongan; registrar las fuentes comprobadas y las que aún no los aporten. No inventar cobertura completa. La vista previa muestra resultados reales; cualquier fixture de QA queda separado del catálogo.

## Integración

Extender `PublicJob`, sus validaciones y proyecciones sin romper registros antiguos ni identificadores. Propagar los campos a resúmenes de búsqueda y mapa. Compartir el mismo predicado en la búsqueda estática y local, validar parámetros y aplicar antes de paginar o agrupar. Reutilizar la gestión actual de búsqueda, carga y cancelación para evitar respuestas obsoletas. Mantener los filtros al abrir/cerrar detalles y favoritos. Actualizar claves de caché y rutas permitidas del servidor/build cuando se añadan módulos.

El evento existente de uso de filtros podrá añadir las tres clases de filtro a su lista permitida, sin enviar títulos, ubicación ni contenido del anuncio. No ampliar consentimiento ni configuración de GA4.

## Validación y aceptación

Pruebas focalizadas de clasificación con datos explícitos, desconocidos, negados y contradictorios; independencia entre jornada y contrato; horario intensivo sin inferir duración; indefinido y fijo discontinuo diferenciados. Cubrir combinaciones, reset, parámetros inválidos, enlaces compartidos y equivalencia entre búsqueda estática/local. Verificar que lista y mapa derivan del mismo conjunto antes de aplicar la zona visible.

Ejecutar tipos, pruebas pertinentes y build estático. Revisar visualmente móvil (390 px), tableta (768 px) y ordenador (1440 px): apertura del panel, teclado/foco, ausencia de desbordamiento, selección, vacíos y limpieza. Comprobar el mapa real y mostrar la URL de pruebas al usuario. Documentar cobertura observada y cualquier limitación pendiente; no afirmar QA físico si solo se emula un viewport.

## Riesgos

La cobertura inicial puede ser desigual por fuente y habrá ofertas sin condiciones indicadas. Campos opcionales y clasificación conservadora reducen falsos positivos. No se modificarán políticas de retención de ofertas ni el comportamiento de ubicación municipal aproximada para añadir estos filtros.

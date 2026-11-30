# Incorporación gradual de siete fuentes de empleo

Fecha: 30/11/2026. Diseño aprobado en conversación para integrar datos factuales y enlaces originales; logotipos solo con autorización o licencia explícita.

## Alcance y decisión

Añadir las siete empresas al inventario de fuentes, diferenciando claramente fuentes activas de fuentes pendientes. No introducir vacantes ficticias, copiar descripciones ni usar logotipos sin derecho de uso.

| Fuente | Estado inicial | Motivo |
| --- | --- | --- |
| Grupo AN | Candidata a activación | Tablón Bizneo con dos páginas y fichas individuales; adaptar el parser a localidades ausentes y producir fichas factuales. |
| Barceló Hotel Group | Candidata a activación | Workday; requiere aceptar identificadores `JR`, rutas de uno o dos segmentos y verificar filtro España, paginación y resultados reales. |
| Grupo Fuertes | Candidata a activación | SuccessFactors; requiere configuración propia, filtro España y pruebas reales de paginación. |
| Manpower | Autorización requerida | Sus condiciones y robots restringen la extracción automatizada. |
| El Jornalero | Autorización requerida | Su aviso legal exige autorización para tratar contenidos; paginación aún sin verificar. |
| Vall Companys | Autorización requerida | Su aviso legal exige autorización incluso para enlaces; incluye vacantes fuera de España. |
| Tragsa | Pendiente de acceso y autorización | El listado no respondió en la revisión y su aviso restringe la explotación del contenido. |

## Flujo de las candidatas

Reutilizar los conectores y el modelo de oferta existentes. Cada fuente debe recorrer todas las páginas verificables, comprobar dominio y URL de la ficha, IDs únicos, volumen coherente y España como país; una ubicación ambigua o vacía queda sin marcador. Publicar solo empresa, puesto, localidad verificable, fecha si existe y enlace oficial, con una breve frase propia para remitir al origen. Las fallas de página o de validación no deben reemplazar el catálogo de esa fuente; se conserva el comportamiento de retención diaria existente. La activación requiere una captura en vivo y pruebas de regresión; un parser que solo pase fixtures permanece inactivo.

## Interfaz y atribución

Las ofertas activas aparecen en las tarjetas y el mapa existentes, sin rediseño. Usar presentación neutral para las siete fuentes hasta disponer de autorización expresa para el logotipo. Añadir atribución de fuente oficial solo cuando la ingesta esté activa.

## Verificación

- Fixtures de listado, páginas posteriores, enlaces maliciosos/externos, duplicados, cambios de total, localidad ausente y vacantes fuera de España.
- Captura en vivo de cada candidata con recuento y enlace de muestra, seguida de `npm run check` y comprobación del build web.
- Verificar que las fuentes pendientes no figuran entre `implementedSourceIds` y que un fallo conserva el catálogo anterior.

## Límites

No convertir una captura de buscador en prueba de acceso del ejecutor diario. No activar una fuente si no se puede verificar con el mismo mecanismo de red de producción. Solicitar permiso o feed oficial para las fuentes con restricciones antes de integrar sus vacantes.

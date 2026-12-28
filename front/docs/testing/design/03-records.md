# Diseño de pruebas: Catálogos, identidad y directorio

## Pruebas de Catálogos

El plan y registro general del backend siguen siendo propietarios de las pruebas
HTTP/Prisma. Estas pruebas Vue usan adaptadores Axios y API simulada en Chromium;
no ejecutan Express ni acceden a la base de datos de desarrollo.

| ID de diseño | Requisito / riesgo | Nivel y técnica | Condición que se cubrirá | Casos asociados |
| --- | --- | --- | --- | --- |
| `DP-VUE-CAT-001` | RF-VUE-005; administración de catálogos | Unitario y navegador; particiones de permiso/ruta y transiciones de sesión | Las seis rutas requieren catalogs:manage. Una cuenta exclusiva llega a Áreas. Sin permiso no consulta la API administrativa; catálogo desconocido es 404. Revocar acceso durante una escritura termina en login o acceso denegado. | [catalogEditorTest.ts](../../../tests/unit/modules/catalogs/catalogEditorTest.ts); [catalogs.spec.ts](../../../tests/e2e/catalogs.spec.ts) |
| `DP-VUE-CAT-002` | RF-VUE-005; administración de catálogos | Unitario y navegador; fronteras vacío/máximo/máximo+1 y decisiones por campo/estado | Alta de los seis catálogos con campos permitidos, símbolo sólo en unidades y estado inactivo. Abrir/mover foco no muestra errores. PUT conserva expectedVersion; 409 conserva captura y bloquea reenvío hasta nueva lectura. No se solapan envíos ni se confirman tras desmontar. | [CP-VUE-CAT-002-01](../cases/cp-vue-cat-002-01.md) |
| `DP-VUE-CAT-003` | RF-VUE-005; administración de catálogos | Navegador; error → reintento → página → búsqueda → ordenar → limpiar, escritorio/móvil | Búsqueda reinicia paginación; el rango de resultados y la cantidad de registros en la página actual se distinguen en escritorio y móvil. La API recibe start/length/search/orderBy/orderDir. Un fallo permite recuperar el listado. El modal es utilizable a 390/320 px. El menú agrupa los seis enlaces y conserva apertura por clic y cierre fuera. | [catalogEditorTest.ts](../../../tests/unit/modules/catalogs/catalogEditorTest.ts); [catalogs.spec.ts](../../../tests/e2e/catalogs.spec.ts) |
| `DP-VUE-CAT-004` | RF-VUE-005; administración de catálogos | Adaptador unitario; particiones de respuesta válida/HTML/incompleta/código inesperado | El frontend rechaza contratos incompletos, omite claves internas y no confirma códigos inesperados. Los recorridos de Almacén comprueban los marcos de tabla/modal compartidos. | [catalogServiceTest.ts](../../../tests/unit/modules/catalogs/catalogServiceTest.ts); [catalogs.spec.ts](../../../tests/e2e/catalogs.spec.ts) |
| `DP-VUE-CAT-005` | `RF-CAT-034`; unificación manual y permiso específico | Adaptador unitario y navegador; permiso, selección, revisión y confirmación | Al elegir el origen se muestran sugerencias y se habilita el selector de destino. La búsqueda envía tipo, presentación y unidad, y deshabilita opciones de medidas distintas. La revisión distingue ambos artículos y la confirmación envía los IDs, el motivo y la revisión recibida. | [CP-VUE-CAT-005-01](../cases/cp-vue-cat-005-01.md); [materialMergeServiceTest.ts](../../../tests/unit/modules/catalogs/materialMergeServiceTest.ts); [catalogs.spec.ts](../../../tests/e2e/catalogs.spec.ts) |
| `DP-VUE-CAT-006` | `RF-CAT-035`; impresión y edición de SKU | Navegador con resultados filtrados, vacíos y de varias páginas | Imprimir aplica los filtros y produce etiquetas por familia, con un SKU por consumible. Una consulta vacía muestra un aviso. La edición desde la ficha consulta por `articleId` y conserva la distinción entre SKU de artículo y de oferta. | [catalogs.spec.ts](../../../tests/e2e/catalogs.spec.ts) |

`catalogEditorTest.ts`, `catalogServiceTest.ts`, `inventoryNavigationTest.ts` y
`catalogs.spec.ts` son la especificación ejecutable. Las suites de Almacén siguen
cubriendo cabeceras agrupadas, modales, selección, filtros, versiones y recuperación
de merma; no se sustituye esa evidencia por la del formulario de Catálogos.

## Pruebas de Identidad y Directorio comercial

Los requisitos y operaciones siguen en `CU-IDA-01..09` y `CU-CAT-01..08`;
esta adaptación añade evidencia de interfaz, no reemplaza las pruebas de servidor.

| ID de diseño | Requisito / riesgo | Nivel y técnica | Condición que se cubrirá | Casos asociados |
| --- | --- | --- | --- | --- |
| `DP-VUE-IDA-001` | RF-VUE-005; persona/cuenta y responsabilidades | Unitario/navegador; captura vacía/válida, asignación única/duplicada y edición/remoción | Abrir no muestra errores; guardar requiere nombre y responsabilidades. Una segunda asignación de la misma área se rechaza; editar conserva las demás áreas y la versión original. Payload sin etiquetas ni datos de cuenta. Los listados filtran por nombre y, en personas, texto de responsabilidades visibles. | [CP-VUE-IDA-001-01](../cases/cp-vue-ida-001-01.md) |
| `DP-VUE-IDA-002` | RF-VUE-005; persona/cuenta y responsabilidades | Unitario/navegador; alta, edición, contraseña, cambio de vínculo y conflictos | Alta y edición ofrecen búsqueda por persona. Guardar envía el ID elegido, omite un vínculo sin cambios y envía `null` al quitarlo. Contraseña usa su propio PATCH. Conserva el control de versión y acceso. | [CP-VUE-IDA-002-01](../cases/cp-vue-ida-002-01.md), [records.spec.ts](../../../tests/e2e/records.spec.ts) |

`RF-CAT-033` verifica en [Chromium](../../../tests/e2e/records.spec.ts) que unificar
exige elegir origen y destino, revisar la vista previa y escribir el motivo. La
[integración](../../../../back/tests/integration/controllers/clientControllerDbTest.js)
comprueba los tres tipos de salida, el rechazo de una revisión anterior y la
reversión si falla la auditoría.

`RF-CAT-034` verifica en [Chromium](../../../tests/e2e/catalogs.spec.ts) que la
acción exige `materials:merge`, permite buscar los dos artículos manualmente y
requiere una vista previa y motivo. El [adaptador](../../../tests/unit/modules/catalogs/materialMergeServiceTest.ts)
comprueba el contrato de revisión; la [integración HTTP/Prisma](../../../../back/tests/integration/controllers/materialMergeControllerDbTest.js)
comprueba incompatibilidad técnica, colisión de ofertas, reasignación de una
referencia histórica, revisión obsoleta y rollback de auditoría.
| `DP-VUE-DIR-001` | RF-VUE-005; directorio | Unitario/navegador; recursos Clientes/Proveedores, fronteras máximas de nombre y estados activo/inactivo | Cada recurso envía sólo sus campos. Las consultas filtran por nombre y campos visibles, con estado limitado por permisos. Alta y edición usan sus permisos y métodos; conflicto conserva captura, recarga exige otra versión; red fallida requiere reintento y desmontar descarta confirmaciones tardías. | [directoryTest.ts](../../../tests/unit/modules/directory/directoryTest.ts); [records.spec.ts](../../../tests/e2e/records.spec.ts) |
| `DP-VUE-REC-001` | Unitario/navegador | Unitario; particiones por permiso y entrada exclusiva de módulo | Cada ruta/directorio se permite o rechaza por su permiso; las entradas de grupo y login resuelven al primer enlace autorizado. Sólo lectura oculta escritura/exportación; el menú usa rutas Vue. | [recordNavigationTest.ts](../../../tests/unit/modules/identity/recordNavigationTest.ts); [records.spec.ts](../../../tests/e2e/records.spec.ts) |
| `DP-VUE-REC-002` | Adaptador/navegador | Unitario; búsqueda y archivo válido/HTML, escritorio/móvil | Consultas usan paginación/orden y Personas incluye responsabilidades. Reporte por área descarga Excel; filtro de rol no admitido se bloquea antes de solicitar archivo. Formularios a 320 px conservan acciones visibles y no desbordan la página. | [recordNavigationTest.ts](../../../tests/unit/modules/identity/recordNavigationTest.ts); [records.spec.ts](../../../tests/e2e/records.spec.ts) |

La evidencia está en `identityTest.ts`, `recordNavigationTest.ts`, `directoryTest.ts` y
`records.spec.ts`, con fixtures y adaptador Axios. Almacén prueba `RemoteSelect`,
`useSelectedOption` y `useRemoteLookup`; `inventoryReportTest.ts`, Excel y filtros. La
autorización, persistencia y reportes reales requieren los [niveles
correspondientes](../01-test-plan.md#niveles-y-entornos).

`RF-CAT-030`: Materiales reutiliza Catálogos con columnas y captura de identidad, sin Activo. `catalogEditorTest.ts` y `catalogServiceTest.ts` cubren payload, respuesta y edición restringida; `catalogs.spec.ts` prueba consulta/alta/edición con una cuenta sólo de catálogos. La integración `catalogControllersDbTest.js` cubre ambos tipos, ausencia de oferta/stock, validación, identidad protegida y versión obsoleta. Para filtros de Artículos, comprueba intersección, conteos, segunda página y rechazo de valores inválidos. Chromium comprueba que **Buscar** aplica todos los filtros juntos y **Limpiar filtros** recupera el listado.

Artículos: particiones sin/con proveedor para habilitación y payload de edición. Almacén: selección del catálogo por ID, datos de stock, alta auxiliar y permisos separados de los demás catálogos.

`detailEntry.spec.ts` comprueba alineación con los encabezados, conservación de captura al cambiar el ancho y distinción de proveedores del mismo artículo en tabla y fichas. El nombre comercial es presentación; las solicitudes siguen usando los IDs del material y proveedor.

El alta contextual de Almacén cubre Material/Consumible antes de elegir proveedor, tipo fijado, cancelación sin pérdida de stock capturado y selección del registro creado. El alta del proveedor mantiene su propio permiso y modal.

La selección remota cubre escritura cada 300 ms, una sola consulta tras 500 ms de pausa, texto conservado al cambiar resultados y rechazo de respuestas tardías de una búsqueda sustituida.

Compras y salidas contrastan un nombre histórico distinto del catálogo: la tabla muestra el nombre vigente sin modificar el original. La captura de compra verifica que el aviso del proveedor desaparece al seleccionarlo.

Artículos pertenece a Almacén y conserva el permiso `material-catalogs:manage`.
La navegación cubre su ruta directa, la redirección del enlace anterior, el rechazo
para consulta operativa y la separación de Catálogos auxiliares. Las capturas del
manual abren listado y formulario sin guardar registros.

El alta de existencias contrasta los datos del artículo seleccionado con Base,
Altura, Presentación, Unidad de medida y Stock mínimo mostrados como referencia.
El recorrido conserva la validación y el payload de alta/edición y comprueba
que esos datos no se convierten en controles de captura.

El alta contextual de proveedor cubre la lista todavía cerrada: selecciona el
registro confirmado y realiza una sola lectura del catálogo, conservando el
resto de la captura. Las opciones anidadas de material y las planas de merma
comparten lectores de presentación en Almacén, Compras y Salidas.

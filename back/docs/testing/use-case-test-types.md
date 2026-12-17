# Cobertura automatizada relevante por caso de uso

## Importaciones de inventario

`RF-IMP-001/002/003` cubre un archivo por operación de Almacén, elegido mediante selector,
con estructura de consulta e IDs/versiones cuando corresponden.
`RF-ISS-009` añade reconocimiento histórico por lote sin movimientos, con evidencia
HTTP/Prisma en `historicalDeliveryControllerDbTest.js` y cliente/navegador en Vue.
`inventoryImportControllerDbTest.js` cubre permisos, stock inicial, mermas, datos
compartidos, versiones, recibos, rollback y limpieza. `inventoryWorkbookTest.js`
comprueba contenido y límites del libro. Los diseños/casos `DP-IMP-*` y `CP-INT-IMP-*`
están en el [registro selectivo](automated-test-case-index.md#importación-de-inventario).
La [interfaz Vue](../../../front/tests/e2e/inventoryImport.spec.ts) comprueba interacción
y móvil con API simulada; no sustituye la persistencia de esa integración.

## Alcance y criterio

Este documento resume únicamente las pruebas automatizadas que aportan evidencia
funcional a un `CU-*`. No repite el catálogo completo. Las unitarias de frontend se
conservan cuando protegen decisiones, estados, payloads o fronteras de datos con riesgo
funcional; se retiran comprobaciones de configuración y presentación sin aporte adicional
según la [revisión de la suite](suite-review.md). Una prueba con DOM o plugins simulados
no demuestra un recorrido real de navegador.

Una prueba aparece aquí cuando comprueba al menos uno de estos resultados observables:
regla o autorización del servidor, contrato de controller/ruta, respuesta HTTP,
persistencia Prisma, transición de estado, movimiento, rollback o contenido funcional
de un reporte. Compartir módulo o probar sólo el request del navegador no demuestra el
caso de uso completo.

Se adopta selectivamente ISO/IEC/IEEE 29119: la parte 3 orienta la separación entre
diseño y resultado, y la parte 4 aporta técnicas como equivalencias, fronteras, tablas de
decisión y transiciones. Nexus no declara conformidad.

## Cómo leer el resumen

- **Unitaria existente:** el archivo contiene casos ejecutables dentro de `SU-UNIT-001`;
  demuestra sólo la regla o contrato aislado descrito. Su aprobación corresponde al
  registro `EP-*` de cada ejecución, no a esta matriz.
- **Integración existente:** el archivo contiene casos ejecutables con
  `DATABASE_TEST_URL`. Su aprobación también depende del registro `EP-*` de la entrega.
- **Brecha:** no existe prueba automatizada funcionalmente relevante para ese nivel.
- Varios `CU-*` se agrupan sólo cuando comparten evidencia, datos y resultado esperado.

En esta matriz, una unitaria demuestra una regla aislada y una integración demuestra el
flujo HTTP hasta Prisma con base real. Ninguna de las dos se presenta como prueba de
navegador o aceptación.

Cada fila es trazabilidad resumida, no una especificación ni un registro de ejecución.
La preparación y las aserciones permanecen en el archivo ejecutable enlazado. Los casos
de riesgo que necesitan identificador y ficha documental se encuentran en el
[registro selectivo](automated-test-case-index.md). Una ejecución sólo se declara
aprobada cuando su evidencia registra revisión, ambiente, fecha, resultado real y estado
conforme a la tabla `EP-*` del [plan](test-plan.md).

## Cobertura vigente

La [vista de cobertura Vue](../../../front/docs/testing/04-use-case-coverage.md)
conserva la aplicación de requisitos/casos, fichas del cliente y brechas específicas
de la migración. Complementa esta evidencia del backend; las respuestas simuladas
del navegador no cierran las brechas de autorización o persistencia indicadas aquí.

Para la interfaz Vue de `CU-ALM-01..06` y `CU-ALM-09..14`, la evidencia adicional
está en [DP-VUE-WH-001–010](../../../front/docs/testing/design/02-inventory.md#pruebas-de-almacén):
`inventoryFormTest.ts`, `inventoryNavigationTest.ts`, `apiClientTest.ts` y
`warehouse.spec.ts`. Cubre permisos visuales, altas, edición, identificador de baja,
versiones de captura, filtros/paginación, descarga y recuperación de merma tras
recarga. Chromium usa respuestas HTTP simuladas: no sustituye la evidencia
persistente ni resuelve las brechas HTTP/Prisma indicadas en la tabla.
El flujo de duplicado Vue ofrece abrir Agregar stock tras confirmar el aviso, con
cantidad/observaciones transferidas y sin escritura automática; `DP-VUE-WH-011`.
El recorrido separado `front/tests/system/application.spec.ts` añade evidencia
contra los routers reales, JWT, PostgreSQL y XLSX; su alcance es representativo,
no una demostración de todos los CU.

| Casos de uso | Evidencia automatizada relevante | Tipo, datos y resultado esperado | Estado de cobertura |
| --- | --- | --- | --- |
| `CU-AUT-01` | `authControllerDbTest.js`; pruebas Vue de login/sesión y `front/tests/system/application.spec.ts`. | HTTP/Prisma de captura inválida/rechazada/válida; sistema con login, refresh real y cookies HttpOnly; navegador simulado añade caída/recuperación. | **Evidencia por niveles.** Nexus no repite todas las fronteras ni acredita todos los escenarios de refresh. |
| `CU-AUT-02` | `cookiesUtilsTest.js`, `sessionRecovery.spec.ts` y `front/tests/system/application.spec.ts`; `CP-VUE-SESSION-004-01`, `CP-VUE-SYS-001-01`. | Helper, navegador simulado y recorrido real: POST de cierre, cookies eliminadas, `/me`/refresh 401 y rechazo posterior de URL protegida. | **Evidencia unitaria, navegador y sistema.** No implica revocar tokens copiados fuera del navegador. |
| `CU-ALM-01` | `materialControllerTest.js`. `operationalAccessDbTest.js` (`CP-INT-AUT-001`): autorización real de áreas operativas. | Unitaria de permisos e interacción; queries y retorno simulado; oculta costos sin permiso y conserva respuesta autorizada. | **Unitaria existente.** |
| `CU-ALM-02` | `materialValidationTest.js`, `inventoryFormTest.ts`, `materialControllerDbTest.js`. | Unitarias e integración de piezas sin medidas, pareja opcional completa, conversión y alta contextual desde compra. | **Evidencia parcial existente**; no demuestra todo el CRUD de materiales. |
| `CU-ALM-03` | `wasteWeightDbTest.js`, `materialDTOTest.js`. | Edición de costo conserva pesos históricos; DTO descarta referencias del material. | **Evidencia parcial existente**; no acredita toda la edición de materiales. |
| `CU-ALM-04` | `supplierMaterialServiceTest.js`, `goodsReceiptContextDbTest.js`. | Elegibilidad por proveedor. Una compra impide la baja con saldo cero. Otra oferta del mismo artículo se retira si no tiene historial propio. | **Unitaria e integración**. |
| `CU-ALM-05` | `stockHelpersTest.js`, `supplierMaterialStockServiceTest.js`, `warehouseConcurrencyControllerDbTest.js`. | Cero, insuficiencia y ajuste por servicio coincidente con una entrada, con saldos e historial. | **Evidencia parcial existente**; falta integración del endpoint de ajuste de material y sus controles. |
| `CU-ALM-06` | `inventoryReportControllerDbTest.js`, `reportExcelUtilsTest.js`. | Exportación XLSX real con más de 5000 filas, tipos, alcances, orden, vacío y stock conservado. | **Integración existente**, sin atribuirle privacidad de costos no comprobada. |
| `CU-ALM-07..08` | `movementContextDbTest.js`. | Routers reales con cookie/JWT, filtros, paginación, separación de tipos y XLSX personalizado/mensual. | **Integración existente**, incluidos 401/403 para los accesos probados. |
| `CU-ALM-09` | `wasteControllerTest.js`. `operationalAccessDbTest.js` (`CP-INT-AUT-001`): autorización real de áreas operativas. | Unitaria de consulta con filtros, búsqueda, proveedor, orden, paginación y servicio simulado. | **Unitaria existente.** |
| `CU-ALM-10` | `wasteControllerFlowTest.js`, `wasteRegistrationBoundaryTest.js`, `inventoryFormTest.ts`, `wasteWeightDbTest.js`, `materialControllerDbTest.js`. | Límites, duplicado, origen MATERIAL en m², referencia de rollo completo y neto/largo recalculados; rechazo sin efectos y payload sin derivados de muestra; entrada EME inicial, cantidad cero sin documentos ni folio y rollback de entrada/movimiento/contador (`CP-INT-MER-004`). | **Unitarias e integración existentes**; el recorrido de formulario Vue se verifica en las pruebas de navegador del frontend. |
| `CU-ALM-11` | `wasteControllerFlowTest.js`, `wasteWeightDbTest.js`. | Edición de campos permitidos, rechazo de pesos inmutables y conservación de muestras históricas. | **Unitarias e integración existentes**, limitadas a las reglas descritas. |
| `CU-ALM-12` | `wasteWeightDbTest.js`, `wasteControllerFlowTest.js`, `warehouseConcurrencyControllerDbTest.js`. | Ajuste AME independiente de EME, por controller HTTP y coincidente con entrada, diferencias sobre saldo vigente y movimientos reales; la variante de material usa servicio directo. | **Evidencia parcial existente**; el harness de concurrencia no monta validadores ni permisos de la ruta de producción. |
| `CU-ALM-13` | `wasteControllerTest.js`, `inventoryFormTest.ts`, `wasteStockAdditionModalTest.js`, `wasteWeightDbTest.js`. | Agregar stock conserva pesos, suma cantidad y genera entrada EME; confirmar duplicado sólo abre modal, permite revisar captura y evita escritura directa. | **Unitarias e integración existentes**; falta recorrido completo de navegador. |
| `CU-ALM-14` | `reportControllerTest.js`, `reportServiceTest.js`, `wasteWeightDbTest.js`. | Agrupación y cálculo; integración descarga Excel, comprueba peso neto total, fórmula SUM y peso desconocido sin modificar inventario. | **Unitarias e integración del archivo existentes**, sin afirmar todos sus filtros. |
| `CU-ALM-15` | `movementQueryServiceTest.js`. | Unitaria de consulta por identidad de merma con Prisma simulado. | **Unitaria existente**; falta integración. |
| `CU-ALM-16` | Sin prueba funcional directa del reporte. | Fixtures de movimientos, periodo, filtros, columnas/fórmulas y vacío. | **Brecha.** |
| `CU-ALM-17` | `consumableControllerTest.js`, `consumableApiRouteTest.js`, `consumableServiceTest.js`. `operationalAccessDbTest.js` (`CP-INT-AUT-001`): autorización real de áreas operativas. `confirmedConsumablesDbTest.js` (`CP-INT-CONS-001`): reclasificación de seis IDs revisados y dos adicionales confirmados. | Consulta con proveedor y permiso de costos simulados; comprueba respuesta `200`, autorización de lectura y filtro fijo `CONSUMABLE`. La migración comprueba identidad, exclusiones, repetición y atomicidad ante colisión. | **Unitarias y migración existentes**; faltan paginación, vacío e integración HTTP/Prisma que demuestre la exclusión de materiales. |
| `CU-ALM-18` | `consumableControllerTest.js`, `consumableApiRouteTest.js`, `consumableServiceTest.js` del servidor y `materialControllerDbTest.js`. | Permiso/contexto fijo; integración de altas directa y desde compra; kg y metros lineales exigen 1 × 1 y su presentación, conservan cantidad y rechazan medidas inválidas sin crear registros. | **Unitarias e integración parcial existentes**; completar otras fronteras y atomicidad del alta de consumibles. |
| `CU-ALM-19` | `consumableControllerTest.js`, `consumableApiRouteTest.js`, `consumableServiceTest.js`. | Edición con id, nombre y proveedor simulados; comprueba validación, permiso y contexto fijo `CONSUMABLE`. | **Unitarias existentes**; falta integración de campos permitidos, conflicto y conservación de stock. |
| `CU-ALM-20` | `consumableControllerTest.js`, `consumableApiRouteTest.js`, `consumableServiceTest.js`. | Retiro con id de oferta simulado; comprueba permiso y delegación limitada a `CONSUMABLE`. | **Unitarias existentes**; la política de historial se cubre en la integración de CU-ALM-04. |
| `CU-ALM-21` | `consumableControllerTest.js`, `consumableApiRouteTest.js`, `consumableServiceTest.js`. | Ajuste con identidad, proveedor, actor y nueva existencia simulados; comprueba permiso específico y delegación con `CONSUMABLE`. | **Unitarias existentes**; falta integración de saldo, ajuste, movimiento y rollback. |
| `CU-ALM-22` | Sin prueba funcional directa del filtro de consumibles. | Filtros visibles, tres alcances, ofertas de ambos tipos, conjunto vacío y contenido del archivo limitado a `CONSUMABLE`. | **Brecha**; las pruebas generales de `reportControllerTest.js` y `reportServiceTest.js` no comprueban este caso ni sustituyen la integración del archivo. |
| `CU-ALM-23` | Integración HTTP/Prisma: contexto, conteos, paginación, filtros cruzados y permisos. | Historial de consumibles separado, con proveedor y selector propios. | `movementContextDbTest.js`. |
| `CU-ALM-24` | Integración con Excel real personalizado y mensual, contenido y permisos. | Descargar desde la consulta y revisar hoja, folios y saldos. | `movementContextDbTest.js`. |
| `CU-ALM-25..27` | `catalogControllersDbTest.js` (`CP-INT-CAT-MAT-001`) y `materialControllerDbTest.js`. | HTTP/Prisma verifica búsqueda y paginación de identidades sin duplicar por proveedor, alta sin oferta/stock, edición completa sin vínculos y bloqueo de tipo/medidas cuando ya existe una oferta. | **Integración existente**; la cobertura de interfaz Vue está en la [matriz frontend](../../../front/docs/testing/04-use-case-coverage.md). |
| `CU-CAT-27` | `materialMergeControllerDbTest.js` (`CP-INT-CAT-MAT-003`), `catalogApiRouteTest.js`, `permissionsTest.js`; Vue: `catalogs.spec.ts` y `materialMergeServiceTest.ts` (`DP-VUE-CAT-005`). | El servidor comprueba permiso separado, tipo/presentación/unidad/medidas compatibles, oferta consolidada, referencias y nombre histórico, revisión obsoleta y rollback de auditoría; Vue comprueba selección manual y confirmación con motivo. | **Unitarias, navegador e integración HTTP/Prisma existentes.** |
| `CU-CAT-01..03` | `supplierControllerDbTest.js`. | Integración de alta, consulta y actualización con fixtures y limpieza en base aislada. | **Integración existente.** |
| `CU-CAT-04` | `records.spec.ts` y `front/tests/system/application.spec.ts`. | Descarga/reintento de interfaz y XLSX real con búsqueda: incluye fixture de proveedor y excluye otra. | **Navegador y sistema representativos.** Faltan otras combinaciones/roles y volúmenes. |
| `CU-CAT-05..07` | `clientControllerDbTest.js`. | Integración de alta, listado, actualización y error específico con fixtures y limpieza. | **Integración existente.** |
| `CU-CAT-08` | `records.spec.ts` y `front/tests/system/application.spec.ts`. | Descarga/reintento de interfaz y XLSX real con búsqueda: incluye cliente persistido desde Vue y excluye otro. | **Navegador y sistema representativos.** No afirma todas las columnas/roles o escalas. |
| `CU-CAT-09..26` | `catalogServiceTest.js`, `catalogControllersDbTest.js` (`CP-INT-PAG-001`, `CP-INT-VAL-006`); Vue: [DP-VUE-CAT-001–004](../../../front/docs/testing/design/03-records.md#pruebas-de-catálogos). | Unitaria e integración CRUD/validación con catálogo permitido, normalización de nombres de presentación/unidad a mayúsculas, campos ajenos, marcado/control/tipos inválidos sin efectos, paginación acotada y lectura Prisma. | **Unitaria e integración existentes.** |
| `CU-IDA-01` | Sin prueba funcional directa. | Actor autorizado/no autorizado, filtros, paginación y conjunto vacío. | **Brecha.** |
| `CU-IDA-02..03` | `personApiRouteTest.js`. | Unitaria de orden validación–autorización–handler para escrituras. | **Unitaria existente**, limitada al contrato de ruta; falta persistencia. |
| `CU-IDA-04..08` | Vue: [DP-VUE-IDA-002 y REC](../../../front/docs/testing/design/03-records.md#pruebas-de-identidad-y-directorio-comercial). Sin prueba de servidor o integración directa para ese grupo. | Reporte de personas y escrituras de usuarios requieren permisos, payloads, relaciones, credenciales, filtros y persistencia según el caso. | **Brecha**; los requests simulados de frontend no prueban el flujo completo. |
| `CU-IDA-09` | `records.spec.ts` y `front/tests/system/application.spec.ts`. | Descarga/reintento y reporte XLSX real de usuarios por búsqueda, con inclusión/exclusión de fixtures. | **Navegador y sistema representativos.** No cierra brechas de las escrituras de usuarios ni todos los alcances del reporte. |
| `CU-SAL-01..05` | `goodsIssueContextServicesTest.js`, `goodsIssueContextRoutesTest.js`, `goodsIssueControllerDbTest.js`, `warehouseConcurrencyControllerDbTest.js`. `operationalAccessDbTest.js` (`CP-INT-AUT-001/002`: consulta, alta y edición por área; rechazo cruzado sin cambios): autorización real de áreas operativas. | Contexto fijo, rutas y validadores; alta/edición/surtido, rechazo cruzado, costo ausente/cero y manipulado, surtido coincidente, stock insuficiente y rollback con saldos/movimientos. Los cortes, grupos, sobrantes y el rechazo concurrente se verifican con `CP-INT-ISS-ROLL-001`. `apiWriteValidationDbTest.js` añade `CP-INT-VAL-007`: proyecto con NUL rechazado sin escritura. | **Unitarias e integración existentes**; completar otras fronteras de cantidades según el cambio. |
| `CU-SAL-06` | `goodsIssueControllerTest.js`, `goodsIssueControllerDbTest.js`. | Delegación unitaria e integración de devolución parcial y total con saldo, acumulados, historial y condición independiente del cumplimiento. Incluye rechazo de cantidad excesiva, orígenes de costo y devolución completa de tira (`CP-INT-ISS-ROLL-001`). | **Unitarias e integración existentes**. La matriz localiza evidencia representativa. |
| `CU-SAL-07` | `reportControllerTest.js`, `reportServiceTest.js`, `reportExcelUtilsTest.js`. | Permiso de costos, cálculo por partida y archivo XLSX real con fórmulas por hoja mensual. | **Controlador y archivo comprobados por separado**. Falta una descarga desde la ruta con PostgreSQL aislado. |
| `CU-SAL-08..12` | `wasteIssueControllerTest.js`, `wasteIssueControllerDbTest.js`. `operationalAccessDbTest.js` (`CP-INT-AUT-001/002`: consulta, alta y edición por área; rechazo cruzado sin cambios): autorización real de áreas operativas. | Unitarias de consulta/DTO/edición/surtido e integración de documento, stock, movimiento, costo ausente/cero y manipulado, parcial y rollback con fixtures reales. `apiWriteValidationDbTest.js` añade `CP-INT-VAL-007`: proyecto con NUL rechazado sin escritura. | **Unitarias e integración existentes.** |
| `CU-SAL-13` | `wasteIssueControllerTest.js`, `wasteIssueControllerDbTest.js`, `warehouseConcurrencyControllerDbTest.js`. | DTO/actor; devolución parcial y total con saldo/estado, prohibición de resurtir una salida cancelada y devoluciones coincidentes sin sobrepasar disponible. | **Unitarias e integración existentes**; conservar estos escenarios al dividir el caso extenso. |
| `CU-SAL-14` | `reportControllerTest.js`, `reportServiceTest.js`, `reportExcelUtilsTest.js`. | Permiso de costos y costo guardado en la partida de merma. El escritor compartido comprueba el XLSX. | **Controlador y archivo comprobados por separado**. Falta una descarga desde la ruta con PostgreSQL aislado. |
| `CU-SAL-15..20` | `goodsIssueContextServicesTest.js`, `goodsIssueContextRoutesTest.js`, `goodsIssueControllerDbTest.js`. `operationalAccessDbTest.js` (`CP-INT-AUT-001/002`: consulta, alta y edición por área; rechazo cruzado sin cambios): autorización real de áreas operativas. | Tipo fijo, rutas, permisos y validadores; integración de alta, consultas, edición, surtimiento y devolución parcial, con saldos y movimientos, además del rechazo por costo ausente/cero y manipulado y de operaciones cruzadas. `apiWriteValidationDbTest.js` añade `CP-INT-VAL-007`: proyecto con NUL rechazado sin escritura. | **Unitarias e integración existentes**; faltan fronteras de cantidad y existencia, devolución total y rollback de fallos operativos. |
| `CU-SAL-21` | `goodsIssueContextServicesTest.js`, `goodsIssueControllerDbTest.js`, `reportControllerTest.js`, `reportExcelUtilsTest.js`. | Contexto de consumibles, permiso de costos y fórmulas del escritor XLSX compartido. | **Contexto, controlador y archivo comprobados por separado**. Falta una descarga desde la ruta con PostgreSQL aislado. |
| `CU-ENT-01..02`, `CU-ENT-07..08` | `goodsReceiptContextServicesTest.js`, `goodsReceiptContextDbTest.js`. | Consulta de compras homogéneas; alta concurrente CMA/CCO con tipo fijo, stock y movimientos; fallo revierte contador/compra/stock. Se verifica el mayor costo de la oferta en ambos contextos y la creación de vínculos faltantes (`CP-INT-REC-CAT-001`). | **Unitarias e integración existentes**, limitadas a esos escenarios. |
| `CU-ENT-03..04`, `CU-ENT-09..10` | `goodsReceiptControllerTest.js`, `goodsReceiptContextDbTest.js`, `warehouseConcurrencyControllerDbTest.js`. | Cabecera homogénea y rechazo cruzado; correcciones concurrentes y fallo de historial revierten stock/costos en compra material. El modo de costo total se verifica en corrección y consulta en ambos contextos. `CP-INT-COM-002` comprueba en ambos contextos que corregir sólo el costo conserva existencias y no crea movimientos. | **Evidencia existente**; no atribuir corrección completa de consumibles a fixtures de material. |
| `CU-ENT-05`, `CU-ENT-11` | `goodsReceiptContextDbTest.js`, `warehouseConcurrencyControllerDbTest.js`, `goodsReceiptCancellationTotalsDbTest.js`; `DP-REC-001`. | Contexto cruzado rechazado sin cambios; cancelación duplicada modifica stock una vez. Cancelar sucesivamente partidas conserva los totales previos a la última, sin reincorporar las canceladas; recuperación histórica atómica e idempotente. | **Integración existente**. También se verifica la cancelación de detalles con costo total en compras de ambos contextos. |
| `CU-ENT-06`, `CU-ENT-12` | `reportControllerTest.js` y `goodsReceiptContextServicesTest.js`. | Unitaria de delimitación, fórmulas, importes y resúmenes con escritor simulado. | **Unitaria existente**; falta integración del archivo. |

## Escrituras concurrentes de almacén

`warehouseConcurrencyControllerDbTest.js` complementa las pruebas CRUD de salidas,
devoluciones, ajustes y compras. Retiene una fila en PostgreSQL mientras las peticiones
coinciden y verifica tanto HTTP como existencias, cantidades convertidas, estados,
totales, historial y ausencia de efectos parciales. Incluye surtidos y devoluciones
duplicadas, edición durante surtido, detalles distintos de un mismo documento,
cancelaciones concurrentes y rollback de una corrección cuyo registro histórico falla.
Los casos de movimiento y ajuste de materiales ejercitan directamente sus servicios
transaccionales; no se presentan como cobertura HTTP de esos endpoints.

## Regla de mantenimiento

`DP-VAL-003` cubre la captura de detalles de salidas de material, consumible y merma:
booleanos/textos válidos conservan `false`; tipos incorrectos se rechazan con códigos
por campo antes del controller. La integración comprueba que no cambian documentos,
saldos ni movimientos ante esos rechazos.

La recuperación compartida de lecturas se verifica en Vue con
`listInteractionTest.ts`, `catalogListTest.ts` y `apiClientTest.ts`: cancelación,
respuestas tardías y presentación del error. Esta evidencia transversal no sustituye
los filtros, permisos o consultas de cada caso ni un recorrido real de navegador.
`DP-VAL-002` añade el contrato de acceso (`CU-AUT-01`) con router y servicio reales:
captura inválida, rechazo genérico de credenciales y acceso válido. La renovación
coordinada se cubre de forma unitaria; los dobles no acreditan cookies en un navegador.

La decisión de conservar, consolidar o retirar depende de la condición y del oráculo,
no de que el archivo pertenezca a frontend o backend. Se conservan cálculo, asignación
de resultados, serialización, permisos y estados críticos. Se retiran aserciones sobre
CSS, orden incidental o delegaciones sin decisiones según la
[revisión de la suite](suite-review.md). Las matrices completas de formatos viven en
unitarias; integración comprueba representantes y efectos persistidos. El registro
selectivo documenta las reglas críticas; los resultados de corridas permanecen en CI o
en la revisión del cambio. La revisión por archivo abarca el inventario activo completo;
esa clasificación no acredita aceptación ni cobertura funcional total de Nexus.

La cobertura del peso unitario de merma se distribuye entre estas pruebas:

| Pruebas | Comportamiento verificado |
| --- | --- |
| `wasteValidatorsTest.js`, `wasteRegistrationBoundaryTest.js` | Formato, precisión y rango; errores de campo antes de invocar el servicio. |
| `inventoryFormTest.ts` | Captura del peso del rollo completo y del sobrante, cálculo automático, limpieza y consulta posterior. |
| `wasteWeightDbTest.js` | Captura de cono y total, neto calculado, consulta, identidad por medidas y pesos, rollo completo capturado desde merma, largo del material y cono compartido, conservación histórica, cálculo automático en base o altura, edición protegida, stock independiente y Excel con peso neto. |
| `reportServiceTest.js` | Agrupación, peso total y datos desconocidos. |
| `wasteWeightCapDbTest.js`, `wasteWeightScaleDbTest.js`, `wasteRollCaptureDbTest.js` | Restricciones en PostgreSQL, conservación de valores compatibles y rollback de las migraciones ante valores incompatibles. |

`wasteWeightCalculationsTest.js` verifica la orientación del ancho menor y la proporcionalidad por largo nominal y pesos netos del rollo completo y merma. `wasteRollCaptureDbTest.js` también verifica la migración de referencias, conservación de filas, identidad con pesos y protección de duplicados históricos sin pesos y migración consolidada que conserva netos históricos y agrega sólo campos finales.

`materialValidationTest.js` verifica la pareja opcional de medidas, consumibles sin
medidas y rechazo de referencias históricas. `wasteRegistrationBoundaryTest.js` cubre
peso del rollo completo, campos calculados, precisión y códigos de `errorMap` antes de ejecutar el servicio.
`wasteSampleReferenceDbTest.js` prueba conservación histórica y el CHECK de muestra completa.

Las pruebas de UI de merma comprueban selección del formulario Vue,
recálculo al modificar pesos y limpieza de resultados obsoletos. Las plantillas
de otras presentaciones omiten las referencias de peso sin consultarlas.

La recuperación de una merma existente comprueba confirmación y apertura del modal
de Agregar stock con cantidad y observaciones precargadas, sin registrar entradas
desde el Swal. También cubre cancelación, cantidad inicial cero y separación de
permisos y modos. `wasteStockAdditionModalTest.js` comprueba la precarga, la cantidad
vacía cuando se recibe cero y el saldo resultante al editar.
`remoteOptionsTest.ts` cubre selección, cálculo con el peso del rollo completo capturado y largo del material y
limpieza programática sin reconstruir la selección desde el DOM.

`inventoryFormTest.ts` comprueba medidas según unidad y presentación: KILOGRAMOS
y METRO LINEAL usan `1 × 1`, mientras las dimensiones no aplicables no se capturan.
El formulario de existencia muestra esas medidas como referencia de sólo lectura.
`materialControllerDbTest.js` verifica altas directas y desde compra, conversión,
consumibles KILOGRAMOS/METRO LINEAL con `1 × 1` y origen de merma limitado a materiales en m². El rechazo
de identificadores forzados demuestra que el selector del cliente no sustituye el control
al guardar. `wasteWeightDbTest.js` verifica el cono compartido, el guardado del total de muestra, la ausencia de valores derivados nuevos y la conservación de históricos.

`wasteFullRollReferenceDbTest.js` prueba que la migración conserva referencias anteriores
y exige que el neto del rollo completo corresponda al total menos el mismo cono.

`wasteSampleHistoryDbTest.js` prueba la transición desde el CHECK anterior: admite
altas sin persistir largo ni neto de muestra y conserva valores históricos y sus
restricciones. Las migraciones aplicadas no se alteran.

Las entradas de merma `CU-ALM-10/13`, altas `CU-ALM-02/18` y consultas operativas
incorporan `CP-INT-CON-001/002/003` del registro selectivo para idempotencia, versiones,
alta concurrente y paginación SQL. El bloqueo de submit y la recuperación se verifican
como estados/payloads unitarios; queda pendiente el recorrido de navegador real.

En `CU-AUT-01`, `authValidationTest.js` compara presencia/tipo y fronteras de login entre frontend/backend; la integración de acceso utiliza una clave histórica con espacios, comprueba que el valor recortado se rechaza y conserva la cuenta. Los tests de application de entradas/salidas demuestran rutas y datos sin importar páginas; la autorización real permanece cubierta en integración.


`DP-VAL-004` añade fronteras y particiones de captura para personas, clientes,
inventario, catálogos y documentos. `CP-INT-VAL-004` prueba con routers reales los
rechazos de tipos, precisión y fecha, junto con la ausencia de escrituras. Para
`CU-IDA-02..03`, la prueba de tabla verifica carga/retiro/reinicio con dobles; para
edición de compras, `purchaseTest.ts` verifica la lista incremental omitida o
presente. No cierra las brechas de persistencia exitosa de personas ni el recorrido
real de navegador, y no acredita validación de estado de roles/áreas en el servicio.


`DP-VAL-005` cubre precisión y signo sin confundir capas: unitarias comparan captura
front/back y el body tipado, mientras `CP-INT-VAL-005` verifica la escritura real de
material y los rechazos de inventario. Se conserva la cobertura existente de cantidad
inicial de merma cero sin entrada y de adición/devolución positiva. Los DTOs y
controllers reciben los tipos que entregan los validators; sus pruebas no simulan
una conversión adicional. No se modifica el esquema para redondear históricos.

La adaptación Vue de Personas y del directorio comercial se comprueba adicionalmente
en [DP-VUE-IDA-001 y DP-VUE-DIR-001](../../../front/docs/testing/design/03-records.md#pruebas-de-identidad-y-directorio-comercial):
responsabilidades, validación de captura, permisos de interfaz, alta/edición y versiones.
Las integraciones existentes de Clientes/Proveedores siguen siendo la evidencia de
persistencia. Las pruebas Vue no cierran las brechas de servidor de Personas/Usuarios
ni las de contenido de reportes; el filtro de rol del reporte de Personas no está
implementado en esa API y Vue impide solicitarlo como si lo estuviera.


La migración de Movimientos a Vue añade evidencia para `CU-ALM-07..08`,
`CU-ALM-15..16` y `CU-ALM-23..24` en
[`front/tests/unit/modules/movements`](../../../front/tests/unit/modules/movements/)
y [`movements.spec.ts`](../../../front/tests/e2e/movements.spec.ts): contrato por
recurso, identidades de selectores, filtros, permisos de navegación, diez columnas
y descarga en tres modalidades con API simulada. El
[diseño DP-VUE-MOV-001..004](../../../front/docs/testing/design/04-movements.md#movimientos-diseño-de-comprobación) delimita su alcance.
Esta evidencia del cliente no cierra las brechas de integración ni de contenido
real del reporte de merma indicadas arriba.

### Compras desde Vue

Para `CU-ENT-01..12`, la migración conserva las integraciones de compras y añade
`front/tests/unit/modules/purchases/purchaseTest.ts` y
`front/tests/e2e/purchases.spec.ts` (diseños `DP-VUE-COM-001/002` en la guía de
herramientas Vue). Cubren consulta, captura, edición incremental, corrección,
cancelación confirmada y exportación en navegador con respuestas simuladas.
La consulta HTTP por id de ambas variantes conserva observaciones después
de editar, verificada con Prisma en `goodsReceiptContextDbTest.js`; el listado
conserva esas observaciones, incluidas las nulas, y omite sólo los detalles. El navegador simulado no sustituye esa
integración ni demuestra autorización o stock persistido.

### Cantidades PIEZA

`CP-INT-QTY-001` amplía las integraciones de inventario, compras y salidas:
rechaza fracciones con la presentación persistida, comprueba ausencia de efectos
parciales y admite enteros con costos decimales. El diseño y los datos están en
[el registro selectivo](automated-test-case-index.md#cantidades-enteras-por-presentación).

### Seguridad de sesión

`cookiesUtilsTest.js` mantiene la cobertura de emisión y borrado de cookies en
producción y desarrollo. La cobertura de Socket.IO (`CP-UNIT-RUN-002`) se retiró
con el transporte; si se implementan notificaciones, deberá restablecerse con sus
requisitos de autenticación, permisos y consumidores definidos.

`CP-INT-QTY-002` cubre compras y salidas de KILOGRAMOS/METRO LINEAL: medidas `1 × 1`, compra fraccionaria con costo total y surtidos parciales que actualizan stock y conversión por la cantidad efectiva.

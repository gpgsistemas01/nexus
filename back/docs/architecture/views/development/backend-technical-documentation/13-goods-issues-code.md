# 13. Salidas: materiales y consumibles: estructura de código

**Identificador:** `DIA-BE-MOD-ISS-001`.
**Alcance:** grupos de implementación del módulo y sus dependencias directas.
**Fuente:** imports de los archivos de la tabla.

```mermaid
flowchart TB
    R["routes/api<br/>consumableGoodsIssueApiRoute.js<br/>consumableGoodsIssueReportApiRoute.js<br/>y colaboradores"]
    C["Controllers de salida<br/>material / consumable<br/>y reportes"]
    H["Handlers compartidos<br/>goodsIssueHandlers.js"]
    A["Adaptadores por tipo<br/>material / consumable"]
    S["services<br/>goodsIssueService.js<br/>goodsIssueDetailService.js<br/>goodsIssueRollCutService.js<br/>detailReturns/"]
    D["DTO<br/>goodsIssueDTO.js<br/>issueDTO.js"]
    X["Colaboradores de dominio<br/>referenceNumberService.js<br/>movementService.js<br/>y colaboradores"]
    P["baseRepository.js<br/>getDb(tx)"]
    A --> S
    C --> A
    C --> H
    H --> D
    R --> C
    S --> P
    S --> X
    X --> P
```

| Grupo del mapa | Archivos que lo componen |
| --- | --- |
| routes/api · consumableGoodsIssueApiRoute.js · consumableGoodsIssueReportApiRoute.js · y colaboradores | `src/routes/api/warehouse/goodsIssues/`<br/>`consumables/`<br/>`consumableGoodsIssueApiRoute.js`<br/>`src/routes/api/warehouse/goodsIssues/`<br/>`consumables/`<br/>`consumableGoodsIssueReportApiRoute.js`<br/>`src/routes/api/warehouse/goodsIssues/`<br/>`materials/materialGoodsIssueApiRoute.js`<br/>`src/routes/api/warehouse/goodsIssues/`<br/>`materials/`<br/>`materialGoodsIssueReportApiRoute.js` |
| controllers/api · consumableGoodsIssueController.js · consumableGoodsIssueReportController.js · y colaboradores | `src/controllers/api/warehouse/goodsIssues/`<br/>`consumables/`<br/>`consumableGoodsIssueController.js`<br/>`src/controllers/api/warehouse/goodsIssues/`<br/>`consumables/`<br/>`consumableGoodsIssueReportController.js`<br/>`src/controllers/api/warehouse/goodsIssues/`<br/>`materials/materialGoodsIssueController.js`<br/>`src/controllers/api/warehouse/goodsIssues/`<br/>`materials/`<br/>`materialGoodsIssueReportController.js` |
| Handlers compartidos · goodsIssueHandlers.js | `src/controllers/api/warehouse/goodsIssues/`<br/>`shared/goodsIssueHandlers.js` |
| Adaptadores por tipo · material / consumable | `src/services/warehouse/goodsIssues/`<br/>`consumables/consumableGoodsIssueService.js`<br/>`src/services/warehouse/goodsIssues/`<br/>`materials/materialGoodsIssueService.js` |
| services · goodsIssueReturnService.js · goodsIssueDetailSelect.js · y colaboradores | `src/services/warehouse/goodsIssues/`<br/>`detailReturns/goodsIssueReturnService.js`<br/>`src/services/warehouse/goodsIssues/`<br/>`goodsIssueDetailSelect.js`<br/>`src/services/warehouse/goodsIssues/`<br/>`goodsIssueDetailService.js`<br/>`src/services/warehouse/goodsIssues/`<br/>`goodsIssueFulfillmentRules.js`<br/>`src/services/warehouse/goodsIssues/`<br/>`goodsIssueHelpers.js`<br/>`src/services/warehouse/goodsIssues/`<br/>`goodsIssueRollCutService.js`<br/>`src/services/warehouse/goodsIssues/`<br/>`goodsIssueService.js` |
| DTO · goodsIssueDTO.js · issueDTO.js | `src/dtos/goodsIssueDTO.js`, `src/dtos/issueDTO.js` |
| Colaboradores de dominio · referenceNumberService.js · movementService.js · y colaboradores | `src/services/document/`<br/>`referenceNumberService.js`<br/>`src/services/inventory/movementService.js`<br/>`src/services/inventory/stockHelpers.js`<br/>`src/services/warehouse/`<br/>`fulfillmentStatusService.js`<br/>`src/services/warehouse/issues/`<br/>`issueFulfillmentRules.js`<br/>`src/services/warehouse/issues/`<br/>`issueHeaderService.js`<br/>`src/services/warehouse/materials/`<br/>`supplierMaterialService.js`<br/>`src/services/warehouse/materials/`<br/>`supplierMaterialStockService.js` |
| baseRepository.js · getDb(tx) | `src/repository/baseRepository.js` |


## Contratos de implementación

`issues/issueAccessService.js` concentra el alcance de áreas para Materiales,
Consumibles y Mermas. Recibe las asignaciones de la sesión cargada por el servidor;
los controllers no aceptan políticas del body. Listados, conteos, reportes y lectura
por ID usan el mismo filtro. En ediciones se comprueba el área original al leer bajo
bloqueo y el destino antes de modificar el encabezado o los detalles. Las cuentas
operativas conservan el área original, incluso con varias asignaciones. Auxiliar y
Coordinador de Almacén, y Administrador del sistema, tienen alcance de todas las
áreas; los demás accesos autorizados se limitan a sus áreas asignadas.

`issueDTO.js` incluye `maxUnitCost` en los detalles sólo con `inventory:costs-read`.
El dato proviene del detalle persistido y permite mostrar el monto solicitado
también en una salida regularizada. El monto entregado histórico queda sin verificar.
Las salidas regularizadas admiten consulta y devolución física.

El surtido reside en `goodsIssueDetailService.js`; los adaptadores de materiales
y consumibles lo importan directamente. `goodsIssueService.js` conserva consultas,
alta y edición. Edición, surtido y devolución adquieren el mismo bloqueo de documento
antes de leer cantidades y estados. El servicio de surtido mantiene los detalles
consultados para calcular el estado final, sin volver a consultar el mismo conjunto.
`issueDetailRepository.js` escribe las cantidades y estados de todas las líneas
solicitadas en una consulta parametrizada; las reglas y la transacción permanecen en
el servicio. Los bloqueos de stock siguen el orden artículo–proveedor.

En consumibles, `GET /consumables?context=issues` pagina artículos y agrega los
saldos activos en PostgreSQL. Existencias y su Excel general reutilizan la misma agregación. La partida general lleva `supplierId = null` y
conserva su especificación. Al surtir, `consumableStockService.js` bloquea los
saldos por proveedor, descuenta primero el mayor disponible y fija el costo
máximo vigente en cada movimiento. Las partidas históricas con proveedor
conservan su vínculo. Compras conserva los saldos y precios por proveedor.
La migración `20261223120000_general_consumable_issues` se aplica antes de activar
esta versión. Para volver al backend anterior después de registrar partidas
generales, se requiere una base en un punto compatible con esa versión.

La devolución general registra las entradas en los saldos de origen y las
vincula con los costos congelados del surtido. La regularización histórica no
crea movimientos; sólo el saldo de un surtido con origen verificable puede
regresar automáticamente a existencias. La consulta calcula el monto entregado
neto desde movimientos. El costo de proyecto en Excel usa el costo ponderado de
los surtidos cuando una partida se entregó a costos diferentes.

Cuando hay tiras, [goodsIssueRollCutService.js](../../../../../src/services/warehouse/goodsIssues/goodsIssueRollCutService.js)
agrupa por material, proveedor y número de rollo. Valida la suma de alturas
bajo los bloqueos de existencias del origen. Aplica `ISSUE` al rollo y registra
una entrada EME en Mermas por cada sobrante positivo. El repositorio vincula
cada corte a las partidas, al movimiento de origen y a la entrada EME en el mismo `tx`.
El grupo representa una unidad del stock por oferta. El stock de la oferta
no identifica la partida de compra de una unidad concreta.

La devolución ordinaria asigna su cantidad a los surtidos con saldo. La
devolución de una tira exige la altura completa y deriva el artículo receptor
del corte guardado. El movimiento conserva el origen y su costo. El listado
consulta por página la condición derivada de devolución mediante
`withIssueReturnConditions`; el cumplimiento se conserva tanto en la partida
como en el documento. La regularización histórica excluye salidas con tiras.

### Datos, resultados y efectos del módulo

| Capacidad | Entrada y retorno | Reglas, errores y persistencia |
| --- | --- | --- |
| Salidas de materiales y consumibles: controllers específicos de `goodsIssues/materials` y `goodsIssues/consumables`, `goodsIssues/goodsIssueService.js`, helpers, select y reglas de cumplimiento | Lista, alta, edición, encabezado y detalles adaptan `id`/DTO; retornan salida actualizada. | Resuelve encabezado, cantidades y estados; el surtimiento aplica movimiento `ISSUE` y actualiza detalles/encabezado en el mismo `tx`. |
| Devolución de material o consumible: controlador contextual y `detailReturns/goodsIssueReturnService.js` | `id`, `detailId` y cantidad retornan la devolución y el detalle actualizado. | Comprueba salida aprobada con surtido parcial o completo y partida vigente con saldo. Registra devolución y movimiento en el mismo `tx`, conservando solicitado, surtido y cumplimiento. |


| Archivo bajo `src/` | Símbolos públicos y puntos de configuración |
| --- | --- |
| `controllers/api/warehouse/goodsIssues/`<br/>`consumables/`<br/>`consumableGoodsIssueController.js` | `getAllConsumableGoodsIssues`<br/>`registerConsumableGoodsIssue`<br/>`editConsumableGoodsIssue`<br/>`editConsumableGoodsIssueHeader`<br/>`editConsumableGoodsIssueDetails`<br/>`registerConsumableGoodsIssueDetailReturn` |
| `controllers/api/warehouse/goodsIssues/`<br/>`consumables/`<br/>`consumableGoodsIssueReportController.js` | `exportConsumableGoodsIssueReportExcel` |
| `controllers/api/warehouse/goodsIssues/`<br/>`materials/materialGoodsIssueController.js` | `getAllMaterialGoodsIssues`<br/>`registerMaterialGoodsIssue`<br/>`editMaterialGoodsIssue`<br/>`editMaterialGoodsIssueHeader`<br/>`editMaterialGoodsIssueDetails`<br/>`registerMaterialGoodsIssueDetailReturn` |
| `controllers/api/warehouse/goodsIssues/`<br/>`materials/`<br/>`materialGoodsIssueReportController.js` | `exportMaterialGoodsIssueReportExcel` |
| `controllers/api/warehouse/goodsIssues/`<br/>`shared/goodsIssueHandlers.js` | `buildListHandler`<br/>`buildRegisterHandler`<br/>`buildEditHandler`<br/>`buildHeaderHandler`<br/>`buildDetailsHandler`<br/>`buildReturnHandler` |

### Normalización de datos

| Archivo bajo `src/` | Símbolos públicos y puntos de configuración |
| --- | --- |
| `dtos/goodsIssueDTO.js` | `createGoodsIssueDtoForRegister`<br/>`createGoodsIssueDtoForEdit`<br/>`createGoodsIssueDetailsDtoForEdit`<br/>`createGoodsIssueHeaderDtoForEdit`<br/>`createGoodsIssueDtoForReturn` |

## Variantes y límites de reutilización

Los controllers material/consumable configuran goodsIssueHandlers y servicios por tipo. El núcleo colabora con issues, movimientos y detailReturns; no se confunden devolución y edición de detalle.

Los reportes y la infraestructura transversal se localizan en el
[capítulo 3](03-shared-code-and-coverage.md); el orden de llamadas está en
[procesos](../../processes/backend-code-sequences/index.md).


## Series de folios por contexto

`createGoodsIssue` selecciona `SMA` para materiales y `SCO` para consumibles a partir del `type` fijado por el servicio específico. El contador por prefijo y año se incrementa mediante `upsert` dentro de la misma transacción que inserta la salida. Un fallo revierte ambos cambios; las series no comparten incrementos.

La [conciliación de contadores](../../physical/02-postgresql-runtime-and-migration-roles.md#migración-de-folios-de-salidas-por-contexto) toma el último consecutivo numérico de cada prefijo y año, sin heredar el contador general retirado. Detalles y movimientos siguen vinculados por UUID; las ediciones conservan el folio del documento.

La edición documental comprueba la revisión leída, el alcance de área y el estado
bajo el bloqueo del documento. `resolveIssueDocumentEdit` valida los retiros y
recalcula el surtido. La transacción guarda encabezado, altas y retiros sin
reescribir partidas con entrega. Las salidas canceladas o regularizadas son de
sólo consulta para edición.

`resolveIssueImmediateSupply` conserva la preferencia predeterminada de Almacén
si se omite la opción. Con permiso de surtido, el valor explícito decide si el
alta confirma también existencias y movimiento. En entregas históricas, cada
partida que se completa registra la conversión total como cantidad de proyecto y
diferencia cero.

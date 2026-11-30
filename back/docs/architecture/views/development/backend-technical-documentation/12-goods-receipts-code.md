# 12. Entradas: materiales y consumibles: estructura de código

**Identificador:** `DIA-BE-MOD-REC-001`.
**Alcance:** grupos de implementación del módulo y sus dependencias directas.
**Fuente:** imports de los archivos de la tabla.

```mermaid
flowchart TB
    R["routes/api<br/>consumableGoodsReceiptApiRoute.js<br/>consumableGoodsReceiptReportApiRoute.js<br/>y colaboradores"]
    C["Controllers de entrada<br/>material / consumable<br/>y reportes"]
    H["Handlers compartidos<br/>goodsReceiptHandlers.js"]
    A["Adaptadores por tipo<br/>material / consumable"]
    S["services<br/>goodsReceiptService.js<br/>detailChanges/"]
    D["DTO<br/>goodsReceiptDTO.js"]
    X["Colaboradores de dominio<br/>personService.js<br/>referenceNumberService.js<br/>y colaboradores"]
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
| routes/api · consumableGoodsReceiptApiRoute.js · consumableGoodsReceiptReportApiRoute.js · y colaboradores | `src/routes/api/warehouse/goodsReceipts/`<br/>`consumables/`<br/>`consumableGoodsReceiptApiRoute.js`<br/>`src/routes/api/warehouse/goodsReceipts/`<br/>`consumables/`<br/>`consumableGoodsReceiptReportApiRoute.js`<br/>`src/routes/api/warehouse/goodsReceipts/`<br/>`materials/materialGoodsReceiptApiRoute.js`<br/>`src/routes/api/warehouse/goodsReceipts/`<br/>`materials/`<br/>`materialGoodsReceiptReportApiRoute.js` |
| controllers/api · consumableGoodsReceiptController.js · consumableGoodsReceiptReportController.js · y colaboradores | `src/controllers/api/warehouse/`<br/>`goodsReceipts/consumables/`<br/>`consumableGoodsReceiptController.js`<br/>`src/controllers/api/warehouse/`<br/>`goodsReceipts/consumables/`<br/>`consumableGoodsReceiptReportController.js`<br/>`src/controllers/api/warehouse/`<br/>`goodsReceipts/materials/`<br/>`materialGoodsReceiptController.js`<br/>`src/controllers/api/warehouse/`<br/>`goodsReceipts/materials/`<br/>`materialGoodsReceiptReportController.js` |
| Handlers compartidos · goodsReceiptHandlers.js | `src/controllers/api/warehouse/`<br/>`goodsReceipts/shared/`<br/>`goodsReceiptHandlers.js` |
| Adaptadores por tipo · material / consumable | `src/services/warehouse/goodsReceipts/`<br/>`consumables/`<br/>`consumableGoodsReceiptService.js`<br/>`src/services/warehouse/goodsReceipts/`<br/>`materials/materialGoodsReceiptService.js` |
| services · goodsReceiptCancellationService.js · goodsReceiptCorrectionService.js · y colaboradores | `src/services/warehouse/goodsReceipts/`<br/>`detailChanges/`<br/>`goodsReceiptCancellationService.js`<br/>`src/services/warehouse/goodsReceipts/`<br/>`detailChanges/`<br/>`goodsReceiptCorrectionService.js`<br/>`src/services/warehouse/goodsReceipts/`<br/>`detailChanges/`<br/>`goodsReceiptDetailChangeService.js`<br/>`src/services/warehouse/goodsReceipts/`<br/>`goodsReceiptHelpers.js`<br/>`src/services/warehouse/goodsReceipts/`<br/>`goodsReceiptInvoiceService.js`<br/>`src/services/warehouse/goodsReceipts/`<br/>`goodsReceiptService.js` |
| DTO · goodsReceiptDTO.js | `src/dtos/goodsReceiptDTO.js` |
| Colaboradores de dominio · personService.js · referenceNumberService.js · y colaboradores | `src/services/admin/person/personService.js`<br/>`src/services/document/`<br/>`referenceNumberService.js`<br/>`src/services/inventory/movementHelpers.js`<br/>`src/services/inventory/movementService.js`<br/>`src/services/inventory/stockHelpers.js`<br/>`src/services/warehouse/materials/`<br/>`materialService.js`<br/>`src/services/warehouse/materials/`<br/>`supplierMaterialService.js`<br/>`src/services/warehouse/reasonService.js`<br/>`src/services/warehouse/supplierService.js` |
| baseRepository.js · getDb(tx) | `src/repository/baseRepository.js` |


## Contratos de implementación

`prepareGoodsReceiptDetails` valida las partidas, calcula sus importes y crea en lote
las ofertas faltantes. El alta y la incorporación de partidas reutilizan esa preparación
y `receiveGoodsReceiptDetails`. El repositorio de inventario guarda el stock y el mayor
costo unitario sin IVA por oferta con el mismo `tx`. Un fallo revierte el documento y
sus efectos de inventario. La edición, corrección y cancelación bloquean la compra
antes de consultar su estado. Al agregar detalles, los totales incluyen las líneas activas.
La corrección reutiliza el material ya consultado para calcular importes, sin cargarlo
otra vez. `updateManyAndReturn` entrega el detalle actualizado y una sola lectura de
cantidades, importes y estados permite calcular los totales, incluso al cancelar la
última línea. Al agregar detalles, las relaciones de respuesta se consultan una vez,
después de actualizar los totales.

Una compra totalmente cancelada conserva sus totales históricos. Los reportes activos
excluyen documentos y detalles cancelados. La migración de costo de consumibles eleva
`SupplierMaterial.maxUnitCost` al mayor costo unitario sin IVA de partidas activas en
compras confirmadas; no cambia existencias ni ofertas de materiales.

El alta y las partidas nuevas guardan en el movimiento su propio costo unitario
sin IVA. El máximo de la oferta se obtiene comparando el máximo vigente con los
costos de las partidas nuevas. Una corrección de cantidad o una cancelación
registra el ajuste con el costo unitario vigente del detalle antes del cambio.
Al corregir sólo el costo se conserva el historial del detalle sin crear movimiento
de inventario. Los cambios conservan actor, motivo determinado por el servidor,
cantidades, costos e importes anteriores y resultantes. Los movimientos originales
y el máximo de la oferta conservan sus valores tras corregir o cancelar.
La compra cancelada muestra los totales anteriores a la última cancelación.

### Datos, resultados y efectos del módulo

| Capacidad | Entrada y retorno | Reglas, errores y persistencia |
| --- | --- | --- |
| Entradas: controllers específicos de `goodsReceipts/materials` y `goodsReceipts/consumables`, `goodsReceiptService.js`, `goodsReceiptHelpers.js`, `goodsReceiptInvoiceService.js` | Lista, alta y edición de encabezado adaptan DTO; retornan documento con detalles/totales. | Valida factura/referencia, construye detalles, actualiza existencias y totales dentro del límite transaccional. |
| Corrección/cancelación de entrada: controladores homónimos y `detailChanges/{goodsReceiptCorrectionService,goodsReceiptCancellationService,goodsReceiptDetailChangeService}.js` | `detailId` y cambio solicitado producen entrada actualizada. | Localiza detalle editable, registra cambio, revierte/aplica movimiento y recalcula existencias/totales en una transacción; los conflictos impiden escritura parcial. |


| Archivo bajo `src/` | Símbolos públicos y puntos de configuración |
| --- | --- |
| `controllers/api/warehouse/goodsReceipts/`<br/>`consumables/`<br/>`consumableGoodsReceiptController.js` | `getAllConsumableGoodsReceipts`<br/>`registerConsumableGoodsReceipt`<br/>`editConsumableGoodsReceipt`<br/>`correctConsumableGoodsReceiptDetail`<br/>`cancelConsumableGoodsReceiptDetail` |
| `controllers/api/warehouse/goodsReceipts/`<br/>`consumables/`<br/>`consumableGoodsReceiptReportController.js` | `exportConsumableGoodsReceiptReportExcel` |
| `controllers/api/warehouse/goodsReceipts/`<br/>`materials/`<br/>`materialGoodsReceiptController.js` | `getAllMaterialGoodsReceipts`<br/>`registerMaterialGoodsReceipt`<br/>`editMaterialGoodsReceipt`<br/>`correctMaterialGoodsReceiptDetail`<br/>`cancelMaterialGoodsReceiptDetail` |
| `controllers/api/warehouse/goodsReceipts/`<br/>`materials/`<br/>`materialGoodsReceiptReportController.js` | `exportMaterialGoodsReceiptReportExcel` |
| `controllers/api/warehouse/goodsReceipts/`<br/>`shared/goodsReceiptHandlers.js` | `buildListHandler`<br/>`buildRegisterHandler`<br/>`buildEditHandler`<br/>`buildCorrectionHandler`<br/>`buildCancellationHandler` |

### Normalización de datos

| Archivo bajo `src/` | Símbolos públicos y puntos de configuración |
| --- | --- |
| `dtos/goodsReceiptDTO.js` | `createGoodsReceiptDtoForRegister`<br/>`createGoodsReceiptDtoForEdit`<br/>`createGoodsReceiptDtoForCorrection` |

## Variantes y límites de reutilización

Los controllers y adaptadores material/consumable configuran handlers/núcleo compartidos. goodsReceiptService, invoice, helpers y detailChanges mantienen responsabilidades distintas; las variantes fijan type.

Los reportes y la infraestructura transversal se localizan en el
[capítulo 3](03-shared-code-and-coverage.md); el orden de llamadas está en
[procesos](../../processes/backend-code-sequences/index.md).


`createGoodsReceipt` selecciona `CMA` para materiales y `CCO` para consumibles
según el `type` fijado por su servicio específico. El contador anual y la compra
se guardan con el mismo `tx`; las series son independientes y un error dentro
de la transacción revierte también el incremento del contador.

### Lectura para edición en Vue

`goodsReceiptService` devuelve `observations` como campo del encabezado tanto
en listado como por id, incluido `null` cuando no hay texto. `includeDetails`
sólo controla la relación de partidas; no altera los campos del encabezado.
La consulta por id recupera además los detalles para editar y conservar el
documento completo, sin cambiar las reglas de escritura.

Los reportes de compras y salidas muestran el nombre vigente de `Material`, junto
con su presentación, unidad y medidas. Los documentos conservan el nombre
capturado y sus importes; la exportación no modifica esos datos.

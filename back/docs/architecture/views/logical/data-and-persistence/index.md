# Modelo persistente

## Datos generales del documento

| Versión documental | Versión del sistema | Estado | Fecha | Responsable |
| --- | --- | --- | --- | --- |
| 1.1 | 1.0.0 | En revisión | 2026-10-08 | Equipo Nexus |

## Vistas del modelo

1. [Diagramas ER](generated/database-schema.md): tablas, claves y cardinalidades,
   agrupadas por área; la tabla final detalla cada correspondencia FK → clave referenciada.
2. [Diccionario técnico](generated/data-dictionary.md): campos, tipos, obligatoriedad,
   valores predeterminados y relaciones.

Prisma y sus migraciones son la fuente técnica. El
[modelo conceptual](../../../../../../front/docs/requirements/domain-model/index.md)
define el significado de negocio; los procedimientos de migración y cuentas pertenecen
a la [vista física](../../physical/index.md).

## Origen del cambio de existencias

El flujo elegido determina el documento, el efecto sobre el saldo y el vínculo
que conserva el historial.

```mermaid
flowchart TB
    Operation["Operación en Nexus"]
    Operation --> Receipt["Recibir compra"]
    Operation --> Supply["Surtir salida"]
    Operation --> Count["Aplicar conteo"]
    Operation --> Historical["Reconocer entrega histórica"]
    Receipt --> Entry["Entrada asociada a la compra<br/>Suma unidades recibidas"]
    Supply --> Issue["Movimiento asociado a la salida<br/>Descuenta unidades entregadas"]
    Count --> Adjustment["Ajuste AJU o AME<br/>Aplica el saldo contado"]
    Historical --> Reconcile["Completa el pendiente<br/>Conserva el saldo"]
```

En materiales y consumibles, una reducción o cancelación de una partida de
compra también genera un movimiento de tipo `ADJUSTMENT`. El vínculo queda en
`goodsReceiptId` y el folio mostrado es el de la compra. Un conteo se vincula
mediante `stockAdjustmentId` en materiales y consumibles o mediante el ajuste
de merma en su movimiento. Lea el vínculo de origen junto con el tipo del
movimiento para distinguirlos.

Una solicitud de salida pendiente conserva el saldo. El descuento ocurre al
surtir, ya sea al guardar la salida o en una entrega posterior. La devolución
reintegra existencias a partir de las partidas surtidas y la regularización
histórica registra una entrega previa sin generar otro movimiento.

## Costo unitario de movimientos

`MovementDetailCost` y `WasteMovementDetailCost` guardan a lo sumo un costo propio
por detalle como `DECIMAL(18,6)` obligatorio, en la unidad de conversión y sin IVA.
La entrada de compra guarda el costo calculado de su partida. Una corrección
o cancelación de compra que disminuye stock guarda el costo de la partida que
se revierte. El surtido guarda el máximo vigente de la oferta material–proveedor
o de la merma, leído al actualizar la existencia con bloqueo de fila.
`MovementReturnAllocation` y `WasteMovementReturnAllocation` relacionan la partida
devuelta con cada surtido mediante dos claves foráneas `UUID`. La clave primaria
compuesta identifica el par. Cada vínculo guarda únicamente la cantidad devuelta
en `DECIMAL(18,6)`. El costo de la devolución se lee del surtido original. Cuando
una devolución tiene varios orígenes, los surtidos comparten el mismo costo.
El bloqueo documental cubre la validación de saldos y la escritura conjunta de
devoluciones, asignaciones y existencias.
La lectura de disponibilidad suma las asignaciones por surtido en PostgreSQL y
devuelve únicamente los orígenes con saldo. El índice por origen y el índice de
la partida de salida acotan esa lectura. El historial utiliza la clave compuesta
de asignaciones para consultar un solo costo por devolución de la página.

La migración `20261127120000_snapshot_movement_unit_costs` recupera compras con
partida, artículo, proveedor, cantidad original y costo comprobables. Los
surtidos y devoluciones históricos sin costo comprobable quedan sin fila de
costo. El máximo actual de inventario tampoco sustituye el costo histórico.
La migración `20261127130000_normalize_movement_return_allocations` traslada los
orígenes del JSON a las relaciones. Verifica el contexto, los costos y las cantidades
antes de retirar las copias del costo. La versión del backend que lee la columna
anterior requiere una actualización coordinada con esta migración.
La migración `20261127140000_add_movement_date_indexes` añade índices B-tree de
fecha a `InventoryMovement` y `WasteMovement` para rangos selectivos del historial.

## Lectura del ER

`InventoryImport` guarda borradores privados y recibos de lotes de los tres tipos
de inventario. El payload y la vista previa son temporales; el resultado confirmado
permanece para recuperar reintentos. Su FK al actor admite `SET NULL` al retirar la
cuenta. La unicidad de actor/clave impide reutilizar una confirmación en otro lote.
Al confirmar un conteo con cambios, `StockAdjustment` (AJU) o
`WasteStockAdjustment` (AME) se vincula al recibo mediante `inventoryImportId`
único. El documento comparte un movimiento de cabecera. Cada existencia que cambia
tiene una partida con motivo, observaciones y saldos, y un detalle de movimiento.
La cabecera conserva motivo y observaciones comunes cuando coinciden en todas las
partidas. El tipo `MIXED` identifica documentos que aumentan y disminuyen
existencias. Un conteo sin cambios conserva sólo el recibo. La migración copia
motivos y observaciones a los detalles históricos conservando los folios previos.
El [Contrato HTTP](../../../openapi/index.md) define
permisos, transacción y limpieza.

Las líneas unen tablas, no filas individuales de atributos. Su etiqueta identifica
la FK del dependiente y la clave que referencia; la tabla final da ambos nombres
completos. `PK` significa clave primaria, `FK` clave foránea y `UK` unicidad individual.
Las claves y restricciones compuestas se comprueban en Prisma.

Cada figura muestra las claves de sus modelos y las relaciones que éstos declaran
como dependientes. Los modelos referenciados muestran sus PK completas y las columnas
utilizadas en esas conexiones. Las relaciones entrantes se consultan en la tabla final;
los atributos restantes, en el diccionario. Las propiedades de relación del ORM
no son columnas adicionales.

`GoodsIssue.projectId` referencia opcionalmente a `Project`. En cambio,
`projectNumber` es texto en las salidas de materiales, consumibles y mermas;
no es una FK ni implica un CRUD de proyectos. `Project.client` también es texto,
mientras `GoodsIssue.clientId` referencia a `Client`.

`Client.nameKey` se genera en PostgreSQL para buscar y comparar nombres sin acentos,
mayúsculas ni espacios repetidos, conservando la distinción entre ñ y n. Un índice
único controla las altas y los cambios concurrentes. La migración marca los miembros
de grupos duplicados previos con `legacyNameConflict` y conserva sus relaciones.
Un trigger reserva esas claves durante la revisión y permite desactivar registros
previos. La API sólo devuelve el nombre capturado y los campos públicos existentes.

La unificación valida la revisión de los dos registros y de todas las salidas del
duplicado. Al confirmar, bloquea esos registros, actualiza `GoodsIssue` y `WasteIssue`,
elimina el duplicado y persiste `CriticalWriteAudit` dentro de la misma transacción.
La auditoría guarda motivo, origen, destino y folios. La cantidad y el inventario
de cada salida permanecen intactos.

El saldo convertido de `SupplierMaterial` se deriva del stock resultante y las
medidas en PostgreSQL con seis decimales. La consulta presenta dos. La migración
`20261202140000` registra en `CriticalWriteAudit` los saldos ajustados y las
diferencias de proyecto atribuibles al redondeo. Conserva stock físico, movimientos,
costos y cantidades de proyecto.

`IssueExternalProvider.departmentId` vincula cada proveedor externo con un área.
`GoodsIssue` y `WasteIssue` referencian al proveedor y guardan su nombre como
solicitante de la salida. Los documentos anteriores conservan su contacto original.
El catálogo exige asignar un área para usar un proveedor en nuevas salidas.
[Migración de proveedores externos](../../physical/02-postgresql-runtime-and-migration-roles.md#migración-de-proveedores-externos-por-área).

## Necesidad de la tabla Project

`Project` no es necesaria para la operación vigente: no tiene rutas, servicios,
selectores ni uso explícito en los DTO o pruebas actuales. `createIssueHeaderDto`
captura `projectNumber`; la cantidad de proyecto de un detalle tampoco requiere
un catálogo. `RF-PRJ-001` y `RF-PRJ-002` permanecen modelados, sin un caso de uso vigente.

Se recomienda retirar `Project`, la FK y `GoodsIssue.projectId` mediante una migración
incremental una vez revisados sus datos históricos. Antes del retiro se deben contar
los proyectos y las salidas vinculadas, conciliar cualquier referencia que deba
conservarse y verificar tanto la actualización de una base existente como la cadena
de migraciones de una instalación nueva. No se deben modificar las migraciones
históricas que creaban proyectos o requisiciones.

La conexión configurada no respondió durante esta revisión (`P1001`), por lo que no
se comprobó si existen registros legados. La recomendación queda documentada sin
eliminar la tabla ni aplicar una migración; el ER sigue reflejando el esquema vigente.

## Contextos de inventario compartidos

| Estructura | Separación y reutilización |
| --- | --- |
| `Material.type` | El enum `MaterialType` distingue `MATERIAL` y `CONSUMABLE`. Ambos comparten oferta, existencia y movimiento; no es un catálogo administrable. |
| `GoodsReceipt` y `GoodsReceiptDetail` | Compras de materiales y consumibles comparten tablas. El encabezado conserva `type` y los detalles deben pertenecer al mismo contexto. |
| `GoodsIssue` y `GoodsIssueDetail` | Salidas de materiales y consumibles comparten tablas, con `type` en el encabezado y validación del contexto de sus detalles. Las mermas conservan sus propios modelos. |
| `GoodsIssueRollCut` | Agrupa las partidas de tiras que se surtieron de una unidad. `GoodsIssueDetail.rollGroup` identifica la asignación por material y proveedor. `rollCutId` se completa al confirmar. El corte referencia un detalle de movimiento de salida y, cuando queda largo, una entrada EME en Mermas mediante `GoodsIssueRollCutWaste`. Los cortes históricos conservan su vínculo al detalle de entrada original. La cantidad de una tira se expresa en metros lineales. [Migración de cortes](../../physical/02-postgresql-runtime-and-migration-roles.md#migración-de-cortes-de-rollo-en-salidas). |
| `WasteIssueRollCut` | Vincula las tiras de una salida SME con el detalle de movimiento que descuenta un rollo de merma y, si queda largo, con la entrada EME del sobrante. `WasteIssueDetail.rollGroup` agrupa por merma y `rollCutId` conserva el corte confirmado. El índice parcial mantiene una sola partida ordinaria por merma y documento. |

Las rutas delegan en fachadas específicas que fijan el contexto en el servidor y
reutilizan el núcleo transaccional. El frontend elige endpoints, selectores y etiquetas;
no decide el discriminador persistido. Consultas, escrituras y reportes conservan la
separación de tipos y rechazan operaciones desde el contexto contrario.

Las compras de materiales y consumibles tienen series anuales independientes
`CMA` y `CCO`, respectivamente. La reutilización física de tablas
no elimina los casos de uso propios de cada tipo de inventario.

### SKU internos de inventario

PostgreSQL asigna un `NX-ART-` único y obligatorio a cada artículo nuevo, incluido
el alta sin proveedor, desde Compras o por importación. La columna `Material.sku`
corresponde a `internalSku` en Prisma. El identificador de oferta es
`SupplierMaterial.internalSku` (`NX-INV-`).

`20261218150000_add_inventory_internal_skus` asignó los códigos internos a los
registros anteriores. `20261228180000_require_material_sku` conserva esos códigos y
la secuencia, repone valores en blanco y los rechaza en adelante. El código anterior
se conserva como `Material.legacyBarcode` y sigue disponible en la búsqueda de
códigos externos. El libro de códigos utiliza el SKU interno vigente.

La segunda migración bloquea `Material` al renombrar las columnas y validar la
restricción. Aplique la migración y arranque el backend con el cliente Prisma
generado para este esquema en la misma actualización.

## Trazabilidad y mantenimiento

Revisar el requisito o caso de uso, confirmar su significado en el
[glosario](../../../../../../front/docs/requirements/business-glossary.md) y contrastar campos y
restricciones con Prisma. El [contrato HTTP](../../../openapi/api-contract.md) explica
cómo se intercambian esos datos; las [decisiones de acceso](../02-identity-access-and-audit.md)
explican quién puede operarlos.

Los diagramas y el diccionario se regeneran con `npm run docs:architecture` y se
comprueban con `npm run docs:check`. No se editan manualmente. Una restricción de
columna no sustituye una regla de negocio ni concede permisos a un actor.

## Folios de documentos por contexto

Cada serie mantiene su contador por prefijo y año en `ReferenceNumberCounter`.
El formato es `PREFIJO-AAAA-consecutivo`, con seis dígitos como mínimo; por ejemplo,
`SMA-2026-000001`. Las letras identifican operación y contexto; año y consecutivo
conservan continuidad sin alargar el prefijo.

| Operación | Modelo y contexto | Prefijo |
| --- | --- | --- |
| Salida de materiales | `GoodsIssue`, `MATERIAL` | `SMA` |
| Salida de consumibles | `GoodsIssue`, `CONSUMABLE` | `SCO` |
| Salida de merma | `WasteIssue` | `SME` |
| Compra de materiales | `GoodsReceipt`, `MATERIAL` | `CMA` |
| Compra de consumibles | `GoodsReceipt`, `CONSUMABLE` | `CCO` |
| Entrada inicial o adicional de merma | `WasteStockEntry` | `EME` |
| Corrección de existencia de merma | `WasteStockAdjustment` | `AME` |

`PRO` es el contador no anual de códigos de proveedor (`year = 0`); no genera un
folio documental. Esos nueve prefijos son los registrados en el código actual.

El alta de merma crea existencia cero y, si la cantidad capturada es positiva,
reutiliza el servicio de entrada para aplicar una sola vez la cantidad y generar
documento y movimiento ENTRY en la misma transacción. Con cantidad cero no genera
documento, movimiento ni consume folio. El ajuste AME corresponde a corregir un saldo.

`20261016120000_normalize_waste_stock_reference_prefixes` normaliza `AJU-MER` a `AME`
y `ENT-MER` a `EME`, también en referencias antiguas de movimientos, con un mínimo
de seis dígitos. Preserva los años, consecutivos, UUID, relaciones, saldos y fechas;
los ajustes históricos de alta siguen siendo ajustes. Mantiene el mayor contador
emitido o consumido de cada año/serie y revierte todo ante una colisión.

Las columnas e índices existentes admiten estos folios; no se agregan columnas.
`20261012180000_shorten_issue_and_purchase_reference_prefixes` normaliza salidas
`SAL`, `SAL-MAT` y `SAL-CON` según `GoodsIssue.type`, compras `REC` según
`GoodsReceipt.type` y merma `SAL-MER` o `SM` en su propio modelo. Conserva año,
sufijo, UUID y relaciones. Si todos los documentos antiguos son materiales,
resultan `SMA` y `CMA`; la conversión no reclasifica un consumible guardado.

La cadena conserva las migraciones previas: la de agosto convirtió `SM` a
`SAL-MER` y la primera de octubre dividió `SAL` en `SAL-MAT` y `SAL-CON`.
Las migraciones históricas copiaban el contador general a ambos contextos.
`20261104120000_repair_independent_goods_reference_counters` corrige ese piso:
reconcilia `SMA`, `SCO`, `CMA` y `CCO` con el máximo consecutivo numérico de sus
propios folios y año. Incluye los documentos cancelados y conserva los folios
emitidos; una serie existente sin documentos queda en cero y su próxima alta usa uno.
La fecha de edición y la cantidad de documentos no determinan el consecutivo.

La misma transacción retira de `ReferenceNumberCounter` los prefijos no registrados
en el código. Conserva las ocho series documentales y `PRO`, sin borrar documentos,
movimientos o saldos. Los archivos de migraciones anteriores permanecen en la cadena.
La generación sigue incrementando la fila propia de prefijo/año dentro de la
transacción del alta. Editar, surtir, devolver o cancelar no genera otro folio.
Véanse el [despliegue y comprobaciones](../../physical/02-postgresql-runtime-and-migration-roles.md#migración-de-folios-de-salidas-por-contexto)
y el [resumen de Prisma](../../development/code-structure/06-prisma-and-persistence.md).

## Peso unitario de merma de rollo

`Waste` conserva `coneWeightKg`, `totalWeightKg` y `weightKg` (neto) por unidad,
con tipo `DECIMAL(5,2)` nullable. El neto se calcula como total con cono menos cono. La identidad de la merma se define por
`(supplierId, name, base, height, coneWeightKg, totalWeightKg)`. El neto derivado no
forma parte de la clave. Los pesos desconocidos conservan la identidad anterior mediante
un índice parcial; véase la migración física.

El [recorrido de negocio](../../../../../../front/docs/requirements/requirements-specification/index.md)
define la captura y consulta. La implementación distribuye sus responsabilidades:

| Componente | Responsabilidad |
| --- | --- |
| `weightValidations.js` · `getWasteWeightCaptureValidationError` | Valida formato, precisión, rango, captura conjunta y total mayor que cono en formulario y HTTP. |
| `wasteDTO.js` | Normaliza cono, total y dimensiones manuales para el alta; excluye los pesos del DTO de edición. |
| `wasteService.js` | Comprueba la presentación persistida, consulta la oferta y recibe el peso del rollo completo, delega las medidas a `prepareWasteMeasurements` y protege pesos y referencias en edición. |
| `wasteHelpers.js` | Prepara neto, dimensión transversal y longitud a partir del DTO con pesos y las dimensiones del material persistido; comprueba las dimensiones finales sin consultar ni guardar datos. |
| PostgreSQL | Conserva el tipo decimal y los CHECK de rango, captura conjunta y neto igual a total menos cono. Véase la [migración](../../physical/02-postgresql-runtime-and-migration-roles.md#migración-de-peso-unitario-de-merma). |
| `reportService.js` | Calcula `totalWeightKg` por identidad y luego agrupa los rollos por ancho. `weightStatus` distingue `complete`, `unknown` y `notApplicable`. |

El reporte conserva el peso desconocido cuando falta en un rollo con existencia;
una existencia cero aporta cero. El Excel incluye la fórmula de suma cuando el
total está completo.

Los registros anteriores conservan su peso neto; cono y total permanecen `NULL`.

### Edición de SKU internos

`InventorySkuOverride` reserva los códigos personalizados por artículo u oferta.
El SKU generado permanece estable. El libro muestra la personalización vigente
y la búsqueda acepta las etiquetas previas. Una edición valida el SKU vigente,
reserva el código y registra la auditoría en una sola transacción. La migración
`20261222130000_add_inventory_sku_overrides` agrega la tabla, el índice por
identidad y un índice único parcial para el código vigente.

### Códigos externos de proveedores

`SupplierArticleBarcode` asocia un código con un proveedor y un artículo de
Compras. La clave `(supplierId, code)` impide asignar un código a dos artículos
para el mismo proveedor. Un artículo admite varios códigos. El vínculo puede
crearse antes de recibir existencias y se reasigna al conservar un artículo en
una unificación. Las claves externas anteriores siguen disponibles en Compras.

La migración `20261222120000_add_supplier_article_barcodes` crea la tabla e índices
sin reescribir inventario. Se validó en PostgreSQL aislado. Las versiones
anteriores pueden operar con la tabla adicional. Para retirar la capacidad,
conserve la tabla para preservar los vínculos ya capturados.

### Referencia y medida utilizada

| Ubicación | Datos y propósito |
| --- | --- |
| `SupplierMaterial` | Sus pesos anteriores son históricos y no se capturan ni modifican desde material. |
| `Material` | Tipo MATERIAL, unidad m². Para Rollo aporta ancho menor, orientación y largo del rollo completo. |
| `Waste` | Conserva `sourceMaterialId`, dimensiones, cono, total y neto del sobrante, total del rollo completo. Los valores derivados `sampleLengthM` y `sampleNetWeightKg` sólo conservan datos históricos. Pesos y dimensiones son inmutables tras el alta. |

Las altas manuales, las altas por Excel y los sobrantes de corte guardan `sourceMaterialId`
y toman el nombre del artículo al registrar la merma. El vínculo identifica la
referencia del catálogo. La columna admite `NULL` para registros históricos. Queda
pendiente completar esos vínculos y exigirlos en la base.

La muestra es el rollo completo, incluyendo el mismo cono de la merma:

```text
netoMerma = totalMerma − cono
netoRollo = totalRolloCompleto − cono
largoMerma = netoMerma × largoRolloCompleto / netoRollo
```

Sólo se captura como referencia adicional `referenceRollTotalWeightKg`. El servidor
obtiene el largo del material y calcula ambos netos. Guarda el neto del sobrante y
sus medidas finales; el neto y largo de muestra se utilizan sin persistirlos. No confía
en resultados del navegador. Los pesos capturados usan `Decimal(5,2)`, hasta 999.99 kg.
Los campos de referencia anteriores conservan su precisión `Decimal(18,6)` y sus
valores históricos, sin convertirlos a un rollo completo.

La migración incremental `20261015210000_add_waste_full_roll_reference` añade el total
del rollo completo nullable y un CHECK que exige descontar el mismo cono. Mantiene las
muestras anteriores y los registros sin referencia. No altera medidas, pesos ni saldos.
La migración `20261015230000_stop_persisting_waste_sample_values` permite las altas
nuevas con ambos valores derivados nulos. Si un histórico ya tiene neto de referencia,
se conserva su consistencia con el total y el cono. No se borran ni recalculan datos.
Las migraciones aplicadas permanecen intactas.

La identidad conserva proveedor, nombre, medidas y pesos. Una referencia distinta que
produce la misma identidad no reemplaza la guardada: devuelve `meta.waste` y permite
abrir Agregar stock. Consumibles y unidades distintas de m² no originan mermas.

## Concurrencia y recuperación de escrituras

`DocumentOperation` registra la confirmación de altas y ediciones de compras y de
altas, ediciones, partidas nuevas, surtidos y devoluciones de salidas. Con
`Idempotency-Key` (UUID v4), el recibo, la auditoría de la escritura y sus cambios
de inventario se confirman juntos. La clave se limita al actor y verifica acción,
documento, detalle y captura. Repetir la misma clave devuelve el resultado original;
cambiar la captura con esa clave devuelve `409 OPERATION_KEY_CONFLICT`. Cuando
`meta.operationRejected` es `true`, la escritura se revirtió. Los recibos forman
parte del respaldo de PostgreSQL.

`WasteOperation` conserva un recibo por `(userId, operationId)`: huella de la captura
normalizada y resultado confirmado. El INSERT del recibo, la merma, su entrada EME y
el movimiento pertenecen a la misma transacción. Un reintento del mismo actor espera
al ganador y devuelve el resultado original; cambiar acción, merma o captura con esa
clave responde `409 OPERATION_KEY_CONFLICT`. Un rollback no deja recibo. El resultado
recuperado acredita esa operación y puede mostrar su saldo original; el listado se
recarga para mostrar el saldo vigente. Los recibos no expiran automáticamente y se
incluyen en los respaldos; eliminarlos permitiría reutilizar claves antiguas.

Las altas HTTP de merma y entradas adicionales exigen UUID v4 `operationId`, incluso
si el alta comienza sin stock. Las llamadas internas sin clave sólo conservan la
transacción: no ofrecen garantía de reintento y no son el contrato HTTP. El navegador
conserva la captura pendiente por actor/acción/merma antes de enviar. Bloquea submit
mientras espera y lo libera también ante fallo; ante timeout/5xx mantiene la clave y
ofrece Recuperar, incluso tras recargar. La recuperación utiliza la captura anterior,
no los campos nuevos del modal. No se interpreta como otra entrada de stock. Un
rechazo definitivo del primer intento permite corregir los datos; un reintento sin
permiso conserva el pendiente porque no demuestra si el intento anterior se guardó.
Si el servidor confirma que la transacción se revirtió, `meta.operationRejected=true`
permite descartar el pendiente y corregir su captura. El marcador no se envía para un
conflicto de clave ni para fallos ambiguos.
Borrar el almacenamiento del navegador pierde esta recuperación automática: antes de
crear otra operación debe consultarse la historia. No existe sincronización del
pendiente entre dispositivos.

`version` es un contador de escritura en Material, SupplierMaterial, Waste, Client,
Supplier, User, Person y los catálogos administrables (Department, Role, Presentation,
UnitMeasure, StockAdjustmentReason y FulfillmentStatus). La migración
`20261016131000_record_versions` instala un trigger BEFORE UPDATE que incrementa el
contador en PostgreSQL; así también lo hacen las consultas SQL de stock/costos.
No se incrementa de nuevo en Prisma. Los formularios envían `expectedVersion`;
la edición de existencias de materiales y consumibles usa la versión de
`SupplierMaterial`, que guarda mínimo, costo y estado por proveedor. Las plantillas
que incluyen referencias al artículo comprueban también `expectedMaterialVersion`. Se condiciona el UPDATE a la versión consultada; un conflicto responde
`409 RECORD_VERSION_CONFLICT` y revierte toda la operación. Los ajustes de saldo
comprueban la versión después de bloquear la existencia y antes de generar folio.
Las entradas aditivas usan idempotencia y sumas atómicas, sin rechazar entradas nuevas
independientes por una versión anterior.

El alta de SupplierMaterial usa INSERT, nunca upsert: una oferta rival no se modifica
ni genera otro ajuste inicial. Los bloqueos ordenados y las transacciones existentes
para surtido, devoluciones y correcciones siguen protegiendo el stock y los documentos.
Esto no añade versión optimista a todos los cambios de cabecera de compras/salidas;
los comandos documentales siguen verificando su estado actual bajo bloqueo.

Las plantillas se agrupan/paginan en SQL antes de cargar sus relaciones. Los listados
HTTP de compras/salidas devuelven cabeceras; GET por id hidrata el documento vigente
usando los mismos filtros de contexto y área. Los reportes de inventario, compras, salidas y movimientos recorren lotes con cursor
y desempate por id; las compras/mermas conservan sólo acumuladores de resumen. Una
exportación operativa no es una instantánea transaccional: si cambian datos mientras
se recorre, puede reflejar distintos momentos. Para una recuperación consistente se
utiliza el respaldo nativo descrito en la vista física.

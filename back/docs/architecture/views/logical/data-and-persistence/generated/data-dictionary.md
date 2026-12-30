<!-- Archivo generado por scripts/generateArchitectureDocs.js. No editar manualmente. -->
# Diccionario técnico de datos

Este inventario se genera desde `prisma/schema.prisma` y enumera campos escalares,
obligatoriedad, claves, valores predeterminados, tipos de base de datos y relaciones
propietarias.

El tipo Prisma y el atributo `@db` describen la representación técnica. Prisma y las
migraciones son la fuente de verdad para restricciones completas, índices, acciones
referenciales y SQL. El propósito de negocio de los agregados se explica en el
[modelo de dominio y casos de uso](../../../../../../../front/docs/requirements/domain-model/index.md); este generador no inventa
definiciones de negocio a partir de nombres de tablas. La terminología compartida con
usuarios y responsables se mantiene en el
[glosario del negocio](../../../../../../../front/docs/requirements/business-glossary.md).

## Cómo leerlo

- **Obligatorio** indica que el campo escalar no lleva `?` en Prisma; no sustituye las
  validaciones del caso de uso.
- **PK**, **FK** y **UK** significan clave primaria, foránea y única.
- Una relación listada es el lado que declara `fields: [...]`; las colecciones inversas
  se consultan en el esquema y en los diagramas ER.
- Los valores y tipos se presentan literalmente para que cualquier cambio produzca una
  diferencia revisable y verificable con `npm run docs:check`.

## Identidad, acceso y auditoría

### `Department`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `key` | `String` | Sí | UK | `dbgenerated("gen_random_uuid()::text")` | `@db.VarChar(100)` |
| `name` | `String` | Sí | UK | — | `@db.VarChar(50)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |

### `Role`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `key` | `String` | Sí | UK | `dbgenerated("gen_random_uuid()::text")` | `@db.VarChar(100)` |
| `name` | `String` | Sí | UK | — | `@db.VarChar(50)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |

### `User`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `personId` | `String?` | No | FK | — | `@db.Uuid` |
| `name` | `String` | Sí | UK | — | `@db.VarChar(50)` |
| `password` | `String` | Sí | — | — | `@db.VarChar(100)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `person` | `Person` | `personId` | Cero o uno |

### `Person`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `fullName` | `String` | Sí | — | — | `@db.VarChar(255)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |

### `UserRoleDepartment`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `userId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `roleId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `departmentId` | `String` | Sí | PK,FK | — | `@db.Uuid` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `user` | `User` | `userId` | Exactamente uno |
| `role` | `Role` | `roleId` | Exactamente uno |
| `department` | `Department` | `departmentId` | Exactamente uno |

### `PersonRoleDepartment`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `departmentId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `personId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `roleId` | `String` | Sí | PK,FK | — | `@db.Uuid` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `department` | `Department` | `departmentId` | Exactamente uno |
| `person` | `Person` | `personId` | Exactamente uno |
| `role` | `Role` | `roleId` | Exactamente uno |

### `CriticalWriteAudit`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `actorId` | `String?` | No | FK | — | `@db.Uuid` |
| `action` | `CriticalWriteAuditAction` | Sí | — | — | — |
| `resource` | `String` | Sí | — | — | `@db.VarChar(100)` |
| `entityId` | `String?` | No | — | — | `@db.VarChar(100)` |
| `method` | `String` | Sí | — | — | `@db.VarChar(10)` |
| `path` | `String` | Sí | — | — | `@db.VarChar(500)` |
| `statusCode` | `Int` | Sí | — | — | — |
| `changes` | `Json?` | No | — | — | — |
| `requestId` | `String?` | No | — | — | `@db.VarChar(100)` |
| `ipAddress` | `String?` | No | — | — | `@db.VarChar(45)` |
| `userAgent` | `String?` | No | — | — | `@db.VarChar(500)` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `actor` | `User` | `actorId` | Cero o uno |

### `DocumentOperation`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `userId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `operationId` | `String` | Sí | PK | — | `@db.Uuid` |
| `requestHash` | `String` | Sí | — | — | `@db.VarChar(64)` |
| `result` | `Json?` | No | — | — | — |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `user` | `User` | `userId` | Exactamente uno |

## Catálogos y relaciones comerciales

### `Status`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `name` | `String` | Sí | UK | — | — |

### `FulfillmentStatus`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `name` | `String` | Sí | UK | — | `@db.VarChar(50)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |

### `Project`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `referenceNumber` | `String` | Sí | UK | — | `@db.VarChar(50)` |
| `client` | `String` | Sí | — | — | `@db.VarChar(50)` |
| `name` | `String` | Sí | — | — | `@db.VarChar(50)` |
| `date` | `DateTime` | Sí | — | — | — |

### `Client`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `name` | `String` | Sí | — | — | `@db.VarChar(255)` |
| `nameKey` | `String` | Sí | — | `dbgenerated("nexus_client_name_key((name)::text)")` | — |
| `legacyNameConflict` | `Boolean` | Sí | — | `false` | — |
| `isActive` | `Boolean` | Sí | — | `true` | — |
| `advisorId` | `String?` | No | FK | — | `@db.Uuid` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `advisor` | `Person` | `advisorId` | Cero o uno |

### `Supplier`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `codeNumber` | `Int` | Sí | — | — | — |
| `code` | `String` | Sí | UK | — | `@db.VarChar(10)` |
| `legalName` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `tradeName` | `String` | Sí | — | — | `@db.VarChar(100)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |

### `IssueExternalProvider`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `name` | `String` | Sí | UK | — | `@db.VarChar(120)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |
| `version` | `Int` | Sí | — | `0` | — |
| `departmentId` | `String?` | No | FK | — | `@db.Uuid` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `department` | `Department` | `departmentId` | Cero o uno |

### `IssueExternalContact`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `providerId` | `String` | Sí | FK | — | `@db.Uuid` |
| `fullName` | `String` | Sí | — | — | `@db.VarChar(255)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `provider` | `IssueExternalProvider` | `providerId` | Exactamente uno |

### `Material`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `name` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `sku` | `String?` | No | UK | — | `@db.VarChar(200) @map("legacyBarcode")` |
| `internalSku` | `String` | Sí | UK | `dbgenerated("nexus_inventory_sku('NX-ART-'::text, nextval('material_internal_sku_seq'::regclass))")` | `@db.VarChar(32) @map("sku")` |
| `presentationId` | `String` | Sí | FK | — | `@db.Uuid` |
| `unitMeasureId` | `String` | Sí | FK | — | `@db.Uuid` |
| `base` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `height` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `type` | `MaterialType` | Sí | — | `MATERIAL` | — |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `presentation` | `Presentation` | `presentationId` | Exactamente uno |
| `unitMeasure` | `UnitMeasure` | `unitMeasureId` | Exactamente uno |

### `UnitMeasure`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `name` | `String` | Sí | — | — | `@db.VarChar(20)` |
| `symbol` | `String` | Sí | — | — | `@db.VarChar(10)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |

### `Presentation`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `name` | `String` | Sí | UK | — | `@db.VarChar(50)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |

### `SupplierMaterial`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `maxUnitCost` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `sku` | `String?` | No | — | — | `@db.VarChar(50)` |
| `internalSku` | `String` | Sí | UK | `dbgenerated("nexus_inventory_sku('NX-INV-'::text, nextval('supplier_material_internal_sku_seq'::regclass))")` | `@db.VarChar(32)` |
| `currentStock` | `Decimal` | Sí | — | `0` | `@db.Decimal(18, 6)` |
| `minStock` | `Decimal` | Sí | — | `0` | `@db.Decimal(18, 6)` |
| `convertedQuantity` | `Decimal` | Sí | — | `0` | `@db.Decimal(18, 6)` |
| `convertedQuantityRounded` | `Decimal` | Sí | — | `dbgenerated("round(\"convertedQuantity\", 2)")` | `@db.Decimal(18, 2)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |
| `supplierId` | `String` | Sí | FK | — | `@db.Uuid` |
| `materialId` | `String` | Sí | FK | — | `@db.Uuid` |
| `referenceConeWeightKg` | `Decimal?` | No | — | — | `@db.Decimal(5, 2)` |
| `referenceRollTotalWeightKg` | `Decimal?` | No | — | — | `@db.Decimal(5, 2)` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `supplier` | `Supplier` | `supplierId` | Exactamente uno |
| `material` | `Material` | `materialId` | Exactamente uno |

### `SupplierArticleBarcode`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `supplierId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `code` | `String` | Sí | PK | — | `@db.VarChar(200)` |
| `materialId` | `String` | Sí | FK | — | `@db.Uuid` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `supplier` | `Supplier` | `supplierId` | Exactamente uno |
| `material` | `Material` | `materialId` | Exactamente uno |

### `InventorySkuOverride`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `code` | `String` | Sí | PK | — | `@db.VarChar(32)` |
| `materialId` | `String?` | No | FK | — | `@db.Uuid` |
| `supplierMaterialId` | `String?` | No | FK | — | `@db.Uuid` |
| `isCurrent` | `Boolean` | Sí | — | `true` | — |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `material` | `Material` | `materialId` | Cero o uno |
| `supplierMaterial` | `SupplierMaterial` | `supplierMaterialId` | Cero o uno |

### `ReferenceNumberCounter`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `prefix` | `String` | Sí | — | — | `@db.VarChar(10)` |
| `counter` | `Int` | Sí | — | `0` | — |
| `year` | `Int` | Sí | — | `0` | — |

## Compras e inventario de materiales

### `GoodsReceipt`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `invoice` | `String?` | No | — | — | `@db.VarChar(50)` |
| `isInvoiced` | `Boolean` | Sí | — | `false` | — |
| `supplierId` | `String` | Sí | FK | — | `@db.Uuid` |
| `supplierName` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `statusId` | `String` | Sí | FK | — | `@db.Uuid` |
| `receivedById` | `String` | Sí | FK | — | `@db.Uuid` |
| `receivedByName` | `String` | Sí | — | — | `@db.VarChar(255)` |
| `referenceNumber` | `String` | Sí | UK | — | `@db.VarChar(50)` |
| `receptionDate` | `DateTime` | Sí | — | — | — |
| `observations` | `String?` | No | — | — | `@db.VarChar(500)` |
| `totalQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `totalNetPurchaseAmount` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `totalGrossPurchaseAmount` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `type` | `MaterialType` | Sí | — | `MATERIAL` | — |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `receivedBy` | `Person` | `receivedById` | Exactamente uno |
| `supplier` | `Supplier` | `supplierId` | Exactamente uno |
| `status` | `Status` | `statusId` | Exactamente uno |

### `GoodsReceiptDetail`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `materialId` | `String` | Sí | FK | — | `@db.Uuid` |
| `goodsReceiptId` | `String` | Sí | FK | — | `@db.Uuid` |
| `quantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `costIsTotal` | `Boolean` | Sí | — | `false` | — |
| `costTotalByArea` | `Boolean` | Sí | — | `false` | — |
| `conversionUnitCost` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `costPerUnitType` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `convertedQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `convertedQuantityRounded` | `Decimal` | Sí | — | `dbgenerated("round(\"convertedQuantity\", 2)")` | `@db.Decimal(18, 2)` |
| `netPurchaseAmount` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `grossPurchaseAmount` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `materialName` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `materialType` | `MaterialType?` | No | — | — | — |
| `materialSpecification` | `Json?` | No | — | — | — |
| `status` | `GoodsReceiptDetailStatus` | Sí | — | `ACTIVE` | — |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `goodsReceipt` | `GoodsReceipt` | `goodsReceiptId` | Exactamente uno |
| `material` | `Material` | `materialId` | Exactamente uno |

### `GoodsReceiptDetailChange`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `goodsReceiptId` | `String` | Sí | FK | — | `@db.Uuid` |
| `goodsReceiptDetailId` | `String` | Sí | FK | — | `@db.Uuid` |
| `reasonId` | `String` | Sí | FK | — | `@db.Uuid` |
| `changedById` | `String` | Sí | FK | — | `@db.Uuid` |
| `inventoryMovementId` | `String?` | No | UK,FK | — | `@db.Uuid` |
| `previousMaterialId` | `String` | Sí | FK | — | `@db.Uuid` |
| `previousMaterialName` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `previousQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `previousCostPerUnitType` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `previousNetPurchaseAmount` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `previousGrossPurchaseAmount` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `correctedMaterialId` | `String` | Sí | FK | — | `@db.Uuid` |
| `correctedMaterialName` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `correctedQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `correctedCostPerUnitType` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `correctedNetPurchaseAmount` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `correctedGrossPurchaseAmount` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `changeType` | `GoodsReceiptDetailChangeType` | Sí | — | — | — |
| `materialChanged` | `Boolean` | Sí | — | `false` | — |
| `quantityDifference` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `costDifference` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `goodsReceipt` | `GoodsReceipt` | `goodsReceiptId` | Exactamente uno |
| `goodsReceiptDetail` | `GoodsReceiptDetail` | `goodsReceiptDetailId` | Exactamente uno |
| `reason` | `StockAdjustmentReason` | `reasonId` | Exactamente uno |
| `changedBy` | `User` | `changedById` | Exactamente uno |
| `previousMaterial` | `Material` | `previousMaterialId` | Exactamente uno |
| `correctedMaterial` | `Material` | `correctedMaterialId` | Exactamente uno |
| `inventoryMovement` | `InventoryMovement` | `inventoryMovementId` | Cero o uno |

### `GoodsIssue`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `historicalDeliveryBatchId` | `String?` | No | FK | — | `@db.Uuid` |
| `type` | `MaterialType` | Sí | — | `MATERIAL` | — |
| `referenceNumber` | `String` | Sí | UK | — | `@db.VarChar(50)` |
| `approvedDate` | `DateTime?` | No | — | — | — |
| `requestDate` | `DateTime` | Sí | — | — | — |
| `deliveryDate` | `DateTime?` | No | — | — | — |
| `observations` | `String?` | No | — | — | `@db.VarChar(500)` |
| `projectNumber` | `String` | Sí | — | — | `@db.VarChar(10)` |
| `departmentName` | `String` | Sí | — | — | `@db.VarChar(50)` |
| `requesterName` | `String` | Sí | — | — | `@db.VarChar(255)` |
| `clientName` | `String` | Sí | — | — | `@db.VarChar(255)` |
| `advisorName` | `String` | Sí | — | — | `@db.VarChar(255)` |
| `statusId` | `String` | Sí | FK | — | `@db.Uuid` |
| `departmentId` | `String` | Sí | FK | — | `@db.Uuid` |
| `approverId` | `String?` | No | FK | — | `@db.Uuid` |
| `requesterId` | `String?` | No | FK | — | `@db.Uuid` |
| `warehouseStaffId` | `String?` | No | FK | — | `@db.Uuid` |
| `projectId` | `String?` | No | FK | — | `@db.Uuid` |
| `clientId` | `String` | Sí | FK | — | `@db.Uuid` |
| `advisorId` | `String` | Sí | FK | — | `@db.Uuid` |
| `fulfillmentStatusId` | `String?` | No | FK | — | `@db.Uuid` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |
| `externalIssueContactId` | `String?` | No | FK | — | `@db.Uuid` |
| `externalIssueProviderId` | `String?` | No | FK | — | `@db.Uuid` |
| `externalIssueProviderName` | `String?` | No | — | — | `@db.VarChar(120)` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `historicalDeliveryBatch` | `HistoricalDeliveryBatch` | `historicalDeliveryBatchId` | Cero o uno |
| `department` | `Department` | `departmentId` | Exactamente uno |
| `approver` | `Person` | `approverId` | Cero o uno |
| `requester` | `Person` | `requesterId` | Cero o uno |
| `warehouseStaff` | `Person` | `warehouseStaffId` | Cero o uno |
| `status` | `Status` | `statusId` | Exactamente uno |
| `project` | `Project` | `projectId` | Cero o uno |
| `client` | `Client` | `clientId` | Exactamente uno |
| `advisor` | `Person` | `advisorId` | Exactamente uno |
| `fulfillmentStatus` | `FulfillmentStatus` | `fulfillmentStatusId` | Cero o uno |
| `externalRequester` | `IssueExternalContact` | `externalIssueContactId`, `externalIssueProviderId` | Cero o uno |
| `externalProvider` | `IssueExternalProvider` | `externalIssueProviderId` | Cero o uno |

### `GoodsIssueDetail`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `materialId` | `String` | Sí | FK | — | `@db.Uuid` |
| `goodsIssueId` | `String` | Sí | FK | — | `@db.Uuid` |
| `supplierId` | `String?` | No | FK | — | `@db.Uuid` |
| `materialName` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `materialType` | `MaterialType?` | No | — | — | — |
| `materialSpecification` | `Json?` | No | — | — | — |
| `supplierName` | `String` | Sí | — | `""` | `@db.VarChar(200)` |
| `quantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `applyWaste` | `Boolean` | Sí | — | `false` | — |
| `rollGroup` | `Int?` | No | — | — | — |
| `rollCutId` | `String?` | No | FK | — | `@db.Uuid` |
| `convertedQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `convertedQuantityRounded` | `Decimal` | Sí | — | `dbgenerated("round(\"convertedQuantity\", 2)")` | `@db.Decimal(18, 2)` |
| `maxUnitCost` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `projectConvertedQuantity` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `convertedQuantityDifference` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `suppliedQuantity` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `returnedQuantity` | `Decimal` | Sí | — | `0` | `@db.Decimal(18, 6)` |
| `isSupplied` | `Boolean` | Sí | — | `false` | — |
| `fulfillmentStatusId` | `String` | Sí | FK | — | `@db.Uuid` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `material` | `Material` | `materialId` | Exactamente uno |
| `supplier` | `Supplier` | `supplierId` | Cero o uno |
| `goodsIssue` | `GoodsIssue` | `goodsIssueId` | Exactamente uno |
| `rollCut` | `GoodsIssueRollCut` | `rollCutId` | Cero o uno |
| `fulfillmentStatus` | `FulfillmentStatus` | `fulfillmentStatusId` | Exactamente uno |

### `GoodsIssueRollCut`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `sourceMovementDetailId` | `String` | Sí | UK,FK | — | `@db.Uuid` |
| `remainderMovementDetailId` | `String?` | No | UK,FK | — | `@db.Uuid` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `sourceMovementDetail` | `MovementDetail` | `sourceMovementDetailId` | Exactamente uno |
| `remainderMovementDetail` | `MovementDetail` | `remainderMovementDetailId` | Cero o uno |

### `GoodsIssueRollCutWaste`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `rollCutId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `wasteStockEntryId` | `String` | Sí | UK,FK | — | `@db.Uuid` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `rollCut` | `GoodsIssueRollCut` | `rollCutId` | Exactamente uno |
| `wasteStockEntry` | `WasteStockEntry` | `wasteStockEntryId` | Exactamente uno |

### `GoodsIssueReturn`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `goodsIssueId` | `String` | Sí | FK | — | `@db.Uuid` |
| `goodsIssueDetailId` | `String` | Sí | FK | — | `@db.Uuid` |
| `movementDetailId` | `String?` | No | UK,FK | — | `@db.Uuid` |
| `returnedById` | `String?` | No | FK | — | `@db.Uuid` |
| `movementId` | `String?` | No | UK,FK | — | `@db.Uuid` |
| `materialId` | `String` | Sí | — | — | `@db.Uuid` |
| `materialName` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `supplierId` | `String?` | No | — | — | `@db.Uuid` |
| `currentTotalReturnedQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `newTotalReturnedQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `observations` | `String?` | No | — | — | `@db.VarChar(500)` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `goodsIssue` | `GoodsIssue` | `goodsIssueId` | Exactamente uno |
| `goodsIssueDetail` | `GoodsIssueDetail` | `goodsIssueDetailId` | Exactamente uno |
| `movementDetail` | `MovementDetail` | `movementDetailId` | Cero o uno |
| `movement` | `InventoryMovement` | `movementId` | Cero o uno |
| `returnedBy` | `User` | `returnedById` | Cero o uno |

### `InventoryMovement`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `referenceNumber` | `String?` | No | UK | — | `@db.VarChar(50)` |
| `type` | `InventoryMovementType` | Sí | — | — | — |
| `goodsReceiptId` | `String?` | No | FK | — | `@db.Uuid` |
| `goodsIssueId` | `String?` | No | FK | — | `@db.Uuid` |
| `stockAdjustmentId` | `String?` | No | UK,FK | — | `@db.Uuid` |
| `date` | `DateTime` | Sí | — | `now()` | — |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `goodsReceipt` | `GoodsReceipt` | `goodsReceiptId` | Cero o uno |
| `goodsIssue` | `GoodsIssue` | `goodsIssueId` | Cero o uno |
| `stockAdjustment` | `StockAdjustment` | `stockAdjustmentId` | Cero o uno |

### `MovementDetail`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `quantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `newStock` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `previousStock` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `materialId` | `String` | Sí | FK | — | `@db.Uuid` |
| `materialType` | `MaterialType?` | No | — | — | — |
| `materialSpecification` | `Json?` | No | — | — | — |
| `supplierId` | `String` | Sí | FK | — | `@db.Uuid` |
| `goodsReceiptDetailId` | `String?` | No | FK | — | `@db.Uuid` |
| `goodsIssueDetailId` | `String?` | No | FK | — | `@db.Uuid` |
| `stockAdjustmentDetailId` | `String?` | No | FK | — | `@db.Uuid` |
| `movementId` | `String` | Sí | FK | — | `@db.Uuid` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `material` | `Material` | `materialId` | Exactamente uno |
| `supplier` | `Supplier` | `supplierId` | Exactamente uno |
| `goodsReceiptDetail` | `GoodsReceiptDetail` | `goodsReceiptDetailId` | Cero o uno |
| `goodsIssueDetail` | `GoodsIssueDetail` | `goodsIssueDetailId` | Cero o uno |
| `stockAdjustmentDetail` | `StockAdjustmentDetail` | `stockAdjustmentDetailId` | Cero o uno |
| `movement` | `InventoryMovement` | `movementId` | Exactamente uno |

### `MovementDetailCost`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `movementDetailId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `unitCost` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `movementDetail` | `MovementDetail` | `movementDetailId` | Exactamente uno |

### `MovementReturnAllocation`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `returnMovementDetailId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `sourceMovementDetailId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `quantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `returnMovementDetail` | `MovementDetail` | `returnMovementDetailId` | Exactamente uno |
| `sourceCost` | `MovementDetailCost` | `sourceMovementDetailId` | Exactamente uno |

### `StockAdjustment`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `referenceNumber` | `String` | Sí | UK | — | `@db.VarChar(50)` |
| `type` | `StockAdjustmentType` | Sí | — | — | — |
| `reasonId` | `String?` | No | FK | — | `@db.Uuid` |
| `observations` | `String?` | No | — | — | `@db.VarChar(500)` |
| `inventoryImportId` | `String?` | No | UK,FK | — | `@db.Uuid` |
| `status` | `AdjustmentStatus` | Sí | — | `PENDING` | — |
| `createdById` | `String` | Sí | FK | — | `@db.Uuid` |
| `approvedById` | `String?` | No | FK | — | `@db.Uuid` |
| `appliedAt` | `DateTime?` | No | — | — | — |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `reason` | `StockAdjustmentReason` | `reasonId` | Cero o uno |
| `inventoryImport` | `InventoryImport` | `inventoryImportId` | Cero o uno |
| `createdBy` | `User` | `createdById` | Exactamente uno |
| `approvedBy` | `User` | `approvedById` | Cero o uno |

### `StockAdjustmentDetail`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `stockAdjustmentId` | `String` | Sí | FK | — | `@db.Uuid` |
| `materialId` | `String` | Sí | FK | — | `@db.Uuid` |
| `supplierId` | `String` | Sí | FK | — | `@db.Uuid` |
| `materialName` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `materialType` | `MaterialType` | Sí | — | — | — |
| `reasonId` | `String?` | No | FK | — | `@db.Uuid` |
| `observations` | `String?` | No | — | — | `@db.VarChar(500)` |
| `previousStock` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `newStock` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `difference` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `previousConvertedQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `newConvertedQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `convertedDifference` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `stockAdjustment` | `StockAdjustment` | `stockAdjustmentId` | Exactamente uno |
| `material` | `Material` | `materialId` | Exactamente uno |
| `supplier` | `Supplier` | `supplierId` | Exactamente uno |
| `reason` | `StockAdjustmentReason` | `reasonId` | Cero o uno |

### `StockAdjustmentReason`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `name` | `String` | Sí | UK | — | `@db.VarChar(100)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

## Mermas e inventario de merma

### `Waste`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `version` | `Int` | Sí | — | `0` | — |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `supplierId` | `String` | Sí | FK | — | `@db.Uuid` |
| `presentationId` | `String` | Sí | FK | — | `@db.Uuid` |
| `unitMeasureId` | `String` | Sí | FK | — | `@db.Uuid` |
| `name` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `isActive` | `Boolean` | Sí | — | `true` | — |
| `minStock` | `Decimal` | Sí | — | `0` | `@db.Decimal(18, 6)` |
| `base` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `height` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `maxUnitCost` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `weightKg` | `Decimal?` | No | — | — | `@db.Decimal(5, 2)` |
| `coneWeightKg` | `Decimal?` | No | — | — | `@db.Decimal(5, 2)` |
| `totalWeightKg` | `Decimal?` | No | — | — | `@db.Decimal(5, 2)` |
| `sampleLengthM` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `sampleNetWeightKg` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `referenceRollTotalWeightKg` | `Decimal?` | No | — | — | `@db.Decimal(5, 2)` |
| `sourceMaterialId` | `String?` | No | FK | — | `@db.Uuid` |
| `currentStock` | `Decimal` | Sí | — | `0` | `@db.Decimal(18, 6)` |
| `convertedQuantity` | `Decimal` | Sí | — | `0` | `@db.Decimal(18, 6)` |
| `convertedQuantityRounded` | `Decimal` | Sí | — | `dbgenerated("round(\"convertedQuantity\", 2)")` | `@db.Decimal(18, 2)` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `sourceMaterial` | `Material` | `sourceMaterialId` | Cero o uno |
| `supplier` | `Supplier` | `supplierId` | Exactamente uno |
| `presentation` | `Presentation` | `presentationId` | Exactamente uno |
| `unitMeasure` | `UnitMeasure` | `unitMeasureId` | Exactamente uno |

### `WasteIssue`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `historicalDeliveryBatchId` | `String?` | No | FK | — | `@db.Uuid` |
| `referenceNumber` | `String` | Sí | UK | — | `@db.VarChar(50)` |
| `requestDate` | `DateTime` | Sí | — | — | — |
| `observations` | `String?` | No | — | — | `@db.VarChar(500)` |
| `projectNumber` | `String` | Sí | — | — | `@db.VarChar(10)` |
| `departmentName` | `String` | Sí | — | — | `@db.VarChar(50)` |
| `requesterName` | `String` | Sí | — | — | `@db.VarChar(255)` |
| `clientName` | `String` | Sí | — | — | `@db.VarChar(255)` |
| `advisorName` | `String` | Sí | — | — | `@db.VarChar(255)` |
| `createdById` | `String` | Sí | FK | — | `@db.Uuid` |
| `departmentId` | `String` | Sí | FK | — | `@db.Uuid` |
| `requesterId` | `String?` | No | FK | — | `@db.Uuid` |
| `clientId` | `String` | Sí | FK | — | `@db.Uuid` |
| `advisorId` | `String` | Sí | FK | — | `@db.Uuid` |
| `fulfillmentStatusId` | `String` | Sí | FK | — | `@db.Uuid` |
| `statusId` | `String` | Sí | FK | — | `@db.Uuid` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |
| `externalIssueContactId` | `String?` | No | FK | — | `@db.Uuid` |
| `externalIssueProviderId` | `String?` | No | FK | — | `@db.Uuid` |
| `externalIssueProviderName` | `String?` | No | — | — | `@db.VarChar(120)` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `historicalDeliveryBatch` | `HistoricalDeliveryBatch` | `historicalDeliveryBatchId` | Cero o uno |
| `createdBy` | `User` | `createdById` | Exactamente uno |
| `department` | `Department` | `departmentId` | Exactamente uno |
| `requester` | `Person` | `requesterId` | Cero o uno |
| `client` | `Client` | `clientId` | Exactamente uno |
| `advisor` | `Person` | `advisorId` | Exactamente uno |
| `fulfillmentStatus` | `FulfillmentStatus` | `fulfillmentStatusId` | Exactamente uno |
| `status` | `Status` | `statusId` | Exactamente uno |
| `externalRequester` | `IssueExternalContact` | `externalIssueContactId`, `externalIssueProviderId` | Cero o uno |
| `externalProvider` | `IssueExternalProvider` | `externalIssueProviderId` | Cero o uno |

### `WasteIssueDetail`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `wasteIssueId` | `String` | Sí | FK | — | `@db.Uuid` |
| `wasteId` | `String` | Sí | FK | — | `@db.Uuid` |
| `materialName` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `supplierName` | `String` | Sí | — | `""` | `@db.VarChar(200)` |
| `quantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `convertedQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `convertedQuantityRounded` | `Decimal` | Sí | — | `dbgenerated("round(\"convertedQuantity\", 2)")` | `@db.Decimal(18, 2)` |
| `maxUnitCost` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `projectConvertedQuantity` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `convertedQuantityDifference` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `suppliedQuantity` | `Decimal` | Sí | — | `0` | `@db.Decimal(18, 6)` |
| `returnedQuantity` | `Decimal` | Sí | — | `0` | `@db.Decimal(18, 6)` |
| `isSupplied` | `Boolean` | Sí | — | `false` | — |
| `rollGroup` | `Int?` | No | — | — | — |
| `rollCutId` | `String?` | No | FK | — | `@db.Uuid` |
| `fulfillmentStatusId` | `String` | Sí | FK | — | `@db.Uuid` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `wasteIssue` | `WasteIssue` | `wasteIssueId` | Exactamente uno |
| `waste` | `Waste` | `wasteId` | Exactamente uno |
| `fulfillmentStatus` | `FulfillmentStatus` | `fulfillmentStatusId` | Exactamente uno |
| `rollCut` | `WasteIssueRollCut` | `rollCutId` | Cero o uno |

### `WasteIssueRollCut`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `sourceMovementDetailId` | `String` | Sí | UK,FK | — | `@db.Uuid` |
| `remainderEntryId` | `String?` | No | UK,FK | — | `@db.Uuid` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `sourceMovementDetail` | `WasteMovementDetail` | `sourceMovementDetailId` | Exactamente uno |
| `remainderEntry` | `WasteStockEntry` | `remainderEntryId` | Cero o uno |

### `WasteIssueReturn`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `wasteIssueId` | `String` | Sí | FK | — | `@db.Uuid` |
| `wasteIssueDetailId` | `String` | Sí | FK | — | `@db.Uuid` |
| `movementDetailId` | `String?` | No | UK,FK | — | `@db.Uuid` |
| `returnedById` | `String?` | No | FK | — | `@db.Uuid` |
| `wasteId` | `String` | Sí | FK | — | `@db.Uuid` |
| `materialName` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `currentTotalReturnedQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `newTotalReturnedQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `observations` | `String?` | No | — | — | `@db.VarChar(500)` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `wasteIssue` | `WasteIssue` | `wasteIssueId` | Exactamente uno |
| `wasteIssueDetail` | `WasteIssueDetail` | `wasteIssueDetailId` | Exactamente uno |
| `movementDetail` | `WasteMovementDetail` | `movementDetailId` | Cero o uno |
| `returnedBy` | `User` | `returnedById` | Cero o uno |
| `waste` | `Waste` | `wasteId` | Exactamente uno |

### `WasteMovement`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `referenceNumber` | `String?` | No | UK | — | `@db.VarChar(50)` |
| `type` | `InventoryMovementType` | Sí | — | — | — |
| `date` | `DateTime` | Sí | — | `now()` | — |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |
| `wasteIssueId` | `String?` | No | FK | — | `@db.Uuid` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `wasteIssue` | `WasteIssue` | `wasteIssueId` | Cero o uno |

### `WasteMovementDetail`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `quantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `newStock` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `previousStock` | `Decimal?` | No | — | — | `@db.Decimal(18, 6)` |
| `wasteId` | `String` | Sí | FK | — | `@db.Uuid` |
| `wasteStockAdjustmentDetailId` | `String?` | No | FK | — | `@db.Uuid` |
| `movementId` | `String` | Sí | FK | — | `@db.Uuid` |
| `wasteIssueDetailId` | `String?` | No | FK | — | `@db.Uuid` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `waste` | `Waste` | `wasteId` | Exactamente uno |
| `wasteStockAdjustmentDetail` | `WasteStockAdjustmentDetail` | `wasteStockAdjustmentDetailId` | Cero o uno |
| `movement` | `WasteMovement` | `movementId` | Exactamente uno |
| `wasteIssueDetail` | `WasteIssueDetail` | `wasteIssueDetailId` | Cero o uno |

### `WasteMovementDetailCost`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `movementDetailId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `unitCost` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `movementDetail` | `WasteMovementDetail` | `movementDetailId` | Exactamente uno |

### `WasteMovementReturnAllocation`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `returnMovementDetailId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `sourceMovementDetailId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `quantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `returnMovementDetail` | `WasteMovementDetail` | `returnMovementDetailId` | Exactamente uno |
| `sourceCost` | `WasteMovementDetailCost` | `sourceMovementDetailId` | Exactamente uno |

### `WasteStockEntry`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `referenceNumber` | `String` | Sí | UK | — | `@db.VarChar(50)` |
| `wasteId` | `String` | Sí | FK | — | `@db.Uuid` |
| `createdById` | `String` | Sí | FK | — | `@db.Uuid` |
| `wasteMovementId` | `String` | Sí | UK,FK | — | `@db.Uuid` |
| `materialName` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `quantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `previousStock` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `newStock` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `observations` | `String?` | No | — | — | `@db.VarChar(500)` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `waste` | `Waste` | `wasteId` | Exactamente uno |
| `createdBy` | `User` | `createdById` | Exactamente uno |
| `movement` | `WasteMovement` | `wasteMovementId` | Exactamente uno |

### `WasteOperation`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `userId` | `String` | Sí | PK,FK | — | `@db.Uuid` |
| `operationId` | `String` | Sí | PK | — | `@db.Uuid` |
| `requestHash` | `String` | Sí | — | — | `@db.VarChar(64)` |
| `result` | `Json?` | No | — | — | — |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `user` | `User` | `userId` | Exactamente uno |

### `WasteStockAdjustment`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `referenceNumber` | `String` | Sí | UK | — | `@db.VarChar(50)` |
| `type` | `StockAdjustmentType` | Sí | — | — | — |
| `reasonId` | `String?` | No | FK | — | `@db.Uuid` |
| `observations` | `String?` | No | — | — | `@db.VarChar(500)` |
| `inventoryImportId` | `String?` | No | UK,FK | — | `@db.Uuid` |
| `status` | `AdjustmentStatus` | Sí | — | `PENDING` | — |
| `createdById` | `String` | Sí | FK | — | `@db.Uuid` |
| `approvedById` | `String?` | No | FK | — | `@db.Uuid` |
| `wasteMovementId` | `String?` | No | UK,FK | — | `@db.Uuid` |
| `appliedAt` | `DateTime?` | No | — | — | — |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `reason` | `StockAdjustmentReason` | `reasonId` | Cero o uno |
| `inventoryImport` | `InventoryImport` | `inventoryImportId` | Cero o uno |
| `createdBy` | `User` | `createdById` | Exactamente uno |
| `approvedBy` | `User` | `approvedById` | Cero o uno |
| `movement` | `WasteMovement` | `wasteMovementId` | Cero o uno |

### `WasteStockAdjustmentDetail`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `wasteStockAdjustmentId` | `String` | Sí | FK | — | `@db.Uuid` |
| `wasteId` | `String` | Sí | FK | — | `@db.Uuid` |
| `reasonId` | `String?` | No | FK | — | `@db.Uuid` |
| `observations` | `String?` | No | — | — | `@db.VarChar(500)` |
| `materialName` | `String` | Sí | — | — | `@db.VarChar(200)` |
| `previousStock` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `newStock` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `difference` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `previousConvertedQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `newConvertedQuantity` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `convertedDifference` | `Decimal` | Sí | — | — | `@db.Decimal(18, 6)` |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `updatedAt` | `DateTime` | Sí | — | — | `@updatedAt` |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `wasteStockAdjustment` | `WasteStockAdjustment` | `wasteStockAdjustmentId` | Exactamente uno |
| `waste` | `Waste` | `wasteId` | Exactamente uno |
| `reason` | `StockAdjustmentReason` | `reasonId` | Cero o uno |

## Importaciones y conciliación de inventario

### `InventoryImport`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `version` | `Int` | Sí | — | `0` | — |
| `userId` | `String?` | No | FK | — | `@db.Uuid` |
| `resource` | `String` | Sí | — | — | `@db.VarChar(16)` |
| `mode` | `String` | Sí | — | — | `@db.VarChar(8)` |
| `status` | `String` | Sí | — | `"DRAFT"` | `@db.VarChar(16)` |
| `filename` | `String` | Sí | — | — | `@db.VarChar(120)` |
| `fileHash` | `String` | Sí | — | — | `@db.VarChar(64)` |
| `payload` | `Json?` | No | — | — | — |
| `preview` | `Json?` | No | — | — | — |
| `result` | `Json?` | No | — | — | — |
| `operationId` | `String?` | No | — | — | `@db.Uuid` |
| `commandHash` | `String?` | No | — | — | `@db.VarChar(64)` |
| `expiresAt` | `DateTime` | Sí | — | — | — |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |
| `completedAt` | `DateTime?` | No | — | — | — |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `user` | `User` | `userId` | Cero o uno |

### `HistoricalDeliveryBatch`

| Campo | Tipo Prisma | Obligatorio | Claves | Predeterminado | Reglas Prisma/BD |
| --- | --- | --- | --- | --- | --- |
| `id` | `String` | Sí | PK | `dbgenerated("gen_random_uuid()")` | `@db.Uuid` |
| `userId` | `String?` | No | FK | — | `@db.Uuid` |
| `operationId` | `String` | Sí | — | — | `@db.Uuid` |
| `resource` | `String` | Sí | — | — | `@db.VarChar(16)` |
| `commandHash` | `String` | Sí | — | — | `@db.VarChar(64)` |
| `cutoffDate` | `DateTime` | Sí | — | — | — |
| `deliveredAt` | `DateTime?` | No | — | — | — |
| `reason` | `String` | Sí | — | — | `@db.VarChar(500)` |
| `result` | `Json` | Sí | — | — | — |
| `createdAt` | `DateTime` | Sí | — | `now()` | — |

| Relación Prisma | Destino | Campos FK | Cardinalidad desde este modelo |
| --- | --- | --- | --- |
| `user` | `User` | `userId` | Cero o uno |

## Enumeraciones

| Tipo | Valores permitidos por Prisma |
| --- | --- |
| `CriticalWriteAuditAction` | `CREATE`, `UPDATE`, `DELETE` |
| `MaterialType` | `MATERIAL`, `CONSUMABLE` |
| `GoodsReceiptDetailStatus` | `ACTIVE`, `CANCELED` |
| `AdjustmentStatus` | `PENDING`, `APPLIED`, `CANCELLED` |
| `StockAdjustmentType` | `INCREASE`, `DECREASE`, `MIXED` |
| `InventoryMovementType` | `ENTRY`, `ISSUE`, `ADJUSTMENT` |
| `GoodsReceiptDetailChangeType` | `QUANTITY`, `COST`, `QUANTITY_AND_COST`, `CANCELLATION` |

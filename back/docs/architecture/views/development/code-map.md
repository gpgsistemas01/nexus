<!-- Archivo generado por scripts/generateArchitectureDocs.js. No editar manualmente. -->
# Mapa del código

Este inventario se genera **a partir del código fuente**. Ejecuta `npm run docs:architecture`
después de cambiar rutas o dependencias entre capas; `npm run docs:check` detecta si esta
versión quedó desactualizada.

## Dependencias entre áreas

Cada flecha representa al menos un `import` relativo desde el área de origen hacia el
área de destino. El diagrama permite detectar acoplamientos reales sin intentar mostrar
cada archivo individual.

```mermaid
flowchart LR
    constants["constants (11 módulos)"] --> shared["shared (26 módulos)"]
    controllers["controllers (39 módulos)"] --> dtos["dtos (13 módulos)"]
    controllers["controllers (39 módulos)"] --> errors["errors (25 módulos)"]
    controllers["controllers (39 módulos)"] --> messages["messages (1 módulos)"]
    controllers["controllers (39 módulos)"] --> middleware["middleware (6 módulos)"]
    controllers["controllers (39 módulos)"] --> services["services (101 módulos)"]
    controllers["controllers (39 módulos)"] --> shared["shared (26 módulos)"]
    controllers["controllers (39 módulos)"] --> utils["utils (14 módulos)"]
    dtos["dtos (13 módulos)"] --> shared["shared (26 módulos)"]
    errors["errors (25 módulos)"] --> constants["constants (11 módulos)"]
    errors["errors (25 módulos)"] --> messages["messages (1 módulos)"]
    errors["errors (25 módulos)"] --> shared["shared (26 módulos)"]
    messages["messages (1 módulos)"] --> shared["shared (26 módulos)"]
    middleware["middleware (6 módulos)"] --> errors["errors (25 módulos)"]
    middleware["middleware (6 módulos)"] --> messages["messages (1 módulos)"]
    middleware["middleware (6 módulos)"] --> services["services (101 módulos)"]
    middleware["middleware (6 módulos)"] --> shared["shared (26 módulos)"]
    middleware["middleware (6 módulos)"] --> utils["utils (14 módulos)"]
    repository["repository (12 módulos)"] --> constants["constants (11 módulos)"]
    repository["repository (12 módulos)"] --> errors["errors (25 módulos)"]
    repository["repository (12 módulos)"] --> lib["lib (3 módulos)"]
    repository["repository (12 módulos)"] --> shared["shared (26 módulos)"]
    routes["routes (38 módulos)"] --> controllers["controllers (39 módulos)"]
    routes["routes (38 módulos)"] --> middleware["middleware (6 módulos)"]
    routes["routes (38 módulos)"] --> services["services (101 módulos)"]
    routes["routes (38 módulos)"] --> shared["shared (26 módulos)"]
    routes["routes (38 módulos)"] --> utils["utils (14 módulos)"]
    routes["routes (38 módulos)"] --> validators["validators (18 módulos)"]
    services["services (101 módulos)"] --> constants["constants (11 módulos)"]
    services["services (101 módulos)"] --> dtos["dtos (13 módulos)"]
    services["services (101 módulos)"] --> errors["errors (25 módulos)"]
    services["services (101 módulos)"] --> lib["lib (3 módulos)"]
    services["services (101 módulos)"] --> messages["messages (1 módulos)"]
    services["services (101 módulos)"] --> repository["repository (12 módulos)"]
    services["services (101 módulos)"] --> shared["shared (26 módulos)"]
    services["services (101 módulos)"] --> utils["utils (14 módulos)"]
    services["services (101 módulos)"] --> validators["validators (18 módulos)"]
    utils["utils (14 módulos)"] --> constants["constants (11 módulos)"]
    utils["utils (14 módulos)"] --> errors["errors (25 módulos)"]
    utils["utils (14 módulos)"] --> messages["messages (1 módulos)"]
    utils["utils (14 módulos)"] --> services["services (101 módulos)"]
    utils["utils (14 módulos)"] --> shared["shared (26 módulos)"]
    validators["validators (18 módulos)"] --> constants["constants (11 módulos)"]
    validators["validators (18 módulos)"] --> messages["messages (1 módulos)"]
    validators["validators (18 módulos)"] --> shared["shared (26 módulos)"]
```

> Alcance: módulos JavaScript bajo `src/`. La interfaz Vue y el esquema Prisma se
> explican en la documentación curada, porque una lista automática no describe sus
> decisiones de diseño.

## Endpoints API (119)

| Método | Ruta | Definición |
| --- | --- | --- |
| `GET` | `/api/warehouse/inventory-imports/:resource/template` | [`src/routes/api/warehouse/inventoryImportApiRoute.js`](../../../../src/routes/api/warehouse/inventoryImportApiRoute.js) |
| `POST` | `/api/warehouse/inventory-imports/:resource/preview` | [`src/routes/api/warehouse/inventoryImportApiRoute.js`](../../../../src/routes/api/warehouse/inventoryImportApiRoute.js) |
| `POST` | `/api/warehouse/inventory-imports/:id/confirm` | [`src/routes/api/warehouse/inventoryImportApiRoute.js`](../../../../src/routes/api/warehouse/inventoryImportApiRoute.js) |
| `GET` | `/api/warehouse/inventory-imports/:id` | [`src/routes/api/warehouse/inventoryImportApiRoute.js`](../../../../src/routes/api/warehouse/inventoryImportApiRoute.js) |
| `DELETE` | `/api/warehouse/inventory-imports/:id` | [`src/routes/api/warehouse/inventoryImportApiRoute.js`](../../../../src/routes/api/warehouse/inventoryImportApiRoute.js) |
| `GET` | `/api/warehouse/inventory-imports/:id/errors/excel` | [`src/routes/api/warehouse/inventoryImportApiRoute.js`](../../../../src/routes/api/warehouse/inventoryImportApiRoute.js) |
| `GET` | `/api/warehouse/historical-deliveries/:resource/preview` | [`src/routes/api/warehouse/historicalDeliveryApiRoute.js`](../../../../src/routes/api/warehouse/historicalDeliveryApiRoute.js) |
| `POST` | `/api/warehouse/historical-deliveries/:resource/confirm` | [`src/routes/api/warehouse/historicalDeliveryApiRoute.js`](../../../../src/routes/api/warehouse/historicalDeliveryApiRoute.js) |
| `GET` | `/api/warehouse/issue-external-providers` | [`src/routes/api/warehouse/issueExternalDirectoryApiRoute.js`](../../../../src/routes/api/warehouse/issueExternalDirectoryApiRoute.js) |
| `POST` | `/api/warehouse/issue-external-providers` | [`src/routes/api/warehouse/issueExternalDirectoryApiRoute.js`](../../../../src/routes/api/warehouse/issueExternalDirectoryApiRoute.js) |
| `PUT` | `/api/warehouse/issue-external-providers/:providerId` | [`src/routes/api/warehouse/issueExternalDirectoryApiRoute.js`](../../../../src/routes/api/warehouse/issueExternalDirectoryApiRoute.js) |
| `GET` | `/api/warehouse/issue-external-providers/:providerId/contacts` | [`src/routes/api/warehouse/issueExternalDirectoryApiRoute.js`](../../../../src/routes/api/warehouse/issueExternalDirectoryApiRoute.js) |
| `POST` | `/api/warehouse/issue-external-providers/:providerId/contacts` | [`src/routes/api/warehouse/issueExternalDirectoryApiRoute.js`](../../../../src/routes/api/warehouse/issueExternalDirectoryApiRoute.js) |
| `POST` | `/api/auth/login` | [`src/routes/api/authApiRoute.js`](../../../../src/routes/api/authApiRoute.js) |
| `GET` | `/api/auth/me` | [`src/routes/api/authApiRoute.js`](../../../../src/routes/api/authApiRoute.js) |
| `POST` | `/api/auth/refresh` | [`src/routes/api/authApiRoute.js`](../../../../src/routes/api/authApiRoute.js) |
| `GET` | `/api/sales/clients` | [`src/routes/api/sales/clientApiRoute.js`](../../../../src/routes/api/sales/clientApiRoute.js) |
| `GET` | `/api/sales/clients/duplicates` | [`src/routes/api/sales/clientApiRoute.js`](../../../../src/routes/api/sales/clientApiRoute.js) |
| `GET` | `/api/sales/clients/:id/merge-preview` | [`src/routes/api/sales/clientApiRoute.js`](../../../../src/routes/api/sales/clientApiRoute.js) |
| `POST` | `/api/sales/clients/:id/merge` | [`src/routes/api/sales/clientApiRoute.js`](../../../../src/routes/api/sales/clientApiRoute.js) |
| `POST` | `/api/sales/clients` | [`src/routes/api/sales/clientApiRoute.js`](../../../../src/routes/api/sales/clientApiRoute.js) |
| `PUT` | `/api/sales/clients/:id` | [`src/routes/api/sales/clientApiRoute.js`](../../../../src/routes/api/sales/clientApiRoute.js) |
| `GET` | `/api/sales/reports/clients/excel` | [`src/routes/api/sales/reportApiRoute.js`](../../../../src/routes/api/sales/reportApiRoute.js) |
| `POST` | `/api/warehouse/materials/barcodes` | [`src/routes/api/warehouse/materialApiRoute.js`](../../../../src/routes/api/warehouse/materialApiRoute.js) |
| `GET` | `/api/warehouse/materials` | [`src/routes/api/warehouse/materialApiRoute.js`](../../../../src/routes/api/warehouse/materialApiRoute.js) |
| `POST` | `/api/warehouse/materials` | [`src/routes/api/warehouse/materialApiRoute.js`](../../../../src/routes/api/warehouse/materialApiRoute.js) |
| `PATCH` | `/api/warehouse/materials/:id` | [`src/routes/api/warehouse/materialApiRoute.js`](../../../../src/routes/api/warehouse/materialApiRoute.js) |
| `PATCH` | `/api/warehouse/materials/:id/stock` | [`src/routes/api/warehouse/materialApiRoute.js`](../../../../src/routes/api/warehouse/materialApiRoute.js) |
| `DELETE` | `/api/warehouse/materials/:id` | [`src/routes/api/warehouse/materialApiRoute.js`](../../../../src/routes/api/warehouse/materialApiRoute.js) |
| `POST` | `/api/warehouse/consumables/barcodes` | [`src/routes/api/warehouse/consumableApiRoute.js`](../../../../src/routes/api/warehouse/consumableApiRoute.js) |
| `GET` | `/api/warehouse/consumables` | [`src/routes/api/warehouse/consumableApiRoute.js`](../../../../src/routes/api/warehouse/consumableApiRoute.js) |
| `POST` | `/api/warehouse/consumables` | [`src/routes/api/warehouse/consumableApiRoute.js`](../../../../src/routes/api/warehouse/consumableApiRoute.js) |
| `PATCH` | `/api/warehouse/consumables/:id` | [`src/routes/api/warehouse/consumableApiRoute.js`](../../../../src/routes/api/warehouse/consumableApiRoute.js) |
| `PATCH` | `/api/warehouse/consumables/:id/stock` | [`src/routes/api/warehouse/consumableApiRoute.js`](../../../../src/routes/api/warehouse/consumableApiRoute.js) |
| `DELETE` | `/api/warehouse/consumables/:id` | [`src/routes/api/warehouse/consumableApiRoute.js`](../../../../src/routes/api/warehouse/consumableApiRoute.js) |
| `GET` | `/api/warehouse/wastes/material-templates` | [`src/routes/api/warehouse/wasteApiRoute.js`](../../../../src/routes/api/warehouse/wasteApiRoute.js) |
| `GET` | `/api/warehouse/wastes` | [`src/routes/api/warehouse/wasteApiRoute.js`](../../../../src/routes/api/warehouse/wasteApiRoute.js) |
| `POST` | `/api/warehouse/wastes` | [`src/routes/api/warehouse/wasteApiRoute.js`](../../../../src/routes/api/warehouse/wasteApiRoute.js) |
| `PATCH` | `/api/warehouse/wastes/:id` | [`src/routes/api/warehouse/wasteApiRoute.js`](../../../../src/routes/api/warehouse/wasteApiRoute.js) |
| `POST` | `/api/warehouse/wastes/:id/stock-additions` | [`src/routes/api/warehouse/wasteApiRoute.js`](../../../../src/routes/api/warehouse/wasteApiRoute.js) |
| `PATCH` | `/api/warehouse/wastes/:id/stock` | [`src/routes/api/warehouse/wasteApiRoute.js`](../../../../src/routes/api/warehouse/wasteApiRoute.js) |
| `GET` | `/api/warehouse/waste-issues` | [`src/routes/api/warehouse/wasteIssueApiRoute.js`](../../../../src/routes/api/warehouse/wasteIssueApiRoute.js) |
| `GET` | `/api/warehouse/waste-issues/:id` | [`src/routes/api/warehouse/wasteIssueApiRoute.js`](../../../../src/routes/api/warehouse/wasteIssueApiRoute.js) |
| `POST` | `/api/warehouse/waste-issues` | [`src/routes/api/warehouse/wasteIssueApiRoute.js`](../../../../src/routes/api/warehouse/wasteIssueApiRoute.js) |
| `PATCH` | `/api/warehouse/waste-issues/:id` | [`src/routes/api/warehouse/wasteIssueApiRoute.js`](../../../../src/routes/api/warehouse/wasteIssueApiRoute.js) |
| `PATCH` | `/api/warehouse/waste-issues/:id/header` | [`src/routes/api/warehouse/wasteIssueApiRoute.js`](../../../../src/routes/api/warehouse/wasteIssueApiRoute.js) |
| `PATCH` | `/api/warehouse/waste-issues/:id/details` | [`src/routes/api/warehouse/wasteIssueApiRoute.js`](../../../../src/routes/api/warehouse/wasteIssueApiRoute.js) |
| `POST` | `/api/warehouse/waste-issues/:id/details` | [`src/routes/api/warehouse/wasteIssueApiRoute.js`](../../../../src/routes/api/warehouse/wasteIssueApiRoute.js) |
| `PATCH` | `/api/warehouse/waste-issues/:id/details/:detailId/returns` | [`src/routes/api/warehouse/wasteIssueApiRoute.js`](../../../../src/routes/api/warehouse/wasteIssueApiRoute.js) |
| `GET` | `/api/warehouse/suppliers` | [`src/routes/api/warehouse/supplierApiRoute.js`](../../../../src/routes/api/warehouse/supplierApiRoute.js) |
| `POST` | `/api/warehouse/suppliers` | [`src/routes/api/warehouse/supplierApiRoute.js`](../../../../src/routes/api/warehouse/supplierApiRoute.js) |
| `PUT` | `/api/warehouse/suppliers/:id` | [`src/routes/api/warehouse/supplierApiRoute.js`](../../../../src/routes/api/warehouse/supplierApiRoute.js) |
| `GET` | `/api/warehouse/goods-receipts/materials/:id` | [`src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptApiRoute.js) |
| `GET` | `/api/warehouse/goods-receipts/materials` | [`src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptApiRoute.js) |
| `POST` | `/api/warehouse/goods-receipts/materials` | [`src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-receipts/materials/:id` | [`src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-receipts/materials/:id/details/:detailId/corrections` | [`src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-receipts/materials/:id/details/:detailId/cancel` | [`src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptApiRoute.js) |
| `GET` | `/api/warehouse/goods-receipts/consumables/:id` | [`src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptApiRoute.js) |
| `GET` | `/api/warehouse/goods-receipts/consumables` | [`src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptApiRoute.js) |
| `POST` | `/api/warehouse/goods-receipts/consumables` | [`src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-receipts/consumables/:id` | [`src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-receipts/consumables/:id/details/:detailId/corrections` | [`src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-receipts/consumables/:id/details/:detailId/cancel` | [`src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptApiRoute.js) |
| `GET` | `/api/warehouse/goods-issues/materials/:id` | [`src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js) |
| `GET` | `/api/warehouse/goods-issues/materials` | [`src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js) |
| `POST` | `/api/warehouse/goods-issues/materials` | [`src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-issues/materials/:id` | [`src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-issues/materials/:id/header` | [`src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-issues/materials/:id/details` | [`src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js) |
| `POST` | `/api/warehouse/goods-issues/materials/:id/details` | [`src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-issues/materials/:id/details/:detailId/returns` | [`src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueApiRoute.js) |
| `GET` | `/api/warehouse/goods-issues/consumables/:id` | [`src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js) |
| `GET` | `/api/warehouse/goods-issues/consumables` | [`src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js) |
| `POST` | `/api/warehouse/goods-issues/consumables` | [`src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-issues/consumables/:id` | [`src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-issues/consumables/:id/header` | [`src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-issues/consumables/:id/details` | [`src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js) |
| `POST` | `/api/warehouse/goods-issues/consumables/:id/details` | [`src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js) |
| `PATCH` | `/api/warehouse/goods-issues/consumables/:id/details/:detailId/returns` | [`src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueApiRoute.js) |
| `GET` | `/api/warehouse/reports/goods-issues/materials/excel` | [`src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueReportApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/materials/materialGoodsIssueReportApiRoute.js) |
| `GET` | `/api/warehouse/reports/goods-issues/consumables/excel` | [`src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueReportApiRoute.js`](../../../../src/routes/api/warehouse/goodsIssues/consumables/consumableGoodsIssueReportApiRoute.js) |
| `GET` | `/api/warehouse/reports/goods-receipts/materials/excel` | [`src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptReportApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/materials/materialGoodsReceiptReportApiRoute.js) |
| `GET` | `/api/warehouse/reports/goods-receipts/consumables/excel` | [`src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptReportApiRoute.js`](../../../../src/routes/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptReportApiRoute.js) |
| `GET` | `/api/warehouse/reports/inventory/excel` | [`src/routes/api/warehouse/reportApiRoute.js`](../../../../src/routes/api/warehouse/reportApiRoute.js) |
| `GET` | `/api/warehouse/reports/waste-issues/excel` | [`src/routes/api/warehouse/reportApiRoute.js`](../../../../src/routes/api/warehouse/reportApiRoute.js) |
| `GET` | `/api/warehouse/reports/wastes/excel` | [`src/routes/api/warehouse/reportApiRoute.js`](../../../../src/routes/api/warehouse/reportApiRoute.js) |
| `GET` | `/api/warehouse/reports/suppliers/excel` | [`src/routes/api/warehouse/reportApiRoute.js`](../../../../src/routes/api/warehouse/reportApiRoute.js) |
| `GET` | `/api/warehouse/unit-measures` | [`src/routes/api/warehouse/unitMeasureApiRoute.js`](../../../../src/routes/api/warehouse/unitMeasureApiRoute.js) |
| `GET` | `/api/warehouse/presentations` | [`src/routes/api/warehouse/presentationApiRoute.js`](../../../../src/routes/api/warehouse/presentationApiRoute.js) |
| `GET` | `/api/warehouse/reasons` | [`src/routes/api/warehouse/reasonApiRoute.js`](../../../../src/routes/api/warehouse/reasonApiRoute.js) |
| `GET` | `/api/warehouse/fulfillment-statuses` | [`src/routes/api/warehouse/fulfillmentStatusApiRoute.js`](../../../../src/routes/api/warehouse/fulfillmentStatusApiRoute.js) |
| `GET` | `/api/admin/users` | [`src/routes/api/admin/userApiRoute.js`](../../../../src/routes/api/admin/userApiRoute.js) |
| `POST` | `/api/admin/users` | [`src/routes/api/admin/userApiRoute.js`](../../../../src/routes/api/admin/userApiRoute.js) |
| `PATCH` | `/api/admin/users/:id` | [`src/routes/api/admin/userApiRoute.js`](../../../../src/routes/api/admin/userApiRoute.js) |
| `PATCH` | `/api/admin/users/:id/password` | [`src/routes/api/admin/userApiRoute.js`](../../../../src/routes/api/admin/userApiRoute.js) |
| `GET` | `/api/admin/roles` | [`src/routes/api/admin/roleApiRoute.js`](../../../../src/routes/api/admin/roleApiRoute.js) |
| `GET` | `/api/admin/departments` | [`src/routes/api/admin/departmentApiRoute.js`](../../../../src/routes/api/admin/departmentApiRoute.js) |
| `GET` | `/api/admin/persons` | [`src/routes/api/admin/personApiRoute.js`](../../../../src/routes/api/admin/personApiRoute.js) |
| `POST` | `/api/admin/persons` | [`src/routes/api/admin/personApiRoute.js`](../../../../src/routes/api/admin/personApiRoute.js) |
| `PUT` | `/api/admin/persons/:id` | [`src/routes/api/admin/personApiRoute.js`](../../../../src/routes/api/admin/personApiRoute.js) |
| `GET` | `/api/admin/movements/consumables` | [`src/routes/api/admin/movementApiRoute.js`](../../../../src/routes/api/admin/movementApiRoute.js) |
| `GET` | `/api/admin/movements/wastes` | [`src/routes/api/admin/movementApiRoute.js`](../../../../src/routes/api/admin/movementApiRoute.js) |
| `GET` | `/api/admin/movements/materials` | [`src/routes/api/admin/movementApiRoute.js`](../../../../src/routes/api/admin/movementApiRoute.js) |
| `GET` | `/api/admin/reports/movements/consumables/excel` | [`src/routes/api/admin/reportApiRoute.js`](../../../../src/routes/api/admin/reportApiRoute.js) |
| `GET` | `/api/admin/reports/movements/materials/excel` | [`src/routes/api/admin/reportApiRoute.js`](../../../../src/routes/api/admin/reportApiRoute.js) |
| `GET` | `/api/admin/reports/movements/wastes/excel` | [`src/routes/api/admin/reportApiRoute.js`](../../../../src/routes/api/admin/reportApiRoute.js) |
| `GET` | `/api/admin/reports/users/excel` | [`src/routes/api/admin/reportApiRoute.js`](../../../../src/routes/api/admin/reportApiRoute.js) |
| `GET` | `/api/admin/reports/persons/excel` | [`src/routes/api/admin/reportApiRoute.js`](../../../../src/routes/api/admin/reportApiRoute.js) |
| `GET` | `/api/admin/reports/profiles/excel` | [`src/routes/api/admin/reportApiRoute.js`](../../../../src/routes/api/admin/reportApiRoute.js) |
| `GET` | `/api/admin/catalogs/:catalog` | [`src/routes/api/admin/catalogApiRoute.js`](../../../../src/routes/api/admin/catalogApiRoute.js) |
| `POST` | `/api/admin/catalogs/:catalog` | [`src/routes/api/admin/catalogApiRoute.js`](../../../../src/routes/api/admin/catalogApiRoute.js) |
| `PUT` | `/api/admin/catalogs/:catalog/:id` | [`src/routes/api/admin/catalogApiRoute.js`](../../../../src/routes/api/admin/catalogApiRoute.js) |
| `DELETE` | `/api/admin/catalogs/materials/:id` | [`src/routes/api/admin/catalogApiRoute.js`](../../../../src/routes/api/admin/catalogApiRoute.js) |
| `GET` | `/api/admin/catalogs/materials/barcode-directory` | [`src/routes/api/admin/catalogApiRoute.js`](../../../../src/routes/api/admin/catalogApiRoute.js) |
| `PATCH` | `/api/admin/catalogs/materials/barcode-directory/:id` | [`src/routes/api/admin/catalogApiRoute.js`](../../../../src/routes/api/admin/catalogApiRoute.js) |
| `GET` | `/api/admin/catalogs/materials/:id/merge-suggestions` | [`src/routes/api/admin/catalogApiRoute.js`](../../../../src/routes/api/admin/catalogApiRoute.js) |
| `GET` | `/api/admin/catalogs/materials/:id/merge-preview` | [`src/routes/api/admin/catalogApiRoute.js`](../../../../src/routes/api/admin/catalogApiRoute.js) |
| `POST` | `/api/admin/catalogs/materials/:id/merge` | [`src/routes/api/admin/catalogApiRoute.js`](../../../../src/routes/api/admin/catalogApiRoute.js) |

## Rutas del proceso (5)

| Método | Ruta | Definición |
| --- | --- | --- |
| `GET` | `/health/live` | [`src/routes/system/healthRoute.js`](../../../../src/routes/system/healthRoute.js) |
| `GET` | `/health/ready` | [`src/routes/system/healthRoute.js`](../../../../src/routes/system/healthRoute.js) |
| `GET` | `/api-docs/openapi.json` | [`src/routes/system/apiDocsRoute.js`](../../../../src/routes/system/apiDocsRoute.js) |
| `GET` | `/api-docs` | [`src/routes/system/apiDocsRoute.js`](../../../../src/routes/system/apiDocsRoute.js) |
| `POST` | `/cerrar-sesion` | [`src/routes/system/logoutRoute.js`](../../../../src/routes/system/logoutRoute.js) |

## Símbolos exportados por controladores

Este inventario enumera los nombres públicos declarados por los módulos bajo
`src/controllers`. Permite localizar el adaptador HTTP sin inferir su propósito
desde el nombre. La responsabilidad, entrada, salida y servicio coordinado se explican
en la [documentación técnica del backend](backend-technical-documentation/index.md)
cuando el flujo necesita una vista curada.

| Módulo | Símbolos exportados |
| --- | --- |
| [`src/controllers/api/admin/catalogController.js`](../../../../src/controllers/api/admin/catalogController.js) | `editCatalogEntry`, `getAllCatalogEntries`, `getMaterialBarcodeDirectory`, `registerCatalogEntry`, `removeMaterialCatalogEntry` |
| [`src/controllers/api/admin/departmentController.js`](../../../../src/controllers/api/admin/departmentController.js) | `getAllDepartments` |
| [`src/controllers/api/admin/inventorySkuController.js`](../../../../src/controllers/api/admin/inventorySkuController.js) | `editInventorySku` |
| [`src/controllers/api/admin/materialMergeController.js`](../../../../src/controllers/api/admin/materialMergeController.js) | `confirmMaterialMerge`, `getMaterialMergePreview`, `getMaterialMergeSuggestions` |
| [`src/controllers/api/admin/movementController.js`](../../../../src/controllers/api/admin/movementController.js) | `getAllConsumableMovements`, `getAllMaterialMovements`, `getAllWasteMovements` |
| [`src/controllers/api/admin/personController.js`](../../../../src/controllers/api/admin/personController.js) | `editPerson`, `getAllPersons`, `registerPerson` |
| [`src/controllers/api/admin/reportController.js`](../../../../src/controllers/api/admin/reportController.js) | `exportConsumableMovementReport`, `exportMovementReport`, `exportPersonReport`, `exportUserReport`, `exportWasteMovementReport` |
| [`src/controllers/api/admin/roleController.js`](../../../../src/controllers/api/admin/roleController.js) | `getAllRoles` |
| [`src/controllers/api/admin/userController.js`](../../../../src/controllers/api/admin/userController.js) | `editUser`, `editUserPassword`, `getAllUsers`, `registerUser` |
| [`src/controllers/api/authController.js`](../../../../src/controllers/api/authController.js) | `getCurrentUser`, `login`, `refreshAuthToken` |
| [`src/controllers/api/createDataTableListController.js`](../../../../src/controllers/api/createDataTableListController.js) | `createDataTableListController` |
| [`src/controllers/api/sales/clientController.js`](../../../../src/controllers/api/sales/clientController.js) | `confirmClientMerge`, `editClient`, `getAllClients`, `getClientMergePreview`, `getDuplicateClients`, `registerClient` |
| [`src/controllers/api/sales/reportController.js`](../../../../src/controllers/api/sales/reportController.js) | `exportClientReport` |
| [`src/controllers/api/warehouse/consumableController.js`](../../../../src/controllers/api/warehouse/consumableController.js) | `editConsumable`, `editConsumableStock`, `getAllConsumables`, `registerConsumable`, `removeConsumable` |
| [`src/controllers/api/warehouse/documentOperation.js`](../../../../src/controllers/api/warehouse/documentOperation.js) | `getDocumentOperation` |
| [`src/controllers/api/warehouse/documentReadHandler.js`](../../../../src/controllers/api/warehouse/documentReadHandler.js) | `buildDocumentReadHandler` |
| [`src/controllers/api/warehouse/fulfillmentStatusController.js`](../../../../src/controllers/api/warehouse/fulfillmentStatusController.js) | `getAllFulfillmentStatuses` |
| [`src/controllers/api/warehouse/goodsIssues/consumables/consumableGoodsIssueController.js`](../../../../src/controllers/api/warehouse/goodsIssues/consumables/consumableGoodsIssueController.js) | `editConsumableGoodsIssue`, `editConsumableGoodsIssueDetails`, `editConsumableGoodsIssueHeader`, `getAllConsumableGoodsIssues`, `getConsumableGoodsIssue`, `registerConsumableGoodsIssue`, `registerConsumableGoodsIssueDetailReturn`, `registerConsumableGoodsIssueDetails` |
| [`src/controllers/api/warehouse/goodsIssues/consumables/consumableGoodsIssueReportController.js`](../../../../src/controllers/api/warehouse/goodsIssues/consumables/consumableGoodsIssueReportController.js) | `exportConsumableGoodsIssueReportExcel` |
| [`src/controllers/api/warehouse/goodsIssues/materials/materialGoodsIssueController.js`](../../../../src/controllers/api/warehouse/goodsIssues/materials/materialGoodsIssueController.js) | `editMaterialGoodsIssue`, `editMaterialGoodsIssueDetails`, `editMaterialGoodsIssueHeader`, `getAllMaterialGoodsIssues`, `getMaterialGoodsIssue`, `registerMaterialGoodsIssue`, `registerMaterialGoodsIssueDetailReturn`, `registerMaterialGoodsIssueDetails` |
| [`src/controllers/api/warehouse/goodsIssues/materials/materialGoodsIssueReportController.js`](../../../../src/controllers/api/warehouse/goodsIssues/materials/materialGoodsIssueReportController.js) | `exportMaterialGoodsIssueReportExcel` |
| [`src/controllers/api/warehouse/goodsIssues/shared/goodsIssueHandlers.js`](../../../../src/controllers/api/warehouse/goodsIssues/shared/goodsIssueHandlers.js) | `buildAppendHandler`, `buildDetailsHandler`, `buildEditHandler`, `buildHeaderHandler`, `buildListHandler`, `buildReadHandler`, `buildRegisterHandler`, `buildReturnHandler` |
| [`src/controllers/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptController.js`](../../../../src/controllers/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptController.js) | `cancelConsumableGoodsReceiptDetail`, `correctConsumableGoodsReceiptDetail`, `editConsumableGoodsReceipt`, `getAllConsumableGoodsReceipts`, `getConsumableGoodsReceipt`, `registerConsumableGoodsReceipt` |
| [`src/controllers/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptReportController.js`](../../../../src/controllers/api/warehouse/goodsReceipts/consumables/consumableGoodsReceiptReportController.js) | `exportConsumableGoodsReceiptReportExcel` |
| [`src/controllers/api/warehouse/goodsReceipts/materials/materialGoodsReceiptController.js`](../../../../src/controllers/api/warehouse/goodsReceipts/materials/materialGoodsReceiptController.js) | `cancelMaterialGoodsReceiptDetail`, `correctMaterialGoodsReceiptDetail`, `editMaterialGoodsReceipt`, `getAllMaterialGoodsReceipts`, `getMaterialGoodsReceipt`, `registerMaterialGoodsReceipt` |
| [`src/controllers/api/warehouse/goodsReceipts/materials/materialGoodsReceiptReportController.js`](../../../../src/controllers/api/warehouse/goodsReceipts/materials/materialGoodsReceiptReportController.js) | `exportMaterialGoodsReceiptReportExcel` |
| [`src/controllers/api/warehouse/goodsReceipts/shared/goodsReceiptHandlers.js`](../../../../src/controllers/api/warehouse/goodsReceipts/shared/goodsReceiptHandlers.js) | `buildCancellationHandler`, `buildCorrectionHandler`, `buildEditHandler`, `buildListHandler`, `buildReadHandler`, `buildRegisterHandler` |
| [`src/controllers/api/warehouse/historicalDeliveryController.js`](../../../../src/controllers/api/warehouse/historicalDeliveryController.js) | `confirmHistoricalDeliveryBatch`, `previewHistoricalDeliveryBatch` |
| [`src/controllers/api/warehouse/inventoryImportController.js`](../../../../src/controllers/api/warehouse/inventoryImportController.js) | `applyInventoryImport`, `discardInventoryImport`, `exportInventoryImportErrors`, `getInventoryImportTemplate`, `prepareInventoryImport`, `readInventoryImport` |
| [`src/controllers/api/warehouse/issueExternalDirectoryController.js`](../../../../src/controllers/api/warehouse/issueExternalDirectoryController.js) | `listExternalIssueEntries`, `registerExternalIssueEntry`, `updateExternalIssueProvider` |
| [`src/controllers/api/warehouse/materialController.js`](../../../../src/controllers/api/warehouse/materialController.js) | `editMaterial`, `editMaterialStock`, `getAllMaterials`, `registerMaterial`, `removeMaterial` |
| [`src/controllers/api/warehouse/presentationController.js`](../../../../src/controllers/api/warehouse/presentationController.js) | `getAllPresentations` |
| [`src/controllers/api/warehouse/reasonController.js`](../../../../src/controllers/api/warehouse/reasonController.js) | `getAllReasons` |
| [`src/controllers/api/warehouse/reportController.js`](../../../../src/controllers/api/warehouse/reportController.js) | `buildGoodsIssueReportHandler`, `exportGoodsReceiptReportExcel`, `exportSupplierReportExcel`, `exportWarehouseReportExcel`, `exportWasteIssueReportExcel`, `exportWasteReportExcel` |
| [`src/controllers/api/warehouse/supplierArticleBarcodeController.js`](../../../../src/controllers/api/warehouse/supplierArticleBarcodeController.js) | `registerConsumableBarcode`, `registerMaterialBarcode` |
| [`src/controllers/api/warehouse/supplierController.js`](../../../../src/controllers/api/warehouse/supplierController.js) | `editSupplier`, `getAllSuppliers`, `registerSupplier` |
| [`src/controllers/api/warehouse/unitMeasureController.js`](../../../../src/controllers/api/warehouse/unitMeasureController.js) | `getAllUnitMeasures` |
| [`src/controllers/api/warehouse/wasteController.js`](../../../../src/controllers/api/warehouse/wasteController.js) | `editWaste`, `editWasteStock`, `getAllWastes`, `getWasteMaterialTemplates`, `registerWaste`, `registerWasteStockAddition` |
| [`src/controllers/api/warehouse/wasteIssueController.js`](../../../../src/controllers/api/warehouse/wasteIssueController.js) | `editWasteIssue`, `editWasteIssueDetails`, `editWasteIssueHeader`, `getAllWasteIssues`, `getWasteIssue`, `registerWasteIssue`, `registerWasteIssueDetailReturn`, `registerWasteIssueDetails` |

## Símbolos exportados por servicios

Este inventario enumera los nombres públicos declarados por los módulos bajo
`src/services`. No presenta cada export como regla de negocio ni sustituye el contrato
de la función: los parámetros, efectos, transacciones, errores y pruebas se documentan
sólo cuando aportan información que el código no expresa por sí mismo.

| Módulo | Símbolos exportados |
| --- | --- |
| [`src/services/admin/catalogService.js`](../../../../src/services/admin/catalogService.js) | `createCatalogEntry`, `findAllCatalogEntries`, `getManagedCatalog`, `updateCatalogEntry` |
| [`src/services/admin/departmentService.js`](../../../../src/services/admin/departmentService.js) | `findAllDepartments`, `findDepartmentById` |
| [`src/services/admin/person/personRules.js`](../../../../src/services/admin/person/personRules.js) | `isValidInternalClientAdvisor` |
| [`src/services/admin/person/personService.js`](../../../../src/services/admin/person/personService.js) | `createPerson`, `findAllPersons`, `findPersonById`, `updatePerson` |
| [`src/services/admin/reportService.js`](../../../../src/services/admin/reportService.js) | `findPersonReportRows`, `findUserReportRows` |
| [`src/services/admin/roleService.js`](../../../../src/services/admin/roleService.js) | `findAllRoles` |
| [`src/services/admin/userService.js`](../../../../src/services/admin/userService.js) | `createUser`, `findAllUsers`, `getLoggedUser`, `getUserIdByLogin`, `updateUser`, `updateUserPassword` |
| [`src/services/audit/auditService.js`](../../../../src/services/audit/auditService.js) | `isAuditWriteRequest`, `persistWriteAudit` |
| [`src/services/authService.js`](../../../../src/services/authService.js) | `getNewRefreshToken`, `loginUser` |
| [`src/services/document/referenceNumberService.js`](../../../../src/services/document/referenceNumberService.js) | `generateYearlyReferenceNumber`, `incrementNonYearlyReferenceNumberCounter`, `reserveYearlyReferenceNumbers`, `throwIfReferenceNumberAlreadyExists` |
| [`src/services/healthService.js`](../../../../src/services/healthService.js) | `checkDatabaseReady` |
| [`src/services/inventory/materialIdentity.js`](../../../../src/services/inventory/materialIdentity.js) | `getMaterialIdentityWidth` |
| [`src/services/inventory/movementHelpers.js`](../../../../src/services/inventory/movementHelpers.js) | `buildInventoryMovementDetail`, `buildMovementCostRelations`, `buildStockUpdateSummary` |
| [`src/services/inventory/movementQueryService.js`](../../../../src/services/inventory/movementQueryService.js) | `findAllConsumableMovements`, `findAllMaterialMovements`, `findAllWasteMovements` |
| [`src/services/inventory/movementService.js`](../../../../src/services/inventory/movementService.js) | `applyInventoryMovement`, `createInventoryMovement` |
| [`src/services/inventory/reportService.js`](../../../../src/services/inventory/reportService.js) | `findMovementReportRows` |
| [`src/services/inventory/stockHelpers.js`](../../../../src/services/inventory/stockHelpers.js) | `assertPieceQuantity`, `assertSufficientStock` |
| [`src/services/jwtService.js`](../../../../src/services/jwtService.js) | `generateAccessToken`, `generateRefreshToken`, `verifyAccessToken`, `verifyRefreshToken`, `verifyToken` |
| [`src/services/sales/clientMergeService.js`](../../../../src/services/sales/clientMergeService.js) | `listDuplicateClientGroups`, `mergeClients`, `previewClientMerge` |
| [`src/services/sales/clientService.js`](../../../../src/services/sales/clientService.js) | `createClient`, `findAllClients`, `findClientById`, `updateClient` |
| [`src/services/sales/reportService.js`](../../../../src/services/sales/reportService.js) | `findClientReportRows` |
| [`src/services/serviceErrorHandler.js`](../../../../src/services/serviceErrorHandler.js) | `executeServiceOperation`, `handleServiceError`, `resolveServiceError` |
| [`src/services/warehouse/adjustmentService.js`](../../../../src/services/warehouse/adjustmentService.js) | `calculateStockAdjustmentValues`, `createMaterialStockAdjustmentDocuments`, `createStockAdjustment` |
| [`src/services/warehouse/consumables/consumableService.js`](../../../../src/services/warehouse/consumables/consumableService.js) | `createConsumable`, `deleteConsumable`, `findAllConsumables`, `findConsumableBalances`, `updateConsumable`, `updateConsumableStock` |
| [`src/services/warehouse/consumables/consumableStockService.js`](../../../../src/services/warehouse/consumables/consumableStockService.js) | `activeConsumableOffers`, `allocateConsumableIssueStock`, `summarizeConsumableOffers` |
| [`src/services/warehouse/documentOperationService.js`](../../../../src/services/warehouse/documentOperationService.js) | `executeDocumentOperation` |
| [`src/services/warehouse/fulfillmentStatusService.js`](../../../../src/services/warehouse/fulfillmentStatusService.js) | `findAllFulfillmentStatuses`, `findFulfillmentStatusIdByName`, `findFulfillmentStatusIdsByName` |
| [`src/services/warehouse/goodsIssues/consumables/consumableGoodsIssueService.js`](../../../../src/services/warehouse/goodsIssues/consumables/consumableGoodsIssueService.js) | `appendConsumableGoodsIssueDetails`, `createConsumableGoodsIssue`, `findAllConsumableGoodsIssues`, `findConsumableGoodsIssueReportRows`, `returnConsumableGoodsIssueDetail`, `updateConsumableGoodsIssue`, `updateConsumableGoodsIssueDetails`, `updateConsumableGoodsIssueHeader` |
| [`src/services/warehouse/goodsIssues/detailReturns/goodsIssueReturnService.js`](../../../../src/services/warehouse/goodsIssues/detailReturns/goodsIssueReturnService.js) | `returnGoodsIssueDetail` |
| [`src/services/warehouse/goodsIssues/goodsIssueDetailSelect.js`](../../../../src/services/warehouse/goodsIssues/goodsIssueDetailSelect.js) | `GOODS_ISSUE_DETAIL_READ_SELECT`, `GOODS_ISSUE_DETAIL_SELECT` |
| [`src/services/warehouse/goodsIssues/goodsIssueDetailService.js`](../../../../src/services/warehouse/goodsIssues/goodsIssueDetailService.js) | `supplyGoodsIssue`, `updateGoodsIssueDetails` |
| [`src/services/warehouse/goodsIssues/goodsIssueFulfillmentRules.js`](../../../../src/services/warehouse/goodsIssues/goodsIssueFulfillmentRules.js) | `resolveGoodsIssueDetailFulfillmentStatusName` |
| [`src/services/warehouse/goodsIssues/goodsIssueHelpers.js`](../../../../src/services/warehouse/goodsIssues/goodsIssueHelpers.js) | `buildGoodsIssueContextWhere`, `buildGoodsIssueDetails` |
| [`src/services/warehouse/goodsIssues/goodsIssueRollCutService.js`](../../../../src/services/warehouse/goodsIssues/goodsIssueRollCutService.js) | `applyGoodsIssueRollCuts`, `returnGoodsIssueStrip` |
| [`src/services/warehouse/goodsIssues/goodsIssueService.js`](../../../../src/services/warehouse/goodsIssues/goodsIssueService.js) | `appendGoodsIssueDetails`, `createGoodsIssue`, `findAllGoodsIssues`, `updateGoodsIssue`, `updateGoodsIssueHeader` |
| [`src/services/warehouse/goodsIssues/materials/materialGoodsIssueService.js`](../../../../src/services/warehouse/goodsIssues/materials/materialGoodsIssueService.js) | `appendMaterialGoodsIssueDetails`, `createMaterialGoodsIssue`, `findAllMaterialGoodsIssues`, `findMaterialGoodsIssueReportRows`, `returnMaterialGoodsIssueDetail`, `updateMaterialGoodsIssue`, `updateMaterialGoodsIssueDetails`, `updateMaterialGoodsIssueHeader` |
| [`src/services/warehouse/goodsReceipts/consumables/consumableGoodsReceiptService.js`](../../../../src/services/warehouse/goodsReceipts/consumables/consumableGoodsReceiptService.js) | `cancelConsumableGoodsReceiptDetailLine`, `correctConsumableGoodsReceiptDetailLine`, `createConsumableGoodsReceipt`, `findAllConsumableGoodsReceipts`, `findConsumableGoodsReceiptReportRows`, `updateConsumableGoodsReceipt` |
| [`src/services/warehouse/goodsReceipts/detailChanges/goodsReceiptCancellationService.js`](../../../../src/services/warehouse/goodsReceipts/detailChanges/goodsReceiptCancellationService.js) | `cancelGoodsReceiptDetailLine` |
| [`src/services/warehouse/goodsReceipts/detailChanges/goodsReceiptCorrectionService.js`](../../../../src/services/warehouse/goodsReceipts/detailChanges/goodsReceiptCorrectionService.js) | `correctGoodsReceiptDetailLine` |
| [`src/services/warehouse/goodsReceipts/detailChanges/goodsReceiptDetailChangeService.js`](../../../../src/services/warehouse/goodsReceipts/detailChanges/goodsReceiptDetailChangeService.js) | `GOODS_RECEIPT_DETAIL_STATUS`, `createGoodsReceiptDetailChange`, `createGoodsReceiptDetailChangeMovementAndUpdateStock`, `findReceiptDetailForChange`, `resolveGoodsReceiptDetailChangeError` |
| [`src/services/warehouse/goodsReceipts/goodsReceiptHelpers.js`](../../../../src/services/warehouse/goodsReceipts/goodsReceiptHelpers.js) | `GOODS_RECEIPT_DETAIL_INCLUDE`, `buildGoodsReceiptContextWhere`, `buildGoodsReceiptDetails`, `buildGoodsReceiptStockOffers`, `calculateGoodsReceiptDetail`, `calculateGoodsReceiptTotals`, `prepareGoodsReceiptDetails` |
| [`src/services/warehouse/goodsReceipts/goodsReceiptInvoiceService.js`](../../../../src/services/warehouse/goodsReceipts/goodsReceiptInvoiceService.js) | `assertGoodsReceiptInvoiceAvailable` |
| [`src/services/warehouse/goodsReceipts/goodsReceiptReportService.js`](../../../../src/services/warehouse/goodsReceipts/goodsReceiptReportService.js) | `findGoodsReceiptReportRows` |
| [`src/services/warehouse/goodsReceipts/goodsReceiptReportSummary.js`](../../../../src/services/warehouse/goodsReceipts/goodsReceiptReportSummary.js) | `buildMonthlyGoodsReceiptSummary`, `createMonthlyGoodsReceiptSummary` |
| [`src/services/warehouse/goodsReceipts/goodsReceiptService.js`](../../../../src/services/warehouse/goodsReceipts/goodsReceiptService.js) | `createGoodsReceipt`, `findAllGoodsReceipts`, `updateGoodsReceipt` |
| [`src/services/warehouse/goodsReceipts/goodsReceiptTotalsService.js`](../../../../src/services/warehouse/goodsReceipts/goodsReceiptTotalsService.js) | `cancelGoodsReceiptDetailAndTotals`, `correctGoodsReceiptDetailAndTotals`, `createGoodsReceiptDetailsAndUpdateTotals` |
| [`src/services/warehouse/goodsReceipts/materials/materialGoodsReceiptService.js`](../../../../src/services/warehouse/goodsReceipts/materials/materialGoodsReceiptService.js) | `cancelMaterialGoodsReceiptDetailLine`, `correctMaterialGoodsReceiptDetailLine`, `createMaterialGoodsReceipt`, `findAllMaterialGoodsReceipts`, `findMaterialGoodsReceiptReportRows`, `updateMaterialGoodsReceipt` |
| [`src/services/warehouse/imports/articleImportService.js`](../../../../src/services/warehouse/imports/articleImportService.js) | `articleImportSnapshot`, `validateArticleImportRows`, `writeArticleImport` |
| [`src/services/warehouse/imports/inventoryImportCleanup.js`](../../../../src/services/warehouse/imports/inventoryImportCleanup.js) | `expireInventoryImportDrafts`, `startInventoryImportCleanup` |
| [`src/services/warehouse/imports/inventoryImportConfig.js`](../../../../src/services/warehouse/imports/inventoryImportConfig.js) | `authorizeInventoryImport`, `getImportConfig`, `importUnitLabel`, `inventoryImportColumnLabel` |
| [`src/services/warehouse/imports/inventoryImportContext.js`](../../../../src/services/warehouse/imports/inventoryImportContext.js) | `importCatalogValue`, `importKey`, `importText`, `loadInventoryImportContext`, `loadMaterialImportCatalogs`, `materialImportIdentity`, `wasteImportIdentity` |
| [`src/services/warehouse/imports/inventoryImportService.js`](../../../../src/services/warehouse/imports/inventoryImportService.js) | `cancelInventoryImport`, `confirmInventoryImport`, `getInventoryImport`, `getInventoryImportErrors`, `previewInventoryImport` |
| [`src/services/warehouse/imports/inventoryImportTemplateService.js`](../../../../src/services/warehouse/imports/inventoryImportTemplateService.js) | `createInventoryImportTemplate` |
| [`src/services/warehouse/imports/inventoryImportValidationService.js`](../../../../src/services/warehouse/imports/inventoryImportValidationService.js) | `validateInventoryImportRows` |
| [`src/services/warehouse/imports/inventoryImportWriteService.js`](../../../../src/services/warehouse/imports/inventoryImportWriteService.js) | `writeInventoryImport` |
| [`src/services/warehouse/imports/inventoryStockCountTemplate.js`](../../../../src/services/warehouse/imports/inventoryStockCountTemplate.js) | `assertInventoryStockCountTemplateIsCurrent`, `sealInventoryStockCountTemplate` |
| [`src/services/warehouse/imports/inventoryStockCountValidationService.js`](../../../../src/services/warehouse/imports/inventoryStockCountValidationService.js) | `isBlankStockCount`, `validateInventoryStockCountRows` |
| [`src/services/warehouse/imports/inventoryWorkbookService.js`](../../../../src/services/warehouse/imports/inventoryWorkbookService.js) | `processInventoryWorkbook` |
| [`src/services/warehouse/inventoryOperationService.js`](../../../../src/services/warehouse/inventoryOperationService.js) | `executeInventoryOperation`, `markInventoryOperationRejected` |
| [`src/services/warehouse/issues/historicalDeliverySelect.js`](../../../../src/services/warehouse/issues/historicalDeliverySelect.js) | `HISTORICAL_DELIVERY_SELECT` |
| [`src/services/warehouse/issues/historicalDeliveryService.js`](../../../../src/services/warehouse/issues/historicalDeliveryService.js) | `confirmHistoricalDeliveries`, `previewHistoricalDeliveries` |
| [`src/services/warehouse/issues/historicalReturnRules.js`](../../../../src/services/warehouse/issues/historicalReturnRules.js) | `assertHistoricalPhysicalReturn` |
| [`src/services/warehouse/issues/issueAccessService.js`](../../../../src/services/warehouse/issues/issueAccessService.js) | `assertIssueDepartmentAccess`, `assertIssueExternalAccess`, `buildIssueDepartmentWhere`, `resolveIssueImmediateSupply` |
| [`src/services/warehouse/issues/issueExternalDirectoryService.js`](../../../../src/services/warehouse/issues/issueExternalDirectoryService.js) | `createIssueExternalEntry`, `editExternalIssueProvider`, `listIssueExternalEntries` |
| [`src/services/warehouse/issues/issueFulfillmentRules.js`](../../../../src/services/warehouse/issues/issueFulfillmentRules.js) | `assertIssueCanAppendDetails`, `assertIssueNotCanceled`, `assertIssueNotHistorical`, `resolveIssueDetailFulfillmentStatus`, `resolveIssueDocumentEdit`, `resolveIssueFulfillmentStatus` |
| [`src/services/warehouse/issues/issueHeaderService.js`](../../../../src/services/warehouse/issues/issueHeaderService.js) | `EXTERNAL_ISSUE_DESTINATION_SELECT`, `resolveIssueHeaderData` |
| [`src/services/warehouse/issues/issueReturnAllocationService.js`](../../../../src/services/warehouse/issues/issueReturnAllocationService.js) | `resolveIssueReturnAllocations` |
| [`src/services/warehouse/issues/issueRollStrips.js`](../../../../src/services/warehouse/issues/issueRollStrips.js) | `groupIssueRollStrips` |
| [`src/services/warehouse/issues/issueSupplyRules.js`](../../../../src/services/warehouse/issues/issueSupplyRules.js) | `buildInitialIssueSupplyDetails`, `resolveIssueSupplyChange` |
| [`src/services/warehouse/materials/inventorySkuService.js`](../../../../src/services/warehouse/materials/inventorySkuService.js) | `currentInventorySku`, `inventorySkuLookupSelect`, `inventorySkuSelect`, `updateInventorySku` |
| [`src/services/warehouse/materials/materialBarcodeFilters.js`](../../../../src/services/warehouse/materials/materialBarcodeFilters.js) | `barcodeTextMatch`, `materialBarcodeMatch` |
| [`src/services/warehouse/materials/materialCatalogService.js`](../../../../src/services/warehouse/materials/materialCatalogService.js) | `createMaterialCatalogEntry`, `deleteMaterialCatalogEntry`, `findMaterialBarcodeDirectory`, `findMaterialCatalog`, `findMaterialCatalogEntries`, `findMaterialsWithPendingOperations`, `materialCatalogIdentityChanged`, `materialCatalogSpecificationChanged`, `updateMaterialCatalogEntry` |
| [`src/services/warehouse/materials/materialDocumentSnapshot.js`](../../../../src/services/warehouse/materials/materialDocumentSnapshot.js) | `MATERIAL_DOCUMENT_DISPLAY_SELECT`, `MATERIAL_SPECIFICATION_SELECT`, `assertMaterialDetailMatchesInventory`, `createMaterialSpecification`, `getMaterialDetailSpecification`, `materialDetailTypeWhere`, `materialDocumentDetailsWhere` |
| [`src/services/warehouse/materials/materialHelpers.js`](../../../../src/services/warehouse/materials/materialHelpers.js) | `DEFAULT_MATERIAL_SNAPSHOT_SELECT`, `assertMaterialRollReference`, `buildMaterialData`, `findMaterialByIdentity`, `getMaterialMeasurementError`, `prepareMaterialData`, `throwMaterialWriteError`, `withRetry` |
| [`src/services/warehouse/materials/materialMergeService.js`](../../../../src/services/warehouse/materials/materialMergeService.js) | `mergeMaterials`, `previewMaterialMerge`, `suggestMaterialMerges` |
| [`src/services/warehouse/materials/materialService.js`](../../../../src/services/warehouse/materials/materialService.js) | `createMaterial`, `deleteMaterial`, `existsMaterial`, `findAllMaterials`, `findMaterialsSnapshot`, `updateMaterial`, `updateMaterialStock` |
| [`src/services/warehouse/materials/supplierArticleBarcodeService.js`](../../../../src/services/warehouse/materials/supplierArticleBarcodeService.js) | `registerSupplierArticleBarcode` |
| [`src/services/warehouse/materials/supplierMaterialService.js`](../../../../src/services/warehouse/materials/supplierMaterialService.js) | `SUPPLIER_MATERIAL_DETAIL_SELECT`, `createSupplierMaterial`, `ensureSupplierMaterials`, `existsDeletableSupplierMaterial`, `findAllSupplierMaterials`, `findMaterialsWithUsage`, `findSupplierMaterialById`, `findSupplierMaterialByIds`, `findSupplierMaterialsSnapshot` |
| [`src/services/warehouse/materials/supplierMaterialStockService.js`](../../../../src/services/warehouse/materials/supplierMaterialStockService.js) | `adjustSupplierMaterialStock`, `findSupplierMaterialsForStockMovement`, `updateSupplierMaterialStock` |
| [`src/services/warehouse/presentationService.js`](../../../../src/services/warehouse/presentationService.js) | `findAllPresentations`, `findUniquePresentation` |
| [`src/services/warehouse/reasonService.js`](../../../../src/services/warehouse/reasonService.js) | `INITIAL_STOCK_REASON_NAME`, `findAllReasons`, `findGoodsReceiptDetailChangeReason`, `findInitialStockAdjustmentReason` |
| [`src/services/warehouse/reportService.js`](../../../../src/services/warehouse/reportService.js) | `findConsumableSummaryReportRows`, `findGoodsIssueReportRows`, `findSupplierReportRows`, `findWarehouseReportRows`, `findWasteIssueReportRows`, `findWasteReportRows`, `readInventorySnapshot` |
| [`src/services/warehouse/stockAdjustmentDocument.js`](../../../../src/services/warehouse/stockAdjustmentDocument.js) | `buildAppliedAdjustmentHeader` |
| [`src/services/warehouse/supplierService.js`](../../../../src/services/warehouse/supplierService.js) | `createSupplier`, `findAllSuppliers`, `findUniqueSupplier`, `updateSupplier` |
| [`src/services/warehouse/unitMeasureService.js`](../../../../src/services/warehouse/unitMeasureService.js) | `findAllUnitMeasures`, `findUniqueUnitMeasure` |
| [`src/services/warehouse/wasteIssues/detailReturns/wasteIssueReturnService.js`](../../../../src/services/warehouse/wasteIssues/detailReturns/wasteIssueReturnService.js) | `returnWasteIssueDetail` |
| [`src/services/warehouse/wasteIssues/wasteIssueDetailService.js`](../../../../src/services/warehouse/wasteIssues/wasteIssueDetailService.js) | `supplyWasteIssue`, `updateWasteIssueDetails` |
| [`src/services/warehouse/wasteIssues/wasteIssueFulfillmentService.js`](../../../../src/services/warehouse/wasteIssues/wasteIssueFulfillmentService.js) | `findWasteIssueFulfillmentStatusIds` |
| [`src/services/warehouse/wasteIssues/wasteIssueHelpers.js`](../../../../src/services/warehouse/wasteIssues/wasteIssueHelpers.js) | `WASTE_ISSUE_INCLUDE`, `assertDistinctWholeWastes`, `assertWasteRollCanBeCut`, `buildWasteIssueDetails`, `normalizeWasteIssueResponse`, `resolveWasteIssueHeaderData` |
| [`src/services/warehouse/wasteIssues/wasteIssueRollCutService.js`](../../../../src/services/warehouse/wasteIssues/wasteIssueRollCutService.js) | `applyWasteIssueRollCuts`, `buildWasteStripReturnMovement` |
| [`src/services/warehouse/wasteIssues/wasteIssueService.js`](../../../../src/services/warehouse/wasteIssues/wasteIssueService.js) | `appendWasteIssueDetails`, `createWasteIssue`, `findAllWasteIssues`, `updateWasteIssue`, `updateWasteIssueHeader` |
| [`src/services/warehouse/wastes/measuredWastePieceService.js`](../../../../src/services/warehouse/wastes/measuredWastePieceService.js) | `resolveMeasuredWastePiece` |
| [`src/services/warehouse/wastes/wasteHelpers.js`](../../../../src/services/warehouse/wastes/wasteHelpers.js) | `assertWasteMaterialReference`, `prepareWasteMeasurements` |
| [`src/services/warehouse/wastes/wasteInventoryService.js`](../../../../src/services/warehouse/wastes/wasteInventoryService.js) | `applyWasteStockChanges` |
| [`src/services/warehouse/wastes/wasteMaterialService.js`](../../../../src/services/warehouse/wastes/wasteMaterialService.js) | `findWasteMaterialTemplates` |
| [`src/services/warehouse/wastes/wasteMovementService.js`](../../../../src/services/warehouse/wastes/wasteMovementService.js) | `applyWasteMovement`, `createWasteMovement` |
| [`src/services/warehouse/wastes/wasteReportSummary.js`](../../../../src/services/warehouse/wastes/wasteReportSummary.js) | `buildWasteReportSummary`, `createWasteReportSummary` |
| [`src/services/warehouse/wastes/wasteService.js`](../../../../src/services/warehouse/wastes/wasteService.js) | `addWasteStock`, `createWaste`, `findAllWastes`, `updateWaste`, `updateWasteStock` |
| [`src/services/warehouse/wastes/wasteStockAdjustmentService.js`](../../../../src/services/warehouse/wastes/wasteStockAdjustmentService.js) | `calculateWasteStockAdjustmentValues`, `registerWasteStockAdjustment`, `registerWasteStockAdjustmentDocument` |
| [`src/services/warehouse/wastes/wasteStockEntryService.js`](../../../../src/services/warehouse/wastes/wasteStockEntryService.js) | `registerWasteStockEntriesBatch`, `registerWasteStockEntry` |

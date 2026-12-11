<a id="cu-cat-27"></a>
# `CU-CAT-27` — Unificar artículos seleccionados manualmente

## Participantes y trazabilidad

| Alias | Rol visual | Archivo de implementación |
| --- | --- | --- |
| `Route` | boundary | [`catalogApiRoute.js`](../../../../../../src/routes/api/admin/catalogApiRoute.js) |
| `Auth` | control | [`authMiddleware.js`](../../../../../../src/middleware/authMiddleware.js) |
| `Controller` | control | [`materialMergeController.js`](../../../../../../src/controllers/api/admin/materialMergeController.js) |
| `Domain` | control | [`materialMergeService.js`](../../../../../../src/services/warehouse/materials/materialMergeService.js) |
| `Audit` | control | [`auditService.js`](../../../../../../src/services/audit/auditService.js) |
| `ErrorHandler` | control | [`errorMiddleware.js`](../../../../../../src/middleware/errorMiddleware.js) |

## Secuencia de implementación

```mermaid
sequenceDiagram
    autonumber
    participant Client as Cliente HTTP / web
    participant Route@{ "type": "boundary" } as catalogApiRoute.js
    participant Auth@{ "type": "control" } as authMiddleware.js
    participant Controller@{ "type": "control" } as materialMergeController.js
    participant Domain@{ "type": "control" } as materialMergeService.js
    participant Prisma@{ "type": "database" } as Prisma / PostgreSQL
    participant Audit@{ "type": "control" } as auditService.js
    participant ErrorHandler@{ "type": "control" } as errorMiddleware.js

    Client->>Route: GET /api/admin/catalogs/materials/:id/merge-preview?targetId
    Route->>Auth: verifyApiTokenRequired y autorización de catálogo
    Route->>Auth: authorizeUserApi(PERMISSIONS.MATERIALS_MERGE)
    break Autenticación o permiso rechazado
        Auth-->>Client: HTTP 401 INVALID_AUTH o HTTP 403 FORBIDDEN
    end
    Route->>Controller: getMaterialMergePreview(req, res)
    Controller->>Domain: previewMaterialMerge({ sourceId, targetId })
    Domain->>Prisma: Leer artículos, ofertas y conteos de referencias
    Prisma-->>Domain: Datos de ambos artículos y sus referencias
    alt Artículos inexistentes, incompatibles o IDs inválidos
        Domain-->>Controller: throw AppError
        Controller->>ErrorHandler: next(error)
        ErrorHandler-->>Client: HTTP 400 o HTTP 409
    else Vista previa calculada
        Domain-->>Controller: Identidades, ofertas, referencias y revisión
        Controller-->>Client: HTTP 200 { source, target, revision, offers, references }
    end

    Client->>Route: POST /api/admin/catalogs/materials/:id/merge
    Route->>Auth: verifyApiTokenRequired y autorización de catálogo
    Route->>Auth: authorizeUserApi(PERMISSIONS.MATERIALS_MERGE)
    Route->>Controller: confirmMaterialMerge(req, res)
    Controller->>Domain: mergeMaterials({ sourceId, targetId, expectedRevision, reason, audit })
    activate Domain
    Domain->>Prisma: BEGIN; bloquear artículos y ofertas; comprobar revisión
    alt Datos obsoletos, no compatibles o entrada inválida
        Prisma-->>Domain: Error o revisión distinta
        Domain->>Prisma: ROLLBACK
        Domain-->>Controller: throw AppError
        Controller->>ErrorHandler: next(error)
        ErrorHandler-->>Client: HTTP 400 o HTTP 409
    else Revisión vigente
        Domain->>Prisma: Consolidar ofertas, reasignar referencias y retirar origen
        Domain->>Audit: persistWriteAudit({ req, db: tx, changes })
        Audit->>Prisma: Registrar auditoría dentro de tx
        Prisma-->>Audit: Auditoría persistida
        Audit-->>Domain: Auditoría registrada
        Domain->>Prisma: COMMIT
        Domain-->>Controller: { movedOffers, movedReferences, combinedOffers }
        Controller-->>Client: HTTP 200 { code: MERGED_MATERIAL, ...result }
    end
    deactivate Domain
```

Contrato funcional: [CU-CAT-27](../../../../../../../front/docs/requirements/use-cases/catalogs/cu-cat-27.md). Pruebas: [`materialMergeControllerDbTest.js`](../../../../../../tests/integration/controllers/materialMergeControllerDbTest.js) y [`catalogApiRouteTest.js`](../../../../../../tests/unit/routes/api/admin/catalogApiRouteTest.js).

<a id="cu-cat-27"></a>
# `CU-CAT-27` — Unificar artículos seleccionados manualmente

**Patrones:** [Contexto transaccional](../../../development/design-and-construction-patterns/09-context-transactional-and-consistency-atomic.md) y [auditoría transversal](../../../development/design-and-construction-patterns/11-audit-trail-cross-cutting.md).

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
    Route->>Auth: verifyApiTokenRequired(req, res, next)
    Route->>Auth: authorizeUserApi(PERMISSIONS.MATERIALS_MERGE)
    break Autenticación o permiso rechazado
        Auth-->>Client: HTTP 401 INVALID_AUTH o HTTP 403 FORBIDDEN
    end
    Route->>Controller: getMaterialMergePreview(req, res)
    Controller->>Domain: previewMaterialMerge({ sourceId, targetId })
    Domain->>Prisma: material.findMany(query)
    Prisma-->>Domain: findMany(): Promise[Object[]]
    Domain->>Prisma: supplierMaterial.findMany(query)
    Prisma-->>Domain: findMany(): Promise[Object[]]
    alt Artículos inexistentes, incompatibles o IDs inválidos
        Domain-->>Controller: throw AppError
        Controller->>ErrorHandler: next(error)
        ErrorHandler-->>Client: HTTP 400 o HTTP 409
    else Vista previa calculada
        Domain-->>Controller: previewMaterialMerge(): Promise[Object]
        Controller-->>Client: HTTP 200 { source, target, revision, offers, references }
    end

    Client->>Route: POST /api/admin/catalogs/materials/:id/merge
    Route->>Auth: verifyApiTokenRequired(req, res, next)
    Route->>Auth: authorizeUserApi(PERMISSIONS.MATERIALS_MERGE)
    Route->>Controller: confirmMaterialMerge(req, res)
    Controller->>Domain: mergeMaterials({ sourceId, targetId, expectedRevision, reason, audit })
    activate Domain
    Domain->>Prisma: $transaction(callback, options)
    Note over Domain,Prisma: Bloquea artículos y ofertas con consultas FOR UPDATE y comprueba la revisión
    alt Datos obsoletos, no compatibles o entrada inválida
        Prisma-->>Domain: Error o revisión distinta
        Note over Domain,Prisma: La transacción revierte al propagar el error
        Domain-->>Controller: throw AppError
        Controller->>ErrorHandler: next(error)
        ErrorHandler-->>Client: HTTP 400 o HTTP 409
    else Revisión vigente
        Domain->>Domain: mergeOffers(tx, plan)
        Domain->>Domain: moveReferences(tx, source, target, references)
        Domain->>Prisma: material.delete(query)
        Domain->>Audit: persistWriteAudit({ req, db: tx, changes })
        Audit->>Prisma: criticalWriteAudit.create(query)
        Prisma-->>Audit: create(): Promise[Object]
        Audit-->>Domain: persistWriteAudit(): Promise[Object]
        Prisma-->>Domain: $transaction(): Promise[Object]
        Domain-->>Controller: mergeMaterials(): Promise[Object]
        Controller-->>Client: HTTP 200 { code: MERGED_MATERIAL, ...result }
    end
    deactivate Domain
```

Contrato funcional: [CU-CAT-27](../../../../../../../front/docs/requirements/use-cases/catalogs/cu-cat-27.md). Pruebas: [`materialMergeControllerDbTest.js`](../../../../../../tests/integration/controllers/materialMergeControllerDbTest.js) y [`catalogApiRouteTest.js`](../../../../../../tests/unit/routes/api/admin/catalogApiRouteTest.js).

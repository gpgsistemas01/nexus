<a id="cu-sal-09"></a>
# `CU-SAL-09` — Crear salida de merma

**Patrones:** `[BE-P01](../../../development/design-and-construction-patterns/03-patterns-in-code.md#pipeline-dto-y-políticas-declarativas)`, `[BE-P03](../../../development/design-and-construction-patterns/03-patterns-in-code.md#transacción-eventos-y-auditoría)`, `[BE-P04](../../../development/design-and-construction-patterns/03-patterns-in-code.md#transacción-eventos-y-auditoría)`.

## Participantes y trazabilidad

Cada línea de vida técnica corresponde a un único archivo de implementación, indicado
por su alias en la tabla. Dos archivos distintos usan participantes distintos. Los actores,
el navegador y la frontera de persistencia son elementos externos, no archivos del proyecto.
Los retornos representan el resultado o error de la función ejecutada en el archivo indicado.
La composición incluye también los archivos de configuración, construcción y reexport: cada
uno tiene un nodo propio, aunque no ejecute una delegación durante la petición.

| Alias | Rol visual | Archivo de implementación |
| --- | --- | --- |
| `Route` | boundary | [`wasteIssueApiRoute.js`](../../../../../../src/routes/api/warehouse/wasteIssueApiRoute.js) |
| `Auth` | control | [`authMiddleware.js`](../../../../../../src/middleware/authMiddleware.js) |
| `Validator` | control | [`validatorMiddleware.js`](../../../../../../src/middleware/validatorMiddleware.js) |
| `Controller` | control | [`wasteIssueController.js`](../../../../../../src/controllers/api/warehouse/wasteIssueController.js) |
| `IssueDto` | control | [`wasteIssueDTO.js`](../../../../../../src/dtos/wasteIssueDTO.js) |
| `Domain` | control | [`wasteIssueService.js`](../../../../../../src/services/warehouse/wasteIssues/wasteIssueService.js) |
| `Operation` | control | [`serviceErrorHandler.js`](../../../../../../src/services/serviceErrorHandler.js) |
| `Fulfillment` | control | [`wasteIssueFulfillmentService.js`](../../../../../../src/services/warehouse/wasteIssues/wasteIssueFulfillmentService.js) |
| `Header` | control | [`issueHeaderService.js`](../../../../../../src/services/warehouse/issues/issueHeaderService.js) |
| `Stock` | control | [`stockQuantity.js`](../../../../../../src/shared/inventory/stockQuantity.js) |
| `Reference` | control | [`referenceNumberService.js`](../../../../../../src/services/document/referenceNumberService.js) |
| `ErrorHandler` | control | [`errorMiddleware.js`](../../../../../../src/middleware/errorMiddleware.js) |
| `ValidationRules` | control | [`wasteIssueValidations.js`](../../../../../../src/validators/forms/wasteIssueValidations.js) |
| `Formatter` | control | [`formattersUtils.js`](../../../../../../src/utils/formattersUtils.js) |
| `Receipts` | control | [`documentOperationService.js`](../../../../../../src/services/warehouse/documentOperationService.js) |
| `FileBaseRepository` | control | [`baseRepository.js`](../../../../../../src/repository/baseRepository.js) |
| `FileDatabaseUrl` | control | [`databaseUrl.js`](../../../../../../src/lib/databaseUrl.js) |
| `FilePrisma` | control | [`prisma.js`](../../../../../../src/lib/prisma.js) |

## Composición de archivos

Los archivos que construyen, configuran o reexportan funciones aparecen como componentes
individuales. Las flechas representan imports reales, resueltos al cargar los módulos;
las llamadas durante la operación se muestran en las secuencias siguientes. Cada nombre
identifica un archivo y la tabla conserva su ruta completa.

```mermaid
flowchart TB
    subgraph Component0["Backend"]
        FileDatabaseUrl["databaseUrl.js"]
        FilePrisma["prisma.js"]
        FileBaseRepository["baseRepository.js"]
    end
    FilePrisma -->|import| FileDatabaseUrl
    FileBaseRepository -->|import| FilePrisma
```

## Secuencia de implementación

```mermaid
sequenceDiagram
    autonumber
    participant Client as Cliente HTTP / web
    participant Route@{ "type": "boundary" } as wasteIssueApiRoute.js
    participant Auth@{ "type": "control" } as authMiddleware.js
    participant ValidationRules@{ "type": "control" } as wasteIssueValidations.js
    participant Validator@{ "type": "control" } as validatorMiddleware.js
    participant Controller@{ "type": "control" } as wasteIssueController.js

    Client->>Route: POST /api/warehouse/waste-issues
    Route->>Auth: verifyApiTokenRequired(req, res, next)
    break Token ausente o inválido
        Auth-->>Client: HTTP 401 INVALID_AUTH
    end
    Route->>ValidationRules: wasteIssueValidation[] — cadena ejecutada por Express
    Route->>Validator: validate(req, res, next)
    break Validación rechazada
        Validator-->>Client: HTTP 400 { errors }
    end
    Route->>Auth: authorizeUserApi(PERMISSIONS.WASTE_ISSUES_MANAGE)(req, res, next)
    break Identidad no vigente o permiso denegado
        Auth-->>Client: HTTP 401 INVALID_AUTH o HTTP 403 FORBIDDEN
    end
    Route->>Controller: registerWasteIssue(req, res)
    activate Controller
        Controller-->>Client: HTTP 201 { wasteIssue, code: CREATED_WASTE_ISSUE }
    deactivate Controller
```

## Detalle de coordinación del controller

Continúa la colaboración anterior. Conserva el orden de los mensajes del código y
separa los archivos que ejecutan esta parte del recorrido; los otros detalles del caso
completan las llamadas a helpers y la propagación del resultado.

```mermaid
sequenceDiagram
    autonumber
    participant Client as Cliente HTTP / web
    participant Controller@{ "type": "control" } as wasteIssueController.js
    participant Formatter@{ "type": "control" } as formattersUtils.js
    participant IssueDto@{ "type": "control" } as DTO funcional<br/>wasteIssueDTO.js
    participant Domain@{ "type": "control" } as wasteIssueService.js
    participant Operation@{ "type": "control" } as serviceErrorHandler.js
    participant Fulfillment@{ "type": "control" } as wasteIssueFulfillmentService.js
    participant Header@{ "type": "control" } as issueHeaderService.js
    participant Stock@{ "type": "control" } as stockQuantity.js
    participant Reference@{ "type": "control" } as referenceNumberService.js
    participant Prisma@{ "type": "database" } as Prisma / PostgreSQL
    participant ErrorHandler@{ "type": "control" } as errorMiddleware.js

    participant Receipts@{ "type": "control" } as documentOperationService.js

    activate Controller

    Controller->>IssueDto: createWasteIssueDtoForRegister(req.body)
    activate IssueDto
    IssueDto-->>Controller: createWasteIssueDtoForRegister(): Object (wasteIssueDto)
    deactivate IssueDto
    Controller->>Formatter: sanitizeEmptyStrings(wasteIssueDto)
    Controller->>Domain: createWasteIssue({ wasteIssueDto: sanitizedWasteIssueDto, userId: req.user.id })
    activate Domain
    Domain->>Operation: executeServiceOperation({ action, fallbackError })
    Domain->>Receipts: executeDocumentOperation({ operation, command }, execute)
    Receipts->>Prisma: db.$transaction(async tx => ...)
    Note over Receipts,Prisma: Si la clave ya está confirmada se devuelve el resultado guardado.<br/>El nuevo recibo y la auditoría se confirman con los cambios.
    Receipts->>Domain: createWasteIssueInTransaction({ tx, wasteIssueDto, userId })
    alt Datos relacionados, detalles y persistencia válidos
        Domain->>Fulfillment: findWasteIssueFulfillmentStatusIds(tx)
        Fulfillment->>Prisma: tx.fulfillmentStatus.findMany(...)
        activate Prisma
        Prisma-->>Fulfillment: findMany(): Promise[FulfillmentStatus[]]
        deactivate Prisma
        Fulfillment-->>Domain: findWasteIssueFulfillmentStatusIds(): Promise[Map]
        Domain->>Domain: buildWasteIssueDetails({ tx, details: requestedDetails, fulfillmentStatusId: pendingStatusId })
        Domain->>Prisma: tx.waste.findMany({ id: uniqueIds, isActive: true })
        activate Prisma
        Prisma-->>Domain: findMany(): Promise[Waste[]]
        deactivate Prisma
        loop Cada detalle solicitado
            Domain->>Stock: calculateConvertedQuantity({ quantity, base, height })
            activate Stock
            Stock-->>Domain: calculateConvertedQuantity(): number
            deactivate Stock
    end
        Domain->>Header: resolveIssueHeaderData({ tx, requesterId, advisorId, departmentId, clientId, issueData, statusName: APPROVED })
        activate Header
        Header-->>Domain: resolveIssueHeaderData(): Promise[Object]
        deactivate Header
        Note over Domain: WASTE_ISSUE corresponde al prefijo SME
        Domain->>Reference: generateYearlyReferenceNumber({ type: WASTE_ISSUE, tx })
        Reference->>Prisma: tx.referenceNumberCounter.upsert(...)
        activate Prisma
        Prisma-->>Reference: upsert(): Promise[ReferenceNumberCounter]
        deactivate Prisma
        Reference-->>Domain: generateYearlyReferenceNumber(): Promise[string]
        Domain->>Prisma: tx.wasteIssue.create({ headerData, referenceNumber, createdBy, fulfillmentStatus: PENDING, details })
        activate Prisma
        Prisma-->>Domain: create(): Promise[WasteIssue]
        deactivate Prisma
        opt Surtido automático de Almacén o solicitado por Sistemas
            Note over Domain,Prisma: supplyWasteIssue reutiliza tx: detalles, stock y movimiento.<br/>Un fallo revierte también el alta.
        end
        Prisma-->>Domain: commit
        Domain-->>Operation: createWasteIssueInTransaction(): Promise[WasteIssue]
        Operation-->>Domain: executeServiceOperation(): Promise[WasteIssue]
        Domain-->>Controller: createWasteIssue(): Promise[WasteIssue]
        Controller-->>Client: HTTP 201 { wasteIssue, code: CREATED_WASTE_ISSUE }
    else Merma repetida o inactiva, encabezado inválido, referencia o persistencia fallida
        Prisma-->>Domain: rollback
        Domain-->>Controller: throw AppError { code, message, meta, statusCode }
        Controller->>ErrorHandler: next(error)
        ErrorHandler-->>Client: res.status(error.statusCode).json({ code, message, meta })
    end
    deactivate Domain
    deactivate Controller
```

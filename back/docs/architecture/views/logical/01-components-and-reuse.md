# 1. Componentes y contratos de la API

La vista muestra componentes y dependencias. El orden de las peticiones pertenece a
la [vista de procesos](../processes/index.md).

<a id="componentes-y-conexión-entre-frontend-y-backend"></a>
## Componentes y dependencias

**Componentes y contratos con clasificadores UML en Mermaid:** `DIA-ARQ-CMP-001`.

### Consumidor y contrato HTTP

```mermaid
---
config:
  class:
    hideEmptyMembersBox: true
---
classDiagram
    direction TB
    namespace ConsumidorAPI {
        class HttpClient { <<component>> }
    }
    namespace Backend {
        class OperationalAPI { <<component>> }
    }
    class ApiHTTP { <<interface>> }

    HttpClient ..> ApiHTTP : requiere JSON y archivos
    ApiHTTP <|.. OperationalAPI : provee
```

### Colaboración interna del backend

`OperationalAPI` corresponde al proveedor de la interfaz HTTP de la figura anterior.

```mermaid
---
config:
  class:
    hideEmptyMembersBox: true
---
classDiagram
    direction TB
    class OperationalAPI { <<component>> }
    class DomainServices { <<component>> }
    class SharedServices { <<component>> }
    class Persistence { <<component>> }
    OperationalAPI ..> DomainServices : delega
    DomainServices ..> SharedServices : reutiliza
    DomainServices ..> Persistence : persiste
    SharedServices ..> Persistence : persiste
```

| Componente | Responsabilidad |
| --- | --- |
| `HttpClient` | Cliente Axios de Vue; consume la API y gestiona renovación de sesión y reintento ante 401. |
| `OperationalAPI` | Express registra rutas HTTP, aplica middleware y entrega JSON y descargas; no renderiza las pantallas Vue. |
| `DomainServices`, `SharedServices` | Aplican reglas del dominio y colaboraciones reutilizables; las escrituras compuestas conservan una transacción. |
| `Persistence` | Repositories y Prisma; la estructura de tablas pertenece al modelo persistente. |

Las fuentes son `src/app.js`, `src/routes/api/index.js`, `src/routes/system/index.js`,
`src/server.js`; Vue usa `front/src/shared/http/apiClient.ts`.

## Reutilización y mantenimiento

Las factories y consumidores de servicios se detallan en los
[diagramas de reutilización](../development/reuse-and-refactoring/index.md).
Las [colaboraciones por dominio](../development/code-structure/03-backend-domains-and-dependencies.md)
amplían las dependencias y [OpenAPI](../../openapi/openapi.json) define los contratos HTTP.

La edición del nombre no vuelve a resolver presentación ni unidad si
la identidad se conserva. Al vincular por ID se reutiliza la presentación activa
leída en la transacción; una opción inactiva se rechaza.

Al extender un componente, reutilizar el flujo compartido y mantener las reglas
específicas en su dominio. Actualizar esta vista sólo si cambia la estructura; imports
y rutas se comprueban en el [mapa generado](../development/code-map.md).

## Movimientos y peso de merma

Movimientos contiene tres accesos con una implementación visual compartida.
Materiales y consumibles comparten almacenamiento y consulta interna; sus rutas
fijan la clasificación. Merma conserva sus tablas de historial. Los Excel son
acciones de cada consulta, aunque sus routers estén agrupados por dominio en
`admin/reports`; no existe un dominio de negocio adicional de reportes.

La persistencia y el recorrido del peso se consultan en
[datos de merma](data-and-persistence/index.md#peso-unitario-de-merma-de-rollo).

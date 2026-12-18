# 1. Arranque y acceso protegido

## Secuencia de renovación

**Identificador:** `DIA-VUE-SEQ-001`.

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    box Coordinación
    participant Route@{ "type": "control" } as router/<br/>index.ts
    participant Session@{ "type": "control" } as session.ts
    end
    box Integración
    participant HTTP@{ "type": "boundary" } as apiClient.ts
    end
    box Sistema externo
    participant API@{ "type": "boundary" } as API del sistema
    end
    U->>Route: nowrap: to.fullPath
    Route->>Session: nowrap: session.load()
    Session->>HTTP: nowrap: request('/api/auth/me')
    HTTP->>API: nowrap: GET /api/auth/me
    API-->>HTTP: nowrap: status = 401
    HTTP->>API: nowrap: POST /api/auth/refresh
    alt nowrap: try
        API-->>HTTP: nowrap: response
        HTTP->>API: nowrap: GET /api/auth/me
        API-->>HTTP: nowrap: { user }
        HTTP-->>Session: nowrap: data
        Session->>Session: nowrap: user.value = { id, name, permissions }
        Session-->>Route: nowrap: user.value
        alt nowrap: typeof to.meta.permission === 'string' &&<br/>!user.permissions.includes(to.meta.permission)
            Route-->>U: nowrap: { name: 'forbidden', query: { returnTo:<br/>to.fullPath } }
        else
            Route-->>U: nowrap: to.fullPath
        end
    else nowrap: catch(cause), cause instanceof ApiError &&<br/>cause.status === 401
        API-->>HTTP: nowrap: status = 401
        HTTP-->>Session: nowrap: throw ApiError
        Session->>Session: nowrap: user.value = null
        Session-->>Route: nowrap: throw error
        Route-->>U: nowrap: { name: 'login', query: { returnTo:<br/>to.fullPath } }
    else nowrap: catch(cause)
        API-->>HTTP: nowrap: cause
        HTTP-->>Session: nowrap: throw ApiError
        Session->>Session: nowrap: user.value = null
        Session-->>Route: nowrap: throw error
        Route-->>U: nowrap: { name: 'session-unavailable', query: {<br/>returnTo: to.fullPath } }
    end
```

## Fuentes de los participantes

[index.ts](../../../../../src/app/router/index.ts),
[session.ts](../../../../../src/modules/auth/session.ts),
[apiClient.ts](../../../../../src/shared/http/apiClient.ts).

## Recuperación automática de conexión

**Identificador:** `DIA-VUE-SEQ-056`. Lectura que falla y cuyo siguiente intento
responde correctamente, o fallo cuyo presupuesto de recuperación ya terminó.
La [política HTTP](../../../contracts/client-contracts.md#sesión-y-errores) fija
los errores admitidos y el límite. Durante el arranque, `index.html` presenta
**Cargando Nexus…** con un indicador de actividad que respeta la preferencia
de movimiento reducido. Si pasan ocho segundos, ofrece recargar mientras
continúa la espera. Si falla la descarga del módulo inicial, retira el
indicador y ofrece recargar de inmediato. Los fallos al resolver la primera
pantalla usan `StartupErrorPage`.

La pantalla de recuperación se carga con el router para estar disponible si se
interrumpe la conexión después del arranque. En **No se pudo comprobar la
sesión**, Nexus revalida la ruta
protegida al detectar una reconexión y cada 30 segundos mientras la pestaña
está visible y el navegador tiene conexión. La misma acción admite el reintento
manual. Si se recupera el acceso, se restaura el destino con su consulta y
fragmento. Una renovación rechazada lleva al ingreso.

```mermaid
sequenceDiagram
    autonumber
    box Coordinación
    participant Session@{ "type": "control" } as session.ts
    end
    box Integración
    participant HTTP@{ "type": "boundary" } as apiClient.ts
    participant Recovery@{ "type": "control" } as connectionRecovery.ts
    end
    box Sistema externo
    participant API@{ "type": "boundary" } as API del sistema
    end
    Session->>HTTP: nowrap: request('/api/auth/me')
    HTTP->>API: nowrap: GET /api/auth/me
    API-->>HTTP: nowrap: cause.response.status = 502
    HTTP->>Recovery: nowrap: recoverConnection(cause, original)
    alt nowrap: canRepeat && isTransient && delay !== undefined
        Recovery->>Recovery: nowrap: request.connectionRetries = attempt + 1
        Recovery->>Recovery: nowrap: await waitForRetry(delay, request.signal)
        Recovery-->>HTTP: nowrap: true
        HTTP->>HTTP: nowrap: http.request(original)
        HTTP->>API: nowrap: GET original.url
        API-->>HTTP: nowrap: response = { user }
        HTTP-->>Session: nowrap: response.data
    else nowrap: delay === undefined
        Recovery-->>HTTP: nowrap: false
        HTTP-->>Session: nowrap: throw ApiError
    end
```

Fuente de la política: [connectionRecovery.ts](../../../../../src/shared/http/connectionRecovery.ts).

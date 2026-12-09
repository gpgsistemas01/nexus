# 1. Ejecución y despliegue de la API

Ejecuta `docker compose` desde la raíz del repositorio. El contexto de construcción
es esa raíz y el Dockerfile copia la aplicación de `back/` a `/app`. En el host,
los comandos npm y Prisma se ejecutan desde `back/`; dentro de la imagen, desde `/app`.

## Alcance y fuentes

Esta vista describe el proceso que expone la API, sus consumidores y sus dependencias
de infraestructura. El servidor de archivos Vue queda fuera de esta frontera; el
cliente sólo aparece para mostrar el protocolo y el límite HTTP. Las capas se describen
en la [vista lógica](../logical/01-components-and-reuse.md).

| Aspecto | Fuente | Qué permite afirmar |
| --- | --- | --- |
| Render y Supabase | Decisión operativa registrada en el `README.md` | Es la topología vigente documentada; el repositorio no verifica la configuración activa del proveedor. |
| Imagen de aplicación | `../Dockerfile` (raíz del repositorio) | Node.js 24, generación de Prisma durante la construcción y ejecución con el usuario `node`. |
| Arranque del contenedor | `docker-entrypoint.sh` | Fuerza producción y, por defecto, aplica migraciones antes de iniciar la aplicación. |
| Servidor y puerto | `src/server.js`; fábrica Express en `src/app.js` | Express atiende HTTP en `0.0.0.0`, con `PORT` o 3000 por defecto. |
| Conexiones a PostgreSQL | `src/lib/prisma.js`, `src/lib/databaseUrl.js` y `prisma.config.ts` | La aplicación usa `DATABASE_URL`; el CLI prefiere `DIRECT_URL`. |
| Ejecución en un host | `../docker-compose.yml` (raíz del repositorio) | Reproduce el contenedor de aplicación; no crea PostgreSQL ni configura Render. |

## Contexto de la API

El cliente Vue consume la interfaz HTTP; los usuarios interactúan con la aplicación,
no directamente con Express. La API autentica y autoriza las solicitudes. Supabase es
una dependencia de persistencia y Render se incorpora en la vista de despliegue.

```mermaid
flowchart TB
    client["Cliente Vue<br/>en navegador"]
    api["API Nexus<br/>Express · HTTP"]
    supabase[("PostgreSQL<br/>administrado por Supabase")]
    client -->|"Solicitudes y respuestas<br/>JSON, cargas y descargas"| api
    api -->|"Consultas y transacciones"| supabase
```

Swagger UI y `curl` pueden consumir el contrato en desarrollo; la aplicación Vue es
el consumidor web vigente. No se documentan integraciones externas activas.

## Contenedores de ejecución

«Contenedor» identifica aquí una unidad que ejecuta o almacena información. Sólo la
aplicación se empaqueta como imagen Docker; el navegador y PostgreSQL son unidades
externas a esa imagen. Express y Prisma colaboran en la misma aplicación y no son
servicios desplegados por separado.

```mermaid
flowchart TB
    browser["Navegador<br/>Vue se ejecuta en el cliente"]
    application["Proceso API Node.js<br/>HTTP · Express · Prisma"]
    database[("PostgreSQL<br/>Datos operativos")]
    browser -->|"Solicitudes API<br/>HTTP(S) · JSON y archivos"| application
    application -->|"Respuestas API<br/>JSON, errores y archivos"| browser
    application -->|"Consultas y transacciones<br/>protocolo PostgreSQL"| database
```

| Unidad | Responsabilidad y límite |
| --- | --- |
| Cliente | Ejecuta Vue y llama la API; los assets y su alojamiento son externos al proceso Express. |
| Proceso API | Recibe HTTP, aplica autenticación, autorización y reglas, responde con JSON o archivos y coordina transacciones mediante Prisma. |
| PostgreSQL | Persiste los datos operativos; las cuentas de base de datos son identidades de infraestructura y no roles de la API. |

La API es quien posee este proceso y escucha HTTP. La figura no atribuye
al backend la entrega de los assets de Vue ni presupone un servicio de mensajería separado.

## Despliegue actual: Render y Supabase

Render publica el servicio web de la API y aloja su contenedor. Supabase administra
PostgreSQL. Las flechas de esta figura son canales de comunicación; el orden de
arranque se representa por separado. Las credenciales se suministran como variables
de entorno, sin mostrarlas en los diagramas.

```mermaid
flowchart TB
    browser["Navegador<br/>cliente Vue"]
    subgraph render["«node» Render · servicio web"]
        endpoint["Acceso público HTTPS"]
        subgraph container["«executionEnvironment»<br/>Contenedor Nexus"]
            application["Node.js 24<br/>Express<br/>PORT o 3000"]
        end
        endpoint -->|"Tráfico al puerto de la aplicación"| application
    end
    subgraph supabase["«node» Supabase · servicio administrado"]
        database[("PostgreSQL<br/>Acceso directo o pooler")]
    end
    browser -->|"HTTPS · solicitudes y respuestas API"| endpoint
    application -->|"DATABASE_URL<br/>protocolo PostgreSQL"| database
```

`PORT` determina el puerto real; `EXPOSE 3000` declara el valor convencional de la
imagen y no configura por sí solo el enrutamiento de Render. HTTPS representa el
acceso público documentado. Las opciones de cifrado, pooler y red de la conexión a
PostgreSQL dependen de las URLs y de la configuración del proveedor, que debe
comprobarse en el entorno desplegado.

### Configurar el servicio API en Render

Conserva el servicio existente si apunta a este repositorio y su despliegue está
sano. Publicar Vue no requiere cambiar sus rutas, secretos ni base de datos.

| Campo | Configuración de esta imagen |
| --- | --- |
| Runtime | Docker. |
| Root Directory | Vacío. |
| Dockerfile Path | `./Dockerfile`. |
| Docker Build Context Directory | `.`. |
| Docker Command | Sin sobrescribir; ejecuta el entrypoint y el comando de imagen `node src/server.js` (equivalente a `npm start`). |
| Rama | La elegida para publicar; debe contener la versión de API compatible con el contrato consumido por Vue. |
| Build Filters, si se usan | Incluya `back/**`, `ops/**`, `Dockerfile` y `.dockerignore` para reconstruir cuando cambie el código o la configuración que usa la imagen. |
| Health Check Path | Recomendado: `/health/ready`, que comprueba el estado del proceso y PostgreSQL. Vacío conserva la comprobación TCP de Render; `/api/auth/me` puede responder 401 y no sirve como health check. |

La imagen usa el `PORT` de Render y fuerza `NODE_ENV=production`. Mantén
`DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET_ACCESS` y `JWT_SECRET_REFRESH` en las
variables del servicio. Cambiar los secretos JWT invalida sesiones; no es un paso
necesario para conectar Vue.

Esta imagen usa Node 24. `back/package.json` admite `^24.14.1 || ^26.12.1`;
Node 22 queda fuera de ese rango. Si conservas un servicio con runtime Node,
configura `NODE_VERSION=24.19.0` o una versión admitida. Instalar Node localmente
no modifica Render.

El entrypoint aplica migraciones con `DIRECT_URL` por defecto. Si Render ya tiene
un **Pre-Deploy Command** para migrar, utiliza una sola fase de migración y arranca
con `RUN_MIGRATIONS=false` después de su éxito. No ejecutes migraciones durante
la construcción de la imagen. El [arranque](#arranque-y-migraciones) y las
[cuentas PostgreSQL](02-postgresql-runtime-and-migration-roles.md) precisan el flujo.

En Supabase, comprueba la compatibilidad IPv4 desde Render. Un host directo que
sólo resuelve IPv6 puede fallar aunque funcione localmente. Para `DIRECT_URL`,
utiliza una conexión directa accesible o el pooler en modo **sesión**, puerto 5432;
el pooler transaccional no sustituye la conexión de migración. Mantén ambos destinos
en la misma base. Véase [Render y Supabase](https://render.com/articles/how-to-connect-a-render-service-to-supabase-postgres).

El alojamiento estático y el proxy del cliente Vue se configuran en la
[guía del frontend](../../../../../front/docs/development/03-build-and-deployment.md#render-conservar-la-api-y-publicar-vue).

## Arranque y migraciones

El contenedor ejecuta `docker-entrypoint.sh` con `NODE_ENV=production`. Si
`RUN_MIGRATIONS` no se indica, adopta `true`. Migrar y atender solicitudes son fases
del mismo contenedor, no dos servicios permanentes.

```mermaid
flowchart TB
    start["Iniciar contenedor<br/>NODE_ENV=production"] --> mode{"RUN_MIGRATIONS"}
    mode -->|"true · valor predeterminado"| direct{"¿DIRECT_URL disponible?"}
    mode -->|"false"| application["Ejecutar CMD<br/>node src/server.js"]
    mode -->|"Otro valor"| stop["Terminar con error<br/>Aplicación sin iniciar"]
    direct -->|"No"| stop
    direct -->|"Sí"| migrations["Prisma migrate deploy<br/>Conexión DIRECT_URL"]
    migrations -->|"Éxito"| application
    migrations -->|"Fallo"| stop
```

La fase de migración conecta con la misma base objetivo mediante `DIRECT_URL`; la
fase de aplicación usa `DATABASE_URL`. Un fallo no inicia Node.js y debe revisarse
en los registros de despliegue. Desactivar las migraciones sólo omite esa fase:
no garantiza que el esquema ya sea compatible con la versión que se inicia.

Con la configuración predeterminada, el contenedor recibe ambas URLs. Separarlas
permite usar cuentas con distintos privilegios, pero no elimina la credencial de
migración del contenedor. Para aislarla se necesita un proceso de despliegue separado
que migre antes de arrancar la aplicación con `RUN_MIGRATIONS=false`; esa alternativa
y su aprovisionamiento se explican en el [capítulo de cuentas PostgreSQL](02-postgresql-runtime-and-migration-roles.md).

## Alternativa reproducible en un host

`docker-compose.yml`, en la raíz del repositorio, construye la imagen, carga `back/.env`, activa migraciones y publica
`3000:3000`. Declara el usuario `node`, el sistema de archivos de sólo lectura, un
espacio temporal en `/tmp` y restricciones de capacidades. Esas opciones pertenecen
a Compose; no se deben atribuir automáticamente al servicio administrado de Render.
Si se cambia el puerto interno, también debe revisarse el mapeo de Compose.

Los reportes XLSX usan ese directorio temporal durante la generación y la descarga.
Compose limita `/tmp` a 256 MiB mediante tmpfs; su uso puede contabilizarse como memoria
del contenedor aunque no aparezca en el RSS de Node.js. SheetKit utiliza XML temporal
sin comprimir además del XLSX terminado. Ambos se eliminan al terminar, fallar o
cancelar la petición. El dimensionamiento debe considerar datos y descargas simultáneas, conforme a la
[guía de rendimiento](../../../testing/backend-performance.md).

Este archivo no crea una base local, no termina TLS y no configura copias de
seguridad. La persistencia debe estar disponible mediante las URLs suministradas.

## Despliegue objetivo: aplicación en un VPS

El traslado de la aplicación a un VPS es una propuesta. Las líneas discontinuas
indican conexiones previstas; no evidencian infraestructura ya instalada. Se mantiene
separada la conexión de aplicación de la ruta que emplearía el proceso de migración.

```mermaid
flowchart TB
    browser["Navegador del usuario"]
    subgraph vps["«node» VPS · propuesto"]
        proxy["Proxy inverso y TLS<br/>Por definir"]
        application["«executionEnvironment» Contenedor Nexus<br/>Puerto interno configurado"]
        proxy -.->|"HTTP interno"| application
    end
    migrator["Proceso de migración<br/>Ubicación por decidir"]
    database[("Persistencia por decidir<br/>Supabase o PostgreSQL propio")]
    browser -.->|"HTTPS"| proxy
    application -.->|"DATABASE_URL"| database
    migrator -.->|"DIRECT_URL"| database
```

| Decisión pendiente | Qué debe quedar definido antes del traslado |
| --- | --- |
| Publicación del servicio | Dominio, certificados, proxy inverso y puerto interno. |
| Persistencia | Continuidad en Supabase o administración propia de PostgreSQL, conectividad y cifrado. |
| Despliegue y migraciones | Construcción de la imagen, suministro de secretos, orden de migración y arranque, y recuperación ante fallos. |
| Operación | Copias de seguridad y restauración comprobada, registros, monitoreo y recuperación del servicio. |

Las figuras de despliegue son aproximaciones con `flowchart` y estereotipos UML;
Mermaid no representa aquí conectores y puertos UML nativos. No especifican cantidad
de réplicas, alta disponibilidad, redes privadas ni un mecanismo de despliegue que
no esté documentado. Una configuración versionada o una verificación del proveedor
es necesaria para convertir la topología objetivo en vigente.

## Disponibilidad y ciclo de vida

`src/server.js` es el punto de entrada de npm y de la imagen Docker (Node directo).
`createApp()` construye Express sin escuchar. Las rutas públicas
`/health/live` y `/health/ready`, registradas por el router web de salud, comprueban
respectivamente el proceso y la disponibilidad de PostgreSQL. Readiness usa `SELECT 1`,
espera hasta dos segundos y comparte una consulta pendiente para evitar acumulación.
No comprueba migraciones ni garantiza la disponibilidad de todas las operaciones.
Ambas respuestas evitan caché y no revelan detalles internos; readiness devuelve 503
cuando la base no responde o el proceso está cerrando.

SIGTERM/SIGINT inician un cierre idempotente: retirar disponibilidad, cerrar la escucha
HTTP y desconectar Prisma. El límite de diez segundos fuerza
salida con código 1 si no termina; Compose concede quince segundos. Las conexiones
HTTP pendientes deben finalizar antes de desconectar Prisma. La configuración
remota del proveedor debe apuntar su health check a `/health/ready`; no se cambia
desde aquí.

## Enviar logs de Nexus a Grafana Cloud (Loki)

La API escribe sus logs en la salida del servicio (visible en **Render → Logs**).
Grafana Alloy recoge esos logs y los reenvía a Loki, donde se consultan desde Explore.

### Consultar logs

1. Abra **Explore** desde el menú lateral y seleccione **Loki**.
2. En el selector de tiempo de la barra superior, elija **Last 7 days**.
3. En el editor de la consulta A del panel central —no en **Outline**—
   escriba `{job="nexus-api"}` y presione **Shift+Enter**.
4. Para confirmar el evento de inicio de Render, use
   `{job="nexus-api", environment="production"} | json | event="server_started"`.

Si la página aparece completamente en blanco, Grafana no está mostrando su
interfaz; todavía no se ha ejecutado una búsqueda. Recargue la página. Si el
editor aparece pero la búsqueda no devuelve resultados, revise el rango y los logs
del entorno donde corre la API.

Para una prueba local, siga el procedimiento
[Arrancar Node con logs en Grafana Cloud](../../../development/local-development.md#arrancar-node-con-logs-en-grafana-cloud).
Ejecutar `npm run dev` por sí solo no inicia Alloy.

### Configurar Render

Agregue estas variables al **servicio web de la API**, no al sitio estático de Vue:

| Variable | Qué debe contener |
| --- | --- |
| `GRAFANA_LOKI_HOST` | Host de escritura que aparece en **Grafana Cloud Portal → Loki → Details**, sin `https://` ni rutas. |
| `GRAFANA_LOKI_USERNAME` | ID de instancia de Loki que aparece en la misma sección. |
| `GRAFANA_LOKI_TOKEN` o `GRAFANA_LOKI_TOKEN_FILE` | Token con permiso `logs:write`, como variable secreta o en un archivo legible por el proceso `node`. Use una sola opción. |
| `NEXUS_ALLOY_ENABLED` | `true` para iniciar Alloy junto con la API. |
| `NEXUS_LOG_ENVIRONMENT` | Etiqueta del ambiente; use `production` en Render. Si se omite, Render usa ese valor por defecto. |

Si el token se guarda como archivo, Render lo monta como `nexus-loki-token`.
La ruta predeterminada es `/etc/secrets/nexus-loki-token`; el proceso `node`
debe poder leerlo. Después de guardar cambios, confirme que el nuevo despliegue
terminó correctamente.

La API conserva sus logs en Render aunque Alloy no pueda enviarlos a Loki. Por eso,
si un evento aparece en **Render → Logs** pero no en Explore, revise los mensajes de
inicio de Alloy y las variables anteriores. La API puede seguir disponible aunque
Alloy haya fallado; desactivar `NEXUS_ALLOY_ENABLED` y volver a desplegar permite
desactivar este envío. Revise también el consumo de memoria antes de mantenerlo activo.

En producción se registra el inicio, el cierre, los errores y las solicitudes
excepcionalmente lentas; las solicitudes rutinarias exitosas se omiten. Por eso,
no ver una línea por cada solicitud es esperado.

### Usar Grafana Cloud desde un VPS

Esta alternativa aplica sólo si la API corre en un VPS Linux con Docker y systemd.
Si usa Render, siga la sección anterior.

1. Combine `docker-compose.yml` y `compose.logs.yml` y valide la configuración
   desde la raíz del repositorio:

   ```sh
   docker compose -f docker-compose.yml -f compose.logs.yml config --quiet
   ```

2. Instale Alloy como servicio con acceso de sólo lectura al journal de Docker.
   No le dé acceso al socket de Docker. Guarde la configuración en
   `/etc/alloy/nexus/` y deje la interfaz web de Alloy accesible sólo desde el host.
3. Configure `GRAFANA_LOKI_HOST`, `GRAFANA_LOKI_USERNAME`,
   `NEXUS_LOG_ENVIRONMENT` y una sola opción de token. Si usa systemd, proteja el
   archivo de variables para que sólo lo lean Alloy y el administrador.
4. Valide la configuración antes de iniciar Alloy:

   ```sh
   alloy validate /etc/alloy/nexus
   ```

Alloy sólo envía logs de Nexus en formato JSON `nexus.v1` y de hasta 16 KB; los
más grandes se descartan. En el primer inicio lee como máximo una hora del journal.
Para comprobar `staging`, consulte
`{job="nexus-api",environment="staging"} | json | event="server_started"`.
Si no aparece, revise primero el journal de Nexus y después los logs y permisos
del servicio Alloy:

```sh
journalctl CONTAINER_TAG=nexus-api --since "15 min ago"
```

La API establece el nivel de detalle: `LOG_LEVEL` es `info` en producción y
`warn` en otros ambientes; `LOG_SLOW_HTTP_MS` establece el umbral de solicitudes
lentas (1000 ms por defecto). En producción, `LOG_HTTP_ROUTINE=true` agrega
temporalmente las solicitudes rutinarias y aumenta el volumen de logs.

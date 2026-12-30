# 1. Ejecución y despliegue de la API

El destino de producción es un [VPS Linux de HostGator](#despliegue-con-docker-compose-en-un-vps).
La configuración de Render y Supabase se conserva para operar durante la transición.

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
| VPS Linux de HostGator | `README.md`, `compose.vps.yml` y `ops/vps/` | Topología de producción prevista, con PostgreSQL en volumen y servicios del mismo proyecto Compose. |
| Render y Supabase | [Configuración durante la transición](#despliegue-transitorio-render-y-supabase) | Entorno desde el que se traslada la API y la base. |
| Imagen de aplicación | `../Dockerfile` (raíz del repositorio) | Node.js 24, generación de Prisma durante la construcción y ejecución con el usuario `node`. |
| Arranque del contenedor | `docker-entrypoint.sh` | Fuerza producción y, por defecto, aplica migraciones antes de iniciar la aplicación. |
| Servidor y puerto | `src/server.js`; fábrica Express en `src/app.js` | Express atiende HTTP en `0.0.0.0`, con `PORT` o 3000 por defecto. |
| Conexiones a PostgreSQL | `src/lib/prisma.js`, `src/lib/databaseUrl.js` y `prisma.config.ts` | La aplicación usa `DATABASE_URL`; el CLI prefiere `DIRECT_URL`. |
| Ejecución en un host | `../docker-compose.yml` (raíz del repositorio) | Reproduce el contenedor de aplicación; no crea PostgreSQL ni configura Render. |

## Contexto de la API

El cliente Vue consume la interfaz HTTP y la API autentica y autoriza las
solicitudes. La API usa PostgreSQL, administrado por Supabase durante la
transición y ejecutado en el VPS en el despliegue definitivo.

```mermaid
flowchart TB
    client["Cliente Vue<br/>en navegador"]
    api["API Nexus<br/>Express · HTTP"]
    database[("PostgreSQL")]
    client -->|"Solicitudes y respuestas<br/>JSON, cargas y descargas"| api
    api -->|"Consultas y transacciones"| database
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

## Despliegue transitorio: Render y Supabase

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

## Despliegue con Docker Compose en un VPS

`compose.vps.yml` define el despliegue en un VPS Linux de HostGator. La API
recibe su credencial de aplicación y el contenedor temporal de Prisma recibe la
de migraciones. Nginx sirve Vue y el proxy de la API desde el mismo origen.

```mermaid
flowchart TB
    browser["Navegador del usuario"]
    subgraph vps["«node» VPS Linux"]
        proxy["Nginx<br/>Vue y HTTPS"]
        application["Node.js y Express"]
        migrator["Migración Prisma"]
        database[("PostgreSQL 17<br/>Volumen persistente")]
        backup["pg_dump y restic"]
        proxy -->|"Red api"| application
        application -->|"Red database · nexus_app"| database
        migrator -->|"Red database · nexus_migrator"| database
        database -->|"Respaldo lógico"| backup
    end
    external[("Repositorio externo de respaldos")]
    browser -->|"HTTPS"| proxy
    backup -.->|"Copia cifrada programada en el host"| external
```

La figura es una aproximación de despliegue con Mermaid. Un VPS concentra la
aplicación y PostgreSQL en un host. La recuperación requiere un volumen nuevo y
una copia externa recuperable.

### Preparar HostGator y validar en local

- Antes de contratar, confirmar con HostGator que el plan ofrece un VPS Linux
  con acceso administrativo por SSH, IPv4 pública, puertos 80 y 443, disco
  persistente y salida al destino de respaldos. Para cumplir el requisito de
  alojamiento en México, confirmar la ubicación física del VPS y acordar si
  ese alcance incluye los respaldos y los logs enviados a servicios externos.
- En el host, instalar Docker Engine, Compose v2 y Certbot. Configurar restic
  y un temporizador systemd o cron para las copias externas. Instalar Grafana
  Alloy en el host si se habilita Loki. Node.js, Prisma, Nginx, PostgreSQL y las
  herramientas `pg_dump` y `pg_restore` se ejecutan en sus contenedores.
- Probar primero con `sh ops/vps/smoke-test.sh` desde la raíz. El ensayo genera
  secretos y un certificado local, publica sólo en loopback y elimina los dos
  proyectos y sus volúmenes temporales. Se pueden cambiar los puertos con
  `NEXUS_TEST_HTTP_PORT` y `NEXUS_TEST_HTTPS_PORT`. Si el compilador requiere una
  CA privada, el script acepta un Compose adicional sólo para la compilación.
  Ese archivo puede declarar el secreto BuildKit `proxy_ca` en `app.build.secrets`
  y `web.build.secrets`. Para probar las dos imágenes de una versión ya construida,
  indique su etiqueta con `NEXUS_TEST_IMAGE_VERSION`. El ensayo verifica HTTPS,
  migraciones y restauración con datos sintéticos.
- Usar 2 vCPU y 4 GB como punto de partida para medir. El límite de memoria es
  768 MiB para PostgreSQL y la API, cada uno, y 128 MiB para Nginx. El proceso de
  migración usa hasta 768 MiB antes de que arranque la API. La generación de XLSX
  usa el tmpfs de la API. Medir con datos representativos antes de dimensionar
  producción. [Pruebas de capacidad](../../../testing/backend-performance.md)

### Primer despliegue

1. Copiar `.env.vps.example` a `.env.vps` con permisos `0600`. Usar un valor
   distinto de `openssl rand -hex 32` para cada contraseña y clave JWT. Los
   valores hexadecimales se pueden interpolar directamente en las URL PostgreSQL.
   Fijar `NEXUS_VERSION` al identificador de la revisión que se va a desplegar.
2. Configurar el registro DNS A de `NEXUS_DOMAIN`, el firewall y los puertos
   públicos 80 y 443. Restringir SSH a los administradores. Los puertos de la API
   y PostgreSQL permanecen en las redes internas de Compose.
3. Emitir el certificado con Certbot antes de iniciar Nginx. Los comandos
   siguientes asumen las rutas de la plantilla de entorno y el nombre
   de certificado `nexus`.

   ```sh
   sudo install -d -m 755 /var/www/nexus-acme
   sudo certbot certonly --standalone --cert-name nexus -d nexus.ejemplo.mx
   ```

4. Desde la raíz, definir la función de operación y arrancar sólo PostgreSQL.
   Su bootstrap se ejecuta una vez. Una instalación con datos existentes se
   restaura en este punto. Una base vacía requiere preparar las cuentas y
   catálogos operativos antes de recibir usuarios.

   ```sh
   nexus() { docker compose --env-file .env.vps -f compose.vps.yml "$@"; }
   nexus config --quiet
   nexus build app web
   nexus up -d --wait db
   ```

5. Publicar la aplicación. Compose espera a PostgreSQL, aplica Prisma con
   `nexus_migrator`, inicia la API con `nexus_app` y después Nginx. Comprobar
   el estado, la cadena TLS, la apertura directa de Vue y el acceso mediante una
   cuenta del entorno.

   ```sh
   nexus up -d --no-build --wait --wait-timeout 180
   nexus ps -a
   curl -fsS https://nexus.ejemplo.mx/health/ready
   ```

6. Cambiar la renovación de Certbot a webroot `/var/www/nexus-acme`
   (`certbot reconfigure --cert-name nexus --webroot -w /var/www/nexus-acme`
   en Certbot 2.3 o posterior). En el *deploy hook* del mismo host, ejecutar
   `nexus exec -T web nginx -t` y `nexus exec -T web nginx -s reload` con rutas
   absolutas al Compose y al archivo de entorno. Probar la renovación con
   `certbot renew --cert-name nexus --dry-run`.

El Dockerfile de la API tiene un objetivo `api` para el VPS. El objetivo
predeterminado incorpora Alloy para Render. Por defecto, Compose limita los
registros locales a tres archivos de 10 MiB por servicio. La integración con Grafana
está descrita en [Usar Grafana Cloud desde un VPS](#usar-grafana-cloud-desde-un-vps).
Las cuentas SQL se crean al inicializar el volumen. Un cambio de contraseña en
`.env.vps` debe coordinarse con su `ALTER ROLE` y la recreación de los consumidores.

Para el corte desde Render y Supabase, ensayar primero la restauración en un
proyecto aislado. En la ventana de corte, detener las escrituras del origen,
tomar el respaldo final, restaurarlo en el VPS y verificar saldos y documentos
antes de publicar el dominio. Conservar el origen para recuperación durante la
ventana acordada. [Respaldo y restauración](03-supabase-backup-and-restore.md#respaldar-y-restaurar-el-vps)

### Actualizar o recuperar el despliegue

1. Conservar las imágenes y configuración de la versión anterior. Desde la
   revisión nueva, asignar su etiqueta a `NEXUS_VERSION` y ejecutar
   `nexus build app web` antes de la ventana de mantenimiento.
2. Detener `web` y `app` y verificar una copia externa antes de aplicar
   migraciones. Ejecutar `nexus up -d --no-build --wait --wait-timeout 180` y
   revisar `nexus logs migrate`, `nexus images` y `/health/ready`. Probar login
   y el flujo modificado.
3. Ante un fallo, conservar la base para diagnóstico. Si el esquema es compatible
   con la versión anterior, reponer sus imágenes y configuración y arrancar los
   servicios con `nexus up -d --no-deps --no-build app web`. Si el esquema es
   incompatible, restaurar la copia anterior en un volumen nuevo. Toda
   escritura posterior a esa copia se debe conciliar antes de abrir el servicio.
   [Respaldo y restauración](03-supabase-backup-and-restore.md#respaldar-y-restaurar-el-vps)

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

La API escribe sus logs JSON en stdout. Grafana Alloy puede reenviarlos a Loki
para consultarlos en Explore. El origen de recolección depende del despliegue.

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

En el VPS Linux con Docker y systemd, Alloy se ejecuta como servicio del host y
lee el journal de la API.

1. Combine `compose.vps.yml` y `compose.logs.yml` y valide la configuración
   desde la raíz del repositorio:

   ```sh
   docker compose --env-file .env.vps -f compose.vps.yml -f compose.logs.yml config --quiet
   ```

2. Use ambos archivos en los comandos de despliegue para habilitar journald en
   la API. Configure límites de tamaño y retención del journal en el host.
   Instale Alloy como servicio con acceso de sólo lectura al journal de Docker,
   sin acceso al socket de Docker. Copie `ops/alloy/config.alloy` y
   `ops/alloy/pipeline.alloy` a `/etc/alloy/nexus/`, configure el servicio para
   cargar ese directorio y limite la interfaz de Alloy a loopback.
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

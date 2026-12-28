# Desarrollo local del backend

## Preparar el entorno

Sigue la [guía de inicio local de Nexus](../../../front/docs/development/01-getting-started.md)
para instalar las dependencias de la API, configurar `back/.env` y aplicar las migraciones.

La aplicación usa `DATABASE_URL`. Prisma prefiere `DIRECT_URL` al migrar, si está
configurada para la misma base. Consulta la [selección de conexión por entorno](../architecture/views/development/code-structure/06-prisma-and-persistence.md)
para las variantes de prueba y despliegue.

`JWT_SECRET_ACCESS` también firma el sello de las plantillas Excel de ajuste. Si
se rota, vuelve a descargar las plantillas antes de importarlas. Las réplicas de
la misma API comparten el secreto.

## Ejecutar la API

Usa el [paso de arranque](../../../front/docs/development/01-getting-started.md#3-arranca-nexus).
Para ejecutar sin recarga automática, usa `npm --prefix back start`. En desarrollo,
[OpenAPI interactivo](http://localhost:3000/api-docs/) está en el puerto de la API.

[nodemon](../../nodemon.json) vigila `src/` y `.env`. Reinicia la API después de
regenerar Prisma.

## Validar cambios

| Objetivo | Comando |
| --- | --- |
| Pruebas unitarias | `npm --prefix back run test:unit` |
| Pruebas de integración con PostgreSQL | `npm --prefix back run test:integration` |
| Comprobar variables y separación de la base de prueba | `npm --prefix back run test:db:verify` |
| Regenerar documentación técnica derivada | `npm --prefix back run docs:architecture` |
| Comprobar documentos generados y contrato OpenAPI | `npm --prefix back run docs:check` |

Las pruebas con base de datos requieren `DATABASE_TEST_URL` aislada de
`DATABASE_URL`; `DIRECT_TEST_URL` permite usar una conexión directa para migrar.
El [plan de pruebas](../testing/test-plan.md) y la guía de
[rendimiento](../testing/backend-performance.md) explican alcance y medición.

## Verificar dependencias

Instala con `npm ci` y verifica los dos árboles con `npm --prefix back audit` y
`npm --prefix front audit`. Los `overrides` de los manifiestos fijan versiones
corregidas de dependencias transitivas de Prisma, ExcelJS y `js-beautify`. Revisa
esos ajustes cuando sus paquetes principales incluyan las correcciones y vuelve a
ejecutar la auditoría y las pruebas correspondientes.

## Scripts disponibles

Los scripts autoritativos están en [`package.json`](../../package.json). Para
exportar documentación técnica, usa `npm --prefix back run docs:export -- <familia>
<sección> <docx|pdf|ambos>`; la [guía de exportación](documentation.md)
describe formatos, herramientas y selecciones disponibles. Capturas y manuales de
usuario se generan desde la [guía de desarrollo Vue](../../../front/docs/development/index.md).

## Arrancar Node con logs en Grafana Cloud

El arranque opcional `npm run start:logs` desde `back/` carga `back/.env` y
ejecuta la API y Alloy en el equipo local. En Windows, detecta la instalación
estándar en `%ProgramFiles%\GrafanaLabs\Alloy\alloy-windows-amd64.exe`. También
admite `alloy` en el PATH o una ruta explícita en `NEXUS_ALLOY_BIN`. Si la ruta
contiene espacios, escríbela entre comillas en `.env`. Para instalar Alloy en
Windows se puede usar `winget install GrafanaLabs.Alloy`.
El lanzador usa el puerto local 15141 para comprobar Alloy, separado del puerto
12345 que usa el servicio estándar de Alloy. Esta modalidad conserva el
`NODE_ENV` del entorno. Con `NODE_ENV=test`, la API usa `DATABASE_TEST_URL`.
Arrancar la API con este comando no aplica migraciones de Prisma.

Agrega estos valores al `back/.env` existente y conserva la configuración de
base de datos de prueba:

```dotenv
NEXUS_LOG_ENVIRONMENT=local
LOG_LEVEL=info
LOG_HTTP_ROUTINE=false
GRAFANA_LOKI_HOST=host-publico-de-loki.grafana.net
GRAFANA_LOKI_USERNAME=id-numerico-de-loki
GRAFANA_LOKI_TOKEN=valor-del-token-de-escritura
```

Usa un token de Grafana Cloud con `logs:write`. Conserva `back/.env` fuera de
Git. Si ya existe `GRAFANA_LOKI_TOKEN_FILE`, el valor de `GRAFANA_LOKI_TOKEN`
tiene prioridad. En Grafana Explore, selecciona Loki y consulta
`{job="nexus-api",environment="local"} | json | event="server_started"`.
El nivel `info` permite ver ese evento con `NODE_ENV=test`. Si Alloy no puede
arrancar, la API sigue emitiendo logs a stdout.

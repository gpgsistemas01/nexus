# 7. Generar manuales por cuenta

La generación es sólo para desarrollo local. Use el usuario y la contraseña de
una cuenta del entorno de desarrollo.
La herramienta detecta sus áreas, roles y permisos al iniciar sesión.

Guarde estos archivos **directamente en `front/`, junto a `package.json`**:

```text
front/
├── package.json
├── manual.accounts.local.json
├── .env.manual.local
├── src/
└── docs/
```

El JSON identifica las ediciones; `.env.manual.local` reúne sus usuarios y
contraseñas. Ambos son locales, ignorados por Git y excluidos del despliegue.
Los comandos siguientes se ejecutan desde **`front/`** (`cd front` desde la raíz).
Desde la raíz, use `npm --prefix front run ...`; la
[consulta de comandos](../development/00-commands.md#capturas-y-manuales-por-cuenta)
reúne las variantes por cuenta, formato y reanudación.

## 1. Elegir el tipo de generación

| Necesidad | Comando o modo | Requisitos |
| --- | --- | --- |
| Capturas por cuenta | `npm run docs:screenshots -- --all` | API funcionando, cuentas y credenciales locales. Inicia Vue si hace falta; no exporta documentos. |
| Word/PDF desde capturas preparadas | `npm run docs:manuals -- --all` | Fuentes y capturas verificadas de cada cuenta y herramientas de Word/PDF. No inicia navegador ni servicios. |
| Capturas ficticias | `npm run docs:screenshots -- --mode demo --all` | Perfiles incluidos; no usa credenciales. Inicia Vite en el puerto 5177. |
| Word/PDF ficticios | `npm run docs:manuals -- --mode demo --all` | Capturas demo preparadas y herramientas de Word/PDF. |

El modo predeterminado es `dev`: ambos comandos seleccionan cuentas de
`manual.accounts.local.json`; sólo capturar lee `.env.manual.local` e inicia sesión.
La exportación reutiliza el acceso verificado y las fuentes preparadas durante la captura.
`docs:manual` es un alias de
`docs:manuals`. Los comandos con sufijo `:reference` mantienen las capturas y el
manual general descritos en [mantenimiento](05-user-manual.md).

Instalar dependencias y navegador en el equipo de desarrollo:

```bash
npm ci --include=dev
npx playwright install chromium
```

Para Word/PDF, completar la [preparación del publicador](02-generation-and-publication.md#preparación-del-publicador).
En una terminal aparte, mantener activa la API según la
[guía local](../development/01-getting-started.md): `npm --prefix back run dev`
desde la raíz. Ejecutar el comando de capturas o manuales en otra terminal.

En HTTP, la herramienta inicia Vite en el host y puerto de `baseUrl`, o reutiliza
el que ya esté activo. Al terminar cierra sólo el Vite que ella inició. Un origen
HTTPS local necesita su servidor TLS ya configurado y activo.
La generación rechaza `NODE_ENV=production` y
direcciones ajenas a `localhost`, `127.0.0.1` o `[::1]`. Los scripts, las credenciales
y Chromium permanecen fuera de la imagen final de producción.

## 2. Qué contiene cada archivo de entrada

Rutas relativas a `front/`:

| Archivo | Función |
| --- | --- |
| [manual.accounts.example.json](../../manual.accounts.example.json) | Plantilla versionada: perfiles de referencia, dirección de Vue, accesos esperados y nombres de variables. Sin credenciales. |
| `manual.accounts.local.json` | Copia local: dirección de Vue y cuentas que se procesarán. Predeterminado de `--accounts`; no crea usuarios. |
| `.env.manual.local` | Credenciales reales de todas las cuentas configuradas. Predeterminado de `--env-file`. |

`front/.env.local` configura Vite y `back/.env` configura la API; las credenciales
de manuales no van en esos archivos. Las variables `DOCS_FRONT_*` indicadas por `usernameEnv` y `passwordEnv`
se completan en `.env.manual.local` sólo para
las cuentas que se quieran procesar. No llevan `VITE_` ni se compilan en el navegador.
Las variables internas `FRONT_MANUAL_*` las genera el comando; no hay que agregarlas
al archivo. Su función se describe en la [configuración interna](06-manuals-by-access.md#configuración-interna-del-recorrido).

## 3. Obtener el usuario y la contraseña

Si la cuenta ya permite ingresar a Nexus, continuar en el paso 4. Si falta la
cuenta o su contraseña, acudir al responsable de usuarios; el procedimiento está
en [Usuarios](../user-manual/08-users.md).

Para `dev`, preparar también registros de capacitación: una edición requiere un
registro existente y una devolución de Almacén requiere una salida surtida.
Las tres imágenes del alta de Mermas requieren un proveedor activo con un material
de referencia ROLLO y medidas válidas. El recorrido busca esa combinación en los
catálogos paginados y la conserva para las tres imágenes de la cuenta.
La captura de corte de tira también requiere un rollo activo con existencia;
la preparación lo busca en el catálogo paginado.
Los recorridos no registran operaciones para preparar las imágenes.
La vista previa de duplicados requiere un grupo con un cliente activo. Si falta
el ejemplo en `dev`, el manual conserva el procedimiento y omite su imagen.
El modo `demo` incluye un grupo ficticio.

## 4. Preparar los archivos locales

Copia el JSON sólo si aún no existe. Crea `.env.manual.local` en el editor para
guardar las variables de credenciales indicadas en ese JSON.

PowerShell:

```powershell
if (-not (Test-Path manual.accounts.local.json)) {
    Copy-Item manual.accounts.example.json manual.accounts.local.json
}
```

Bash:

```bash
if [ ! -e manual.accounts.local.json ]; then
    cp manual.accounts.example.json manual.accounts.local.json
fi
```

Descargar cambios de Git actualiza la plantilla JSON, no los archivos locales.

## 5. Configurar el perfil en el JSON

Para una cuenta, usar este contenido en `manual.accounts.local.json` y ajustar
`baseUrl` a la dirección de Vue:

```json
{
    "baseUrl": "http://127.0.0.1:5173",
    "accounts": [
        {
            "id": "cuenta-01",
            "label": "Manual de capacitación 01",
            "usernameEnv": "DOCS_FRONT_CUENTA_01_USER",
            "passwordEnv": "DOCS_FRONT_CUENTA_01_PASSWORD"
        }
    ]
}
```

| Campo | Cómo completarlo |
| --- | --- |
| `baseUrl` | Origen local de Vue, por ejemplo `http://127.0.0.1:5173`; no el puerto de la API. HTTP o HTTPS en `localhost`, `127.0.0.1` o `[::1]`, sin ruta, parámetros ni credenciales. |
| `accounts` | Lista de cuentas posibles; se procesan las que tengan usuario y contraseña. |
| `id` | Identificador documental único, con letra minúscula inicial, minúsculas, números y guiones. Determina `--profile` y la carpeta; no es el usuario de ingreso ni el ID de base de datos. |
| `label` | Nombre legible de la edición; no asigna permisos. |
| `usernameEnv`, `passwordEnv` | Nombres de variables `DOCS_FRONT_*`; los valores reales van en `.env.manual.local`. |

### Distinguir varias ediciones

Agregar un bloque por cuenta, con otro `id`, `label` y variables; por ejemplo,
`cuenta-02`, `DOCS_FRONT_CUENTA_02_USER` y `DOCS_FRONT_CUENTA_02_PASSWORD`.
Separar los bloques con coma, sin coma final, y agregar sus credenciales al mismo
`.env.manual.local`.

Cada cuenta tiene sesión y carpeta propias. Su manual muestra áreas, roles y tareas
permitidas. Usa un `id` distinto para cada usuario, aunque compartan rol y área;
por ejemplo, `ana-almacen` y `luis-almacen`. Las áreas y roles se obtienen de la
sesión; los nombres de las variables y las etiquetas no asignan accesos.

## 6. Completar las credenciales locales

En `.env.manual.local`, definir las variables nombradas en `usernameEnv` y
`passwordEnv` de cada cuenta con su usuario y contraseña existentes.

Los nombres deben coincidir exactamente con el JSON. La sintaxis dotenv permite
comillas para conservar espacios o `#` dentro del valor. No escribir credenciales
en el JSON ni en archivos versionados.

Si falta el usuario o la contraseña, o alguno está vacío, la cuenta se omite.
Puedes dejar sin completar las cuentas que todavía no utilizarás.

## 7. Capturar y exportar en dos pasos

Primero prepare las capturas. En `dev`, mantenga la API funcionando; el comando de
capturas prepara Vue automáticamente. Esta etapa también prepara las fuentes
filtradas y el manifiesto de la cuenta, sin generar Word/PDF.

Sólo capturas de una cuenta:

```bash
npm run docs:screenshots -- --profile cuenta-01
```

Sólo capturas de todas las cuentas del JSON:

```bash
npm run docs:screenshots -- --all
```

Después, exporte Word/PDF desde las capturas preparadas:

```bash
npm run docs:manuals -- --all --format ambos
```

Sustituya `--all` por `--profile cuenta-01` para seleccionar una sola cuenta.
`--profile` usa el `id` del JSON. Al capturar, la herramienta comprueba las credenciales
antes de abrir el navegador e informa las cuentas omitidas sin mostrar sus valores.
`--all` selecciona la lista del JSON, no todos los usuarios de la base ni todas las
variables del `.env`.

Exportar no abre el navegador, inicia servicios, consulta la API ni lee credenciales.
Con `--all`, informa y omite las cuentas que aún no tienen capturas preparadas. Si
una edición existente está incompleta, tiene imágenes alteradas o corresponde a
otro modo, bloquea la exportación antes de publicar cualquiera de las seleccionadas.
Con `--profile`, una edición ausente también es un error. Ejecute `docs:screenshots`
para resolverlo y vuelva a exportar; la exportación nunca captura automáticamente.

Las cuentas se procesan una por una, en el orden del JSON. Sus capturas siguen
el orden de archivo: `09`, `09a`, `09b`, `10`. La consola muestra cuenta, número,
archivo y resultado; un fallo queda pendiente con su motivo en el manifest.

Cada captura dispone de hasta 90 segundos; el presupuesto de la cuenta crece
con su número de imágenes. Un fallo guarda el motivo y permite continuar con las
siguientes. Las acciones esperan hasta 15 segundos y la navegación hasta 30.
Al agotar el plazo se cierra la página y se espera la finalización de su operación
antes de iniciar la siguiente captura.

Las acciones se preparan con las mismas reglas de disponibilidad de Vue. Para
corregir basta una partida activa; para surtir, un detalle pendiente; para devolver,
una salida habilitada con saldo retornable. El borrador de surtido usa el pendiente
y conserva la cantidad de proyecto registrada; si está vacía, ilustra el total
convertido del detalle. No se confirma ninguna operación.

Los ejemplos históricos de estados son condicionales en `dev`. Se buscan durante
30 segundos con hasta cuatro consultas de detalle simultáneas y un límite de 15
segundos por consulta. Si no se encuentra un ejemplo, queda como `unavailable`
con su motivo y se retira sólo su imagen de las fuentes de esa cuenta. La tabla de
estados se conserva y el manual puede publicarse. Una falla del servicio, del contrato
o del recorrido que impida preparar la captura continúa pendiente. En `demo` se
requieren todos los ejemplos configurados.

Las capturas `25a`, `25b` y `25c` muestran devoluciones registradas en Materiales,
Consumibles y Mermas con saldo todavía entregado. Puede ser un renglón devuelto
por completo y otro con saldo; no se exige una devolución parcial del mismo renglón.

Si no hay cuentas con credenciales completas, termina sin abrir el navegador ni
exportar documentos. Las cuentas omitidas conservan sus archivos anteriores;
esta ejecución no actualiza sus capturas ni sus manuales.

Para revisar las opciones de cada etapa, use `npm run docs:screenshots -- --help`
y `npm run docs:manuals -- --help`.
Para una edición ficticia:

```bash
npm run docs:screenshots -- --mode demo --profile instalaciones-instalador
npm run docs:manuals -- --mode demo --profile instalaciones-instalador --format ambos
```

En `demo`, sustituir `--profile instalaciones-instalador` por `--all` para revisar
todos los perfiles incluidos. Este modo no lee credenciales ni demuestra permisos
de una instalación real. Capturar no invoca Pandoc/LibreOffice; exportar requiere
las capturas del mismo modo y no ejecuta Playwright.

## 8. Entender los archivos generados

| Ruta bajo `front/` | Contenido |
| --- | --- |
| `docs/user-manual/accounts/<cuenta>/sources/index.md` | Portada, alcance e índice de la cuenta. |
| `docs/user-manual/accounts/<cuenta>/sources/*.md` | Capítulos filtrados y glosario. Corregir sus originales en `docs/user-manual`; se regeneran. |
| `docs/user-manual/accounts/<cuenta>/images/*.png` | Capturas propias; en `dev`, muestran los datos visibles para esa cuenta. |
| `docs/user-manual/accounts/<cuenta>/manifest.json` | Estado `pending`/`ready`, permisos, fuentes y huellas de vigencia y reanudación. No editar a mano; no contiene contraseñas. |
| `build/docs/docx/manuales-vue/<cuenta>/<modulo>.docx` | Word, después de completar las capturas requeridas. |
| `build/docs/pdf/manuales-vue/<cuenta>/<modulo>.pdf` | PDF, si se solicitó y terminó la conversión. |
| `build/test-results/manual-profiles.xml` | Reporte del recorrido para diagnosticar fallos; no es el manual. |

`<cuenta>` es el `id` del JSON, por ejemplo `cuenta-01`. Cada usuario conserva sus
imágenes aunque otro tenga el mismo rol y área:

```text
front/docs/user-manual/accounts/
├── cuenta-01/images/
└── cuenta-02/images/
```

Estas ediciones locales están ignoradas por Git, excluidas del contenedor y
separadas del manual general. Al procesar una cuenta, su edición anterior en
`build/manuals` se traslada aquí si todavía no existe la nueva carpeta; no se
sobrescribe una edición nueva.

Cookies y tokens permanecen en memoria; no se necesita un archivo de sesión ni
copiar cookies del navegador.

## 9. Reanudar y localizar un problema

```bash
npm run docs:screenshots -- --profile cuenta-01 --missing
npm run docs:manuals -- --profile cuenta-01 --format ambos
```

El comando de capturas reanuda por defecto: en el primer uso captura todo y después
conserva las imágenes completas con la misma cuenta, acceso, modo, interfaz
y huella del PNG. Completa las faltantes o desactualizadas en cada cuenta
de `--all`; `--missing` conserva ese mismo comportamiento.
Use `--fresh` para volver a capturar desde el inicio.
Si una pendiente falla otra vez, el manifiesto conserva las completas anteriores
y posteriores; el próximo intento vuelve a verificar sus archivos y huellas.
Cambiar Vue, el acceso o el entorno invalida las capturas. Editar el texto del
manual o sus herramientas conserva las imágenes verificadas; las referencias
nuevas se capturan por estar faltantes. Use `--fresh` para revisar un recorrido
modificado o buscar de nuevo ejemplos antes marcados como `unavailable`.
Después de cambiar textos, ejecute también esta etapa para actualizar las fuentes
filtradas, conservando los PNG verificados que sigan vigentes. La exportación utiliza
esa edición preparada. Si cambia el acceso de una cuenta, vuelva a capturar con ella
antes de distribuir el manual; exportar no consulta de nuevo sus permisos.

| Situación | Recuperación |
| --- | --- |
| Entorno o dirección de producción | Ejecutar en desarrollo y usar el origen local de Vue. |
| Cuenta omitida | Completar usuario y contraseña cuando se quiera generar su edición. |
| `ECONNREFUSED 127.0.0.1:5173` | El comando no pudo conectar con Vue; no indica contraseña incorrecta. Revisar `baseUrl` y el arranque automático de Vite. La API debe permanecer activa en otra terminal. |
| Login HTTP 400/401 | Revisar las variables indicadas por `usernameEnv`/`passwordEnv` y probar esas credenciales en una ventana privada en el mismo `baseUrl`. Un 401 también puede indicar una cuenta inactiva. |
| Login HTTP 404/405 o respuesta no válida | Revisar `baseUrl` del JSON y el proxy `/api`; debe responder la API de Nexus, sin redirección a una página HTML. |
| Login HTTP 429 | Esperar antes de volver a ejecutar; no repetir intentos con credenciales dudosas. |
| Login HTTP 500/502/503/504 o `ECONNREFUSED`/`ECONNRESET` | Revisar Vue, la API y sus terminales. El código distingue un servicio no disponible de credenciales rechazadas. |
| Cuenta distinta del perfil | Revisar `expectedAccess`, área/rol real y referencia de credenciales. |
| Directiva de manual inválida | Corregir el capítulo y la línea indicados en `docs/user-manual`. Se admiten saltos de línea LF y CRLF; no es necesario cambiar las credenciales. |
| Tabla vacía | Puede servir para consulta. Para editar, preparar un registro existente. |
| El documento no aparece primero | La preparación recorre las páginas y abre el folio encontrado después de recibir la búsqueda. También busca detalles disponibles en páginas posteriores para surtir o devolver. |
| `ejemplo sin datos` | No impide publicar. La explicación del estado permanece y la imagen se incluye cuando hay un ejemplo disponible. No crear operaciones para obtenerla. |
| `ejemplo opcional omitido; la búsqueda anterior no encontró datos` | No hay una captura verificada de ese ejemplo en esta edición. La reanudación reutiliza el resultado anterior sin volver a consultar. Para buscar después de preparar datos nuevos, consulte `--fresh` en [Comandos](../development/00-commands.md#capturas-y-manuales-por-cuenta). |
| `Test timeout of 180000ms` y navegador cerrado | Actualizar el recorrido: el límite ahora se calcula por cuenta y cada imagen tiene su propio tiempo. Repetir el comando para recuperar las pendientes. |
| Falta una opción | Revisar dependencias, registros activos y permisos. Para pesos se necesita un material de referencia ROLLO. |
| Falta devolución | Comprobar permiso de Almacén y salida surtida existente; no se surte automáticamente. |
| Falla un selector o recorrido | Revisar imagen y motivo en `manifest.json`, corregir y reanudar. |
| Intenta escribir datos de negocio | Corregir la automatización; no habilitar el envío para obtener una imagen. |
| Cambió el acceso | Autenticar de nuevo y regenerar la edición. |
| Cambió un PNG | Recapturar; la imagen alterada no se publica como verificada. |
| Capítulo o imagen ajenos a la selección | Regenerar la edición con esa cuenta. La exportación contrasta los permisos y sólo admite capturas verificadas de su carpeta. No copiar archivos entre cuentas. |
| Faltan capturas al exportar | Ejecutar `docs:screenshots` para la cuenta y después `docs:manuals`; exportar no abre el navegador para resolver faltantes. |
| El modo no coincide | Preparar las capturas en el modo `dev` o `demo` solicitado. No se mezclan los modos al exportar. |
| Falla Word/PDF | Revisar Pandoc/LibreOffice y repetir `docs:manuals` con las capturas preparadas. No hace falta recapturar por un fallo del conversor. Una versión anterior no acredita la ejecución actual. |

## 10. Revisar y distribuir

Abrir Word/PDF y comprobar:

1. Título, áreas y roles de la cuenta correcta.
2. Índice y tareas acordes con su acceso.
3. Pasos, etiquetas, advertencias y recuperación iguales a las pantallas.
4. Capturas y tablas completas y legibles.
5. Datos visibles aptos para compartir con los destinatarios.

Distribuir los documentos revisados por el canal autorizado. El estado editorial
permanece En revisión hasta su aceptación. Las
[garantías de captura](06-manuals-by-access.md#garantías-durante-la-captura)
describen los controles de sesión y escrituras.

## Opciones adicionales

| Opción | Uso |
| --- | --- |
| `expectedAccess` en el JSON | Comprueba opcionalmente un rol y área. La plantilla puede incluirlo; se puede omitir. No asigna permisos. |
| Variables del proceso/CI | Sustituyen las credenciales locales y tienen prioridad sobre `.env.manual.local`. |
| `--accounts`, `--env-file` | Seleccionan otros archivos de cuentas y credenciales. |


## Archivos separados por módulo

La carpeta de cada cuenta contiene `inicio` y un archivo por módulo autorizado.
Por ejemplo, Almacén se entrega como `almacen-materiales.pdf`,
`almacen-consumibles.pdf` y `almacen-mermas.pdf`, cada uno con su glosario.
Los resultados están en `build/docs/{docx,pdf}/manuales-vue/<cuenta>/`.

Primero prepare la edición con `docs:screenshots`; después ejecute `docs:manuals`.
Una edición anterior a la separación por módulo requiere volver a preparar las
fuentes; la exportación no abre el navegador ni genera capturas faltantes.
La [guía de mantenimiento](05-user-manual.md#archivos-separados-por-módulo)
describe la composición y los archivos de trabajo.

# Medición de rendimiento del backend

## Importación de inventario

`npm run test:performance:imports` aplica migraciones a una base desechable terminada
en `_performance_test`. Prepara datos propios, compara consultas normales con seis
lotes de 100 filas (alta/actualización de Materiales, Consumibles y Mermas) y limpia
sus registros. Las altas tienen stock positivo para incluir documentos y folios.

Los clientes de consulta e importación se ejecutan en procesos separados del servidor.
Se descartan cinco consultas de calentamiento; dos lectores consultan durante cinco
segundos. El p50/p95 de carga mixta usa sólo muestras iniciadas mientras se importaba.
Informa tiempo de vista previa/confirmación, retardo del event loop y RSS máximo del
proceso, que incluye sus workers. Comprueba que los seis recibos quedaron confirmados.

Conservar el JSON de stdout en el artefacto de la revisión o CI; no versionar resultados
de una corrida. Comparar condiciones equivalentes y repetir si cambia la implementación,
el volumen o los recursos. PostgreSQL local no representa la latencia de Render ni un SLA.

Ejecuta estos comandos desde `back/` (`cd back` desde la raíz del repositorio);
las rutas de scripts y resultados son relativas a esa carpeta.

Este procedimiento complementa las pruebas funcionales. Mide rutas API reales con
cookies, JWT, permisos vigentes, validadores, servicios, Prisma, serialización y
auditoría posterior a la respuesta. No carga vistas ni simula la red de producción.
El harness utiliza el manejo de errores de integración; el cliente HTTP y el servidor
se ejecutan en el mismo proceso, por lo que CPU y retardo del event loop incluyen ambos.

## Preparación y ejecución

Usar exclusivamente una base desechable cuyo nombre termine en `_performance_test`,
con `DATABASE_TEST_URL` y `DIRECT_TEST_URL` apuntando a ella y distintos de la base de
desarrollo. `npm run test:performance` valida el entorno, aplica migraciones y genera
el cliente antes de medir. No se debe ejecutar simultáneamente con otras pruebas
contra esa misma base. Las fixtures se identifican por sus claves y se limpian al final;
los estados y el rol de sistema necesarios para las pruebas pueden permanecer.

```sh
BENCHMARK_RECORDS=2000 BENCHMARK_SAMPLES=20 BENCHMARK_CONCURRENCY=4 npm run test:performance
```

El comando escribe JSON por escenario en stdout. Se puede redirigir a `work/` o al
artefacto de CI. `BENCHMARK_LABEL` identifica la revisión; `BENCHMARK_SCENARIO` filtra
por nombre. `BENCHMARK_PLAN_FILE` habilita el archivo de planes SQL: sólo ejecuta
`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` sobre lecturas ya observadas con parámetros
de las fixtures. No repite las escrituras para obtener sus planes.

El volumen permitido es de 200 a 20.000 materiales y otras tantas mermas; se divide
entre materiales y consumibles. Hay documentos con varios detalles, movimientos y
una compra con la mitad de ese número de partidas. El surtido usa 100 detalles y
comprueba los saldos persistidos después de medir. Cada escenario descarta tres
peticiones de calentamiento y registra entre 5 y 200 muestras, con concurrencia de 1
a 32 peticiones. Son límites del benchmark, no límites funcionales de la API.

## Interpretación

| Dato | Qué representa |
| --- | --- |
| `p50Ms`, `p95Ms` | Percentiles de latencia HTTP observada en las muestras, sin preparación de fixtures. |
| `queries` | Media de sentencias por petición: total del escenario dividido entre muestras, incluida la auditoría. Se cuenta globalmente porque Prisma puede agrupar consultas entre solicitudes concurrentes. Una llamada Prisma puede generar varias sentencias. |
| `databaseMeanMs` | Suma de duraciones del driver dividida entre muestras. Incluye red y cola de la conexión; operaciones concurrentes pueden solaparse y superar el tiempo HTTP. No es tiempo exclusivo del motor SQL. |
| `poolWaitP95Ms` | Percentil de las esperas individuales para obtener una conexión. |
| `cpuMs`, `eventLoopP95Ms` | CPU del proceso y retardo del event loop durante el escenario, incluidos calentamiento y cliente de prueba. |
| `bytes` | Tamaño de la respuesta; permite identificar documentos y exportaciones voluminosos. |

Para comparar revisiones se conservan volumen, muestras, concurrencia, runtime y
servicios; se ejecutan por separado. Veinte muestras orientan la revisión, pero no
establecen por sí solas un SLA. El objetivo solicitado de responder antes de cinco
segundos debe comprobarse también con latencia de red, carga y tamaños de documento
representativos del despliegue.

## Consultas y bucles revisados

| Área | Decisión y motivo |
| --- | --- |
| Listados de administración, ventas y almacén | `paginationRepository.findPage` ejecuta filas y conteos independientes conjuntamente; comparte el conteo cuando filtro y alcance coinciden, incluso si son objetos distintos con iguales valores y fechas. Conserva el total distinto del filtrado cuando corresponde. |
| Consultas transaccionales | `materialHelpers` espera sus lecturas en orden. `lib/queuedPrismaPg.js` comparte una cola entre `queryRaw` y `executeRaw` de cada transacción; evita que la carga interna de relaciones de Prisma envíe consultas simultáneas a su conexión. El pool y las demás transacciones conservan su concurrencia. |
| Exportaciones | Omiten conteos que no consumen y escriben el XLSX sobre un temporal privado. Inventario lee por cursor en bloques de 5.000 dentro de un corte de lectura repetible, con límite de 30 segundos. Libera la conexión antes de transferir el archivo al usuario. |
| Stock de materiales y mermas | Agrupa los cambios por identidad y ejecuta una actualización parametrizada por lote. El repositorio bloquea filas en orden común, aplica la condición de saldo y devuelve los saldos de la escritura. Cualquier fila ausente provoca rollback desde el servicio. |
| Preparación del movimiento | Valida relaciones mientras agrupa cantidades. Tras recibir saldos, recorre los detalles originales para construir su historial; esta segunda etapa depende del resultado de la escritura. |
| Costos de movimientos | Hace una consulta por página autorizada mientras se resuelven sus conteos independientes. PostgreSQL obtiene a lo sumo un costo por detalle y usa `LIMIT 1` cuando lee el origen de una devolución. |
| Historial de movimientos por fecha | Selecciona los identificadores por fecha e id antes de cargar detalles. Usa el índice de la cabecera y conserva el conteo y la paginación originales. Se aplica al listado sin filtros adicionales al rango de fecha. |
| Disponibilidad de devolución | PostgreSQL suma las cantidades por origen con el índice de asignaciones. Node recibe sólo los surtidos con saldo en vez de cada devolución anterior. La consulta sigue dentro del bloqueo de la salida. |
| Cumplimiento de salidas | Resuelve completo, parcial o pendiente con un recorrido y termina cuando el resultado parcial ya está determinado. |
| Filas de reportes | Filtra y construye filas sin arrays intermedios por documento; formatea una fecha por encabezado y reutiliza `Intl.DateTimeFormat`. El resumen de merma normaliza cada grupo y acumula sus totales en la misma etapa. |
| Resumen mensual | Acumula el importe mensual junto con las agrupaciones. Los porcentajes se calculan después, porque requieren conocer el total de todas las filas. |
| Selector de material para merma | Construye objetos de respuesta sólo para la página solicitada. Conserva el recorrido global necesario para la identidad de familia, costo máximo y conteo de plantillas. |
| Permisos, pesos y reintentos | Sus recorridos pequeños o acotados conservan las reglas vigentes; no se cachean permisos entre peticiones ni se retiran validaciones transaccionales. |

Los bucles por documento y sus detalles procesan cada detalle una vez: su costo es
lineal respecto del número total de detalles. Las etapas de agrupar, escribir y
construir historial tienen dependencias distintas; fusionarlas no debe volver a
consultar la base por cada elemento ni alterar el orden del historial.

## Límites que siguen necesitando diseño o carga representativa

- Las sugerencias de unificación consultan el índice de trigramas al elegir el origen.
  Mide por separado nombres con código, nombres cortos sin código y familias con
  prefijos repetidos. Para `3 mm` y `3mm`, consulta las variantes sobre el nombre
  indexado y cuenta los términos con la misma normalización que usa la identidad
  del catálogo. El filtro conserva la ficha técnica y la secuencia de números.
  La consulta devuelve hasta 60 candidatos para revisar como máximo cinco
  sugerencias y aplica un límite de 500 ms por sentencia en esa transacción.

- La agrupación de plantillas se pagina en SQL y los documentos consultan detalles
  mediante su GET por id, como se describe en las correcciones posteriores. Una
  compra individual grande todavía puede generar una respuesta de detalle grande.
- Las exportaciones recorren lotes sin el límite anterior de 100.000 filas; cada
  lote de documentos carga sus detalles. La generación de XML sigue usando CPU
  del hilo principal, con pausas periódicas para permitir I/O; no equivale a un worker.
  Los temporales requieren espacio escribible en el directorio temporal del sistema operativo.
  No se truncan resultados ni se cambia el contrato
  del listado para reducir el volumen sin adaptar también su consumidor.
- Los índices se evalúan con planes y cardinalidades representativas. Una búsqueda
  `contains`/`ILIKE '%texto%'` no se acelera por añadir cualquier índice B-tree.
- Para evaluar el historial de movimientos, compara una página de 50 filas con y
  sin rango de un día, manteniendo los conteos exactos. Registra también el plan de
  disponibilidad para una partida con pocos surtidos y 100 o 10.000 asignaciones.
  Mide con los mismos registros, repeticiones y calentamiento. Inspecciona las filas
  devueltas y `EXPLAIN (ANALYZE, BUFFERS)`. Los conteos totales y la paginación con
  desplazamiento siguen dependiendo del volumen global.
- El timeout del navegador y el timeout transaccional no constituyen una medición del
  tiempo del endpoint. Pool, bloqueos y red forman parte del presupuesto de respuesta.

Los logs HTTP incluyen `durationMs` cuando se emite un evento. En producción, un
éxito se registra al alcanzar `LOG_SLOW_HTTP_MS` o al habilitar temporalmente
`LOG_HTTP_ROUTINE=true` con nivel `info`. Los logs de éxitos lentos sirven para
diagnosticar casos individuales. Usa todas las muestras del benchmark para calcular
percentiles y conserva el mismo perfil de logging al comparar dos revisiones.

Los resultados de cada ejecución se conservan como evidencia de la entrega, no como
valores permanentes de este documento. El perfilador sólo se carga desde el benchmark
y no cambia el cliente Prisma ni el logging de producción.

## Índices de fechas y revisión con Supabase

Prisma declara índices B-tree compuestos para `GoodsReceipt(type, receptionDate, id)`
y `GoodsIssue(type, requestDate, id)`, que acompañan el tipo de documento y el rango
de fecha. En `WasteIssue` se conserva el índice simple `requestDate`: reemplazarlo
por fecha/id no mostró una ventaja suficiente en las mediciones de revisión.
El orden fecha/id sigue siendo explícito en la consulta del histórico.
La migración incremental no cambia datos ni permisos.
Los índices admiten el orden ascendente de sus columnas; un orden descendente de
fecha con id ascendente puede requerir ordenación adicional. No cubren todos los
campos de ordenación ni evitan recorrer las coincidencias de un conteo exacto.

Antes de aplicarlos en un despliegue, contrastar los planes reales generados por
Prisma con `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` y estadísticas actualizadas en
una base aislada con fechas distribuidas. Comparar filas, orden, conteos, bloques
leídos y tiempo con y sin el índice; conservar SQL y resultados como evidencia.
Un plan secuencial es válido para tablas pequeñas o filtros poco selectivos.

Los avisos de Supabase orientan la revisión: una FK sin índice no justifica añadirlo
sin evaluar sus consultas y el costo de escritura; un índice sin usos observados
tampoco justifica retirarlo si soporta integridad o una operación poco frecuente.
Revisar la antigüedad de estadísticas y el historial de migraciones antes de inferir
cardinalidades o modificar tablas que ya no pertenecen al modelo Prisma.
Las búsquedas `contains` siguen necesitando índices apropiados, como `pg_trgm`, y
medición de selectividad; los índices de fecha no aceleran por sí solos `ILIKE`.

`relationLoadStrategy: join` requiere la capacidad preliminar `relationJoins` en
Prisma 7.10. No se activa globalmente: cambiar de estrategia puede desplazar trabajo
al motor SQL y debe medirse con los documentos y transacciones del consumidor.
El cliente compartido, su adaptador pg y las lecturas por lotes siguen vigentes.

### Búsquedas por nombre y complementos de Prisma

`Material_name_trgm_idx` usa GIN con `gin_trgm_ops` para `Material.name`.
Prisma lo declara con `@@index`, `type: Gin` y `ops: raw("gin_trgm_ops")`;
la migración reutiliza la extensión PostgreSQL `pg_trgm` ya requerida por las
observaciones de salidas. No requiere activar `postgresqlExtensions` ni cambiar
el generador de Prisma: la instalación de la extensión permanece en el SQL versionado.

El índice acompaña `contains`/`ILIKE` en las consultas de material–proveedor de
Materiales y Consumibles. Mantiene el significado de la búsqueda, los filtros de
tipo/proveedor, la proyección por permisos y los conteos. Los términos muy cortos o
poco selectivos pueden seguir usando un recorrido secuencial; no se fuerza el plan
ni se sustituyen búsquedas parciales por búsqueda de palabras completas.
Se conserva la unicidad de identidad mediante `Material_identity_key`, que tiene
otra responsabilidad. No se extiende GIN automáticamente a columnas de stock ni
a búsquedas de otros módulos sin planes que justifiquen su costo.

| Complemento o capacidad | Decisión para Nexus |
| --- | --- |
| `pg_trgm` + índice GIN declarado en Prisma | Aplicado a nombre de material tras comparar filas, conteos y planes de búsquedas selectivas, amplias, cortas y sin coincidencias. Requiere mantener el índice al registrar o modificar materiales. |
| `pg_stat_statements`, `hypopg` e `index_advisor` de Supabase | Herramientas de diagnóstico ya disponibles en el proyecto; sirven para revisar SQL y candidatos a índices, sin ejecutarlas dentro de cada solicitud de negocio. |
| `@prisma/adapter-pg` y pool existente | Se mantienen con el cliente compartido. No se crea un segundo pool ni cliente por petición. |
| `relationJoins` / `relationLoadStrategy` | Capacidad preliminar en la versión actual; requiere comparar cargas concretas antes de cambiar la estrategia. |
| `@prisma/instrumentation` | Integra trazas con OpenTelemetry; requiere configurar su recolector y destino. Diagnostica tiempos, pero no optimiza una consulta por instalarlo. El benchmark y el logger existentes cubren esta revisión. |
| Prisma Accelerate y caché de consultas | No se incorporan a las lecturas operativas de inventario: requieren diseñar vigencia, aislamiento por permisos e invalidación tras escrituras y medir frente a la conexión existente a Supabase. |
| Extensiones de cliente con `$extends` | Se reservan para comportamiento transversal necesario y medido; una envoltura sin cambios de SQL no resuelve un índice faltante ni el costo de una relación. |

La revisión conserva los índices únicos y los funcionales/parciales mantenidos por
migraciones. Los avisos de índice sin uso no sustituyen esa revisión de integridad.
Las nuevas migraciones se prueban en una base aislada y sólo se aplican a Supabase
como parte del despliegue autorizado.

### Selección y reducción de índices auxiliares

Se conservan las claves primarias, los índices únicos y la identidad funcional o
parcial: garantizan referencias, folios, facturas, idempotencia y ausencia de
duplicados, aunque sus estadísticas indiquen pocas lecturas. Los índices de
relación, filtros operativos, vencimiento y auditoría se evalúan según su consulta.

La migración `20261114210000_prune_redundant_indexes` retira siete auxiliares:

| Índice retirado | Cobertura o motivo que permanece |
| --- | --- |
| `SupplierMaterial_supplierId_idx` | El único `(supplierId, materialId)` conserva la búsqueda por su prefijo `supplierId` y la cobertura de la FK. |
| `Waste_supplierId_idx` | El único de identidad de merma comienza por `supplierId`; conserva ese filtro y su FK. |
| `GoodsReceipt_supplierId_idx` | El único `(supplierId, invoice)` conserva el filtro por proveedor y su FK, incluso para facturas nulas. |
| `GoodsIssue_type_idx` | El compuesto `(type, requestDate, id)` conserva el prefijo de tipo y el rango de fechas. |
| `GoodsReceipt_type_idx` | El compuesto `(type, receptionDate, id)` conserva el prefijo de tipo y el rango de fechas. |
| `InventoryImport_userId_createdAt_idx` | Las lecturas actuales usan id/usuario o `(userId, operationId)`, no un listado cronológico por usuario. La PK, el único de operación y `(status, expiresAt, id)` permanecen. |
| `HistoricalDeliveryBatch_userId_createdAt_idx` | No hay listado cronológico por usuario; las lecturas usan la PK o `(userId, operationId)`. El único también conserva el prefijo de usuario para su FK. |

Un índice compuesto puede reemplazar el acceso por su primer campo, pero un índice
simple más pequeño puede resultar más barato en otra distribución. La retirada se
contrasta con planes y carga de proveedores/tipos representativos: deben conservar
filas, orden, conteos, lectura por cursor, reintentos y cobertura de FK. La mejora
esperada es mantener menos estructuras al escribir; no se promete acelerar cada
lectura. Una consulta futura que ordene recibos por usuario/fecha debe medir de
nuevo esa necesidad antes de reinstalar el índice.

Se mantienen los tres índices nuevos medidos de fechas y búsqueda por nombre.
El historial de migraciones anterior conserva cómo se crearon los retirados; la
reducción se expresa en una migración nueva, sin borrar ni reescribir ese historial.

## Generación de Excel y carga mixta de Node.js

El generador compartido `utils/reportExcelUtils.js` usa
[SheetKit](https://github.com/nebu1eto/sheetkit) con `newStreamWriter`.
Admite arrays o iterables asíncronos y vacía filas al temporal XML nativo, con
cadenas en línea. Guarda el XLSX terminado sin construir un buffer completo en JS;
tiempo, memoria, espacio temporal y tamaño final forman parte de la comparación.
Las fórmulas se construyen con `createFormulaCell`, que entrega la expresión y su
resultado calculado; se comprueban también resultados cero y decimales.

El archivo se escribe en un directorio temporal único y se descarga sólo cuando su
construcción termina. Esto mantiene las respuestas JSON y sus códigos cuando falla
una consulta, incluso después de haber preparado algunas filas. Se limpia el archivo
al terminar la transferencia, al fallar o al cancelar el cliente; la cancelación
interrumpe el consumo del iterable y evita pedir bloques nuevos. Una consulta Prisma
ya enviada puede terminar; no se afirma que la cancelación HTTP aborte el SQL activo.
El guardado nativo ya iniciado puede terminar antes de liberar la hoja; se comprueba
la cancelación antes y después y se omite la descarga. Los fallos tras comenzar la transferencia se delegan al manejo HTTP para cerrar la
conexión, sin intentar añadir JSON al archivo. El temporal no es una cola persistente:
una terminación forzada del proceso puede impedir su limpieza normal.

El despliegue de Compose usa `/tmp` como tmpfs de 256 MiB. Además del XLSX comprimido
hay un temporal XML sin comprimir; la hoja se retira en `finally` para liberarlo sin
esperar al recolector JS. Su uso puede contabilizarse como memoria del contenedor
aunque no aparezca en el RSS. Comprobar espacio y concurrencia con datos reales.

Se cede el event loop cada 250 filas. La producción de filas y sus cálculos siguen
en el hilo principal; el guardado asíncrono lo realiza el motor nativo. No se incorpora
un pool de workers ni otro cliente Prisma. Los controladores conservan
las columnas y permisos existentes. Inventario, compras, salidas, movimientos,
proveedores, usuarios, personas y clientes se consultan por bloques. read-excel-file verifica los valores con un lector independiente y ExcelJS inspecciona las fórmulas en
las pruebas, sin formar parte de las dependencias de producción.

`findWarehouseReportRows` entrega un iterable asíncrono y reutiliza `findBatches` del
repositorio de paginación. Consulta como máximo 5.000 relaciones material–proveedor por
bloque, selecciona el id interno necesario para avanzar y conserva el campo de orden
solicitado con id como desempate. No hace conteos ni crea otra conexión o cliente
Prisma. Las pruebas con más de un bloque verifican nombres repetidos, orden ascendente
y descendente, filtros y ausencia de modificaciones al inventario. Las lecturas no
abren una transacción larga: son consultas operativas sucesivas y no garantizan una
instantánea común si los datos cambian entre bloques. El tamaño de bloque reduce
los viajes respecto a bloques pequeños, pero las relaciones de Prisma generan varias
sentencias por bloque: hay que medir ese costo frente a la consulta completa anterior.

La alternativa anterior con workers reutilizados también se midió, pero su mayor RSS
no justificó incorporarla. El escritor progresivo debe compararse con el generador
anterior sobre el mismo volumen y carga: puede reducir memoria y bloqueo del servidor
a cambio de más consultas, uso temporal de disco y mayor duración de la descarga.

Los errores JSON de las descargas se deserializan en el transporte Axios antes de
normalizarlos, incluso cuando la petición usa `responseType: blob`. Se conserva el
código, el estado y el mensaje existente; una respuesta JSON inválida obtiene un
mensaje seguro manteniendo el estado HTTP original.

```sh
BENCHMARK_RECORDS=10000 BENCHMARK_SAMPLES=16 BENCHMARK_CONCURRENCY=4 npm run test:performance:mixed
```

Este comando reutiliza la base desechable y las fixtures del benchmark anterior.
El servidor carga las rutas registradas, JWT, permisos, validadores y logger; las
solicitudes son GET y no generan auditoría de escrituras. El cliente HTTP se ejecuta
en otro proceso y descarta los cuerpos recibidos después de contar bytes. Se prueban
consultas solas y descargas secuenciales de inventario mientras los demás clientes
consultan inventario continuamente. La concurrencia incluye un cliente de reportes;
los resultados indican cuántas consultas terminaron durante las descargas. Este
modelo mantiene clientes activos, por lo que una revisión más rápida puede atender
más consultas; no representa una tasa fija de llegada.

El tercer escenario, `fixed-mixed-excel`, mantiene la misma cantidad de descargas y
fija tres consultas por ronda y cliente de inventario. Permite comparar el mismo
trabajo total: los clientes terminan al completar sus consultas, aunque las descargas
continúen. No exige que las dos clases de tráfico terminen al mismo tiempo.
Para comparar memoria sin el historial de los escenarios anteriores, ejecútalo solo
con `BENCHMARK_SCENARIO=fixed-mixed-excel`, en un proceso nuevo para cada revisión.

Cada escenario descarta tres rondas de calentamiento. El volumen admite 200–20.000
materiales y otras tantas mermas, 5–50 rondas y 2–8 clientes. Registra p50/p95 HTTP,
bytes, CPU, retardo y utilización del event loop mediante `node:perf_hooks`, además
de máximos de memoria muestreados cada 20 ms. RSS y CPU pertenecen al proceso servidor;
si se prueba un pool, incluyen sus threads, mientras que heap corresponde sólo al hilo
principal. El muestreo no garantiza capturar el pico absoluto, especialmente durante
bloqueos, y las fixtures también dejan memoria en el proceso. El cliente queda fuera
de estas métricas. Compara revisiones por separado, con el mismo runtime, volumen,
rondas y concurrencia; conserva también tiempos de descarga, consultas completadas y
memoria para no atribuir toda diferencia al costo del XLSX. Una reducción de memoria de las filas no implica por sí sola una reducción equivalente
del RSS de todo el proceso.

## Compatibilidad de consultas transaccionales con pg

`pg` avisa que dejar consultas en espera sobre un mismo cliente dejará de estar
admitido en su siguiente versión mayor. Puede aparecer incluso usando `await` en el
servicio: Prisma 7 carga relaciones hermanas en paralelo dentro de su intérprete.
El caso se sigue en [Prisma #29407](https://github.com/prisma/orm/issues/29407) y la
[propuesta #29979](https://github.com/prisma/orm/pull/29979).

`QueuedPrismaPg` mantiene la configuración y el cliente compartido existentes y
adapta los métodos públicos del objeto devuelto por `startTransaction`. La cola es
local a la transacción, abarca lecturas y escrituras y avanza también tras un rechazo;
el error original llega a Prisma, que conserva la responsabilidad del rollback.
No se añade una consulta, no se cambia el esquema ni se editan dependencias instaladas.
Los métodos del pool y las consultas de otras transacciones no pasan por esa cola.
La adaptación se revisa al actualizar Prisma para retirarla cuando la biblioteca
resuelva la serialización por conexión; no constituye una garantía de compatibilidad
con todas las interfaces de una versión futura de `pg`.

La verificación combina orden de lectura/escritura, propagación de errores,
independencia de transacciones y concurrencia del pool, junto con integración HTTP
que comprueba altas, rollback y operaciones concurrentes reales. Se usa
`NODE_OPTIONS=--trace-deprecation` durante la integración para identificar y comprobar
la ausencia del aviso; no se desactivan las advertencias del proceso.

## Escenarios después de las correcciones de concurrencia

La fixture de plantillas debe usar unidad m² y materiales con dimensiones; el benchmark
rechaza un resultado vacío. No se presenta como mejora una medición que excluya todos
los candidatos por unidad. Comparar cabeceras de compras/salidas por bytes y consultas;
el detalle se mide mediante su GET por id. Las exportaciones recorren lotes sin el
límite anterior de 100 000 filas y producen filas progresivamente, con acumuladores
para los resúmenes. Para grandes documentos, un lote de cabeceras todavía incluye todos
los detalles de cada documento; no garantiza memoria constante respecto al tamaño del
mayor documento ni al número de grupos de resumen.

Conservar percentiles, volumen elegible, concurrencia, SQL y event loop junto con el
commit y ambiente. Las corridas locales no certifican un máximo de cinco segundos
para Supabase en producción. Los recibos de idempotencia añaden consultas a escrituras
nuevas para evitar duplicados; los reintentos confirmados sólo consultan el recibo.

## Lectura progresiva y validación de entradas

`cursor` conserva el ID de la última fila leída; el siguiente bloque omite esa fila
con `skip: 1`. Se mantiene el orden solicitado y el ID como desempate. El tamaño de
consulta está en `QUERY_BATCH_SIZES`; es independiente de la página de DataTables.
`function*` transforma filas bajo demanda y `async function*` espera cada bloque antes
de entregarlo al escritor. Esos generadores evitan construir un segundo array completo;
no crean threads ni sustituyen los filtros de SQL. Los resúmenes conservan acumuladores.

Las exportaciones de usuarios, personas y clientes también reutilizan sus consultas
de dominio sin conteos. La integración atraviesa el límite con 5.001 registros por
recurso y comprueba orden, contenido y encabezados sin versiones técnicas.

Las validaciones de UUID, cantidades y pesos son locales y no consultan la base. En
merma se conservan las comprobaciones de presentación, cálculo y estado que requieren
la oferta vigente, dentro de su servicio. Las pequeñas listas de campos no justifican
retirar reglas de integridad; su costo se distingue del número y tiempo de consultas.
El alta/entrada deja de recargar el movimiento desde `WasteStockEntry.create`: el
servicio ya lo obtuvo al aplicar el movimiento y el consumidor no requiere esa relación.
La lectura final de merma sí conserva saldos y versión resultantes para la respuesta.

En Compras, el catálogo pagina identidades y comparte el conteo cuando no hay búsqueda.
Las partidas consultan sus IDs únicos en bloque; vínculos, inserción de detalles y
actualización de stock usan lotes dentro de la misma transacción. El movimiento
reutiliza artículos y proveedor ya cargados por la compra, sin volver a consultarlos. Los vínculos se
insertan en orden común para compras concurrentes. Correcciones, cancelaciones y
partidas nuevas obtienen totales con `SUM`/`COUNT` de partidas activas en PostgreSQL;
sólo la lectura de respuesta hidrata los detalles completos. Si se cancela la última
partida se conservan los importes históricos. Comprobar el número de consultas con
varios tamaños de compra y los planes reales antes de añadir índices.

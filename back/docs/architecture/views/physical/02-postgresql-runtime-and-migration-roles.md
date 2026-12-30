# 2. Separación de cuentas PostgreSQL para migraciones y aplicación

Los comandos npm y Prisma de esta guía se ejecutan desde `back/` en el host
(`cd back` desde la raíz), o desde `/app` si se ejecutan dentro del contenedor.

Este documento contiene una **decisión operativa de infraestructura**. No define los
permisos funcionales de Nexus ni la estructura del modelo persistente; esas fuentes y su
relación se localizan desde el [modelo persistente](../logical/data-and-persistence/index.md).

## Estado de implementación

La imagen y Prisma separan las conexiones por tarea:

- La aplicación obtiene su conexión de `DATABASE_URL`.
- Prisma CLI prefiere `DIRECT_URL`; fuera del entrypoint, la configuración puede
  recurrir a `DATABASE_URL` si la URL directa no está definida.
- Con `RUN_MIGRATIONS=true` (valor predeterminado), el entrypoint exige `DIRECT_URL`,
  ejecuta `prisma migrate deploy` y después inicia la aplicación con `DATABASE_URL`.
  Con `false`, omite las migraciones; otro valor impide el arranque.

El [Compose del VPS](01-system-runtime-and-deployment.md#despliegue-con-docker-compose-en-un-vps)
crea las cuentas y privilegios en el primer arranque del volumen mediante
`ops/vps/postgres/init.sh`. Preinstala `pg_trgm` en `public` y concede
`TEMPORARY` al migrador para las conciliaciones históricas. En un proveedor
administrado, el administrador debe aprovisionar las cuentas y permisos
correspondientes. `DIRECT_URL` designa una conexión directa; el rol determina los
privilegios.

## Cuentas recomendadas

| Cuenta | URL | Uso | Privilegios |
| --- | --- | --- | --- |
| `nexus_migrator` | `DIRECT_URL` | `prisma migrate deploy` | Propiedad/control DDL del esquema de Nexus, sin superusuario. |
| `nexus_app` | `DATABASE_URL` | Proceso Node/Prisma | `CONNECT`, `USAGE` del esquema y DML sobre tablas/secuencias; sin DDL. |

No se necesita una cuenta PostgreSQL por cada `User` de Nexus. Todos los usuarios
finales pasan por la autorización de la aplicación y las escrituras llegan a
PostgreSQL mediante `nexus_app`.

## Aprovisionamiento inicial

Los siguientes comandos son una **plantilla para PostgreSQL autoadministrado**. Deben
ejecutarse una sola vez con el propietario actual de la base, sustituyendo nombres de
base, esquema y secretos. No deben incorporarse contraseñas reales al repositorio.

### No debe ser una migración Prisma

Esta plantilla es un paso de **bootstrap de infraestructura** y no debe guardarse como
una migración dentro de `prisma/migrations`:

1. `nexus_migrator` debe existir y poder conectarse **antes** de que Prisma ejecute la
   primera migración; una migración no puede crear de forma segura la misma identidad
   que necesita para arrancar.
2. `CREATE ROLE`, contraseñas, membresías y `GRANT CONNECT` pertenecen al clúster/base,
   no al modelo de datos de la aplicación. Prisma administra tablas, relaciones,
   índices y tipos del esquema.
3. Una migración versionada expondría nombres o secretos operativos y se intentaría
   repetir en desarrollo, pruebas y producción, donde los roles y las capacidades del
   proveedor pueden ser diferentes.
4. La cuenta que normalmente ejecuta migraciones no debe tener `CREATEROLE`; permitirlo
   ampliaría innecesariamente el impacto de una credencial de despliegue comprometida.

Debe ejecutarla un administrador mediante la consola SQL del proveedor, `psql` o una
herramienta de infraestructura como código. Después se almacenan las dos URLs en el
gestor de secretos y recién entonces se ejecuta `prisma migrate deploy` con
`DIRECT_URL`.

El orden correcto para una instalación nueva es:

1. Crear la base y los roles con una identidad administrativa temporal.
2. Configurar propiedad del esquema, permisos actuales y privilegios predeterminados.
3. Guardar `DIRECT_URL` con `nexus_migrator` y `DATABASE_URL` con `nexus_app`.
4. Ejecutar `npm run db:migrate`.
5. Iniciar la aplicación y comprobar que `nexus_app` puede hacer DML pero no DDL.

```sql
-- Conectado a la base nexus como su propietario actual.
CREATE ROLE nexus_migrator
  LOGIN
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION
  PASSWORD '<secret-migrator>';

CREATE ROLE nexus_app
  LOGIN
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION
  PASSWORD '<secret-app>';

GRANT CONNECT ON DATABASE nexus TO nexus_migrator, nexus_app;
GRANT TEMPORARY ON DATABASE nexus TO nexus_migrator;

-- Evita que cualquier usuario de la base cree objetos en public.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

-- La cuenta de migración controla el esquema, pero no es superusuario.
ALTER SCHEMA public OWNER TO nexus_migrator;
GRANT USAGE, CREATE ON SCHEMA public TO nexus_migrator;

-- La aplicación puede resolver objetos, pero no crearlos o alterarlos.
GRANT USAGE ON SCHEMA public TO nexus_app;
REVOKE CREATE ON SCHEMA public FROM nexus_app;

-- Permisos para objetos que ya existen.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO nexus_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO nexus_app;

-- Permisos automáticos para objetos que nexus_migrator cree en migraciones futuras.
ALTER DEFAULT PRIVILEGES FOR ROLE nexus_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO nexus_app;
ALTER DEFAULT PRIVILEGES FOR ROLE nexus_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO nexus_app;
```

### Propiedad de objetos existentes

Para ejecutar `ALTER TABLE`, Prisma necesita que `nexus_migrator` sea propietario de
los objetos. Los `GRANT` por sí solos no conceden propiedad. En una instalación nueva,
conviene asignar el esquema a `nexus_migrator` antes de la primera migración, como en
la plantilla anterior; así, los objetos creados por Prisma también le pertenecen.

Si las tablas existentes pertenecen a otra cuenta, el administrador debe transferir
de forma controlada al menos las tablas, secuencias, tipos y demás objetos que Prisma
deba modificar. Antes de hacerlo se pueden listar los propietarios actuales en
`pg_class`, `pg_type` y `pg_proc` y generar las instrucciones `ALTER ... OWNER TO
nexus_migrator` correspondientes.

En una instalación existente no se recomienda ejecutar `REASSIGN OWNED` sin revisar
su alcance: afecta todos los objetos que la cuenta posea en la base actual. Debe
prepararse y respaldarse la base antes de transferir propiedad. En servicios como
Supabase, RDS, Cloud SQL, Neon u otros PostgreSQL administrados, la sintaxis disponible
y el propietario reservado varían; se debe usar el mecanismo de roles del proveedor.

## Variables de entorno

Las URLs deben contener usuarios diferentes: `DATABASE_URL` utiliza la cuenta
de ejecución, posiblemente mediante pooler; `DIRECT_URL` utiliza la conexión
directa y una cuenta con DDL sobre el esquema de Nexus.

La imagen actual puede seguir ejecutando migraciones y aplicación en el mismo
contenedor porque cada fase resuelve una variable distinta. Para una separación más
estricta, el pipeline de despliegue puede ejecutar `npm run db:migrate` como un job con
`DIRECT_URL` y `NODE_ENV=production`, sin `DATABASE_URL`. Después puede arrancar
el contenedor de aplicación con `RUN_MIGRATIONS` desactivado y `DATABASE_URL`
configurada únicamente con la cuenta de ejecución.

En ese modo el proceso de aplicación nunca recibe el secreto de migración. El job debe
terminar correctamente antes de desplegar la nueva versión. Esta separación es una
alternativa de infraestructura; el repositorio no contiene un job de despliegue que
la implemente. Los workflows de CI verifican documentación y pruebas, sin demostrar
por sí solos que las cuentas del proveedor ya estén separadas.

## Verificación

Probar primero en staging con ambas cuentas. Como administrador se pueden revisar los
privilegios efectivos:

```sql
SELECT
  has_schema_privilege('nexus_app', 'public', 'USAGE') AS schema_usage,
  has_schema_privilege('nexus_app', 'public', 'CREATE') AS schema_create,
  has_table_privilege('nexus_app', 'public."User"', 'SELECT') AS user_select,
  has_table_privilege('nexus_app', 'public."User"', 'INSERT') AS user_insert;
```

El resultado esperado es `true`, `false`, `true`, `true`. También deben comprobarse
los comportamientos completos:

1. Con `DIRECT_URL`, `npm run db:migrate` puede aplicar una migración pendiente.
2. Con `DATABASE_URL`, la aplicación puede leer y escribir datos.
3. Con la cuenta `nexus_app`, `CREATE TABLE`, `ALTER TABLE` y `DROP TABLE` fallan.
4. Una tabla creada por una migración posterior recibe automáticamente DML para
   `nexus_app`; esto confirma que `ALTER DEFAULT PRIVILEGES` se configuró para el rol
   que realmente crea los objetos.

## Recuperación de una migración fallida por una tabla legada ausente

La migración `20261210143000_merge_number_unit_material_names` consolida automáticamente
artículos cuyos nombres difieren únicamente por el espacio entre un número y la unidad
siguiente. Sólo crea grupos con la misma clasificación, presentación, unidad y medidas;
conserva el nombre con espacio como identidad preferida, suma las ofertas compartidas
por proveedor y redirige las referencias operativas e históricas. También impide nuevas
identidades equivalentes mediante un índice único normalizado.

La migración `20260805232000_merge_duplicate_materials` todavía consolida referencias
históricas de `PurchaseRequisitionDetail`. Por eso, la tabla legada debe existir cuando
esa migración se ejecuta, aunque el módulo de requisiciones ya no forme parte del
esquema Prisma ni de la aplicación. La eliminación está fechada como
`20260827000000_remove_purchase_requisitions`, después de las migraciones
`20260805232000_merge_duplicate_materials`,
`20260810183000_index_material_operational_relations`,
`20260811000000_add_foreign_key_indexes` y
`20260820000000_preserve_decimal_precision`, que todavía utilizan esas tablas.

Si Prisma reporta `P3009` para esa migración porque `PurchaseRequisitionDetail` no
existe, la base objetivo recibió una eliminación anticipada desde otra rama. La
migración `20260805231500_restore_purchase_requisitions_for_pending_migrations`,
ubicada inmediatamente antes del intento fallido, vuelve a crear de forma idempotente
la estructura requerida. No recupera registros eliminados: esos datos sólo pueden
volver desde un respaldo. Tampoco elimina por sí sola el registro fallido de
`_prisma_migrations`.

1. Respaldar la base y marcar exclusivamente el intento fallido como revertido para
   desbloquear la cadena:

   ```bash
   npx prisma migrate resolve --rolled-back 20260805232000_merge_duplicate_materials
   ```

2. Aplicar nuevamente la cadena versionada. Prisma ejecutará primero la restauración
   `20260805231500`, reintentará `20260805232000` con las tablas disponibles y sólo las
   eliminará al llegar a `20260827000000`:

   ```bash
   npm run db:migrate
   ```

`migrate resolve --applied` no corresponde en este caso: omitiría la consolidación de
materiales. Si se necesitan los registros de requisiciones que fueron borrados, deben
restaurarse desde un respaldo antes del segundo paso; la migración correctiva sólo
recupera la estructura necesaria para completar la cadena.

## Recuperación de los índices de relaciones operativas

La migración `20260810183000_index_material_operational_relations` puede encontrarse
con dos estados válidos producidos por despliegues de ramas anteriores: índices que ya
existen o la tabla legada `PurchaseRequisitionDetail` ya eliminada. Por eso, todos sus
índices se crean de forma idempotente y el índice de requisiciones se omite únicamente
cuando esa tabla ya no existe. Las tablas operativas vigentes no son opcionales: su
ausencia continúa provocando un error para no ocultar una base incompleta.

Si Prisma reporta `P3009` para esta migración, primero se debe respaldar la base y
consultar `logs` en `_prisma_migrations` para confirmar la causa del intento fallido.
Con `DIRECT_URL` apuntando a esa misma base, se marca exclusivamente ese intento como
revertido:

```bash
npx prisma migrate resolve --rolled-back 20260810183000_index_material_operational_relations
```

Después se reintenta la cadena versionada:

```bash
npm run db:migrate
```

No se debe usar `migrate resolve --applied`: hacerlo podría registrar la migración sin
haber creado todos los índices operativos. Si el nuevo intento informa que falta una
tabla distinta de `PurchaseRequisitionDetail`, se debe corregir ese desvío del esquema
en vez de omitir el objeto.

## Recuperación de la migración de facturas de entradas de compra

La migración `20260806000000_unique_goods_receipt_invoice_per_supplier` normaliza las
facturas con el mismo criterio de la aplicación y crea la unicidad por proveedor. Al
normalizar datos legados, valores que antes sólo se diferenciaban por mayúsculas,
minúsculas o espacios pueden convertirse en el mismo valor. La migración conserva
todas las entradas: mantiene la primera factura y marca cada conflicto posterior con
el sufijo determinista `[DUPLICADO:<uuid>]` para que pueda revisarse manualmente. No
elimina entradas, detalles ni movimientos de inventario.

Si un despliegue anterior dejó esta migración en estado fallido (`P3009`), primero se
debe respaldar la base. Después, con `DIRECT_URL` apuntando a la misma base y usando la
cuenta de migraciones, se revierte **sólo el registro fallido**:

```bash
npx prisma migrate resolve --rolled-back 20260806000000_unique_goods_receipt_invoice_per_supplier
```

A continuación se vuelve a desplegar la cadena. El `UPDATE` de normalización es
idempotente, la conciliación preserva los registros en conflicto y el índice único se
crea cuando ya no quedan claves duplicadas:

```bash
npm run db:migrate
```

No se debe usar `migrate resolve --applied`: el índice no fue creado cuando falló el
intento original y marcarlo como aplicado dejaría la base sin la garantía declarada
en el esquema Prisma. Tras el despliegue, las facturas que incluyan el marcador
`[DUPLICADO:` deben compararse con sus documentos fuente y corregirse mediante el
flujo normal del CRUD de entradas de compra.

## Adopción de cuentas separadas

No requiere cambios al esquema Prisma y no bloquea el funcionamiento actual. Es una
medida de defensa en profundidad que limita el impacto de una inyección SQL, una
dependencia comprometida o credenciales de runtime filtradas. Se recomienda aplicarla
antes de producción o durante la siguiente ventana de infraestructura.

Si el proveedor solo entrega una cuenta, Nexus puede continuar temporalmente con
la configuración actual. En ese caso se debe registrar la excepción, restringir la
red, rotar el secreto y evitar exponer `DIRECT_URL` fuera del proceso de despliegue.

## Migración de proveedores externos por área

`20261201130000_assign_external_issue_provider_departments` añade la FK al área y
la versión de edición al catálogo. Asigna el área cuando las salidas de materiales,
consumibles y mermas del proveedor coinciden en una sola. Los proveedores con varias
áreas históricas o sin salidas quedan **Sin área asignada** hasta que Almacén o
Sistemas los revise. Los nombres, áreas y contactos de las salidas anteriores se conservan.

## Migración de folios de salidas por contexto

### Datos ausentes y repetición

La cadena debe ejecutarse en orden mediante `npm run db:migrate`. Prisma registra
cada migración aplicada y omite su ejecución en despliegues posteriores; ejecutar
manualmente todos los SQL por segunda vez no es equivalente a repetir el comando.

Las correcciones de filas usan condiciones sobre los registros existentes. Un ID,
folio o contador ausente no exige crear datos de negocio para completar la migración.
La conciliación actual crea sólo los contadores que necesitan los documentos emitidos;
una limpieza ya realizada no produce otra eliminación. Una colisión o un valor que
perdería precisión sí detiene el cambio, para conservar los datos antes de corregirlo.

La comprobación de la cadena parte de una base de prueba nueva; las pruebas de
`tests/integration/migrations` añaden ausencia parcial, repetición y rollback.
Las tablas y columnas que requiere cada paso pertenecen a su versión del esquema.
Si falta una estructura por cambios externos, se revisa la reparación correspondiente
antes de continuar.

### Prefijos vigentes y reconciliación

La migración incremental
`20261012180000_shorten_issue_and_purchase_reference_prefixes` establece cinco
series cortas. Usa las columnas `type` ya incorporadas a compras y salidas; no
agrega columnas ni modifica migraciones anteriores.

| Documento y tipo guardado | Folio anterior reconocido | Prefijo vigente |
| --- | --- | --- |
| Salida de materiales | `SAL`, `SAL-MAT` o `SAL-CON` | `SMA` |
| Salida de consumibles | `SAL`, `SAL-MAT` o `SAL-CON` | `SCO` |
| Salida de merma | `SAL-MER` o `SM`, dentro de `WasteIssue` | `SME` |
| Compra de materiales | `REC` | `CMA` |
| Compra de consumibles | `REC` | `CCO` |

Sólo se convierten referencias completas `prefijo-AAAA-consecutivo` con año de
cuatro dígitos y sufijo numérico. La clasificación guardada determina el prefijo;
si todos los registros anteriores son materiales, sus folios quedan en `SMA` y
`CMA`. Un folio `SAL` o `REC` por sí solo no prueba el tipo: las migraciones
`20261005010000_add_goods_receipt_type` y `20261007000000_add_goods_issue_type`
clasificaron como consumibles los documentos con todos sus detalles de ese tipo.

La cadena mantiene `20260814150000_align_waste_reference_prefixes` (`SM` a
`SAL-MER`) y `20261012120000_split_goods_issue_reference_prefixes` (`SAL` a
`SAL-MAT`/`SAL-CON`). La nueva migración convierte esos resultados al formato
vigente, conservando exactamente año, sufijo, UUID, datos y relaciones. Las
referencias personalizadas y los folios propios de movimientos, devoluciones,
ajustes y entradas de merma permanecen fuera de la conversión.

La conversión y conciliación de contadores ocurren en una sola transacción que
bloquea `ReferenceNumberCounter`, `GoodsIssue`, `GoodsReceipt` y `WasteIssue`.
Una colisión con cualquier folio destino aborta todo: se revisan los documentos
conflictivos antes de reintentar, sin borrar ni renumerar automáticamente.

La migración histórica copiaba `REC` a `CMA`/`CCO` y `SAL` a `SMA`/`SCO`.
La corrección `20261104120000_repair_independent_goods_reference_counters`
reconcilia esas cuatro filas con el último consecutivo numérico emitido por su
propio prefijo y año. No usa conteos de filas ni la fecha de edición. Una serie
sin documentos queda en cero; la siguiente alta genera `000001`. Si ya tiene un
folio alto emitido, lo conserva y continúa desde él.

En la misma transacción se eliminan los contadores no registrados. Permanecen
`SMA`, `SCO`, `SME`, `CMA`, `CCO`, `AJU`, `AME`, `EME` y `PRO`; este último usa año
cero para códigos de proveedor. Los documentos, UUID, detalles y saldos permanecen
intactos. El bloqueo empieza por el contador y continúa por los documentos, igual
que en las altas, para impedir asignaciones durante la conciliación.

Antes del despliegue:

1. Respaldar la base y revisar cantidades por tipo, referencias personalizadas y
   colisiones con destinos ya existentes. La revisión del repositorio no permite
   certificar la clasificación de una base de producción sin consultarla.
2. Publicar servicio y migración en la misma versión; detener instancias anteriores
   durante la conversión para impedir que vuelvan a emitir prefijos retirados.
3. Aplicar con la cuenta de migraciones y `DIRECT_URL` mediante `npm run db:migrate`;
   comprobar `npx prisma migrate status` antes de iniciar la nueva versión.
4. Comprobar los prefijos vigentes y la continuidad de contadores en consultas y
   reportes. Un folio impreso o exportado antes del cambio conserva su texto
   anterior; localice el documento por su año, sufijo y datos operativos.

Las pruebas de persistencia usan una base aislada y verifican la cadena histórica,
conservación de registros, merma separada, máximos de contadores, repetición,
instalación vacía y colisiones con rollback. Nunca se usa producción para pruebas.

Después de aplicar la cadena, esta consulta sólo debe devolver los nueve prefijos
registrados y sus filas por año:

```sql
SELECT "prefix", "year", "counter"
FROM "ReferenceNumberCounter"
ORDER BY "prefix", "year";
```

La migración correctiva ajusta las filas existentes; no sustituye sus UUID ni
recalcula los contadores en cada petición. Los prefijos y sus documentos propietarios
se enumeran en el [modelo persistente](../logical/data-and-persistence/index.md#folios-de-documentos-por-contexto).

## Migración de peso unitario de merma

La cadena establece `Waste.weightKg` con el tipo vigente `DECIMAL(5,2)`, nullable,
y CHECK de positividad y máximo de 999.99 kg:

| Migración | Cambio |
| --- | --- |
| `20261012210000_add_roll_waste_unit_weight` | Agrega el campo y el CHECK de positividad. |
| `20261012233000_limit_roll_waste_weight_to_100kg` | Establece el máximo de 100 kg. |
| `20261013153000_limit_roll_waste_weight_to_two_decimals` | Establece tres enteros y dos decimales. |
| `20261013160000_add_roll_waste_cone_and_total_weight` | Amplía el máximo a 999.99 kg según `DECIMAL(5,2)` y agrega cono y total por unidad, pesos del material/proveedor, vínculo e identidad con pesos; conserva netos históricos. |

En una base que ya tenga el campo, revise los valores que impedirían aplicar
estas migraciones:

```sql
SELECT "id", "name", "weightKg"
FROM "Waste"
WHERE "weightKg" > 100 OR "weightKg" <> ROUND("weightKg", 2);
```

Las migraciones bloquean la tabla y cancelan la transacción si encuentran valores
incompatibles. Resuelva los registros señalados antes de reintentar. Publique el
formulario y el backend junto con el cliente Prisma regenerado y aplique las
migraciones con la cuenta destinada a ello.

La migración de cono y total agrega ambos campos nullable sin cambiar los pesos netos
históricos. Para una captura nueva, el CHECK exige cono no negativo, total mayor
que cono y hasta 999.99 kg, y neto igual a la diferencia.

La migración de referencias conserva las filas y pesos previos sin inferir cono,
material de origen ni muestra. El origen histórico queda `NULL` y las dimensiones existentes se conservan. Agrega FK `Waste.sourceMaterialId` con `RESTRICT` y
reemplaza el índice único de cuatro campos por uno que incluye cono y total.
`Waste_unknown_weights_identity`, definido en SQL porque Prisma no representa este
índice parcial, impide duplicados cuando ambos pesos son `NULL`. Los CHECK protegen la captura conjunta de cono y total, su diferencia neta y
los rangos de las referencias históricas.
Una versión antigua sigue comparando sólo dimensiones: detener esas instancias antes
de habilitar el registro con pesos distintos.

### Muestra capturada desde merma

`20261015190000_add_waste_sample_reference` agrega `Waste.sampleLengthM` y
`Waste.sampleNetWeightKg` como `DECIMAL(18,6)` nullable. El CHECK admite ambos nulos
o ambos positivos. No modifica los pesos de `SupplierMaterial` ni infiere referencias
para históricos. Se aplica con `npm run db:migrate` antes de iniciar el backend nuevo;
las migraciones históricas ya aplicadas permanecen intactas. El formulario de material
ya no captura los pesos antiguos del rollo completo.

### Rollo completo con cono como referencia de merma

`20261015210000_add_waste_full_roll_reference` agrega el total del rollo completo en
`Waste.referenceRollTotalWeightKg`, nullable `DECIMAL(5,2)`. Su CHECK exige que el neto
de referencia sea total menos el mismo cono del sobrante. Los registros anteriores
mantienen el nuevo campo nulo y conservan muestras y resultados sin reinterpretación.
Aplicar `npm run db:migrate` antes de iniciar el backend nuevo. No editar migraciones
aplicadas ni completar automáticamente los datos anteriores.

### Valores de muestra conservados sólo como históricos

`20261015230000_stop_persisting_waste_sample_values` adapta el CHECK de la referencia
para admitir altas nuevas con `sampleLengthM` y `sampleNetWeightKg` nulos. El peso total
del rollo completo sigue guardándose y debe ser mayor que el cono. Cuando un histórico
conserva un neto de referencia, se sigue comprobando su diferencia con el total y cono.
No elimina columnas ni actualiza datos anteriores. Aplicar `npm run db:migrate` antes
de iniciar el backend nuevo; las migraciones previas no se modifican.

### Saldo convertido de consulta

La migración `20261128120000_store_rounded_inventory_conversion` agrega
`convertedQuantityRounded` en `SupplierMaterial` y `Waste`. PostgreSQL guarda
el redondeo como `DECIMAL(18,2)` y lo recalcula en la misma escritura del
saldo. Los listados, reportes de inventario y plantillas usan ese valor.
`convertedQuantity` conserva la precisión operativa necesaria para sumar y
descontar movimientos. Los documentos históricos conservan sus importes y
cantidades originales.

Agregar las columnas generadas almacenadas requiere reescribir ambas tablas
y tomar bloqueos exclusivos. Programe la migración en una ventana adecuada
al tamaño del inventario. Una reversión de la aplicación puede conservar las
columnas porque las escrituras previas usan el saldo de origen.

### Migración de cortes de rollo en Salidas

`20261230120000_record_waste_issue_roll_cuts` añade cortes a salidas SME. Los detalles
anteriores conservan `rollGroup` y `rollCutId` nulos. El índice parcial mantiene la
unicidad de las partidas ordinarias. Los cortes nuevos vinculan el descuento
del rollo y la entrada EME del sobrante.

`20261129123000_record_goods_issue_roll_cuts` crea `GoodsIssueRollCut` y añade
`rollGroup` y `rollCutId` opcionales a `GoodsIssueDetail`. Las partidas anteriores
conservan sus datos. El grupo debe ser positivo y se requiere cuando un detalle
referencia un corte. El índice de `rollCutId` facilita consultar las partidas del
corte. Las claves foráneas preservan las referencias a un movimiento de origen
y, cuando corresponde, uno de sobrante, con unicidad por referencia.

`20261201120000_record_roll_cut_waste_remainders` añade una relación uno a uno
entre el corte y su entrada EME. Aplica a surtidos posteriores a la migración.
Los movimientos y saldos históricos conservan sus vínculos originales.

Aplique la migración con el rol de migraciones antes de iniciar la versión
que escribe cortes. El rol de aplicación obtiene acceso a la nueva tabla
mediante los privilegios predeterminados del esquema. Si ya se registraron
cortes, una reversión técnica debe conservar sus documentos, saldos y movimientos
relacionados. Use el respaldo de la base cuando se requiera restaurar su estado.

El [procedimiento de respaldo y restauración](03-supabase-backup-and-restore.md) detalla
la copia nativa con DBeaver y la preparación de un destino local o remoto.

# Registro selectivo de casos de prueba automatizados

## Totales al cancelar compras

| Diseño | Requisito / riesgo | Nivel y técnica | Condición observable | Casos |
| --- | --- | --- | --- | --- |
| `DP-REC-001` | `RF-REC-008`: reincorporar partidas canceladas al cancelar la última o perder totales históricos. | Unitario e integración HTTP/Prisma; transiciones con/sin partidas activas y particiones de historia disponible/ausente. | Con partidas activas se suman sólo sus importes; la última cancelación conserva el encabezado anterior. La migración repara desde la última cancelación sin alterar contexto, folio, partidas ni historia; conserva documentos sin evidencia y revierte toda la reparación ante fallo. | `CP-INT-REC-001`, `goodsReceiptHelpersTest.js`. |

| Caso | Precondiciones y datos | Acción | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- |
| `CP-INT-REC-001` | PostgreSQL aislado. Compra de dos partidas de 2 unidades, 20 netos y 23.2 brutos cada una. Migración con compras activas, canceladas, consumibles, sin auditoría y vacías; cancelaciones de distinta/igual fecha y un snapshot inválido. | Cancelar ambas partidas consecutivamente por HTTP; ejecutar la migración y repetirla; provocar una restricción fallida en la reparación histórica. | Primera cancelación: 2/20/23.2. Última: conserva esos totales, estado Cancelada, dos auditorías y stock revertido una vez por partida. La reparación no suma partidas canceladas, usa sólo la última cancelación y conserva documentos sin evidencia. Repetición sin cambios y fallo sin efectos parciales. | Fixtures propias y tablas temporales por conexión. |

Fuentes: `tests/integration/controllers/warehouseConcurrencyControllerDbTest.js`,
`tests/integration/migrations/goodsReceiptCancellationTotalsDbTest.js` y
`tests/unit/warehouse/goodsReceiptHelpersTest.js`.

## Importación de inventario

Los escenarios de compatibilidad con operaciones no admitidas se retiraron porque
ese formato no se utilizó. Se conserva cobertura independiente de alta, edición y
ajuste, duplicados, versiones, permisos, rollback y recuperación de la misma clave.
El rechazo de modos no admitidos se comprueba en HTTP y al decodificar respuestas
en Vue. La detección de contención conserva su cobertura del adaptador Prisma.

| Diseño | Requisito / riesgo | Nivel y técnica | Condición observable | Casos |
| --- | --- | --- | --- | --- |
| `DP-IMP-001` | `RF-IMP-001/003`: archivo, acceso y retención | Unitario e integración HTTP/Prisma; fronteras 500/501 filas y 2 MiB, particiones recurso/modo/permiso, transiciones DRAFT → CANCELED/EXPIRED | Autorizar antes del parser; rechazar contenido incompatible; informar filas sin cambiar stock; plantillas incluyen todos los registros coincidentes hasta 500 y rechazan consultas mayores sin truncarlas; limpiar JSON al descartar/vencer y conservar recibos. | `CP-INT-IMP-001`, `inventoryWorkbookTest.js`, `inventoryImportTemplateServiceTest.js` |
| `DP-IMP-002` | `RF-IMP-002`: escritura parcial, versiones y duplicación | Integración; decisiones alta/edición/sin cambios, versiones vigente/vieja y transiciones confirmación/repetición/carrera/fallo | Stock, conversiones, historia y folios coinciden con formularios. Datos compartidos se escriben una vez. Conflicto no aplica filas; misma clave devuelve recibo. Fallo del recibo revierte todo. Otra importación ocupada responde 429. | `CP-INT-IMP-002` |
| `DP-IMP-003` | `RF-IMP-001/002`: confundir alta con edición o aplicar sólo parte de un archivo repetido | Integración HTTP/Prisma; particiones por recurso y duplicado interno/existente, transiciones descarga → edición → carga y validación → alta rival → conflicto | IDs nuevos generados por servidor; ID de referencia elegido del catálogo. Descargar y renombrar conserva el ID del destino. Edición sin ID se rechaza. Un duplicado, aun posterior a validar, bloquea todas las filas y conserva stock, historia, folios y recibos previos. | `CP-INT-IMP-003` |
| `DP-IMP-004` | `RF-IMP-001/002`, `RF-ADJ-001/002`: confundir operación o conteo con entrada | Unitario y HTTP/Prisma; decisiones modo/permiso, particiones de archivo compatible/cruzado, sello vigente/vencido/alterado, cero/vacío/fracción, versión vigente/vieja | Una operación para todo el archivo, columnas iniciales de consulta e IDs/versiones según permiso. Operaciones no admitidas o archivos cruzados se rechazan sin borrador ni escrituras. Conteo reemplaza saldo. Omite filas en blanco y genera AJU/AME sólo si hay cambios; fallo tardío revierte filas, stock e historia. Costos protegidos. | `CP-INT-IMP-004` |
| `DP-IMP-005` | `RF-IMP-001/002`: persistir una operación no admitida o alterar datos al restringir modos | Integración de migración PostgreSQL; particiones de modo válido/no admitido y transiciones antes/después de migrar | La base admite sólo create/update/adjust; migrar conserva filas y rechaza nuevos modos ajenos. Si hay un valor no admitido, revierte el cambio de restricción y conserva los registros. | `CP-INT-IMP-005` |
| `DP-IMP-006` | `RF-ADJ-002`: residuo al descontar una cantidad convertida | Migración PostgreSQL e integración HTTP/Prisma. Valores de media centésima, acarreo, alta y actualización. | La consulta guarda dos decimales y descontar la última pieza deja el saldo exacto y el de consulta en cero. | `CP-INT-IMP-006` |

| Caso | Precondiciones y datos | Acción | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- |
| `CP-INT-IMP-001` | PostgreSQL aislado, cuenta administradora y cuenta sin permisos; proveedores/catálogos privados. Libro de una fila y variantes PIEZA=1.5, 2 MiB+1 y multipart con campo extra. | Consultar/cargar sin permiso, validar sin confirmar, descargar errores y descartar/vencer borradores. | 401/403 antes de analizar, 404 a lote ajeno; 413 por tamaño. Captura inválida no crea artículos. Descarte/limpieza elimina JSON temporal y conserva recibos. | Cerrar requests y limpiar sólo IDs propios. |
| `CP-INT-IMP-002` | Material 2×3 y dos proveedores con stock inicial 2 y 3, con mínimos distintos; Rollo 2×10, cono 1, total 5 y referencia 11 kg. | Confirmar altas/actualizaciones, repetir clave y competir; editar después de validar; inyectar fallo del recibo. | Un material compartido y ofertas activadas por el servidor. Vista previa, recibo y saldo calculan 12/18 desde la cantidad inicial, aunque el archivo traiga Activo = NO o una conversión distinta. Dos ajustes; Rollo 2×4, neto 4 kg, cantidad 2 y conversión 16. Reintento no duplica. Versiones viejas y otra clave producen 409; bloqueo global produce 429. Fallo tardío conserva DRAFT y revierte artículos, stock, historia y contador. | Retirar trigger de fallo en finally y limpiar datos propios. |
| `CP-INT-IMP-003` | Dos filas válidas y una repetida con otra cantidad inicial. Plantillas reales de edición y referencia de merma. | Confirmar duplicados, crear un rival después de validar, alterar el nombre de consulta u omitir el ID de edición. Elegir la referencia de alta desde el catálogo. | Un duplicado bloquea el archivo sin cambiar stock, historial ni folios. El alta de merma toma el nombre del artículo. La edición conserva nombre, ID y saldo. | Las pruebas limpian su propia fixture en PostgreSQL aislado. |
| `CP-INT-IMP-004` | Material 2×3 con saldo 2/costo 10, dos proveedores y merma con stock; plantillas reales de Alta, Editar datos y Ajustar existencias. | Seleccionar modo incompatible; descargar/editar/subir conservando IDs; contar cero, positivo e igual (con cantidad convertida existente distinta de la derivada), omitir celdas vacías o con espacios, y confirmar un archivo con todos los conteos en blanco; repetir; cambiar versión; inyectar fallo del recibo de alta y ajuste. | Un XLSX incompatible o un ajuste con sello vencido, ausente o alterado no crea borradores ni escrituras. La frontera de vigencia usa el momento de emisión del servidor. Las plantillas conservan el orden de consulta. Alta incluye Cantidad inicial y omite Stock actual, Conversión y Activo. La plantilla anterior sigue legible. Edición conserva identidad/stock. Un ajuste agrupa saldos distintos en un folio AJU o AME con motivo y movimiento por partida. Las filas iguales conservan versión y conversión. Las filas sin conteo aparecen como omitidas y su versión no condiciona el ajuste. Un archivo sin cambios conserva sólo el recibo y el contador previo. Repetir recupera el mismo documento; el fallo revierte toda la operación. | Hooks propios y trigger retirado en finally. |
| `CP-INT-IMP-005` | `inventoryImportModesDbTest.js`; tabla temporal con las restricciones previas y filas representativas. | Aplicar la migración, intentar modos no admitidos y repetir con un valor ajeno ya guardado. | Las tres operaciones conservan todos sus datos y se pueden insertar; los modos ajenos fallan sin escrituras. La migración fallida conserva filas y restricción previa. | Cerrar la conexión elimina la tabla temporal; no modifica tablas públicas. |
| `CP-INT-IMP-006` | Tablas temporales con saldos previos y oferta de una pieza de 0.0144 m². | Aplicar la migración, ajustar y descontar la pieza. | El saldo de consulta de 0.01 m² se guarda con escala 2. El último descuento elimina el saldo sin residuos. | Tablas temporales y fixtures privadas. |

Fuente: [integración HTTP/Prisma](../../tests/integration/controllers/inventoryImportControllerDbTest.js)
y [fronteras XLSX](../../tests/unit/services/warehouse/inventoryWorkbookTest.js).
`DP-IMP-001` incluye el informe de una sola hoja con sus cuatro columnas y valores
coincidentes con la vista previa. Un nombre iniciado en `=` permanece como texto;
el informe no se acepta como plantilla de carga. Descargarlo conserva el borrador.
También contrasta las nueve plantillas de SheetKit con el lector anterior: estilos,
listas, encabezado inmóvil y nueva carga después de editar. Rechaza fechas,
errores, fórmulas, texto enriquecido y coordenadas fuera del rango permitido.
La [medición](backend-performance.md#importación-de-inventario) añade carga de seis
lotes de 100 filas, sin sustituir los oráculos de persistencia.

Ejecuta los comandos npm desde `back/`. Las rutas de pruebas y evidencias de
esta guía son relativas a esa carpeta.

## Alcance

Las fichas selectivas del cliente Vue se mantienen en su
[registro de casos](../../../front/docs/testing/03-test-cases.md), con la
[trazabilidad y brechas](../../../front/docs/testing/04-use-case-coverage.md) propias
de esa interfaz. Incluyen `CP-VUE-SYS-001-01`: navegador con la aplicación y
PostgreSQL reales, preparado y limpiado según su ficha. No se duplican aquí
ni se confunde el navegador con API simulada con esa evidencia de sistema.

Los archivos de `tests` son la especificación ejecutable. Este registro añade una ficha
sólo para integraciones HTTP/Prisma, autorización, invariantes críticas de integridad o
criterios de aceptación que requieran trazabilidad estable. Las variaciones de una misma
regla pueden agruparse en una ficha.

La revisión actual seleccionó los casos de permisos y rutas protegidas, límites y flujo
de mermas, stock y movimientos, surtido/devolución e integraciones relevantes. Las demás
unitarias permanecen en la suite y en la matriz por caso de uso cuando aportan evidencia
funcional, sin transcribir cada `it`.

La [revisión de la suite](suite-review.md) justifica las decisiones y limita su alcance.
Las fichas antiguas que sólo remiten al `it` conservan esa referencia ejecutable, pero
requieren concretar datos y oráculos documentales al revisar su regla. Las fichas nuevas
de esta revisión sí incluyen esos datos. No se declara completa la documentación de
todas las integraciones.

## Ambiente de pruebas

| Suite | Ambiente | Comando |
| --- | --- | --- |
| Unitaria | Node.js 24 o 26 según `engines`, y Vitest, sin base de datos real; dependencias externas simuladas cuando corresponde. CI usa Node.js 24, igual que producción. | `npm run test:unit` |
| Integración | `NODE_ENV=test`, PostgreSQL aislado en `DATABASE_TEST_URL`, migraciones aplicadas y ejecución serial. La URL debe ser distinta de `DATABASE_URL`. | `npm run test:integration` |

Los resultados de cada ejecución se conservan en CI o en la solicitud de cambio. La
configuración y limpieza del ambiente de integración siguen el [plan de
pruebas](test-plan.md).

## Diseño y trazabilidad revisados

| ID de diseño | Requisito / riesgo | Nivel y técnica | Condición que se cubrirá | Casos asociados |
| --- | --- | --- | --- | --- |
| `DP-QTY-001` | Fracciones de PIEZA, presentación manipulada o efectos parciales en inventario/documentos. | Unitario e integración HTTP/Prisma; particiones por presentación y operación, transiciones pendiente → surtido → devolución. | La regla usa el catálogo persistido, rechaza fracciones sin redondear y conserva costos/conversión decimales. Representantes de alta de inventario, compra/corrección y solicitud/surtido/devolución de los tres recursos comprueban rollback y saldos. | `CP-INT-QTY-001`; `pieceQuantityTest.js`, `goodsReceiptHelpersTest.js`, `issueSupplyRulesTest.js`. |
| `DP-CONS-001` | Reclasificación fuera de los ocho materiales autorizados o pérdida parcial ante duplicados. | Integración de migración; particiones identidad confirmada/modificada/ausente/otro ID/ya consumible y decisiones colisión/repetición. | La primera migración cambia seis IDs y la incremental solo tornillo y ventosa; conservan nombres y demás campos, incrementan versión y omiten identidades modificadas. Catálogo vacío y repetición sin cambios; colisión de identidad revierte toda la sentencia. | `CP-INT-CONS-001`: `tests/integration/migrations/confirmedConsumablesDbTest.js`. |
| `DP-RUN-001` | Cookies sin Secure en producción. | Unitario HTTP; particiones de entorno y emisión/borrado de sesión. | Producción agrega Secure al alta y borrado; las opciones SameSite y HttpOnly se conservan. | `CP-UNIT-RUN-001`. |
| `DP-RUN-002` | Tráfico a proceso no disponible y peticiones interrumpidas por cierre inmediato. | Unitario HTTP y ciclo de vida; decisiones proceso/base y transiciones disponible→cerrando→cerrado/plazo agotado. | Readiness devuelve 503 ante fallo/plazo/cierre; no acumula consultas. HTTP termina antes de desconectar Prisma; señales repetidas no duplican cierre; timeout fuerza salida 1. | `CP-UNIT-RUN-003`. |
| `DP-MER-005` | `CU-ALM-10/12/13`: confusión de cantidad/saldo, datos omitidos, doble incremento o documento vacío. | Unitario e integración; particiones cero/positivo/ausente/fuera de rango y decisiones alta/entrada/ajuste/fallo. | Alta con `initialQuantity=3`: una entrada `EME`, saldo anterior `0`, nuevo `3`, movimiento ENTRY y ningún ajuste. Cantidad `0`: sin documento, movimiento ni consumo de folio. Cantidad ausente/fuera de rango: error por campo y sin escrituras. `minStock` e `isActive` conservan la captura. Formulario/DTO separan cantidad inicial, adición y saldo final. Agregar stock usa la misma serie; ajustar conserva AME. Un fallo del documento revierte merma, saldo, movimiento y contador. | `CP-UNIT-ALM-001`, `CP-UNIT-ALM-010`, `CP-INT-MER-004`. |
| `DP-HIS-002` | Folios de merma inconsistentes o pérdida de historia/consecutivos durante migración. | Integración; equivalencia por serie/año/formato y decisiones colisión/sin documentos/vacío. | AJU-MER → AME y ENT-MER → EME en documentos y referencias de movimientos; mínimo seis dígitos, sufijos largos conservados, campos/relaciones intactos y contadores máximos preservados. Colisión: rollback de todas las series. Repetir la migración no cambia el resultado. | `CP-INT-DOC-001`. |
| `DP-AUT-001` | `RF-ISS-001/004/005/006`, `RF-WST-001/002/004/005/007`: acceso operativo bloqueado o ampliado a escrituras de inventario. | Unitario e integración; tabla de decisiones por área, rol, sesión y operación. | Impresión, Taller 3D (Taller/Herrería), Router, PT/Tráfico, Instalaciones y Acabados con rol operativo: abrir páginas, crear/editar salidas y consultar inventario/proveedores. Sin sesión: `401`; rol no admitido: `403`. En esas seis áreas no se conceden stock, surtido, devoluciones, costos ni administración. Almacén y Sistemas conservan la gestión por rol; los permisos de varias asignaciones se acumulan. Cada asignación debe contener rol y área admitidos juntos. | `CP-UNIT-AUT-001`, `CP-INT-AUT-001`. |
| `DP-AUT-002` | Alcances de lectura global y de consulta de salidas incoherentes con rol/área o dependientes de etiquetas editables. | Unitario e integración de esquema; decisiones por claves persistentes y observación del filtro por ID. | Las claves de rol/área conceden permisos y alcances independientemente del nombre visible; Director o Dirección activa `scope.canReadAll`; Administrador del sistema, Auxiliar o Coordinador de Almacén consulta y registra salidas de todas las áreas; las cuentas operativas conservan el filtro por ID de sus áreas. Las altas generan una clave de base de datos no controlada por el cliente. | `CP-UNIT-AUT-005`. |
| `DP-AUT-003` | `RF-ISS-001/004/005/006`, `RF-WST-002/004/005/007`: consulta o escritura en áreas ajenas. | Unitario e integración HTTP/Prisma; tabla de decisiones por rol/área y particiones de pertenencia original/destino. | Auxiliar y Coordinador de Almacén: todas las áreas. Operador y Coordinador de Impresión: sólo su área. Filtro ajeno: vacío y conteos 0; ID ajeno: `404`; alta o traslado ajeno: `403`, sin cambios. Selectores y reportes respetan la sesión; políticas falsas del body no conceden acceso. | `CP-INT-AUT-002`, `issueAccessServiceTest.js`, `goodsIssueListServiceTest.js`. |
| `DP-MER-001` | `CU-ALM-10`: metros o stock incorrectos por confundir peso bruto/neto o ancho/largo. | Unitario e integración; equivalencia por orientación y referencia válida/inválida. | Rollo `1.5 × 20`, cono `0.25`, total de referencia `2.25`, sobrante `1.25`: neto `1`, largo `10`; invertir base/altura conserva ancho menor. UI asigna resultados y servidor recalcula sin aceptar dimensiones forzadas. | `wasteWeightCalculationsTest.js`, `inventoryFormTest.ts`, `CP-INT-MER-001`. |
| `DP-MER-002` | `CU-ALM-10`: peso inválido provoca escritura parcial o código incorrecto. | Unitario e integración; particiones y valores frontera. | Unitarias cubren tipos/formatos; HTTP representa mínimo inválido `0`, formato `1e3`, booleano `true`, precisión `0.001` y máximo inválido `1000`; límites válidos `0.01` y `999.99` persisten. | `CP-UNIT-ALM-002`, `weightCaptureValidationTest.js`, `CP-INT-MER-002`. |
| `DP-MER-003` | `CU-ALM-10`, `CU-ALM-13`: duplicado crea stock antes de revisar captura. | Unitario; decisiones y transiciones según tabla siguiente. | Crear + duplicado identificado + permiso permite confirmar/cancelar; edición, falta de permiso o identidad no se convierte en entrada de stock. | `CP-UNIT-ALM-009`, `wasteStockAdditionModalTest.js`. |
| `DP-MER-004` | `CU-ALM-10`: FormData pierde medidas deshabilitadas o envía derivados como autoridad. | Unitario; particiones de campos permitidos/excluidos. | Incluir dimensiones y pesos capturados, excluir `weightKg`, `sampleLengthM` y `sampleNetWeightKg`; persistencia vuelve a calcular. | `CP-UNIT-ALM-010`, `CP-INT-MER-001`. |
| `DP-HIS-001` | `CU-ALM-11`: edición o actualización del esquema destruye registros anteriores. | Integración; particiones de estados históricos. | Nuevas filas sin derivados de muestra, legado con muestra `1 m / 0.057 kg` sin referencia total y registros sin peso; una edición de costo conserva datos. Las migraciones verifican también sus CHECK y rollback. | `CP-INT-MER-003`, `tests/integration/migrations`. |
| `DP-CAP-001` | `CU-ALM-02`, `CU-ALM-18`: dimensiones o conversión incorrectas por tipo de artículo y presentación. | Unitario e integración; equivalencia y decisiones por unidad/tipo/contexto. | PIEZA y consumibles con presentaciones que no requieren medidas conservan dimensiones vacías; KILOGRAMOS y METRO LINEAL normalizan a `1 × 1`; materiales de metros/litros con pareja `2 × 3` convierten stock `7` a `42`; el alta desde Compras sólo registra el artículo. | `inventoryFormTest.ts`, `materialValidationTest.js`, `CP-INT-ALM-001`. |
| `DP-CTX-001` | Compras/salidas cruzan materiales y consumibles. | Unitario e integración; decisiones por contexto fijo y tipo solicitado. | Aplicación específica conserva recurso aunque página/parámetro indique el contrario; escritura cruzada responde `404` sin cambios. | `goodsReceiptServiceTest.js` y `goodsIssueServiceTest.js` de frontend, `CP-INT-COM-001`, `CP-INT-SAL-005`. |

| `DP-CON-001` | Reintento de alta/entrada de merma duplica stock después de una respuesta perdida. | Integración y unitario; transiciones pendiente → confirmada/recuperada y decisiones por clave/captura/actor. | Misma clave y cuerpo devuelve el mismo resultado, otra captura rechaza, claves nuevas suman; fallo revierte recibo y efectos; UI mantiene clave al recargar y bloquea un envío pendiente. | `CP-INT-CON-001`, `wasteDuplicateRecoveryTest.ts`, `recordFormTest.ts`; Vue: [DP-VUE-WH-001–010](../../../front/docs/testing/design/02-inventory.md#pruebas-de-almacén), con recuperación tras recarga en navegador y API simulada. |
| `DP-CON-002` | Altas simultáneas sobrescriben existencia inicial; ajustes/ediciones usan datos desactualizados. | Integración; decisiones y transiciones por versión vigente/desactualizada y recurso compartido. | Una sola oferta y ajuste inicial; edición desactualizada responde 409 sin efectos; cambios por SQL invalidan versión; duplicado de merma conserva identidad para el modal. | `CP-INT-CON-002/004`, `inventoryWriteConcurrencyDbTest.js`, `inventoryFormTest.ts`. |
| `DP-PERF-001` | Agrupar plantillas en Node o incluir todos los detalles en listados aumenta latencia y memoria. | Integración; equivalencia por familia, presentación, unidad, proveedor y página. | Rollos distintos, hojas agrupadas y costo máximo; página vacía conserva total; listado sin detalles y GET por id conserva contexto/área. | `CP-INT-CON-003`, `wasteWeightDbTest.js`, `goodsReceiptContextDbTest.js`. |
| `DP-VAL-001` | Identificadores de ruta mezclados con inputs, errores de base de datos expuestos o rechazo invisible al usuario. | Integración y unitario; particiones UUID mal formado/inexistente, datos de captura válidos/inválidos, detalles ausentes/vacíos/malformados y consulta disponible/fallida. | Inputs inválidos responden códigos por campo antes del servicio; con captura válida, el servicio resuelve el recurso. UUID mal formado devuelve código global seguro, UUID inexistente conserva 404 de dominio y ningún rechazo modifica datos. Swal muestra errores globales y el formulario conserva los de captura. | `CP-INT-VAL-001`, `databaseErrorTest.js`, `goodsReceiptDetailsValidationTest.js`, `apiClientTest.ts`. |
| `DP-PERF-002` | Exportar usuarios, personas o clientes carga todas las filas o pierde datos al avanzar de bloque. | Integración; frontera 5.000/5.001 filas y particiones por recurso. | Orden estable y nombres completos al cruzar un bloque, columnas funcionales sin versión y registros conservados. | `CP-INT-PERF-002`. |
| `DP-UI-001` | Una lectura fallida deja el listado sin recuperación, repite consultas sin límite o sustituye filtros nuevos con una respuesta anterior. | Unitario; particiones por estado HTTP/código y transiciones fallo → recuperación/agotamiento/sustitución/destrucción. | Red o `408/502/503/504`: máximo dos lecturas, separadas por 500 ms; éxito sin aviso. `500` y rechazos funcionales: sin reintento; un `503` conserva la misma política con cualquier código. Fallo definitivo termina la carga; servidor/conexión muestra un Swal. Una consulta reemplazada o tabla destruida no reintenta ni muestra datos/avisos tardíos; un fallo de renderizado no repite la lectura. | `tests/unit/public/js/plugins/datatable/core/base/createDataTableTest.js`, grupo `recuperación de lecturas del DataTable`; `apiClientTest.ts`. |
| `DP-VAL-002` | Captura inválida se confunde con sesión vencida o el rechazo revela si la cuenta existe. | Integración HTTP/Prisma y unitario; particiones captura inválida/credenciales inválidas/válidas y transiciones de renovación pendiente/exitosa/fallida. | Captura inválida: `400` por campo. Usuario inexistente y contraseña incorrecta: mismo `401 LOGIN_ERROR`, sin cookies ni cambios de cuenta. Login válido conserva cookies. El login se declara público y no renueva sesión; el código sólo selecciona el mensaje. Otras solicitudes comparten refresh y propagan su rechazo normalizado. | `CP-INT-VAL-002`, `authValidationTest.js` (particiones y fronteras de captura coherentes entre front/back), `apiClientTest.ts`, `apiClientTest.ts`; `cookiesUtilsTest.js` comprueba HttpOnly/SameSite y la decisión Secure por entorno y al cerrar sesión. El login Vue reutiliza las reglas públicas; su captura y navegación con API simulada se documentan en [DP-VUE-AUTH-001–007](../../../front/docs/testing/design/01-access.md#pruebas-y-diseño-de-los-casos). |
| `DP-VAL-003` | Reglas personalizadas cambian el significado de `false` o dejan pasar tipos inválidos hasta el controller. | Unitario HTTP e integración; particiones booleano/texto válido/ausente/inválido y número/primitivo/objeto. | Reglas nativas y `.custom()` pasan por `validate`: mismo `400 VALIDATION_ERROR` con errorMap antes del controller. Los DTOs conservan `false` y los tipos inválidos no exponen errores de conversión. Routers reales de las tres familias de salidas rechazan booleanos inválidos sin cambios persistidos. | `issueDetailsValidationTest.js`, `goodsReceiptDetailsValidationTest.js`, `apiWriteValidationDbTest.js` (`CP-INT-VAL-003`). |
| `DP-VAL-004` | Diferencias de captura entre front/back, coerciones silenciosas y edición de compra rechazada sin partidas nuevas. | Unitario e integración; particiones por tipo/presencia/formato, fronteras de longitud/precisión y decisiones alta/edición. | Ambos validadores coinciden en tipos, UUID, fechas reales, accesos completos/únicos, nombres 255/256, observaciones 500/501, cantidades y stock mínimo opcional. La edición sin partidas nuevas omite details; alta sin partidas sigue siendo inválida. Condiciones falsas omiten la regla antes de sanitizar; los límites dinámicos conservan sus códigos. El contexto de compra sólo exime costo/stock en alta, no en edición/ajuste. HTTP representa rechazos con códigos declarados y snapshot intacto. | `formValidationParityTest.js`, `purchaseTest.ts`, `CP-INT-VAL-004`. |
| `DP-VAL-005` | Captura con precisión incorrecta, cero confundido con ausencia/positivo o conversión repetida entre validator y DTO. | Unitario e integración; particiones por tipo/ausencia/signo y fronteras de precisión. | Cantidades/medidas/stock: dos decimales; costos: seis. Cero válido para saldos, inválido para cantidades positivas. Stock mínimo vacío se omite; `999999999999.99` se conserva y seis decimales se rechazan. El body llega tipado al controller, incluidas listas. Longitud de rollo calculada con dos decimales; históricos no se redondean. | `decimalPrecisionValidationTest.js`, `formValidationParityTest.js`, `goodsReceiptDetailsValidationTest.js`, `wasteWeightCalculationsTest.js`, `CP-INT-VAL-005`. |


| `DP-LAY-001` | Divergencia de importes entre captura y persistencia y pérdida de códigos al normalizar errores. | Unitario; particiones por tipo de error y medidas presentes/ausentes; frontera de conversión histórica a seis decimales. | El cálculo compartido conserva importes e IVA; los códigos reconocidos sobreviven y los errores desconocidos mantienen el fallback del recurso. La creación contextual de opciones se verifica en Vue mediante su selector y el recorrido de navegador. | `goodsReceiptCalculationsTest.js`, `serviceErrorContractTest.js`; [selector contextual](../../../front/tests/e2e/selectCreation.spec.ts) y pruebas de integración HTTP/Prisma de compras. |
| `DP-PAG-001` | Una página sin límite consume recursos; un cursor estancado repite bloques de reporte. | Unitario e integración; fronteras 0/100/101, tipos de consulta y transiciones cursor inicial/avance/estancamiento. | Longitud HTTP limitada a 100, conteos sin filas con cero y página siguiente disponible; arrays, sufijos y enteros inseguros no se convierten parcialmente. Lote inválido o sin avance falla antes de emitir datos repetidos. | `requestQueryUtilsTest.js`, `paginationRepositoryTest.js`, `CP-INT-PAG-001`. |
| `DP-SEC-001` | Un texto abre etiquetas ejecutables; controles o campos ajenos llegan a persistencia. | Integración HTTP/Prisma; particiones texto plano/marcado/control/objeto y campos permitidos/ajenos; frontera Unicode de 50 caracteres. | Texto con apóstrofo y ampersand se guarda sin entidades HTML; marcado, NUL y objetos se rechazan sin escrituras; id/versión/clave ajenos no se imponen. Las claves heredadas no son catálogos y el límite Unicode no se reduce por medir UTF-16. | `CP-INT-VAL-006`; `formValidationParityTest.js` conserva la misma regla pública y saltos de línea válidos. |
| `DP-SEC-002` | Una referencia de proyecto contiene NUL/control y falla después de validar o se altera al “limpiarla”. | Unitario e integración HTTP/Prisma; particiones texto/signos/control/tipo y frontera de longitud 10/11. | Front/back aceptan signos válidos y rechazan controles internos sin eliminarlos. HTTP devuelve `PROJECT_NUMBER_INVALID_FORMAT` en las tres familias de salidas, sin cambios persistidos. | `formValidationParityTest.js`, `CP-INT-VAL-007`; los mensajes usan el límite compartido 10. |

Decisiones relevantes de `DP-MER-003` (todas parten de `WASTE_ALREADY_EXISTS`):

| Modo | Permiso de agregar | Identidad del servidor | Confirmación | Acción esperada |
| --- | --- | --- | --- | --- |
| Crear | Sí | Presente | Sí | Cerrar captura y abrir Agregar stock con cantidad/observaciones; ninguna escritura directa. |
| Crear | Sí | Presente | No | Conservar formulario sin abrir modal ni escribir. |
| Crear | No | Presente | No se solicita | Propagar conflicto sin abrir modal ni escribir. |
| Editar | Sí | Presente | No se solicita | Propagar conflicto sin convertir edición en entrada. |
| Crear | Sí | Ausente | No se solicita | Propagar conflicto sin abrir modal ni escribir. |

## Costos de almacén y selección de capturas

| ID de diseño | Requisito / riesgo | Nivel y técnica | Condición y resultado esperado | Evidencia |
| --- | --- | --- | --- | --- |
| `DP-COS-001` | Control del costo máximo desde almacén; salidas sin costo o con costo manipulado. | Unitario e integración; particiones ausente/cero/positivo y frontera 0.000001; decisiones alta/edición/surtido. | El alta admite cero; edición exige positivo; las salidas leen costo confiable y rechazan antes de efectos parciales, incluido surtido histórico. | `goodsIssueHelpersTest.js`, `wasteIssueHelpersTest.js`, validadores de material/merma, `CP-INT-COS-001`. |
| `DP-COS-002` | La recepción no conserva el mayor costo por oferta o una corrección/cancelación recalcula el máximo y altera importes históricos. | Integración; transiciones alta → recepción con costos distintos → corregir → cancelar; material y consumible. | La recepción guarda el mayor entre el costo máximo vigente y el mayor costo unitario sin IVA de las partidas nuevas. Corrección y cancelación conservan el costo máximo; los importes históricos permanecen en sus detalles y los totales consideran sólo partidas activas. | `CP-INT-COS-002`, `goodsReceiptContextDbTest.js`, `warehouseConcurrencyControllerDbTest.js`. |
| `DP-CAP-001` | Repetición de PNG posteriores a un hueco o selección de una situación documental incorrecta. | Unitario y revisión de navegador; particiones primera ejecución/parcial/completa, por área y por estado de detalle. | Primer uso selecciona todo; los demás sólo ausentes en ambas áreas; compras mixtas y retornos parciales cumplen las condiciones de sus imágenes. | `manualScreenshotRecoveryTest.js`, `manualScreenshotInventoryTest.js` y capturas nuevas por área. |

| ID de caso | Estado y datos | Acción | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- |
| `CP-INT-COS-001` | Material/consumible/merma con costo nulo o cero; cliente intenta imponer 999; documento histórico con detalle sin costo y otro válido. | Alta HTTP y surtido en `goodsIssueControllerDbTest.js`, `wasteIssueControllerDbTest.js`, `warehouseConcurrencyControllerDbTest.js`. | `409` con código de costo faltante; no hay nuevos documentos, movimientos, descuentos ni surtidos parciales. | Fixtures de cada suite en base aislada. |
| `CP-INT-COS-002` | Oferta con costo menor, igual o mayor que las partidas nuevas; líneas con costos unitarios distintos; corrección y cancelación de detalles. | Recibir materiales y consumibles en `goodsReceiptContextDbTest.js`; corregir/cancelar en `warehouseConcurrencyControllerDbTest.js`. | El costo máximo de la oferta se eleva sólo cuando el mayor costo unitario nuevo lo supera; si ya es mayor, se conserva. Corrección/cancelación no recalculan el máximo y los importes históricos quedan registrados. | Fixtures de cada suite en base aislada. |

| ID de diseño | Requisito / riesgo | Nivel y técnica | Condición y resultado esperado | Evidencia |
| --- | --- | --- | --- | --- |
| `DP-EST-001` | Edición HTTP de una salida cancelada pese al modo consulta del formulario. | Unitario e integración; decisiones por cancelación de documento/surtido y transición de estados. | Encabezados cancelados devuelven 409 sin cambios; Pendiente, Surtido parcial y Surtido siguen admitiendo edición de encabezado. | `issueFulfillmentRulesTest.js`, `CP-INT-EST-001`. |

| ID de caso | Estado y datos | Acción | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- |
| `CP-INT-EST-001` | Salida de material o merma cancelada, saldo 20 y captura de encabezado NO-EDITAR con estados manipulados. | PATCH directo al encabezado en `warehouseConcurrencyControllerDbTest.js`. | `409 ISSUE_CANCELED_CONFLICT`; documento y detalles idénticos al snapshot, stock 20 y ningún movimiento nuevo. | Fixtures en base aislada. |

## Casos unitarios seleccionados

| ID de diseño | Requisito / riesgo | Nivel y técnica | Condición y resultado esperado | Evidencia |
| --- | --- | --- | --- | --- |
| `DP-EXP-002` | Diferencias entre constructores Excel de las áreas. | Unitario e integración; particiones por contexto, sin filas, accesos múltiples, saldo cero y costos disponibles. | El resumen de consumibles comprueba una fila por artículo, saldos activos y exportación agrupada. Se conservan encabezados, fórmulas, tipos y nombre común `reporte_<recurso>_MM_AAAA.xlsx`. En Salidas, los costos requieren permiso y el importe usa cantidad y costo unitario con redondeo hacia abajo al centavo. Las pruebas de Compras conservan el importe histórico y la precisión de cálculo a seis decimales. | `adminReportExcelTest.js`, `salesReportExcelTest.js`, `reportControllerTest.js`, `reportServiceTest.js`, `reportExcelUtilsTest.js`, `inventoryReportControllerDbTest.js`, `movementContextDbTest.js`. |

Las variaciones de la matriz de acceso se agrupan porque prueban la misma política con
roles, áreas y operaciones distintas. El mismo criterio se usa para fronteras y
movimientos tabulados: se documenta la regla, no una ficha repetida por dato.

| ID de caso | Precondiciones y estado inicial | Datos de prueba | Acción / pasos | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- | --- |
| `CP-UNIT-AUT-001` | Política de permisos cargada; no requiere sesión ni base de datos. | Seis áreas operativas × seis roles admitidos; Almacén/Sistemas × cuatro roles de gestión; ventas y asignaciones únicas/múltiples como controles. | Ejecutar `tests/unit/constants/permissionsTest.js` › `políticas funcionales de acceso`. | Las áreas operativas pueden abrir/gestionar salidas y leer inventario y selectores; no reciben escrituras de inventario, surtido/devolución, costos ni administración. Ventas sigue excluido; Almacén/Sistemas conservan escrituras, costos, reportes, compras, surtido y devoluciones por rol; el Coordinador de Almacén y el Administrador de Sistemas pueden aplicar ajustes manuales. Sólo el Administrador conserva la importación de ajustes por Excel. Una asignación operativa adicional no revoca la gestión de almacén. Roles y áreas de asignaciones diferentes no se combinan para conceder permisos. | No aplica. |
| `CP-UNIT-AUT-004` | Resolución y login de usuario aislados con repositorio y contraseña simulados; no requiere sesión ni base de datos. | Asignación con usuario/persona, rol y departamento activos; usuario sin asignaciones que sobrevivan a los filtros de estado. | Ejecutar `tests/unit/services/admin/loggedUserServiceTest.js` › `getLoggedUser active access assignments`. | Login y carga autenticada sólo consideran asignaciones con usuario/persona activos y rol/departamento activos. Los permisos y el alcance derivan de las asignaciones válidas; si no sobrevive ninguna, la carga autenticada retorna `null`, el login rechaza y no verifica contraseña. | Mocks restaurados antes de cada caso. |
| `CP-UNIT-AUT-005` | Políticas de alcance cargadas; servicios de usuario y consulta de salidas con repositorio simulado. | Claves persistentes para Director, Dirección, Administrador del sistema, Coordinador, Almacén, Sistemas y áreas con consulta restringida; etiquetas visibles renombradas y claves de alta generadas. | Ejecutar las políticas de alcance en `tests/unit/constants/permissionsTest.js`, la carga autenticada en `tests/unit/services/admin/loggedUserServiceTest.js`, la protección del campo en `tests/unit/services/admin/catalogServiceTest.js` y el filtro por ID en `tests/unit/services/warehouse/goodsIssues/goodsIssueListServiceTest.js`. | Los permisos y alcances se conceden sólo por claves; cambiar etiquetas no los altera. Coordinador de otra área conserva la restricción por ID de departamento y el cliente no puede elegir la clave de alta. | Mocks reiniciados por hooks. |
| `CP-UNIT-AUT-002` | Routers API/web aislados con middleware y handlers simulados. | Rutas de personas, clientes, mermas, salidas de merma y páginas operativas. | Ejecutar las suites bajo `tests/unit/routes/`. | Las escrituras validan antes de autorizar; cada endpoint y página exige autenticación y el permiso específico antes de ejecutar su handler. | Mocks restaurados por hooks. |
| `CP-UNIT-AUT-003` | Middleware de token y autorización aislados con `getLoggedUser` y JWT simulados; no requiere sesión ni base de datos. | Usuario cargado con permiso, usuario sin el permiso resuelto y usuario no encontrado. | Ejecutar `tests/unit/middleware/authMiddlewareTest.js` › `authMiddleware authorization`. | El middleware de token carga al usuario una vez y lo asigna a `req.user`; autorización y `/api/auth/me` reutilizan ese objeto. El permiso se decide únicamente desde `req.user.permissions`; ausencia de usuario produce `401` API o `404` web, y permiso ausente produce `403`. | Mocks restaurados antes de cada caso. |
| `CP-UNIT-ALM-001` | Controller de merma aislado con transacción y colaboradores simulados. | Alta con `initialQuantity=5` y variante `0`, `minStock=2`, `isActive=false`, edición de identidad/estado, ajuste físico y duplicado. | Ejecutar `tests/unit/controllers/api/warehouse/wasteControllerFlowTest.js` › `wasteController complete flow`. | El alta positiva crea saldo cero y aplica una entrada EME una sola vez; cero no genera documento, movimiento ni folio. El alta conserva stock mínimo y estado; la edición no altera stock; el ajuste AME conserva saldos convertidos; duplicados se rechazan sin incrementar. | Mocks restaurados por hooks. |
| `CP-UNIT-ALM-002` | Endpoint de alta de merma con validator real y servicio simulado. | Alta sin nombre; nombre enviado por cliente se omite del DTO; UUID, dimensiones, stock, costo y observaciones inválidos. | Ejecutar `tests/unit/controllers/api/warehouse/wasteRegistrationBoundaryTest.js` › `wasteController registration boundaries`; complementar con `wasteDTOTest.js`. | El nombre no es obligatorio ni llega al servicio; los valores máximos exactos llegan normalizados y todo valor inválido obtiene `VALIDATION_ERROR` antes de intentar registrar. | Mocks restaurados por hooks. |
| `CP-UNIT-ALM-003` | Consulta de consumibles aislada; servicio de ofertas y controller simulados; no requiere base real. | `supplierId = supplier-1`, permiso `inventory:costs-read` y resultado paginado vacío. | Ejecutar los casos de consulta de `tests/unit/services/warehouse/consumables/consumableServiceTest.js` y `tests/unit/controllers/api/warehouse/consumableControllerTest.js`. | El servicio añade `type = CONSUMABLE` sin perder el proveedor; el controller propaga el permiso de costos y responde `200` con el resultado del servicio. | Mocks restaurados por hooks. |
| `CP-UNIT-ALM-004` | Alta de consumible aislada con `createMaterial` simulado y router cargado con middleware simulado. | DTO con nombre `Guantes`, medidas por pieza, usuario y contexto de presentación. | Ejecutar el caso `conserva la medida por pieza en el alta del consumible` de `consumableServiceTest.js`, el alta delegada en `consumableControllerTest.js` y la verificación de `POST /` en `consumableApiRouteTest.js`. | El servicio fija `type = CONSUMABLE` y delega las medidas recibidas; la ruta exige token, validación y `materials:write`. La normalización `1 × 1` para KILOGRAMOS/METRO LINEAL y la persistencia se comprueban en `CP-INT-ALM-001`. | Mocks restaurados por hooks. |
| `CP-UNIT-ALM-005` | Edición aislada con `updateMaterial` simulado y oferta identificada. | `material-1`, nombre `Guantes` y `supplier-1`. | Ejecutar el caso `actualiza los datos generales dentro del contexto de consumibles` y la verificación de `PATCH /:id` en `consumableApiRouteTest.js`. | El servicio conserva el DTO y delega con `{ type: 'CONSUMABLE' }`; la ruta exige token, validación de edición y `materials:write`. | Mocks restaurados por hooks. |
| `CP-UNIT-ALM-006` | Retiro aislado con `deleteMaterial` simulado y oferta identificada. | `supplier-material-1`. | Ejecutar el caso `retira únicamente una oferta clasificada como consumible` y la verificación de `DELETE /:id` en `consumableApiRouteTest.js`. | La baja se delega con contexto `CONSUMABLE` y la ruta exige token y `materials:write`; la prueba no afirma persistencia ni historia protegida real. | Mocks restaurados por hooks. |
| `CP-UNIT-ALM-007` | Ajuste aislado con `updateMaterialStock` simulado y actor autenticado. | `material-1`, `supplier-1`, nueva existencia `10` y `user-1`. | Ejecutar el caso `ajusta el stock dentro del contexto de consumibles` y la verificación de `PATCH /:id/stock` en `consumableApiRouteTest.js`. | La delegación incluye identidad, actor, DTO y `type = CONSUMABLE`; la ruta exige token, validación de stock y `inventory:adjust-stock-manual`. | Mocks restaurados por hooks. |
| `CP-UNIT-ALM-009` | Formulario en creación; servicio devuelve duplicado identificado; dependencias de UI simuladas. | Merma `existing-waste`, `initialQuantity=3` (variante `0`), observaciones `Nueva entrada`; variantes de la tabla `DP-MER-003`. | Ejecutar `tests/unit/public/js/pages/warehouse/wastes/inventoryFormTest.ts` › `confirmación de merma existente`. | Confirmar abre modal con captura, sin llamar a agregar stock; cancelar conserva formulario. Sin permiso, identidad o modo correcto se propaga el conflicto. | Mocks reiniciados por hooks. |
| `CP-UNIT-ALM-010` | Formulario de rollo; dimensiones deshabilitadas fuera de FormData. | Modos alta/edición/ajuste con `initialQuantity=3`, `quantity=2`, `newStock=8`; base `1.5`, altura `10`, cono `0.25`, total merma `1.25`, total referencia `2.25`; derivados forzados `999`. | Ejecutar los casos de payload por modo y de medidas de `inventoryFormTest.ts`. | Cada modo envía únicamente su cantidad/saldo. Payload incluye medidas finales, pesos brutos y cono; excluye neto y campos históricos de muestra. Los inputs siguen deshabilitados. | Mocks reiniciados por hooks. |
| `CP-UNIT-INV-001` | Helpers y servicio de inventario aislados. | Cantidades con/sin dimensiones, saldo cero o negativo, contratos planos/anidados y surtido de la última pieza. | Ejecutar `tests/unit/inventory/stockHelpersTest.js` › `stockHelpers` y el caso `sincroniza en cero...` de `tests/unit/services/warehouse/materials/supplierMaterialServiceTest.js`. | La conversión se normaliza, el saldo cero sincroniza ambas cantidades y cualquier saldo negativo produce el error de negocio con metadatos identificables. | Mocks restaurados por hooks. |
| `CP-UNIT-INV-002` | Helpers y servicio de movimientos con una transacción simulada. | Detalles repetidos para resumen; entrada y salida con cantidades convertidas. | Ejecutar `tests/unit/inventory/movementHelpersTest.js` y `tests/unit/services/warehouse/wastes/wasteMovementServiceTest.js`. | El resumen agrupa stock sin fusionar la evidencia de detalles; la entrada usa signo positivo, la salida negativo y cada detalle conserva sus saldos. | Mocks restaurados por hooks. |
| `CP-UNIT-INV-003` | Servicio de entrada con generador de folio y movimiento simulados. | Merma, cantidad, observación y actor autenticado. | Ejecutar `tests/unit/services/warehouse/wastes/wasteStockEntryServiceTest.js` › `documento de entrada de existencia de merma`. | El documento conserva folio, actor, captura, saldos y vínculo con el movimiento que incrementó la existencia. | Mocks restaurados por hooks. |
| `CP-UNIT-SAL-001` | Controllers de salidas aislados con servicios simulados. | Surtido, devolución, actor autenticado y campos de estado enviados por el cliente. | Ejecutar los casos de surtido/devolución de `tests/unit/controllers/api/warehouse/goodsIssueControllerTest.js` y `wasteIssueControllerTest.js`. | El controller normaliza cantidades y actor, descarta estados controlados por el servidor y limita una salida surtida a las modificaciones permitidas. | Mocks restaurados por hooks. |
| `CP-UNIT-PERF-001` | Servicios de compras y salidas aislados; consultas Prisma simuladas. | Contextos de material y consumible, filtros de búsqueda y área, exportación de reportes. | Ejecutar `goodsReceiptListServiceTest.js` y `goodsIssueListServiceTest.js` bajo `tests/unit/services/warehouse/`. | Reportes no ejecutan conteos; compras sin filtros ejecuta un conteo, con filtros mantiene total y filtrado independientes; contexto y alcance de área se conservan. | Mocks restaurados por hooks. |
| `CP-UNIT-LAY-001` | Función pura compartida, sin DOM ni persistencia. | Compra de 2 unidades a 10 con medidas 1.5×2; piezas a 1.123456; bases 0.01/0.02 y altura histórica 0.0001. | Ejecutar `tests/unit/shared/inventory/goodsReceiptCalculationsTest.js`. | Área 6, costo convertido 3.333333, neto 20 y total 23.2; piezas conservan costo; conversiones en frontera producen 0 y 0.000002. | No aplica. |
| `CP-UNIT-LAY-002` | Altas de persona, cliente, proveedor y usuario con persistencia simulada. | `AppError` con `DOMAIN_CONFLICT`/409, Prisma `P2021` y error desconocido. | Ejecutar `tests/unit/services/serviceErrorContractTest.js`. | Conserva identidad/código del error de dominio y un registro de log; esquema ausente devuelve `DATABASE_TABLE_MISSING`/503; desconocido conserva el código 500 propio del recurso. | Mocks reiniciados por hooks. |

## Integración HTTP/Prisma

Estos casos requieren `DATABASE_TEST_URL` y se ejecutan mediante
`npm run test:integration`. Sus fixtures, precondiciones, datos concretos, aserciones HTTP
y Prisma, y limpieza están en el bloque `it` enlazado.

| ID de caso | Precondiciones y estado inicial | Datos de prueba | Acción / pasos | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- | --- |
| `CP-INT-CAT-001` | `DATABASE_TEST_URL` aislada, migrada; fixtures y actor del bloque preparados. | Payload HTTP y registros iniciales concretos declarados en el `it`; prefijo exclusivo de la suite. | Ejecutar `tests/integration/controllers/catalogControllersDbTest.js` › `catalog controllers database integration` › `guarda catálogos en DATABASE_TEST_URL y los lee desde sus controllers`. | Se obtiene el resultado verificable descrito por el caso: «guarda catálogos en DATABASE_TEST_URL y los lee desde sus controllers»; las aserciones del `it` fijan valor, error, respuesta o ausencia de efectos. | El `afterAll` elimina fixtures de la suite; el teardown global actúa como respaldo. |
| `CP-INT-CAT-002` | `DATABASE_TEST_URL` aislada, migrada; fixtures y actor del bloque preparados. | Payload HTTP y registros iniciales concretos declarados en el `it`; prefijo exclusivo de la suite. | Ejecutar `tests/integration/controllers/catalogControllersDbTest.js` › `catalog controllers database integration` › `crea, consulta y edita un catálogo administrable mediante el flujo compartido`. | Se obtiene el resultado verificable descrito por el caso: «crea, consulta y edita un catálogo administrable mediante el flujo compartido»; las aserciones del `it` fijan valor, error, respuesta o ausencia de efectos. | El `afterAll` elimina fixtures de la suite; el teardown global actúa como respaldo. |
| `CP-INT-CAT-003` | `DATABASE_TEST_URL` aislada, migrada; fixtures y actor del bloque preparados. | Payload HTTP y registros iniciales concretos declarados en el `it`; prefijo exclusivo de la suite. | Ejecutar `tests/integration/controllers/catalogControllersDbTest.js` › `catalog controllers database integration` › `rechaza el payload antes de persistir cuando excede el límite del catálogo`. | Se obtiene el resultado verificable descrito por el caso: «rechaza el payload antes de persistir cuando excede el límite del catálogo»; las aserciones del `it` fijan valor, error, respuesta o ausencia de efectos. | El `afterAll` elimina fixtures de la suite; el teardown global actúa como respaldo. |
| `CP-INT-CAT-MAT-003` | PostgreSQL aislado y migrado; dos artículos compatibles, uno incompatible, proveedor, oferta, recepción, detalle, unidad y presentación de prueba. | Origen con stock 3 convertido 4 y destino con stock 8 convertido 6; costos máximos 10/7, mínimos 5/2, estados inactivo/activo y SKU propios. Motivo de prueba. | `materialMergeControllerDbTest.js`: rechazo del tipo incompatible; vista previa; modificación del saldo origen y rechazo de revisión obsoleta; falla deliberada de auditoría; confirmación HTTP final. | La oferta queda con stock 12, conversión 10, máximos 10 y 5, activa y SKU de destino; artículo destino permanece, artículo origen desaparece y el detalle se relaciona con destino conservando el nombre capturado. Las fallas anteriores no producen cambios parciales. Auditoría única incluye motivo, ofertas y referencias. | El `finally` elimina auditoría, documentos y artículos y después sus catálogos asociados. |
| `CP-INT-CLI-001` | `DATABASE_TEST_URL` aislada, migrada; fixtures y actor del bloque preparados. | Payload HTTP y registros iniciales concretos declarados en el `it`; prefijo exclusivo de la suite. | Ejecutar `tests/integration/controllers/clientControllerDbTest.js` › `clientController database integration` › `guarda, lista y actualiza clientes desde el controller con todos sus servicios`. | Se obtiene el resultado verificable descrito por el caso: «guarda, lista y actualiza clientes desde el controller con todos sus servicios»; las aserciones del `it` fijan valor, error, respuesta o ausencia de efectos. | El `afterAll` elimina fixtures de la suite; el teardown global actúa como respaldo. |
| `CP-INT-CLI-002` | `DATABASE_TEST_URL` aislada, migrada; fixtures y actor del bloque preparados. | Payload HTTP y registros iniciales concretos declarados en el `it`; prefijo exclusivo de la suite. | Ejecutar `tests/integration/controllers/clientControllerDbTest.js` › `clientController database integration` › `conserva el tipo y el código del error específico producido por los servicios`. | Se obtiene el resultado verificable descrito por el caso: «conserva el tipo y el código del error específico producido por los servicios»; las aserciones del `it` fijan valor, error, respuesta o ausencia de efectos. | El `afterAll` elimina fixtures de la suite; el teardown global actúa como respaldo. |
| `CP-INT-CLI-003` | PostgreSQL aislado y migrado. `CA-RF-CAT-013-2`. | Nombres equivalentes con acentos, espacios, mayúsculas y ñ descompuesta. Variante con n como control. | Consultar la búsqueda y enviar dos altas concurrentes, un cambio a nombre ocupado y la reactivación del registro original en `clientControllerDbTest.js`. | Una sola alta equivalente. El conflicto responde `409 CLIENT_NAME_CONFLICT` incluso si el registro que reserva el nombre está inactivo. La búsqueda trae el nombre capturado y distingue n de ñ. | La suite elimina sus IDs en `finally`. |
| `CP-INT-PRO-001` | `DATABASE_TEST_URL` aislada, migrada; fixtures y actor del bloque preparados. | Payload HTTP y registros iniciales concretos declarados en el `it`; prefijo exclusivo de la suite. | Ejecutar `tests/integration/controllers/supplierControllerDbTest.js` › `supplierController database integration` › `guarda, consulta y actualiza proveedores desde el controller`. | Se obtiene el resultado verificable descrito por el caso: «guarda, consulta y actualiza proveedores desde el controller»; las aserciones del `it` fijan valor, error, respuesta o ausencia de efectos. | El `afterAll` elimina fixtures de la suite; el teardown global actúa como respaldo. |
| `CP-INT-SAL-001` | `DATABASE_TEST_URL` aislada, migrada; fixtures y actor del bloque preparados. | Payload HTTP y registros iniciales concretos declarados en el `it`; prefijo exclusivo de la suite. | Ejecutar `tests/integration/controllers/wasteIssueControllerDbTest.js` › `waste issue controller database integration` › `crea y surte una salida por HTTP, persiste estados, stock y movimiento`. | Se obtiene el resultado verificable descrito por el caso: «crea y surte una salida por HTTP, persiste estados, stock y movimiento»; las aserciones del `it` fijan valor, error, respuesta o ausencia de efectos. | El `afterAll` elimina fixtures de la suite; el teardown global actúa como respaldo. |
| `CP-INT-SAL-002` | `DATABASE_TEST_URL` aislada, migrada; fixtures y actor del bloque preparados. | Payload HTTP y registros iniciales concretos declarados en el `it`; prefijo exclusivo de la suite. | Ejecutar `tests/integration/controllers/wasteIssueControllerDbTest.js` › `waste issue controller database integration` › `elimina al guardar el detalle registrado que fue retirado durante la edición pendiente`. | Se obtiene el resultado verificable descrito por el caso: «elimina al guardar el detalle registrado que fue retirado durante la edición pendiente»; las aserciones del `it` fijan valor, error, respuesta o ausencia de efectos. | El `afterAll` elimina fixtures de la suite; el teardown global actúa como respaldo. |
| `CP-INT-SAL-003` | `DATABASE_TEST_URL` aislada, migrada; fixtures y actor del bloque preparados. | Payload HTTP y registros iniciales concretos declarados en el `it`; prefijo exclusivo de la suite. | Ejecutar `tests/integration/controllers/wasteIssueControllerDbTest.js` › `waste issue controller database integration` › `permite completar una salida parcial aunque la merma se desactive después de solicitarla`. | Se obtiene el resultado verificable descrito por el caso: «permite completar una salida parcial aunque la merma se desactive después de solicitarla»; las aserciones del `it` fijan valor, error, respuesta o ausencia de efectos. | El `afterAll` elimina fixtures de la suite; el teardown global actúa como respaldo. |
| `CP-INT-SAL-004` | `DATABASE_TEST_URL` aislada, migrada; fixtures y actor del bloque preparados. | Payload HTTP y registros iniciales concretos declarados en el `it`; prefijo exclusivo de la suite. | Ejecutar `tests/integration/controllers/wasteIssueControllerDbTest.js` › `waste issue controller database integration` › `rechaza stock insuficiente y revierte toda la transacción`. | Se obtiene el resultado verificable descrito por el caso: «rechaza stock insuficiente y revierte toda la transacción»; las aserciones del `it` fijan valor, error, respuesta o ausencia de efectos. | El `afterAll` elimina fixtures de la suite; el teardown global actúa como respaldo. |

| ID de caso | Precondiciones y estado inicial | Datos de prueba | Acción / pasos | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- | --- |
| `CP-INT-SAL-005` | `DATABASE_TEST_URL` aislada y migrada; fixtures de materiales y consumibles preparados. | Salida del contexto contrario y solicitudes HTTP de edición, encabezado, surtido y devolución. | Ejecutar `tests/integration/controllers/goodsIssueControllerDbTest.js` › `bloquea edición, encabezado, surtido y devolución cruzados desde %s`, para ambos contextos. | Cada solicitud responde `404`; salida, detalles y stock permanecen iguales y no se crean movimientos ni devoluciones. | `afterAll` elimina los fixtures y sus registros operativos. |
| `CP-INT-SAL-007` | PostgreSQL aislado; salidas con partidas pendientes y entregadas. | Agregar partidas, retirar pendientes, intentar retirar una partida con entrega, reenviar una revisión anterior. | Ejecutar los casos de edición documental en `goodsIssueControllerDbTest.js` y `wasteIssueControllerDbTest.js`. | Recalcula Surtido parcial o Surtido, conserva existencias y entregas y responde 409 ante retiros inválidos o revisiones obsoletas. | Los hooks eliminan los documentos de prueba. |
| `CP-INT-COM-001` | `DATABASE_TEST_URL` aislada y migrada; fixtures de compras homogéneas, mixtas y vacías. | Cabeceras y detalles de materiales y consumibles, HTTP de edición, corrección y cancelación. | Ejecutar `tests/integration/controllers/goodsReceiptContextDbTest.js`. | Listados y reportes excluyen compras mixtas o vacías; edición homogénea responde `200` y conserva las observaciones consultables por id (`Contexto correcto`, inicialmente `null`), también presentes en el listado sin detalles; operaciones cruzadas responden `404` sin cambios de cabecera, stock, movimientos ni cambios de detalle. | `afterAll` elimina los fixtures. |
| `CP-INT-COM-002` | `DATABASE_TEST_URL` aislada y migrada; oferta activa para Materiales o Consumibles. | Compra de 2 unidades a costo 10; corrección con la misma cantidad y costo 20. | Ejecutar `goodsReceiptContextDbTest.js` › `corregir solo el costo de %s conserva las existencias y no agrega movimientos`, para ambos contextos. | HTTP `200`; cantidad y existencias permanecen iguales, cambian el costo y los totales; la auditoría registra `COST` sin movimiento asociado y no aparecen movimientos nuevos. | `afterAll` elimina la compra, el historial y los movimientos de los fixtures. |

## Integraciones añadidas a la trazabilidad

| ID de caso | Precondiciones y estado inicial | Datos de prueba | Acción / pasos | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- | --- |
| `CP-INT-MER-004` | PostgreSQL aislado; fixtures de merma y actor, controller y validadores reales; harness sin autorización de producción. | Alta `initialQuantity=3`, variante `0` con `minStock=2` e `isActive=false`, rechazo de cantidad inicial ausente/inválida, corrección `3 → 1`, actor inexistente que hace fallar la creación de entrada. | Ejecutar los casos de documento inicial, cero, ajuste y rollback de `wasteWeightDbTest.js`. | Alta positiva: una EME, movimiento ENTRY y saldo `3`; cero: sin efectos documentales ni consumo de contador, conservando stock mínimo y estado. Cantidad inicial ausente/inválida: código por campo, sin escrituras. Corrección: AME con diferencia `-2`, sin consumir EME. Actor inexistente: rechazo `404` del manejo vigente y rollback de merma, entrada, movimiento y contador. | Hooks eliminan fixtures, documentos y movimientos propios. |
| `CP-INT-DOC-001` | BD aislada y tablas temporales con columnas/índices reales; SQL de la migración incremental sin modificaciones. | AJU-MER/AME y ENT-MER/EME; años 2025–2027, sufijo `0007`, `1000001`, referencias externas, contadores mayores y colisiones por tabla. | Ejecutar `referencePrefixesDbTest.js` › `migración de entradas y ajustes de merma a EME y AME`. | Sólo cambia el folio; tipo, campos, fechas, vínculos y saldos intactos. Series independientes continúan por encima del máximo previo; seis dígitos mínimos sin truncar sufijos largos. Colisión `23505`: rollback completo. Idempotencia y base vacía verificadas. | Tablas temporales eliminadas al cerrar la conexión. |
| `CP-INT-DOC-002` | PostgreSQL aislado y migrado; tablas temporales con columnas e índices reales. | SAL/REC copiados a SMA/SCO/CMA/CCO; contadores `500/700` frente a folios propios `99/11/80/9`, años 2025/2026, sufijos largos, PRO y prefijos retirados. | Ejecutar `referencePrefixesDbTest.js` › `reconciliación de contadores con el último folio de cada documento`; complementar con los casos de edición y concurrencia de Compras/Salidas. | Las cuatro series quedan en su máximo numérico propio; sin documentos, cero. Se conservan UUID y folios de documentos, merma, ajustes y PRO. Se eliminan prefijos no registrados; una falla de escritura revierte todo. Repetición y base vacía válidas; editar/surtir/devolver no consume folios. | Tablas temporales eliminadas al cerrar la conexión; hooks limpian las fixtures HTTP. |
| `CP-INT-AUT-001` | PostgreSQL aislado y migrado; usuarios con asignación real en las seis áreas; JWT válido y routers/middleware/controllers reales. | Operador en cinco áreas e Instalador en Instalaciones; Coordinador de Impresión para rechazos; Asesor de ventas como control negativo; artículos con stock `10` y costo `25`, salidas con cantidad inicial `2`, edición `3`. | Ejecutar `tests/integration/controllers/operationalAccessDbTest.js`: crear/editar encabezado y detalles pendientes, consultar inventario/selectores; intentar surtido, devolución, eliminación, entrada de stock y altas de clientes/proveedores; repetir altas sin sesión y con rol no autorizado. | Consultas API `200`; altas `200/201` y ediciones `200` persistidas en estado pendiente; stock sin cambio. Inventario y detalles de salida omiten costos para las áreas operativas; Almacén recibe el costo en el alta y en la consulta de salidas. Rechazos `401/403`, sin crear documentos, clientes o proveedores ni modificar existencias o surtido. | Hooks eliminan documentos, relaciones, personas, usuarios y artículos propios; conservan roles/departamentos compartidos. |
| `CP-INT-AUT-003` | PostgreSQL aislado y routers reales. | Material, consumible, merma y sesiones de Almacén, Sistemas e Impresión. | Ejecutar el caso de ajuste manual en `operationalAccessDbTest.js`. La casilla de Compras y Salidas se verifica en `manualAdjustment.spec.ts`. | El Coordinador de Almacén y el Administrador de Sistemas aplican el saldo y generan AJU o AME con su movimiento. Una versión vencida recibe `409`. Los perfiles sin permiso y el Coordinador en la importación Excel reciben `403`. | Hooks eliminan ajustes y fixtures propios. |
| `CP-INT-AUT-002` | PostgreSQL aislado y migrado; sesiones reales con políticas vigentes, salidas propias/ajenas pendientes de los tres recursos y stock conocido. | Auxiliar y Coordinador de Almacén; Operador y Coordinador de Impresión; solicitudes existentes en las seis áreas. IDs propios/ajenos y payload con `accesses`/`scope` falsos. | Ejecutar los casos de alcance de `tests/integration/controllers/operationalAccessDbTest.js`: selector con `context=issues`, listado y conteos, filtro ajeno, GET por ID, POST ajeno y PATCH completo/header sobre ID ajeno o destino ajeno; repetir lectura/alta para Almacén. | Almacén consulta las seis áreas y surte al registrar para otra área. Descuenta dos unidades por recurso incluso con `supplyImmediately: false`. Los operativos sólo reciben su área; filtro ajeno devuelve filas/conteos 0; ID ajeno devuelve `404`; alta/traslado ajeno devuelve `403`. Rechazos conservan documentos, detalles y existencias. | Hooks eliminan fixtures propios y cuentas; se conservan roles/áreas compartidos. |
| `CP-INT-MER-001` | BD aislada y migrada, actor/proveedor/material Rollo `1.5 × 20`, m², oferta sin pesos. | Cono `0.25 kg`, rollo completo `2.25 kg`, merma `1.25 kg`, stock `1`, altura enviada `999`; variante material `20 × 1.5`, cono `0.4`, referencia `2.4`, merma `1.4` y medidas forzadas `999/888`. | `wasteWeightDbTest.js` › `registra el peso del rollo completo desde merma y obtiene sus metros del material`; variante `calcula base cuando el largo nominal está en base...`. | HTTP `200`; Prisma guarda referencia `2.25`, neto `1`, largo `10`, ancho `1.5`, convertido `15` y origen correcto; derivados de muestra `null`, oferta sin cambio. La orientación invertida conserva referencia `2.4` y calcula base `10`, altura `1.5`. Editar referencias responde `400`, código `WASTE_WEIGHT_READ_ONLY`, sin cambiar fila. | `afterAll` elimina fixtures y efectos; teardown global como respaldo. |
| `CP-INT-MER-002` | BD aislada; fixture Rollo, cono `0`; tomar conteos de merma, ajuste y movimiento antes de cada request. | `totalWeightKg`: `0`, `1e3`, `true`, `0.001`, `1000`; límites válidos `0.01` y `999.99`. | `wasteWeightDbTest.js` › `rechaza peso %s sin persistir merma, ajustes ni movimientos` y `persiste exactamente el límite válido de peso %s`. | Inválidos: HTTP `400`; primeros tres `WEIGHT_KG_INVALID_NUMBER`, precisión `WEIGHT_KG_TOO_LONG`, máximo `WEIGHT_KG_TOO_HIGH`; tres conteos sin cambio. Válidos: HTTP `200` y neto persistido igual al valor de entrada, con stock y convertido `0`. | Hooks eliminan exclusivamente fixtures y efectos propios. |
| `CP-INT-MER-003` | BD aislada; merma histórica con largo `17.54386`, muestra `1 m`, neto muestra `0.057 kg`, referencia total ausente; otra fila sin pesos. | Edición de costo/estado con un nombre manipulado en el cuerpo; fila de peso desconocido para reporte. | `wasteWeightDbTest.js` › `conserva las muestras anteriores sin inferir un peso del rollo completo`, `mantiene el peso sólo de consulta y permite editar otros datos y agregar stock`, y `conserva y reporta el peso desconocido de registros históricos`. | Edición `200`, el nombre derivado permanece igual aunque se envíe otro; muestra y largo conservados, referencia total sigue `null`; reporte devuelve `Sin peso capturado`, sin inferir cero. | Hooks eliminan fixtures y efectos propios. |
| `CP-INT-ALM-011` | PostgreSQL aislado; tablas temporales con la estructura anterior. | Artículo con mínimo 3.25 y dos vínculos con saldos y costos distintos, mínimo cero y artículo sin vincular. | Ejecutar `supplierMaterialMinimumStockDbTest.js`. | Ambos vínculos conservan el mínimo 3.25 y sus saldos y costos; una oferta nueva inicia en cero. La columna sale de Artículos. | Cierre de conexión. |
| `CP-INT-ALM-001` | BD aislada, fixtures de proveedor, actor, unidades y presentación; contextos directo/compra. | Pieza con stock `7`; consumible con medidas inválidas `2`/`ignorado`, kg y metro lineal `1 × 1` con presentación correspondiente; material de metros/litros con `2 × 3`, stock `7`; variantes con pareja incompleta. | `materialControllerDbTest.js`: altas de piezas/consumibles, conversión y rechazo de pareja incompleta. | HTTP `200`: pieza con dimensiones `null`; alta directa con stock/convertido `7`; consumible KILOGRAMOS o METRO LINEAL con `1 × 1` y saldo `7.5` en alta directa. El alta desde Compras devuelve el SKU del artículo sin crear la oferta. Repetir el alta con la misma identidad conserva el SKU generado y devuelve su personalización vigente. Medidas inválidas: `400`, sin artículo ni oferta; metros/litros convertido `42`. Pareja incompleta: `400`, `BASE_REQUIRED` o `HEIGHT_REQUIRED`, sin material ni oferta. | `afterAll` elimina fixtures y efectos; teardown como respaldo. |

`CP-UNIT-ALM-008` está retirado según la [revisión de la suite](suite-review.md).
Los identificadores se mantienen estables y no representan el número de `it` ejecutados.

## Casos de correcciones de concurrencia

| ID de caso | Precondiciones y estado inicial | Datos de prueba | Acción / pasos | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- | --- |
| `CP-INT-CON-001` | BD aislada; usuario y oferta de material m² activos. | Alta 3, entrada 2, UUID por comando; variantes simultánea, respuesta perdida, cuerpo distinto, cero y rechazo. | `inventoryWriteConcurrencyDbTest.js`, grupo de recibos de merma; consultar saldo, documentos y recibos. | El reintento devuelve el mismo id y saldo de confirmación; una sola EME por comando positivo, ninguna para cero; 409 ante clave reutilizada con otros datos; rollback deja cero recibos/efectos. | Eliminar fixtures y recibos del actor. |
| `CP-INT-CON-002` | Oferta ausente o formulario con versión 0; escritura rival controlada con bloqueo de fila. | Material/consumible con stock inicial 5 y 9; ajuste de saldo 4 después de entrada 2. | `inventoryWriteConcurrencyDbTest.js`, grupos de oferta, versiones y duplicado. | Sólo una oferta y ajuste inicial; perdedor 409; versión anterior rechazada sin ajuste/movimiento. Conflicto de identidad devuelve `meta.waste.id`. | Eliminar documentos, movimientos, existencias y catálogos propios. |
| `CP-INT-CON-003` | Familias de rollo/hoja y oferta activa por proveedor. | Rollos 1.5×20 y 1.5×40; hojas 1.5×2 y 1.5×3; costos distintos; página fuera del total. | Consultar plantillas y detalle/listado de documentos de distintos contextos. | SQL pagina las mismas familias, conserva cada rollo y mayor costo; total correcto incluso sin filas; GET detalle no cruza contexto ni área. La exportación real de 251 compras atraviesa el lote de 250, sin duplicados, y conserva fórmulas y totales 2510/251. | Fixtures de integración. |
| `CP-INT-CON-004` | Usuario y asignaciones de acceso propios de la fixture, versión 0; material y oferta con versiones distintas. | Actualizar usuario a `Write<suffix>` con rol/área válidos; repetir versión 0 con nombre `Old<suffix>`. Una actualización SQL de oferta cambia su saldo a 2 antes de editar el material compartido. | `inventoryWriteConcurrencyDbTest.js` › `versiones compartidas y cambios SQL`; `inventoryFormTest.ts`. | El usuario conserva nombre/asignación del ganador; la edición vieja responde 409. Si la oferta cambió, se revierte también el nombre y la versión del Material. El frontend conserva versión de oferta 7 y Material 3 aunque aplane la fila. | Hooks de las suites eliminan fixtures; unitario no persiste. |
| `CP-INT-CON-005` | `RF-IAM-004/005`. PostgreSQL aislado con dos personas activas y una inactiva. | Crear una cuenta vinculada y editar con otra persona, texto libre, una persona inactiva y una versión anterior. | `inventoryWriteConcurrencyDbTest.js` › `vincula personas activas al crear y editar`. | El ID elegido se persiste. Los rechazos `400`, `404` y `409` conservan el vínculo vigente. La contraseña y la asignación enviada se conservan. | Eliminar la cuenta, sus accesos y las personas de la prueba. |
| `CP-INT-VAL-001` | BD aislada, sesión de Sistemas con rol Administrador y routers API reales; snapshot inicial de entidades, relaciones, recibos y movimientos. | Recurso/partida `invalid` con campos de formulario válidos; UUID válido inexistente; nombre vacío; catálogo no permitido. | `apiWriteValidationDbTest.js`: ediciones, ajustes, eliminaciones, devoluciones, cancelaciones y consultas de documento. | UUID mal formado: 400 con `code=RECORD_ID_INVALID` sin `errors` ni SQL. UUID inexistente: 404 de dominio. Nombre vacío: `VALIDATION_ERROR` y `errors.name`, sin `errors.id`; catálogo no permitido: `CATALOG_NOT_FOUND`. La lectura posterior coincide con el snapshot inicial en cada escritura rechazada. | Eliminar usuario/asignación de la fixture; restaurar secreto de prueba. |
| `CP-INT-VAL-002` | BD aislada; usuario activo con contraseña bcrypt y asignación activa; router de acceso real. | Usuario vacío; usuario inexistente; contraseña incorrecta; cuenta histórica con usuario en minúsculas y contraseña ` legado `, distinta del valor recortado `legado`. | `authControllerDbTest.js`: enviar `POST /api/auth/login` y volver a consultar la cuenta. | Captura inválida: `400 VALIDATION_ERROR` y `errors.name`, sin cookie. Ambos rechazos de credenciales: respuesta `401 LOGIN_ERROR` idéntica, sin errores por campo ni cookie. Acceso histórico válido sin política de alta ni recorte de contraseña: `200 SUCCESS_LOGIN` y dos cookies. La cuenta conserva todos sus valores tras cada caso. | Eliminar usuario/asignación y restaurar secretos de prueba. |
| `CP-INT-VAL-003` | BD aislada; sesión de Sistemas y snapshot de documentos, saldos y movimientos de la fixture. | Tres rutas de detalles de salida, id UUID y cantidad `2.5`, `isSupplied="invalid"`. | Grupo de reglas personalizadas de `apiWriteValidationDbTest.js`. | `400 VALIDATION_ERROR` y `SUPPLIED_INVALID_BOOLEAN` bajo el id de la partida; la lectura posterior coincide con el snapshot inicial. | Fixture y limpieza de la suite existente. |
| `CP-INT-VAL-004` | BD aislada, sesión autorizada y routers reales; snapshot de entidades, relaciones y movimientos. | Nombre numérico; active como array; acceso nulo; rol como array de UUID; stock como array; stock mínimo y saldo de ajuste con tres decimales; versión como array; recepción el 30 de febrero; costo/stock inválido al editar consumible o ajustar material pese al contexto de compra. | Grupo de tipos y fronteras de `apiWriteValidationDbTest.js`: enviar cada captura y volver a leer el estado completo. | `400 VALIDATION_ERROR` con código del campo (`NAME_INVALID_TYPE`, `ACTIVE_INVALID_BOOLEAN`, `PERSON_ACCESSES_INVALID_FORMAT`, `PERSON_ACCESSES_INVALID_ROLE`, `NEW_STOCK_INVALID_NUMBER`, `MIN_STOCK_TOO_LONG`, `RECORD_VERSION_REQUIRED` o `RECEPTION_DATE_INVALID_FORMAT` o `MAX_UNIT_COST_INVALID_NUMBER`); snapshot idéntico, sin controller que persista la captura. | Limpieza de la fixture de la suite; no utiliza BD de desarrollo. |
| `CP-INT-PERF-002` | BD aislada y sesión autorizada; exportador XLSX real. | 5.001 usuarios, personas y clientes por partición, con nombres ordenables y prefijo exclusivo. | `inventoryReportControllerDbTest.js` › `exporta ... cruzando el límite de bloque`; leer valores XLSX mediante read-excel-file. | Encabezados originales, exactamente 5.001 filas en el orden esperado, ninguna columna de versión y mismo conteo en PostgreSQL. | `finally` elimina los registros de cada prefijo. |

| `CP-INT-VAL-005` | PostgreSQL aislado, proveedor/unidad/presentación activos y actor de la fixture. | Alta de material con stock `"0"`, stock mínimo `"999999999999.99"`, costo `"12.123456"` y estado `"true"`; ajustes con stock `"1.001"` y edición de merma con mínimo `"1.001"`. | `materialControllerDbTest.js` › `convierte la captura...`; representantes de `apiWriteValidationDbTest.js`. | Alta 200: saldo cero, mínimo y costo exactos, estado booleano true en BD. Captura con tercer decimal: 400 y código `NEW_STOCK_TOO_LONG`/`MIN_STOCK_TOO_LONG`, sin cambio del snapshot. | Hooks de las suites eliminan sus documentos, movimientos, ofertas y catálogos de prueba. |
| `CP-INT-PAG-001` | PostgreSQL aislado y 101 presentaciones con prefijo exclusivo. | `length=1000000`, offsets 0/100 y consulta de conteos con `length=0`. | `catalogControllersDbTest.js` › `acota páginas HTTP...`. | 200: primera página de 100, siguiente con la fila restante, filtrado 101 y cero filas al pedir conteos. Snapshot de Prisma idéntico. | `finally` elimina sólo su prefijo. |
| `CP-INT-VAL-006` | PostgreSQL aislado, harness de controllers/validators sin autenticación y presentaciones de prueba. | Nombre `IT Presentation O'Brien & <sufijo>` con espacios, booleanos texto, id/versión/clave ajenos; variantes `<script>alert(1)</script>`, NUL y objeto. Búsqueda literal `' OR 1=1 --`, catálogos `constructor`/`toString`/`__proto__` y nombre de 50 emojis. | `catalogControllersDbTest.js`, casos de normalización y nombre inválido en POST/PUT. | Alta 201 y edición 200 conservan texto recortado en mayúsculas para presentación/unidad, sin entidades, id generado y versión 0→1; sólo campos permitidos. Búsqueda devuelve cero y no altera la fila; catálogo heredado 404. Capturas inválidas: 400 por campo y snapshot completo idéntico. Los 50 caracteres Unicode se persisten completos. No demuestra permisos del router. | Hooks y `finally` eliminan sólo presentaciones de la suite. |
| `CP-INT-VAL-007` | PostgreSQL aislado, sesión de Sistemas autorizada y routers API reales; snapshot de entidades, relaciones, saldos y movimientos. | Alta de salida de material, consumible y merma con cabecera de UUIDs de prueba, fecha ISO, partida de cantidad 1 y proyecto `A` + NUL + `B`. | `apiWriteValidationDbTest.js` › `rechaza controles en el número de proyecto sin escribir`. | 400 `VALIDATION_ERROR`, campo `projectNumber` con `PROJECT_NUMBER_INVALID_FORMAT`; snapshot idéntico en los tres recursos, sin documento, stock ni movimiento nuevo. | Fixture y hooks existentes eliminan sólo el actor/asignaciones de la suite. |

La adaptación Vue de los seis catálogos de `CU-CAT-09..26` tiene sus diseños y
especificaciones en [DP-VUE-CAT-001–004](../../../front/docs/testing/design/03-records.md#pruebas-de-catálogos).
Es evidencia adicional de interfaz con API simulada; las comprobaciones HTTP/Prisma
anteriores siguen siendo responsables de autorización y estado persistido.

La interfaz Vue de Personas, Usuarios, Clientes y Proveedores añade sus diseños en
[Identidad y Directorio](../../../front/docs/testing/design/03-records.md#pruebas-de-identidad-y-directorio-comercial).
Las capturas de credenciales, asignaciones, payloads versionados y menús se verifican
con servicios simulados y Chromium; esta evidencia no cierra las brechas HTTP/Prisma
indicadas en la matriz por caso de uso.

La renovación y recuperación de sesión Vue añaden los diseños
`DP-VUE-SESSION-001–003` en [el diseño de pruebas del frontend](../../../front/docs/testing/design/01-access.md#pruebas-y-diseño-de-los-casos).
Chromium administra cookies HttpOnly de prueba y recorre 401 → refresh → reintento,
502 → recuperación y cambios de permisos. Las respuestas de API son simuladas;
esta evidencia no sustituye la validación de JWT ni el cierre de sesión HTTP en Express.

## Entregas parciales de un detalle

| ID de diseño | Requisito / riesgo | Nivel y técnica | Condición que se cubrirá | Casos asociados |
| --- | --- | --- | --- | --- |
| `DP-SAL-006` | Cantidad física ignorada, proyecto modificado o doble descuento al repetir/concurrir. | Unitario e integración; fronteras del pendiente y transiciones pendiente → parcial → completo, repetición y concurrencia. | Sólo se descuenta la entrega indicada. Proyecto y diferencia negativa se conservan. El acumulado leído impide aplicar dos veces una captura; un rechazo no altera saldos ni movimientos. | `CP-INT-SAL-006`; `issueSupplyRulesTest.js`, `issueDetailsValidationTest.js`. |

| ID de caso | Precondiciones y estado inicial | Datos de prueba | Acción / pasos | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- | --- |
| `CP-INT-SAL-006` | PostgreSQL aislado y migrado; fixtures de Materiales, Consumibles y Mermas, stock suficiente y detalle solicitado de 2. | Proyecto igual a conversión + 1; entregas 0.5, 0.5 y 1. Acumulados esperados 0, 0.5 y 1. Merma con base 1, altura 2 y stock inicial 10/conversión 20. | En los tests de entregas de `goodsIssueControllerDbTest.js` y `wasteIssueControllerDbTest.js`, registrar primera entrega, repetir su captura, intentar exceder el pendiente, enviar dos entregas simultáneas con el mismo acumulado y completar el saldo. | Éxitos 200: acumulados 0.5, 1 y 2; estados parcial, parcial y completo. Proyecto no cambia y diferencia es −1. Captura anterior responde 409 RECORD_VERSION_CONFLICT; exceso, 409 ISSUE_SUPPLY_QUANTITY_CONFLICT. De los dos envíos concurrentes sólo uno escribe. Existen tres movimientos; stock baja exactamente 2 y conversión de la merma termina en 16. | `afterAll` elimina fixtures propios; nunca se usa la base habitual. |

## Cantidades enteras por presentación

| ID de caso | Precondiciones y datos | Acción | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- |
| `CP-INT-QTY-001` | PostgreSQL aislado; fixtures de Materiales, Consumibles y Mermas con presentación PIEZA. Cantidades 0.5/1.5 y enteros 1/2; costo 1.25; etiqueta ROLLO manipulada en el body. | Intentar alta de stock/mínimo y compra/corrección fraccionarias; solicitar, surtir y devolver fracciones. Repetir con enteros. | `409 INVENTORY_PIECE_QUANTITY_REQUIRED`; documentos, saldos y movimientos permanecen como antes del rechazo. Los enteros confirman la operación; el costo decimal se conserva. Una devolución total reintegra el stock y conserva el cumplimiento del documento. | Fixtures existentes eliminan sus registros; `withPiecePresentation` restaura la presentación y elimina sólo el catálogo creado por la prueba. |

Fuentes: `materialControllerDbTest.js`, `goodsReceiptContextDbTest.js`,
`goodsIssueControllerDbTest.js` y `wasteIssueControllerDbTest.js`. Los controladores
usan servicios y PostgreSQL reales; la autorización se comprueba en sus suites
propias. Los formularios Vue se verifican en su [diseño de cantidades](../../../front/docs/testing/design/07-shared.md#cantidades-por-presentación).

## Visor del contrato API

| ID de diseño | Riesgo y técnica | Condición observable | Fuente |
| --- | --- | --- | --- |
| `DP-API-DOCS-001` | Contrato duplicado, recursos relativos rotos o exposición en producción; particiones desarrollo/producción y HTML/JSON/assets. | La aplicación registrada sirve Swagger UI y el mismo contrato OpenAPI autocontenido. La URL sin barra redirige; producción devuelve 404 para interfaz, contrato y recursos. El visor usa cookies del mismo origen y no persiste autorización. | `apiDocsWebRouteTest.js`; `openApiContractUtilsTest.js`. |

| ID de caso | Precondiciones y datos | Acción | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- |
| `CP-HTTP-DOCS-001` | Aplicación Express real con Prisma sustituido; entornos development/production; contrato curado. | Consultar `/api-docs`, `/api-docs/`, contrato JSON, inicializador JS y CSS. | Desarrollo sirve la interfaz, redirige a la URL con barra y publica el contrato validado actual; producción responde 404 para todos sus recursos. Ningún request documental accede a datos. | Restaurar variables de entorno y cerrar los servidores HTTP de Supertest. |

`apiDocsWebRouteTest.js` usa `createApp` real con Prisma sustituido; los requests
documentales no acceden a datos. La revisión de navegador comprueba carga del
contrato y login/consulta con cookies de prueba mediante una API simulada.
Esta evidencia no sustituye las pruebas de autorización HTTP/Prisma del proyecto.

## Casos de seguridad y operación del runtime

| ID de caso | Precondiciones y estado inicial | Datos de prueba | Acción / pasos | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- | --- |
| `CP-UNIT-RUN-001` | Express aislado, sin persistencia. | Entornos production/development/test; tokens ficticios. | `tests/unit/utils/cookiesUtilsTest.js`: emitir alta y borrado por HTTP. | Dos cookies; Secure sólo en producción, SameSite=Lax, HttpOnly en alta y expiración en borrado. | Restaurar entorno. |
| `CP-UNIT-RUN-003` | Router real con consulta sustituida; servidor y proceso simulados para cierre. | Base accesible/fallida/bloqueada; disponibilidad true/false; SIGTERM/SIGINT; plazo agotado. | `tests/unit/runtime/healthTest.js`, `tests/unit/runtime/appTest.js`, `tests/unit/utils/serverLifecycleTest.js`. | Live 200 sin DB; ready 200 o 503 sin secretos ni caché; una consulta pendiente compartida; drenar HTTP antes de Prisma, cierre único y salida 1 al agotar plazo. | Resolver promesas y restaurar temporizadores. |

`CP-UNIT-RUN-002` se retiró al eliminar el transporte Socket.IO: el cliente no tenía
suscriptores y las notificaciones de inventario no forman parte del alcance actual.
Si se incorpora un canal de notificaciones, deberá definir sus consumidores y recuperar
la cobertura de autenticación y permisos antes de publicarlo.

Estas unitarias no demuestran persistencia real, propagación de señales del proveedor
ni un recorrido completo de navegador; la integración HTTP/Prisma conserva su suite.

## Salidas y existencias para una nueva solicitud

- `goodsIssueControllerDbTest.js` prueba en Materiales y Consumibles la devolución
  de un surtido parcial, el surtido posterior y el cambio de condición de devolución.
  Comprueba que se conservan las cantidades solicitada y surtida y que la salida
  queda aprobada. La prueba de `wasteIssueControllerDbTest.js` cubre la devolución
  total de una merma sin cancelar la salida.
- `materialControllerDbTest.js` verifica el orden del filtro de stock y la
  paginación con una oferta sin stock y una con `0.01` unidades disponibles.

## Reconocimiento de entregas históricas

| Diseño | Requisito / riesgo | Nivel y técnica | Condición observable | Casos |
| --- | --- | --- | --- | --- |
| `DP-ISS-009` | `RF-ISS-009`: descontar dos veces, afirmar datos desconocidos o cerrar entregas rivales | HTTP/Prisma y permisos unitarios; decisiones por rol/área, pendiente/parcial/cancelada, corte y revisión, fronteras 100/101 y transiciones confirmación/repetición/carrera/fallo | Sólo completa pendientes declarados; stock y movimientos permanecen idénticos. Evidencia y recibo atómicos; desconocidos no se rellenan. El surtido normal y reconocimiento se serializan. Devolución posterior exige entrada física actual. | `CP-INT-ISS-009` |

| Caso | Precondiciones y datos | Acción | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- |
| `CP-INT-ISS-009` | Tres inventarios con stock cero; solicitudes de 5, pendientes o parciales con 2 registradas/1 devuelta y costos/proyecto desconocidos. | Reconocer por HTTP; repetir clave; alterar rol/costo/saldo enviados; cancelar tras leer; competir con surtido; fallar una actualización tardía. Reconocer 100 y rechazar 101. Devolver sin/con declaración física. | Reconoce 5/3, conserva devolución 1 y desconocidos. Stock, versiones y movimientos idénticos al reconocer. Mismo recibo y ninguna repetición. 401/403/404/409/400 según condición, sin efectos parciales; fallo revierte documentos/recibo. Sólo una devolución física confirmada aumenta stock. | Retirar trigger en finally y eliminar sólo documentos, recibos y catálogos de la fixture privada. |

La regularización y su migración completan la cantidad de proyecto con la conversión
total sólo cuando falta. Las pruebas conservan valores capturados, incluido cero,
y excluyen salidas ordinarias de la migración.

`RF-CAT-030/032`, `RF-IMP-001/002` y `RF-ISS-001` se verifican con particiones
por destino interno/externo, permiso, operación pendiente/surtida y plantilla
actual/anterior. `operationalAccessDbTest.js` comprueba el acceso de Almacén y
Sistemas, el rechazo a áreas operativas, la asignación por área, el proveedor
como solicitante en los tres tipos de salida y el control de versión. Rechaza
capturas con ambos solicitantes o ninguno y verifica que no tengan efectos.
`goodsIssueControllerDbTest.js` verifica permisos, conservación del contacto
histórico, separación de área y solicitante en el reporte, filtro por artículo
y reclasificación con saldo e historial.
`externalIssueProviderDepartmentsDbTest.js` comprueba la asignación histórica y
la conservación de los contactos anteriores.
`inventoryImportControllerDbTest.js` comprueba la observación común y el tipo
conservado en los ajustes. `goodsReceiptCalculationsTest.js` verifica la separación
entre importe original y costo por m².

Fuentes: `tests/integration/controllers/historicalDeliveryControllerDbTest.js`,
`tests/unit/constants/permissionsTest.js`, `tests/unit/services/warehouse/inventoryStockCountTest.js`
y `tests/unit/services/warehouse/inventoryImportPolicyTest.js`.


## Reportes de Compras y Salidas por mes

`DP-REP-MON-001`: evitar mezclar meses, años o acumulados. Particiones de mes/año,
filas desordenadas, consulta vacía y fallida; frontera de medianoche en México.
`reportExcelUtilsTest.js` verifica el XLSX con lectores independientes: hojas
cronológicas, filas del mes, fórmulas reiniciadas, totales locales a cada hoja y
eliminación de temporales. `reportControllerTest.js` conserva cobertura de filtros
y contexto de inventario.

`DP-ISS-HIST-PAGE-001`: histórico de Materiales, Consumibles y Mermas, frontera
100/101; total y páginas sin duplicados ni huecos. Se excluyen documentos sin partidas
pendientes antes de paginar y se acepta suministrado nulo como cero. Evidencia:
`tests/integration/controllers/historicalDeliveryControllerDbTest.js`.

Los rechazos de reportes por clave de mes inválida usan `ReportMonthInvalid` y
`REPORT_MONTH_INVALID` (500), liberando temporales; ver `reportExcelUtilsTest.js`.
El caso de aislamiento del histórico exige `HISTORICAL_DELIVERY_NOT_FOUND` (404),
sin confirmar documentos de otro contexto; ver `historicalDeliveryControllerDbTest.js`.

## Modo de costo por detalle de compra

`costIsTotal` distingue costo por presentación de total capturado. Las particiones
false/true se verifican en `goodsReceiptCalculationsTest.js` y `purchaseTest.ts`;
`goodsReceiptDetailsValidationTest.js` rechaza valores no booleanos.
`goodsReceiptContextDbTest.js` verifica persistencia, lectura, corrección con el mismo
modo, reporte y cancelación para materiales y consumibles. La compra de 10 unidades
con total 500 produce costo unitario 50, subtotal 500 e importe con IVA 580.
`reportExcelUtilsTest.js` verifica las fórmulas por cantidad comprada en el modo total.
`goodsReceiptHelpersTest.js` conserva el modo histórico al recalcular una partida; el alta automática no reinterpreta correcciones.
Los casos de navegador de costo total en `purchases.spec.ts` comprueban checkbox,
importe, payload y conservación del flujo normal.

## Cortes de rollo en Salidas

| Diseño y caso | Requisito o riesgo | Técnica y escenarios | Evidencia |
| --- | --- | --- | --- |
| `DP-ISS-ROLL-001` / `CP-INT-ISS-ROLL-001` | `CA-RF-ISS-002-3` y `CA-RF-ISS-003-3`. Descuentos duplicados, origen incorrecto del sobrante, cortes fuera de rango y devoluciones parciales. | HTTP/Prisma en base aislada. Verifica partidas separadas, EME con medidas y costo por sobrante, agotamiento exacto, exceso, devolución, concurrencia y reversión de saldos y folio si falla la entrada. | [goodsIssueControllerDbTest.js](../../tests/integration/controllers/goodsIssueControllerDbTest.js), cortes y devoluciones. |
| `DP-WST-ROLL-001` / `CP-INT-WST-ROLL-001` | `CA-RF-WST-002-2` y `CA-RF-WST-003-2`. Stock y trazabilidad después de cortar una merma. | HTTP/Prisma. Verifica tiras independientes, entrega y devolución completas, descuento por rollo, sobrante con medidas y costo, reintento sin otro descuento y surtido al guardar con agotamiento exacto. | [wasteIssueControllerDbTest.js](../../tests/integration/controllers/wasteIssueControllerDbTest.js), corte de merma. |

## Cantidades fraccionarias en KILOGRAMOS y METRO LINEAL

`DP-QTY-002`: fronteras `0`, `0.001`, `0.01`, `0.5` y `1` en validación compartida/HTTP. `CP-INT-QTY-002`: compras de `0.75` en `1 × 1`, con costo capturado `150` y `costIsTotal=false` manipulado, activan el modo total automáticamente y aumentan stock y conversión en `0.75`, con costo unitario `200` y total con IVA `174`. Solicitudes de `0.75` no cambian stock; entregas de `0.25` y `0.5` descuentan exactamente `0.75`. Evidencia en `formValidationParityTest.js`, `goodsReceiptContextDbTest.js` y `goodsIssueControllerDbTest.js`; fixtures aisladas con restauración de presentación y medidas. La cobertura existente de PIEZA conserva el rechazo de fracciones.

`DP-REC-CAT-001` / `CP-INT-REC-CAT-001`: `goodsReceiptContextDbTest.js` comprueba, por Material/Consumible, catálogo único con varias ofertas y artículos sin oferta, búsqueda/paginación, alta de vínculo al comprar, reutilización, nuevas partidas en edición y rechazo sin efectos parciales. `materialControllerDbTest.js` comprueba que el alta contextual persiste identidad sin oferta ni ajuste. La API usa la base aislada.

La revisión de `CP-INT-REC-CAT-001` incluye dos compras concurrentes con artículos nuevos en orden inverso: sólo existe una oferta por proveedor/artículo y el stock recibe ambas cantidades. `goodsReceiptHelpersTest.js` conserva totales activos y el saldo histórico al cancelar todo; `supplierMaterialServiceTest.js` comprueba el orden estable del lote.

`CP-INT-CAT-PDF-001`: `consumablesPdfCatalogDbTest.js` verifica el alta de las 237 identidades de LISTA CONSUMIBLES.pdf (238 renglones, tuerca de 3/16 repetida), unidades PIEZA/PZA., medidas nulas, mínimo cero, ausencia de ofertas e idempotencia. Conserva las variantes revisadas de Kola Loka, tornillo/ventosa y medidas históricas de Alambre, Cable y SILVATRIN. La migración es exclusivamente de altas de catálogo y no reescribe registros existentes.

`CP-INT-CAT-MAT-001` (`RF-CAT-030`): `catalogControllersDbTest.js` crea MATERIAL/CONSUMABLE por el catálogo administrativo, verifica identidad sin oferta ni ajuste, consulta paginada y edición exclusiva del nombre. Manipular tipo/medidas no los modifica; una versión anterior devuelve 409 y conserva datos; entradas inválidas no persisten.

El catálogo cubre edición completa sin proveedor, bloqueo al vincularlo y versión obsoleta. `materialControllerDbTest.js` comprueba alta por ID, identidad confiable, vínculo único, decimales y rollback al rechazar fracciones en PIEZA.

## Alta con surtido inmediato

| Diseño | Riesgo y requisitos | Nivel y técnica | Resultado esperado | Caso |
| --- | --- | --- | --- | --- |
| `DP-ISS-010` | `RF-ISS-004`, `RF-WST-002`: alta sin descuento, descuento parcial o surtido desde área operativa. | HTTP/Prisma; decisiones por permiso, opción y existencia suficiente/insuficiente; fracción de merma y conversión con más de dos decimales. | Alta y surtido completos en una transacción. Si se omite Cantidad de proyecto, persiste la conversión redondeada a dos decimales. Falta de stock revierte documento y movimientos. Permiso insuficiente devuelve 403 sin escrituras. Sin opción conserva pendiente. | `CP-INT-ISS-010` |

`CP-INT-ISS-011` valida `RF-ISS-002/003/004` en `goodsIssueControllerDbTest.js`.
Cubre stock agregado con paginación, SKU de artículo y de oferta, exclusión de
inactivos, valoración en surtido, devoluciones por origen y competencia entre dos
salidas. `detailEntry.spec.ts` verifica la captura por nombre y por SKU.

`CP-INT-ISS-010` usa las fixtures privadas de `goodsIssueControllerDbTest.js` y
`wasteIssueControllerDbTest.js`: Almacén y Sistemas surten al crear; un área
operativa no puede forzarlo. Comprueba documento, saldo, cantidad entregada y
movimientos en PostgreSQL; restaura stock y limpia sus documentos al finalizar.
También comprueba que una conversión calculada de `10.615` se persiste como
Cantidad de proyecto `10.62` cuando se omite ese campo.

`CP-INT-CAT-MAT-002` (`RF-CAT-030`): `catalogControllersDbTest.js` combina nombre, tipo, presentación y unidad. Comprueba conteos y segunda página, selección de una presentación inactiva y rechazo con `CATALOG_FILTER_INVALID`.

`CP-INT-CAT-MAT-003` (`RF-CAT-034`): `materialMergeControllerDbTest.js`
comprueba la unificación manual con HTTP y Prisma. Verifica compatibilidad técnica,
sumas y máximos de oferta, revisión obsoleta, movimiento de una referencia sin
reescribir su nombre histórico y rollback completo si falla la auditoría.
Las sugerencias cubren nombres con y sin código, variantes de escritura, tamaño
o tipo distinto, códigos distintos y el límite de cinco resultados. El caso
de espacios cubre `3 mm` y `3mm` en ambos sentidos y distingue `4mm` y `3cm`.

Para `RF-CAT-035`, `inventoryInternalSkusDbTest.js` comprueba los SKU únicos de
filas antiguas y nuevas, la continuidad al superar seis dígitos y la conservación
de claves, versiones, costos y saldos. También comprueba que `Material.sku` genera
un valor al omitirlo y rechaza nulos, blancos y duplicados. `catalogControllersDbTest.js`
verifica el SKU al dar de alta un artículo sin proveedor, el filtro por prefijo y
una única etiqueta por consumible en ambas vistas, aunque tenga varias
ofertas. `goodsIssueControllerDbTest.js` comprueba que ese SKU se resuelve en
Compras con distintos proveedores y en Salidas. `catalogs.spec.ts` cubre las
familias, la impresión filtrada por SKU y las dimensiones y márgenes de las barras en varias páginas.

Para la edición de `RF-CAT-035`, `operationalAccessDbTest.js` comprueba acceso de
Almacén y Sistemas, rechazo a perfiles operativos, conflictos y lectura de
etiquetas anteriores y su búsqueda en el libro. `catalogs.spec.ts` verifica la
edición desde Artículos y la impresión del código vigente.

Para `RF-CAT-036`, `materialControllerDbTest.js` verifica búsqueda exacta y por
prefijo, ceros iniciales, alcance por proveedor y disponibilidad. Comprueba varios
códigos por artículo, reintentos y conflictos por código. `detailEntry.spec.ts`
comprueba la columna, las sugerencias, el aviso y el vínculo manual en Compras
así como la selección por SKU interno en Salidas, con captura manual de cantidades y costo.

Para `CA-RF-VUE-010-5`, `operationalAccessDbTest.js` verifica el orden y la paginación
del asesor vinculado, la exclusión de personas inactivas y el rechazo de clientes
inactivos al crear cualquiera de los tres tipos de salida. También comprueba que
la edición permite conservar el cliente original si se desactivó después del alta.

## Costo de movimientos y devolución por surtido

`CA-RF-REC-007-4` relaciona cada entrada con el costo de su partida en
`goodsReceiptContextDbTest.js`. `CA-RF-ISS-002-2` y `CA-RF-ISS-003-2` comprueban
en `goodsIssueControllerDbTest.js` dos surtidos a precios distintos, el requisito
de elegir origen y el rechazo de una devolución concurrente del mismo saldo.
`wasteIssueControllerDbTest.js` cubre la consulta y devolución de merma.
`movementUnitCostsDbTest.js` aplica la migración a tablas temporales y verifica
el costo exacto recuperado y el rechazo de valores nulos o inválidos.
`movementReturnAllocationsDbTest.js` comprueba la conversión del JSON a vínculos
con cantidades exactas y el rollback en ambos inventarios cuando el costo de
origen difiere. La integración de salidas también verifica una devolución con
varios orígenes del mismo costo y la lectura del costo desde el surtido.

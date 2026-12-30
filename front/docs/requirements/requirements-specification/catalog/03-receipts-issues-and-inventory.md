# 4.3 Entradas, salidas e inventario

## Importación de inventario

| ID | Requisito y criterio de aceptación | Estado |
| --- | --- | --- |
| RF-IMP-001 | Importar hasta 2 MiB/500 filas desde un botón con selector Alta, Editar datos o Ajustar existencias para todo el archivo. Las plantillas de edición/ajuste incluyen todos los registros coincidentes hasta 500 y filtran por proveedor/nombre; no entregan resultados parciales por página. Plantillas con el orden de consulta y campos propios de la operación. Alta omite Stock actual, Conversión y Activo y admite una observación opcional para todo el archivo. Las plantillas explican las columnas grises y la hoja Catalogos. IDs de edición/ajuste para toda cuenta autorizada, sin exigir administrador. Rechazar archivo de otro modo/módulo. Para ajuste, aceptar la carga durante las 24 horas desde la generación de la plantilla, verificar el sello de emisión y pedir una descarga actual al rechazar una plantilla vencida o anterior. Alta/edición requiere lectura, escritura y costos; conteo requiere lectura y ajuste. Vista previa sin modificar inventario. | Implementado |
| RF-IMP-002 | Confirmar la operación en una transacción tras revalidar versiones, identidad y duplicados. En Alta el servidor activa los registros y calcula el stock convertido con la cantidad inicial y medidas de cada fila. La vista previa y el recibo muestran el cálculo a dos decimales. Editar una oferta de material o consumible modifica mínimo, costo y estado por proveedor y conserva el stock. El nombre se administra en Artículos. Ajustar usa el saldo físico final por fila y admite cero. Las filas con Stock contado en blanco se marcan Sin conteo en la vista previa y el recibo y se omiten de la validación del destino y de la aplicación. Si cambia algún saldo, el archivo exige un motivo activo y observaciones comunes en Instrucciones. Una partida por existencia cuyo saldo cambie. Un solo documento con folio AJU o AME por archivo confirmado con cambios. Las existencias iguales quedan intactas, incluso su conversión y versión. Un archivo válido sin cambios conserva el recibo sin consumir folio. Repetir la clave devuelve el mismo recibo. | Implementado |
| RF-IMP-003 | Permitir acceso sólo al creador autorizado. Descartar archivo tras analizarlo, vencer el borrador en 24 h y conservar el recibo confirmado. El navegador sólo guarda la referencia de confirmación. | Implementado |

El [guía de importación](../../../user-manual/03-materials.md#importar-materiales-o-consumibles-desde-excel) concreta la
captura; el servidor verifica las reglas y ejecuta la transacción.

Las recepciones y salidas de artículos se operan en contextos separados de materiales
y consumibles. Comparten las obligaciones de recepción `RF-REC-001` a `RF-REC-008`
y de salida `RF-ISS-001` a `RF-ISS-008`; compartir proceso no permite mezclar detalles.
Las salidas de merma conservan sus recursos y movimientos propios.

## Alcance de áreas en Salidas

Almacén (Auxiliar y Coordinador) y el Administrador del sistema consultan y registran salidas de todas
las áreas. Las cuentas operativas sólo consultan, crean y editan las de sus áreas
autorizadas. Esto cubre Materiales, Consumibles y Mermas: filtros, conteos, lectura por ID
y reportes permitidos. Los filtros reducen el alcance; no lo amplían.

Con una sola área en la respuesta completa, seleccionarla automáticamente y mostrarla
deshabilitada en alta y filtros; cargar sus solicitantes. Limpiar filtros conserva esa
área y la edición precarga la registrada. Con varias áreas, permitir elegir; un único
resultado de búsqueda no bloquea el campo.

En una edición, tanto el área original como la nueva deben estar autorizadas. El
sistema debe rechazar altas o cambios a un área ajena y no debe exponer un documento
fuera del alcance de la cuenta. Estos rechazos no deben modificar documentos,
detalles, existencias ni movimientos. Los estados HTTP se precisan en el
[contrato del cliente](../../../architecture/contracts/client-contracts.md).
En Materiales, Consumibles y Mermas cada salida tiene un solo solicitante. Para una
solicitud interna se elige una persona del área. Para una solicitud externa,
Almacén o Sistemas elige un proveedor activo asignado al área como solicitante.
El formulario sólo muestra el campo del tipo elegido. Cambiar el tipo o el área
borra la selección. La API rechaza el envío de ambos identificadores o de ninguno.
El listado y Excel muestran el proveedor como solicitante y el área responsable
en su propia columna. La consulta conserva el contacto histórico donde exista.
El alta rápida guarda el área de la salida y conserva la captura en curso. En
**Directorio comercial → Proveedores externos**, ambos pueden consultar, crear, reasignar o
desactivar proveedores.

Los permisos de surtido y devolución se verifican por separado y siguen reservados
a Almacén y administración.

| ID | Requisito | Estado |
| --- | --- | --- |
| RF-REC-001 | Nexus debe permitir al Personal de almacén o al Administrador del sistema consultar entradas, encabezados, detalles y estados sin modificar inventario; cada consulta presenta únicamente compras del contexto elegido, materiales o consumibles. El filtro exacto por artículo se aplica antes de paginar y al exportar la consulta. | Implementado |
| RF-REC-002 | Nexus debe permitir al Personal de almacén o al Administrador del sistema corregir cantidad o costo de un detalle activo conservando actor, motivo, valores anteriores y corregidos y el efecto correspondiente; se aplican los criterios de corrección. | Implementado |
| RF-REC-003 | Nexus debe rechazar una factura que ya pertenezca a otra entrada del mismo proveedor e identificar la entrada existente, conforme a `RN-018`. | Implementado |
| RF-REC-004 | Una entrada debe admitir detalles independientes del mismo material cuando tienen costos por presentación diferentes. | Implementado |
| RF-REC-005 | Nexus debe permitir al Personal de almacén o al Administrador del sistema editar el encabezado admitido de una entrada no cancelada y agregar detalles nuevos, sin cambiar el proveedor ni reescribir detalles persistidos. | Implementado |
| RF-REC-006 | Un material que se distinga físicamente por su marca debe registrarse como otra identidad del catálogo; la marca no debe capturarse como dato del detalle de compra. | Implementado |
| RF-REC-007 | Nexus debe permitir al Personal de almacén o al Administrador del sistema registrar una entrada con proveedor y detalles válidos del mismo contexto, incrementando existencias y generando movimientos como una sola operación; el alta contextual se rige por sus criterios. | Implementado |
| RF-REC-008 | Nexus debe permitir al Personal de almacén o al Administrador del sistema cancelar un detalle activo revirtiendo su efecto de inventario y conservando su historia; un fallo no debe dejar una reversión parcial. | Implementado |
| RF-REC-009 | Nexus debe asignar folios anuales únicos con series independientes: `CMA-AAAA-consecutivo` para compras de materiales y `CCO-AAAA-consecutivo` para compras de consumibles. Debe conservar la continuidad y la historia conforme a sus criterios. | Implementado |
| RF-REC-010 | El reporte generado desde cada consulta de compras debe incluir únicamente el contexto correspondiente y distinguirlo en el nombre del archivo y la hoja; el contexto no puede alterarse mediante filtros enviados por el usuario. | Implementado |
| RF-REC-011 | Las compras de consumibles deben rechazar detalles o documentos del contexto de materiales, y viceversa, sin cambios parciales; las operaciones de compra se rigen por `RF-REC-001` a `RF-REC-008`. | Implementado |
| RF-ISS-001 | Nexus debe permitir a los usuarios autorizados de áreas operativas, al Personal de almacén o al Administrador del sistema consultar salidas de material o consumible, sus detalles y contexto sin modificar existencias; cada consulta se limita a su contexto. El filtro exacto por artículo o merma se aplica antes de paginar y al exportar la consulta. | Implementado |
| RF-ISS-002 | Vue debe permitir a Personal de almacén o al Administrador del sistema capturar y confirmar una cantidad positiva de surtido hasta el saldo pendiente; debe mostrar el acumulado y estado devuelto por la API, que descuenta sólo la cantidad entregada. Para consumibles agrupa por artículo y descuenta las ofertas activas de proveedores activos según su saldo. Cada entrega conserva el mayor costo vigente de esas ofertas. | Implementado |
| RF-ISS-003 | Nexus debe permitir al Personal de almacén o al Administrador del sistema devolver una cantidad positiva que no exceda el saldo entregado de un detalle de material o consumible, cuando la salida esté en Surtido parcial o Surtido, y conservar el vínculo con documento, detalle y movimiento inverso. En consumibles se restituye al proveedor del surtido y se conserva su costo aplicado. La porción sin proveedor verificable de una entrega histórica queda fuera de la devolución automática. | Implementado |
| RF-ISS-004 | Nexus debe permitir a los usuarios autorizados de áreas operativas, al Personal de almacén o al Administrador del sistema crear una salida de material o consumible con encabezado y detalles válidos del mismo contexto. En Materiales, el selector incluye las ofertas material-proveedor registradas aunque su stock sea cero; en Consumibles, ofrece una opción por artículo con la suma positiva de los saldos de ofertas y proveedores activos. Compras conserva su proveedor. Las solicitudes sin surtido al guardar quedan pendientes y conservan el stock. Con permiso de surtido, Almacén recibe la opción marcada y Sistemas desmarcada. Ambos pueden cambiarla. El alta y el descuento se confirman en una transacción que valida stock. | Implementado |
| RF-ISS-005 | Nexus debe permitir a los usuarios autorizados de áreas operativas, al Personal de almacén o al Administrador del sistema actualizar únicamente los campos admitidos del encabezado de una salida cuyo estado permita edición. Las cuentas operativas conservan el área original en toda edición. | Implementado |
| RF-ISS-006 | Nexus debe permitir a los usuarios autorizados de áreas operativas, al Personal de almacén o al Administrador del sistema agregar detalles o retirar partidas sin ninguna entrega desde la edición del documento. En Materiales, el selector para agregar detalles incluye las ofertas material-proveedor registradas aunque su stock sea cero. Conserva cantidades entregadas y recalcula el surtido a partir de las partidas vigentes. | Implementado |
| RF-ISS-007 | Las salidas de materiales y consumibles deben tener series anuales independientes y folios únicos: `SMA-AAAA-consecutivo` para materiales y `SCO-AAAA-consecutivo` para consumibles. Crear una salida de un contexto no debe consumir el contador del otro; un fallo al guardar tampoco debe consumir un consecutivo. | Implementado |
| RF-ISS-008 | Las salidas históricas con prefijos `SAL`, `SAL-MAT` o `SAL-CON` deben adoptar el prefijo de su clasificación registrada, conservando año, consecutivo, identidad, detalles e inventario. Las nuevas series deben continuar por encima del máximo emitido y del contador anterior; una colisión debe impedir la conversión completa sin cambios parciales. | Implementado |
| RF-ISS-009 | Administrador en Sistemas o Coordinador en Almacén debe poder consultar salidas elegibles en páginas de 100 con total, seleccionar hasta 100 y registrar por lote entregas históricas con corte, motivo, declaración y revisión original. La selección masiva agrega las salidas de la página visible hasta llenar el lote y conserva las selecciones al navegar. Vue muestra el recibo y la procedencia. El servidor completa las cantidades pendientes y usa el total convertido cuando falta la cantidad de proyecto. Conserva las cantidades de proyecto existentes, las existencias, las devoluciones y los costos sin verificar. Las salidas canceladas, las partidas con tiras de rollo y las revisiones desactualizadas bloquean el lote. Las salidas regularizadas admiten consulta y devolución con confirmación de entrada física actual. La edición queda bloqueada. | Implementado |
| RF-WST-001 | Nexus debe permitir a los usuarios autorizados de áreas operativas, al Personal de almacén o al Administrador del sistema consultar el inventario de mermas y sus existencias; corresponde a la misma consulta de `RF-CAT-004`, no a documentos de salida. | Implementado |
| RF-WST-002 | Nexus debe permitir a los usuarios autorizados de áreas operativas, al Personal de almacén o al Administrador del sistema crear una salida de merma con encabezado y detalles válidos. Las solicitudes sin surtido al guardar quedan pendientes y conservan el stock. Con permiso de surtido, Almacén recibe la opción marcada y Sistemas desmarcada. Ambos pueden cambiarla. El alta y el descuento se confirman en una transacción que valida stock. En el registro nuevo el selector de partidas muestra sólo existencias mayores que cero. | Implementado |
| RF-WST-003 | Vue debe permitir a Personal de almacén o al Administrador del sistema capturar y confirmar una cantidad positiva de surtido de merma hasta el saldo pendiente; debe mostrar el acumulado y estado devuelto por la API, que descuenta sólo la cantidad entregada. | Implementado |
| RF-WST-004 | Nexus debe permitir a los usuarios autorizados de áreas operativas, al Personal de almacén o al Administrador del sistema actualizar únicamente los campos admitidos del encabezado de una salida de merma cuyo estado permita edición. Las cuentas operativas conservan el área original en toda edición. | Implementado |
| RF-WST-005 | Nexus debe permitir a los usuarios autorizados de áreas operativas, al Personal de almacén o al Administrador del sistema agregar detalles de merma o retirar partidas sin ninguna entrega desde la edición del documento. Conserva cantidades entregadas y recalcula el surtido a partir de las partidas vigentes. | Implementado |
| RF-WST-006 | Nexus debe permitir al Personal de almacén o al Administrador del sistema devolver una cantidad positiva que no exceda el saldo entregado de un detalle de merma, cuando la salida esté en Surtido parcial o Surtido, y confirmar existencia y movimiento inverso como una sola operación. | Implementado |
| RF-WST-007 | Nexus debe permitir a los usuarios autorizados de áreas operativas, al Personal de almacén o al Administrador del sistema consultar salidas de merma, sus detalles y contexto sin modificar existencias. | Implementado |
| RF-ADJ-001 | Nexus debe permitir al Coordinador de Almacén y al Administrador de Sistemas establecer el saldo final no negativo de un material, consumible o merma mediante un ajuste con motivo y observaciones; se aplica inmediatamente, se deriva su tipo de la diferencia y el usuario queda registrado como creador y aprobador, sin una aprobación posterior. | Implementado |
| RF-ADJ-002 | Al aplicar un ajuste, Nexus debe actualizar atómicamente la existencia y cantidad convertida, y generar el movimiento con los valores anterior, nuevo y diferencia. En materiales y consumibles, calcula el saldo convertido a partir del stock resultante y sus medidas. El stock cero corresponde a conversión cero. | Implementado |

## Criterios de recepción y corrección

**Precisión monetaria.** El redondeo de costos e importes se aplica hacia abajo.
Compras conserva el costo capturado y calcula sus importes derivados con seis
decimales. La consulta muestra los importes a dos decimales y el costo capturado
con su precisión original. Salidas calcula los importes a dos decimales.
Excel conserva los importes de compra registrados y aplica el piso en sus
fórmulas monetarias. Las cantidades y las conversiones físicas tienen su propia
regla de precisión.

- **CA-RF-REC-007-1:** la entrada tiene al menos un detalle y todos pertenecen al
  contexto correspondiente. Un documento vacío, mixto o de otro contexto se rechaza
  sin modificar documento, existencia ni movimientos.
- **CA-RF-REC-007-2:** un artículo no catalogado puede darse de alta desde la compra;
  su identidad queda en el catálogo sin oferta ni existencia hasta confirmar la recepción conforme a `RF-CAT-006`
  o `RF-CAT-026`. No se contabiliza dos veces la cantidad recibida.
- **CA-RF-REC-002-1:** la cantidad corregida es positiva y no supera la cantidad
  recibida vigente; el costo es positivo y debe existir un cambio de cantidad o costo.
- **CA-RF-REC-002-2:** reducir la cantidad requiere existencia suficiente para revertir
  la diferencia. Una corrección sólo de costo conserva cantidades y no genera movimiento
  de inventario; recalcula los importes y conserva su historia.
- **CA-RF-REC-008-1:** cancelar un detalle revierte su cantidad vigente; si la existencia
  no lo permite, se rechaza sin cambios. La compra queda cancelada cuando no conserva
  detalles activos.
- **CA-RF-REC-009-1:** registrar una compra no debe consumir un consecutivo de otro
  contexto ni consumirlo si falla la operación.
- **CA-RF-REC-009-2:** normalizar folios históricos debe conservar año, consecutivo,
  identidad, detalles y efectos de inventario. Una colisión debe impedir cambios
  parciales.

## Criterios de salida y ajuste

- **Alta y entradas de merma:** registrar una merma con cantidad positiva genera una
  entrada `EME-AAAA-consecutivo` y un movimiento ENTRY; se incrementa una sola vez.
  Con cantidad cero sólo se crea la merma. Agregar stock utiliza la misma serie EME.
  Una corrección administrativa de saldo genera `AME-AAAA-consecutivo` y movimiento
  ADJUSTMENT, con motivo. Ambos usan el generador anual y un mínimo de seis dígitos.
- **Historia de merma:** se normalizan `ENT-MER` → `EME` y `AJU-MER` → `AME` sin
  reclasificar documentos, modificar saldos o reiniciar consecutivos. Una colisión
  revierte la normalización completa; los contadores históricos se conservan.

- **Acceso operativo:** Impresión, Taller 3D (Taller/Herrería), Router, PT/Tráfico, Instalaciones y Acabados
  pueden consultar inventario y crear/editar solicitudes de salida con rol autorizado.
  La edición conserva las restricciones por estado; solicitar o editar no descuenta
  existencias. Este acceso no concede surtido, devolución ni escritura de inventario.
  La política de acceso
  especifica roles, permisos independientes y coincidencia por asignación.

- **CA-RF-ISS-002-1:** Vue limita la captura al saldo pendiente y muestra la cantidad
  ya entregada. Al confirmar un surtido parcial conserva la captura restante; una
  cantidad mayor al saldo o a la existencia es rechazada sin anunciar el cambio.
- **CA-RF-ISS-002-2:** cada surtido de materiales, consumibles y mermas guarda el
  máximo unitario vigente al surtir. La consulta de movimientos con permiso de
  costos lo muestra en la unidad de conversión sin IVA.
- **CA-RF-ISS-002-3:** un material en ROLLO admite rollos completos o tiras a todo
  el ancho. Cada tira tiene una partida y altura propias. El surtido suma las
  alturas por rollo, descuenta una unidad y, si queda largo, genera una entrada
  EME en Mermas con el ancho original, el largo restante y el costo por m² y
  proveedor del rollo. El nombre del sobrante procede del material de origen; el
  folio EME lo vincula al corte sin capturar pesos ni un nombre independiente.
  Los sobrantes automáticos reutilizan el registro vinculado al mismo material de
  origen y proveedor cuando coinciden sus medidas.
  Movimientos, partidas y existencias se actualizan atómicamente.
  El corte requiere base y altura positivas y conversión en m².
  La tira se entrega completa. Un grupo que exceda el largo o las unidades
  disponibles se rechaza.
- **CA-RF-ISS-002-4:** Almacén captura directamente los kilos y metros de artículos
  registrados con esas presentaciones. Los demás perfiles habilitan su campo con
  la casilla respectiva. Todos los perfiles autorizados a solicitar rollos pueden
  elegir **Cortar tira**. Los permisos de surtido se aplican en el servidor.
- **CA-RF-ISS-003-1:** la nueva devolución no supera cantidad suministrada menos
  devoluciones anteriores. Se admite en una salida aprobada con surtido parcial
  o completo, sobre una partida vigente con saldo entregado. Devolver parte
  o todo el saldo conserva el cumplimiento del detalle y de la salida. El listado
  deriva la condición de devolución conforme a `RN-029`.
- **CA-RF-ISS-003-2:** al devolver, conserva el costo unitario de origen. Si hay
  costos distintos, o saldo con y sin costo verificado, Vue pide seleccionar
  el surtido y el servidor limita la devolución a su saldo. Los históricos sin
  costo comprobable se muestran como `Sin verificar` en Movimientos.
- **CA-RF-ISS-003-3:** una tira se devuelve completa, con las dimensiones y costo
  del corte registrado, como pieza independiente. Las salidas con tiras requieren
  surtido con movimiento y se excluyen de `RF-ISS-009`.
- **CA-RF-ISS-001-2:** con `inventory:costs-read`, la salida muestra costo por unidad
  de conversión, importes por partida y totales solicitado y entregado neto, sin IVA.
  El entregado resta las devoluciones y excluye partidas canceladas. Vue deriva los
  importes del costo guardado en la partida. La regularización conserva el solicitado
  cuando existe costo de origen y muestra el monto entregado como sin verificar.
  La API omite costos para las demás áreas.
- **CA-RF-WST-003-1:** se aplican las mismas condiciones de cantidad parcial y saldo
  a merma; la existencia y sus movimientos permanecen independientes.
- **CA-RF-WST-006-1:** se aplican las mismas reglas de saldo y condición de devolución,
  conservando el cumplimiento del detalle y el estado de la salida de merma.
- **CA-RF-ADJ-001-1:** la cantidad indicada es el saldo final, no un incremento. Puede
  ser cero; la diferencia con la existencia anterior puede ser positiva, negativa o cero.
  La casilla **Ajuste de inventario** en **Nueva compra** y **Nueva salida** abre el mismo
  ajuste manual. Si se cancela, se conserva la captura del documento.
  Al aplicarlo se registra un ajuste y su movimiento. La importación de ajustes por Excel
  conserva sus permisos de Sistemas. Verificación: `CP-INT-AUT-003`.

- **CA-RF-WST-002-1:** la salida de merma utiliza `SME-AAAA-consecutivo`, una
  serie propia que no consume los consecutivos de materiales ni consumibles.
  Sus folios anteriores se normalizan conservando año, consecutivo e identidad.
- **CA-RF-ISS-004-1:** al agregar otra vez el mismo material o consumible con el mismo
  proveedor a una captura de salida, el cliente debe sumar la cantidad y su conversión
  al detalle existente para cantidades directas y rollos completos. Otro proveedor
  crea otro detalle. Las tiras siempre conservan partidas separadas.
- **CA-RF-ISS-006-1:** al editar, sólo se agrupan partidas nuevas del mismo
  artículo y proveedor. Los detalles persistidos conservan su cantidad. Para
  corregir una partida sin entrega, se retira y captura nuevamente.
- **CA-RF-ISS-006-2:** agregar partidas pendientes a una salida surtida la deja
  parcialmente surtida. Retirar el último pendiente sin entrega la deja surtida
  cuando todos los detalles restantes están completos. La edición conserva el
  folio y el stock y requiere al menos una partida vigente.
- **CA-RF-WST-002-2:** las cantidades de la misma merma se agrupan en una partida
  ordinaria. Las tiras de un rollo se registran en partidas independientes, con
  el ancho de la merma y su largo en metros lineales.
- **CA-RF-WST-003-2:** al surtir, Nexus suma las tiras por merma y rollo de origen,
  exige entregar cada tira completa y descuenta una unidad por grupo. Rechaza el
  corte si supera el largo o stock. Cuando queda largo, genera una entrada EME
  con las medidas del sobrante, el proveedor y el costo por m² del origen.
  La devolución completa de una tira ingresa una pieza con sus propias medidas.
  Los sobrantes y tiras devueltas quedan sin peso registrado. Las tiras requieren
  surtido físico y quedan fuera de la regularización histórica.

Cada detalle de compra permite indicar si el costo capturado es el total sin IVA. En ese modo, el subtotal es ese costo, el costo unitario es costo ÷ cantidad comprada y el IVA se calcula sobre el subtotal. Sin marcar se conserva cantidad × costo. La selección persiste por detalle y se conserva en correcciones, consulta y Excel, para cualquier presentación.

Para KILOGRAMOS y METRO LINEAL, las medidas son `1 × 1`: compras y surtidos suman o descuentan la cantidad capturada, incluidas fracciones desde `0.01`. Solicitar una salida no descuenta stock; cada entrega descuenta sólo lo surtido. En nuevas partidas de KILOGRAMOS y METRO LINEAL con medidas `1 × 1`, **Usar el costo por presentación como costo total** se activa automáticamente; el servidor resuelve presentación y medidas persistidas y aplica la regla aunque el cliente envíe `false`. En otras presentaciones la opción es manual. Las correcciones conservan el modo registrado en la partida original.

- **CA-RF-REC-007-3:** Compras consulta identidades únicas de todo el catálogo del tipo correspondiente, con búsqueda y paginación, sin exigir vínculo previo al proveedor. Confirmar alta o nuevas partidas crea las ofertas faltantes con mínimo cero y suma la existencia en la misma transacción. Rechaza ofertas inactivas. Para cada oferta, compara el costo máximo guardado con el mayor costo unitario sin IVA de sus partidas nuevas y guarda el mayor junto con la recepción. Cancelar la captura no vincula artículos.
- **CA-RF-REC-007-4:** la entrada en Movimientos conserva el costo unitario sin IVA
  de cada partida recibida con hasta seis decimales, incluso cuando varias partidas
  de la misma oferta tienen precios diferentes.

# 12. Salidas

<!-- module:any reference -->

Abra **Salidas** y elija **Materiales**, **Consumibles** o **Mermas**. Use búsqueda
y filtros de artículo, fecha, área o cumplimiento. El listado se limita a las áreas
autorizadas para su cuenta.

<!-- module:end -->

En cuentas operativas, la tabla omite **Área**. Si sólo tiene una asignada, queda
seleccionada al limpiar filtros.

<!-- module:any reference salidas-materiales -->

![Listado de salidas con búsqueda y cumplimiento.](images/22-issues-list.png)

<!-- module:end -->

<!-- manual:any goods:issues-manage waste:issues-manage -->

## Registrar una solicitud

1. Pulse **Nueva salida**, seleccione cliente y asesor, y elija el área antes del
   solicitante. Para una solicitud interna, elija a la persona en **Solicitante**.
   Si su cuenta tiene una sola área autorizada, aparecerá seleccionada y bloqueada.
   El selector muestra clientes activos. El asesor vinculado aparece primero como
   **Recomendado** cuando está activo y cumple los filtros de la salida. Al editar,
   puede conservar el cliente original aunque esté inactivo.
2. Capture proyecto, fecha y observaciones. Para **GPG INTERNO**, al elegir en
   **Asesor** a un coordinador con una sola área activa y autorizada, Nexus
   selecciona esa área y su número de proyecto. Si coordina varias áreas,
   elija la que corresponda. Un área bloqueada por permisos se conserva.
3. En el último renglón de detalles, seleccione el artículo en su columna, capture **Cantidad** bajo **Salida** y pulse **Agregar**.
4. Revise las partidas, pulse **Guardar** y compruebe el folio y su estado.

El selector consulta el **Stock** al abrirse y lo actualiza mientras está abierto.
En Materiales, cada opción muestra el proveedor y su saldo. En Consumibles, cada
artículo aparece una vez con el total de sus ofertas y proveedores activos.

La fila de captura se valida al pulsar **Agregar**. **Guardar** y
**Actualizar** toman las partidas que ya están en la tabla. Al agregar una partida,
el foco vuelve al campo usado para elegir el artículo. Si el formulario tiene un
error, el modal se desplaza al primero. Las partidas surtidas y parcialmente
surtidas se distinguen en la tabla y en las fichas móviles.

En **SKU / Código**, use el `NX-INV` para Materiales y el `NX-ART` para Consumibles.
El mismo campo busca por nombre. Los códigos internos de distintas ofertas de
un consumible seleccionan el mismo artículo. Capture la cantidad y pulse **Agregar**.

### Salidas a proveedores externos

En Materiales, Consumibles y Mermas, Almacén y Sistemas pueden elegir **Proveedor
externo** en **Tipo de solicitante** cuando el proveedor pide la salida. Seleccione
primero el área y después el tipo: el selector muestra proveedores activos asociados
a esa área. Actualmente, hay proveedores para Router e Instalaciones; en otras áreas
la lista puede estar vacía. Si cambia el tipo o el área, vuelva a seleccionar el
solicitante. El formulario admite sólo un solicitante.

Con permiso y el encabezado editable, **Registrar proveedor externo** permite darlo
de alta desde el selector y lo vincula al área de la salida. A diferencia de los
otros registros desde selectores, esta acción puede aparecer sin escribir primero
un nombre. El nuevo proveedor queda seleccionado al volver al formulario.

Abra **Directorio comercial → Proveedores externos** para buscar, editar, reasignar el área
o desactivar proveedores. Asigne un área a los registros **Sin área asignada**
antes de usarlos en una salida.

<!-- manual:any issues:external-providers-manage -->

![Proveedor externo seleccionado como solicitante de la salida.](images/23c-issue-external-provider.png)

<!-- manual:end -->

<!-- module:any reference salidas-materiales -->

![Solicitud preparada con encabezado y partidas.](images/23-issue-create.png)

<!-- module:end -->

El nombre, las medidas, la presentación y la unidad corresponden al catálogo del artículo. En Materiales, el proveedor distingue las ofertas del mismo artículo. En Consumibles, repetir el artículo suma la cantidad en una sola partida. Cada tira tiene su propia partida. En móvil se conserva esta identificación en las fichas.
Materiales y consumibles requieren al menos una unidad; merma admite cantidades positivas menores.
Al surtir, revise **Cantidad surtida** y **Pendiente de surtir** antes de capturar la nueva entrega. Al devolver, revise **Cantidad devuelta** y **Saldo entregado**.
Las solicitudes pendientes conservan las existencias.

### Solicitar kilos, metros o tiras de un rollo

Seleccione un artículo del inventario. En **KILOGRAMOS** y **METRO LINEAL**, Almacén
captura directamente la cantidad en la unidad del artículo. Las demás áreas
activan **Solicitar en kg** o **Solicitar en metros lineales** antes de capturar.

Para un material con presentación **ROLLO**, todas las áreas pueden activar **Cortar tira**.
La base se toma del rollo y se captura la altura en metros lineales. Pulse **Agregar**
por cada tira, incluso si varias tienen la misma altura. Con la opción desactivada,
capture la cantidad entera de rollos completos.

<!-- manual:any goods:issues-manage -->
<!-- module:any reference salidas-materiales -->

![Captura de la altura de una tira con la base del rollo seleccionada.](images/23d-issue-roll-strip.png)

<!-- module:end -->
<!-- manual:end -->

Al surtir, asigne el mismo origen a las tiras que saldrán de un rollo del mismo
artículo y proveedor. El sistema descuenta ese rollo. Si queda largo, genera una
entrada **EME** en **Mermas** con el mismo ancho y el largo restante. Cada tira
permanece como partida de la salida.

Al devolver una tira, se recibe su longitud completa como una pieza de sus
propias medidas vinculada al corte de origen.

<!-- manual:any goods:issue-details-manage waste:issues-supply -->

**Surtir al guardar** aparece marcada en Almacén y desmarcada en Sistemas con
permiso de surtido. Desmárquela para dejar la salida pendiente. Al marcarla, el
alta y el descuento de existencias se confirman juntos. Si falta stock, el sistema
revierte toda la operación.
Antes de guardar, capture **Cantidad de proyecto** por partida en su unidad de
conversión. Si deja el campo vacío, se usa la cantidad convertida redondeada a dos
decimales.
<!-- manual:end -->

Seleccione un cliente y artículos con una oferta de proveedor de compras ya registrada.
Si falta, solicite el alta al responsable de Almacén. Para registrar proveedores
externos, use la opción **Proveedor externo** descrita arriba.

<!-- manual:all clients:create clients:read -->

### Registrar un cliente sin salir de la solicitud

1. Abra **Cliente** y **escriba el nombre completo del cliente nuevo en el selector**.
   Por ejemplo, escriba **Cliente nuevo**; el cliente todavía no tiene que estar registrado.
2. Espere a que termine la búsqueda. Si ya existe, seleccione el registro encontrado.
3. Si falta, pulse **Registrar cliente «Cliente nuevo»** al final de la lista o
   presione **Enter** en el selector. El botón aparece después de escribir el
   nombre, no al abrir el selector vacío.

![El selector de salida ofrece registrar el nombre escrito cuando no hay coincidencia.](images/23a-issue-client-create-option.png)

4. Revise el **Nombre** precargado, mantenga **Activo** marcado y pulse **Guardar**.

![Formulario para registrar el cliente desde la captura de salida.](images/23b-issue-client-create-form.png)

5. Compruebe que regresa a la salida con el cliente seleccionado y continúe su captura.

Si no ve la acción, compruebe que el campo tenga texto, esté habilitado y la búsqueda
haya terminado sin error. La coincidencia del nombre ignora acentos, mayúsculas y
espacios repetidos. Consulte [Clientes](09-clients.md) si el registro está inactivo.
El cliente que registre permanece en el catálogo aunque cierre la salida sin guardarla.
<!-- manual:end -->

## Editar

Abra **Consultar salida** y pulse **Editar**. Actualice los campos permitidos del
encabezado y pulse **Actualizar** para guardar. Puede agregar partidas o retirar
las que aún no tienen ninguna entrega. Para corregir una cantidad pendiente,
retire la partida y agréguela con la cantidad correcta. Las partidas con entregas
muestran la cantidad surtida, el pendiente y la cantidad de proyecto registrada.

Si retira todas las partidas pendientes y las restantes están completas, el folio
queda **Surtido**. Al agregar una partida a un folio surtido, queda **Surtido
parcial**. Cada salida conserva al menos una partida. En mermas, cada artículo
puede aparecer una sola vez por salida. Estos cambios conservan el inventario.

Al editar desde un área operativa, el campo **Área** muestra el área original
de la salida y queda bloqueado. Almacén y Sistemas pueden cambiarla según sus
permisos. Para **GPG
INTERNO**, el sistema propone el proyecto del área; conserve ese valor, ya que
la validación exige que corresponda al área elegida. Cliente, área
y permisos delimitan los selectores de asesor y solicitante; revise esas selecciones
si cambia un dato del encabezado.

![Edición de una solicitud de salida activa.](images/23e-issue-edit.png)
<!-- manual:end -->

## Consultar y distinguir estados

**Consultar salida** es la acción de cada fila del listado. Muestra estado,
cantidades surtidas y devueltas, pendiente
de surtir y saldo entregado de cada partida. **Regresar** cierra sin cambios.
Una partida completamente surtida se distingue con fondo verde en la tabla y en
su ficha móvil; una partida parcialmente surtida conserva su indicador propio.
Si hay un proveedor externo, el listado lo muestra en **Solicitud** y Excel en
**Solicitante**; **Área** identifica a la responsable.

<!-- module:any salidas-mermas -->

En Mermas, identifique cada partida por nombre y proveedor. Medidas, presentación,
cantidad solicitada y conversión aparecen con el artículo. **Surtido registrado**,
**Captura de surtido** y **Devolución** muestran las cantidades correspondientes
cuando aplican.
<!-- module:end -->

En **Materiales**, al registrar o editar, el selector incluye las ofertas
material-proveedor registradas aunque su stock sea 0; las inactivas permanecen
deshabilitadas y un artículo sin oferta asociada no se puede agregar. La solicitud
puede guardarse pendiente sin stock. Si se selecciona **Surtir al guardar**, Nexus
valida las existencias y revierte la operación si no alcanzan. En **Consumibles**,
el surtido empieza por la oferta con mayor saldo y continúa con las demás según
la cantidad pendiente. En **Consumibles** y **Mermas** se ofrecen existencias
mayores que cero.

<!-- manual:any inventory:costs-read -->

En Sistemas y Almacén, **Costo máximo unitario** aparece después de **Conversión**.
**Importes** agrupa **Monto solicitado** y **Monto entregado neto**, ambos
redondeados hacia abajo a centavos. El monto entregado
descuenta las devoluciones. **Totales de salida** suma los importes de las partidas
activas. En Consumibles se estima el monto solicitado al guardar la partida. El
monto entregado usa el mayor costo unitario de las ofertas activas en cada
surtido. Las devoluciones usan el costo y proveedor de origen.
Las mermas antiguas pueden carecer de ese dato. El guion indica que el importe
no está disponible.
<!-- manual:end -->

| Cumplimiento    | Qué significa                                                     |
| --------------- | ----------------------------------------------------------------- |
| Pendiente       | No hay entregas.                                                  |
| Surtido parcial | Se entregó una parte de un renglón o quedan renglones pendientes. |
| Surtido         | Se completó la entrega.                                           |
| Cancelado       | Estado conservado de un registro histórico. Sólo admite consulta. |

El estado se calcula al operar; abrir o cerrar una pantalla no lo cambia.
La columna de estado también muestra **Sin devolución**, **Devolución parcial**
o **Devolución total** según lo surtido y devuelto en cada partida.
Las partidas canceladas se conservan sin botones de acción.

<!-- manual:any goods:issue-details-manage waste:issues-supply -->

## Surtir

En esta operación el encabezado y la solicitud original son de consulta. Se habilitan
la selección de partidas, **Cantidad a surtir** y **Cantidad de proyecto**.

1. Abra **Consultar salida**, pulse **Surtir salida** y marque las partidas que entregará.
2. Capture **Cantidad a surtir** sin superar el saldo pendiente. Para tiras, el largo de cada partida se entrega completo. Asigne su origen en **Rollos de origen** y revise el sobrante.
3. Capture **Cantidad de proyecto**, que expresa el total del detalle para el proyecto.
4. Pulse **Surtir** y compruebe cantidades, cumplimiento y existencia descontada.

<!-- module:any reference salidas-materiales -->

![Preparación de una entrega de inventario.](images/24-issue-supply.png)

<!-- module:end -->

El artículo debe tener costo máximo mayor que cero. Si falta, configúrelo en **Almacén**.
La cantidad de proyecto se expresa en la unidad de conversión y sirve para comparar
lo previsto con la cantidad convertida. En la entrega directa, el descuento usa
**Cantidad a surtir**. En **KILOGRAMOS** y **METRO LINEAL**, entregar `0.25` descuenta
`0.25` tanto del stock como de su cantidad convertida, porque sus medidas son
`1 × 1`. La solicitud pendiente conserva las existencias hasta el surtido.

**Diferencia** compara la conversión y la cantidad de proyecto a dos decimales.
Si los valores mostrados son iguales, queda en cero. Un valor negativo indica
que el proyecto supera la conversión. Excel usa el mismo cálculo.

## Devolver una entrega

Almacén y Sistemas pueden devolver partidas desde la consulta de la salida.

1. Abra **Consultar salida** en una salida **Surtida** o con **Surtido parcial**.
   Pulse **Devolver detalle de salida** en una partida con saldo para devolver.
2. Revise el folio, el artículo y el saldo disponible. Capture la cantidad recibida y las observaciones.
3. Pulse **Devolver**. El material se reintegra al inventario y la devolución queda vinculada a la partida original.

Si hay surtidos con saldo por devolver y costos distintos, Nexus solicita el
**Surtido de origen**. Pulse **Volver al formulario**, seleccione el surtido por
fecha y referencia corta, y confirme una cantidad dentro del saldo disponible.
Si la devolución abarca varios costos, registre una devolución por origen.

En consumibles, Nexus devuelve el stock a los proveedores del surtido. Las
cantidades regularizadas sin un proveedor de origen verificable quedan fuera
de la devolución automática.

<!-- module:any reference salidas-materiales -->

![Devolución de un detalle surtido.](images/25-issue-return.png)

<!-- module:end -->

La devolución conserva la cantidad solicitada, el surtido acumulado y el
cumplimiento. Se registra la cantidad devuelta y se actualiza el saldo entregado.
Al confirmar, se cierra la devolución y vuelve a mostrarse la salida actualizada.
Puede devolver otro renglón con saldo disponible.
<!-- manual:end -->

Materiales, Consumibles y Mermas comparten los estados de la tabla anterior.
Los ejemplos visuales siguientes se incluyen cuando existen documentos disponibles.

<!-- manual:any goods:issues-page-view -->
<!-- module:any reference salidas-materiales -->

![Materiales con surtido parcial y saldo pendiente.](images/24a-issue-partial.png)

<!-- module:end -->

<!-- module:any reference salidas-consumibles -->

![Consumibles con surtido parcial y saldo pendiente.](images/24b-issue-partial.png)

<!-- module:end -->

<!-- module:any reference salidas-materiales -->

![Materiales con devolución registrada y saldo entregado.](images/25a-issue-partial-return.png)

<!-- module:end -->

<!-- module:any reference salidas-consumibles -->

![Consumibles con devolución registrada y saldo entregado.](images/25b-issue-partial-return.png)

<!-- module:end -->

<!-- module:any reference salidas-materiales -->

![Ejemplo histórico de una salida de materiales cancelada.](images/25d-issue-canceled.png)

<!-- module:end -->

<!-- module:any reference salidas-consumibles -->

![Ejemplo histórico de una salida de consumibles cancelada.](images/25e-issue-canceled.png)

<!-- module:end -->
<!-- manual:end -->

<!-- manual:any waste:issues-page-view -->
<!-- module:any reference salidas-mermas -->

![Merma con surtido parcial y saldo pendiente.](images/24c-issue-partial.png)

<!-- module:end -->

<!-- module:any reference salidas-mermas -->

![Merma con devolución registrada y saldo entregado.](images/25c-issue-partial-return.png)

<!-- module:end -->

<!-- module:any reference salidas-mermas -->

![Ejemplo histórico de una salida de merma cancelada.](images/25f-issue-canceled.png)

<!-- module:end -->
<!-- manual:end -->

<!-- manual:any issues:reconcile -->

## Registrar entregas históricas ya realizadas

1. Pulse **Registrar entregas históricas** en Salidas de Materiales, Consumibles o Mermas.
   La fecha y hora de apertura del diálogo fijan el corte. La tabla muestra el rango y el total
   con 100 registros por página.
2. Seleccione sólo salidas entregadas por completo. Si ya verificó la página visible, marque
   la casilla del encabezado para agregarlas en el orden de la tabla hasta completar
   el lote. En móvil, la casilla aparece encima de las fichas. Al desmarcarla sólo se
   quitan las salidas de esa página. Para más de 100, confirme varios lotes por módulo.
3. Encima de la tabla, escriba el **Motivo de la regularización**. Si tiene un comprobante,
   incluya su referencia.
   Confirme la entrega física completa antes del corte y pulse
   **Registrar entregas seleccionadas**. Conserve el recibo de cada lote y vuelva a abrir el
   diálogo para cargar las salidas restantes.
4. Si Almacén sigue desactualizado, aplique el conteo físico como saldo final con una cuenta
   autorizada para ajustar existencias. En Excel, use **Ajustar existencias** y capture el
   **Stock contado**. Incluya los movimientos reales ocurridos entre el conteo y el ajuste.

<!-- manual:any goods:issues-page-view -->
<!-- module:any reference salidas-materiales -->

![Registro de entregas históricas: salidas pendientes, selección, contador y declaración.](images/25g-issue-historical.png)

<!-- module:end -->
<!-- manual:end -->

<!-- manual:any goods:issues-page-view -->
<!-- module:any reference salidas-consumibles -->

![Registro de entregas históricas de consumibles.](images/25h-issue-historical-consumables.png)

<!-- module:end -->
<!-- manual:end -->

<!-- manual:any waste:issues-page-view -->
<!-- module:any reference salidas-mermas -->

![Registro de entregas históricas de mermas.](images/25i-issue-historical-wastes.png)

<!-- module:end -->
<!-- manual:end -->

Completa lo que faltaba registrar. La **Cantidad de proyecto** de cada partida
regularizada se llena con su conversión total y la **Diferencia** queda en cero.
Conserva las devoluciones y las existencias. Consulta y Excel identifican la procedencia histórica.
La salida regularizada queda disponible para consulta. Con permiso de costos, la
consulta muestra el **Monto solicitado** a partir del costo guardado. El **Monto
entregado neto** queda **Sin verificar**, igual que el solicitado si falta el costo de
origen.
Si cambia un documento, vuelva a abrir el diálogo y revise los folios. Si la confirmación queda
pendiente, pulse **Revisar y reintentar registro** para retomar el mismo lote.

Una devolución posterior exige confirmar que el material está entrando físicamente
al almacén ahora. No registrar como devolución material que ya se incluyó en el conteo.
<!-- manual:end -->

<!-- manual:any warehouse:reports-read -->

## Exportar

Pulse **Exportar Excel**, elija alcance y confirme **Descargar Excel**.
Consulte [Reportes](14-reports.md).
<!-- manual:end -->

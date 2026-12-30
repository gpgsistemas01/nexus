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

<!-- manual:any inventory:adjust-stock-manual -->

## Corregir una diferencia de inventario

En **Nueva salida**, marque **Ajuste de inventario** y seleccione la existencia.
Capture el saldo contado en **Nuevo stock**, seleccione el motivo y pulse
**Aplicar ajuste**. Consulte el ajuste en [Movimientos](13-movements.md).

<!-- manual:end -->

<!-- manual:any goods:issues-manage waste:issues-manage -->

## Registrar una solicitud

Use **Salidas** para solicitar y registrar entregas.

1. Abra **Salidas**, elija **Materiales**, **Consumibles** o **Mermas** y pulse
   **Nueva salida**. El título del formulario indica el tipo seleccionado.
2. Elija cliente, asesor y área. Para una solicitud interna, elija a la persona en
   **Solicitante**.
3. Capture proyecto, fecha y observaciones. En **GPG INTERNO**, revise el área y el
   proyecto propuestos al elegir al coordinador.
4. Seleccione el artículo, capture **Cantidad** en **Salida** y pulse **Agregar**
   por cada partida.
5. Revise la tabla, pulse **Guardar** y compruebe el folio y el estado de surtido.
   Una solicitud pendiente conserva las existencias.

Si se cierra el formulario, vuelva a abrir la misma salida o el mismo tipo de
**Nueva salida** y elija **Continuar borrador** o **Descartar borrador**. Use la
misma cuenta y navegador. Al agregar una tira, el foco vuelve a su altura para
capturar la siguiente. Si aparece **Guardado pendiente**, seleccione
**Recuperar guardado** en el listado.

Si tiene una sola área autorizada, Nexus la deja seleccionada. Un asesor vinculado
y activo aparece como **Recomendado** si cumple los filtros de la salida. El
selector muestra el stock por proveedor en Materiales y el total en Consumibles.

<!-- manual:all material-catalogs:manage -->
<!-- module:any reference salidas-materiales salidas-consumibles -->

En **SKU / Código**, busque por nombre o escanee `NX-INV` para Materiales y
`NX-ART` para Consumibles.

<!-- module:end -->
<!-- manual:end -->

<!-- manual:any issues:external-providers-manage -->

### Salidas a proveedores externos

1. Elija **Área** y luego **Proveedor externo** en **Tipo de solicitante**.
2. Seleccione al proveedor del área. Si falta, pulse **Registrar proveedor externo**. Nexus lo vincula al área y lo deja seleccionado.

El proveedor ocupa el lugar del solicitante. Si cambia el área, vuelva a elegirlo.
Consulte [Proveedores externos](10-suppliers.md#gestionar-proveedores-externos)
para gestionar el catálogo.

![Proveedor externo seleccionado como solicitante de la salida.](images/23c-issue-external-provider.png)

<!-- manual:end -->

<!-- module:any reference salidas-materiales -->

![Solicitud preparada con encabezado y partidas.](images/23-issue-create.png)

<!-- module:end -->

Una solicitud pendiente conserva el stock. Las cantidades se validan al pulsar
**Agregar**. En Consumibles, repetir el artículo suma la cantidad a la partida.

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

<!-- module:any salidas-mermas -->

En **Salidas → Mermas**, **Cortar tira** está disponible para rollos vinculados a su
artículo de origen y con medidas en m². En Materiales y Mermas, el detalle muestra
la longitud de cada tira en **m lineales** y su conversión en **m²**.

<!-- module:end -->

Al surtir, asigne el mismo **Rollo de origen** a las tiras del mismo rollo. Nexus
descuenta el rollo y registra el sobrante en **Mermas**, con el ancho original.

Al devolver una tira, se recibe su longitud completa como una pieza de sus
propias medidas vinculada al corte de origen.

<!-- manual:any goods:issue-details-manage waste:issues-supply -->

Marque **Surtir al guardar** para entregar y descontar el stock en la misma acción.
En Almacén viene marcada. Capture **Cantidad de proyecto** por partida. Si la deja
vacía, se usa la cantidad convertida. Si falta stock, Nexus rechaza la salida.
<!-- manual:end -->

Si un artículo falta en el selector, solicite a Almacén que revise su disponibilidad.

<!-- manual:all clients:create clients:read -->

### Registrar un cliente sin salir de la solicitud

1. Escriba el nombre completo en **Cliente**. Por ejemplo, **Cliente nuevo**.
2. Si falta, pulse **Registrar cliente «Cliente nuevo»**.

![El selector de salida ofrece registrar el nombre escrito cuando no hay coincidencia.](images/23a-issue-client-create-option.png)

3. Revise **Nombre** y **Activo**, y pulse **Guardar**. El cliente queda seleccionado.

![Formulario para registrar el cliente desde la captura de salida.](images/23b-issue-client-create-form.png)

Si el cliente está inactivo, consulte [Clientes](09-clients.md).
El alta del cliente se conserva aunque abandone la solicitud.
<!-- manual:end -->

## Editar

1. Abra **Consultar salida** y pulse **Editar**.
2. Actualice los campos habilitados. Puede agregar partidas o retirar las que aún no tienen entregas. Conserve al menos una partida.
3. Pulse **Actualizar** y revise el estado. Agregar a una salida surtida la deja **Surtido parcial**. Si retira las últimas partidas pendientes y el resto está completo, queda **Surtido**.

Si necesita corregir una cantidad pendiente, retire esa partida y agréguela de
nuevo. Puede conservar el cliente original aunque esté inactivo. En **GPG INTERNO**,
use el proyecto del área elegida.

![Edición de una solicitud de salida activa.](images/23e-issue-edit.png)
<!-- manual:end -->

## Consultar y distinguir estados

Abra **Consultar salida** para revisar entregas, pendientes y devoluciones.
El fondo verde identifica una partida completa. Pulse **Regresar** para cerrar.

<!-- module:any salidas-mermas -->

En Mermas, identifique cada partida por nombre y proveedor. Medidas, presentación,
cantidad solicitada y conversión aparecen con el artículo. **Surtido registrado**,
**Captura de surtido** y **Devolución** muestran las cantidades correspondientes
cuando aplican.
<!-- module:end -->

Puede solicitar un **Material** con saldo cero y dejarlo pendiente. Los selectores
de **Consumibles** y **Mermas** muestran existencias con saldo disponible.

<!-- manual:any inventory:costs-read -->

**Importes** distingue el **Monto solicitado** del **Monto entregado neto**,
que descuenta las devoluciones. Nexus redondea los importes hacia abajo.
El surtido de consumibles usa el costo unitario más alto de las ofertas activas.
El guion indica que falta el dato para calcular el importe.
<!-- manual:end -->

| Cumplimiento    | Qué significa                                                     |
| --------------- | ----------------------------------------------------------------- |
| Pendiente       | No hay entregas.                                                  |
| Surtido parcial | Se entregó una parte de un renglón o quedan renglones pendientes. |
| Surtido         | Se completó la entrega.                                           |
| Cancelado       | Estado conservado de un registro histórico. Sólo admite consulta. |

La columna también muestra **Sin devolución**, **Devolución parcial** o **Devolución total**.

<!-- manual:any goods:issue-details-manage waste:issues-supply -->

## Surtir

En esta operación el encabezado y la solicitud original son de consulta. Se habilitan
la selección de partidas, **Cantidad a surtir** y **Cantidad de proyecto**.

1. Abra **Consultar salida**, pulse **Surtir salida** y marque las partidas que entregará.
2. Capture **Cantidad a surtir** hasta el saldo pendiente. Para tiras, entregue el largo completo y asigne **Rollos de origen**.
3. Capture **Cantidad de proyecto** en la unidad de conversión.
4. Pulse **Surtir** y compruebe cantidades, cumplimiento y existencia descontada.

<!-- module:any reference salidas-materiales -->

![Preparación de una entrega de inventario.](images/24-issue-supply.png)

<!-- module:end -->

El surtido requiere un costo máximo mayor que cero. Nexus descuenta el stock de
consumibles empezando por la oferta con mayor saldo. **Diferencia** compara la
cantidad convertida con la de proyecto a dos decimales. Un resultado negativo
indica que el proyecto supera la conversión.

## Devolver una entrega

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

Al confirmar, revise la cantidad devuelta y el saldo entregado en la consulta.
<!-- manual:end -->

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

Use este recorrido para cerrar solicitudes vigentes que ya se entregaron por
completo. Para una entrega que va a realizar ahora, abra **Surtir salida**.

1. Abra el listado de **Salidas** y pulse **Registrar entregas históricas**.
   La apertura del diálogo fija la fecha y hora de corte.
2. Seleccione hasta 100 salidas pendientes o parciales, entregadas por completo
   antes del corte. Para salidas con tiras de rollo, solicite revisión de su folio.
3. Escriba el **Motivo de la regularización** y confirme que ya hizo la entrega
   física. Pulse **Registrar entregas seleccionadas**.
4. Compruebe el estado y guarde el recibo. Para registrar más salidas, abra un lote nuevo.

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

La regularización conserva el stock, llena **Cantidad de proyecto** con la
conversión total y deja el **Monto entregado neto** como **Sin verificar**.
Si el lote queda pendiente, pulse **Revisar y reintentar registro**.

Si el saldo aún difiere del conteo físico, entregue a Sistemas el saldo final
y los movimientos posteriores al conteo. Registre una devolución cuando el
material vuelva físicamente al almacén.
<!-- manual:end -->

<!-- manual:any warehouse:reports-read -->

## Exportar

Pulse **Exportar Excel**, elija alcance y confirme **Descargar Excel**.
Consulte [Reportes](14-reports.md).
<!-- manual:end -->

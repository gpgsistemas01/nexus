# 11. Compras

<!-- module:any reference -->

Abra **Compras** y elija **Materiales** o **Consumibles**. Busque por folio,
factura, proveedor, persona, artículo o fecha y pulse **Buscar**.

<!-- module:end -->

<!-- module:any reference compras-materiales -->

![Listado de compras con filtros y acciones.](images/18-purchases-list.png)

<!-- module:end -->

<!-- manual:any goods:receipts-manage -->
## Registrar una compra

1. Pulse **Nueva compra**. Seleccione primero un proveedor activo para habilitar los detalles y después la persona que recibe.
2. Elija **Factura** o **Remisión**, capture el número cuando corresponda y revise la fecha.
3. En el último renglón, seleccione un **Material** o **Consumible** para habilitar la captura. Ingrese **Cantidad** y **Costo por presentación**, y pulse **Agregar**.
4. El foco vuelve al campo que usó para elegir el artículo. Repita para las demás partidas y revise cantidades e importes estimados.
5. Pulse **Guardar** y compruebe el folio y la existencia recibida.

<!-- manual:all material-catalogs:manage -->
En **SKU / Código**, escanee el SKU interno `NX-ART` del libro o escriba su inicio
para elegir una sugerencia. También puede seleccionar por nombre y Nexus mostrará el SKU.
La primera compra crea la oferta del proveedor al guardar. Si usa un código de
proveedor y Nexus no lo reconoce, verá un aviso. Almacén y Sistemas pueden pulsar
**Vincular código** para asociar una etiqueta verificada al proveedor elegido.
Puede vincular varias etiquetas al mismo artículo. Revise cantidad y costo antes de agregar.
<!-- manual:end -->

El nombre, las medidas, la presentación y la unidad de los artículos se muestran desde el catálogo de Materiales. Los importes conservan los valores de la compra.

La tabla muestra **Costo por presentación** y el alcance del importe capturado.
**Conversión** reúne la cantidad convertida y su unidad. **Importes** muestra los montos sin IVA y con IVA.

Todos los detalles pertenecen al **Proveedor** del encabezado; no se repite en el nombre de cada artículo. En móvil la captura se apila y conserva los mismos valores.

<!-- module:any reference compras-materiales -->

![Compra preparada con encabezado, partidas e importes.](images/19-purchase-create.png)

<!-- module:end -->

En **SKU / Código**, escriba un nombre o un prefijo para elegir una coincidencia,
o escanee el código completo. Capture el costo por presentación. Nexus conserva el valor capturado y redondea
hacia abajo los costos e importes calculados.
Al recibir materiales o consumibles, Nexus compara el **Costo máximo unitario**
de cada oferta con el mayor costo unitario sin IVA entre sus partidas nuevas.
Si el costo nuevo es mayor o la oferta no tiene costo, guarda el nuevo valor junto
con la recepción. El máximo se mantiene por artículo y proveedor. Para corregirlo
manualmente, use **Editar existencia** en Almacén.

<!-- manual:all suppliers:manage suppliers:read -->
### Registrar un proveedor durante la compra

En **Proveedor**, escriba el **nombre comercial completo** del proveedor nuevo y
espere a que termine la búsqueda. Si ya existe, selecciónelo. Si falta, pulse
**Registrar proveedor «texto escrito»** al final de la lista. Con el campo vacío
no aparece el botón. También puede presionar **Enter** después de la búsqueda.
Complete **Razón social**, revise **Nombre comercial** y
**Activo**, guarde y compruebe que el proveedor queda seleccionado en la compra.
<!-- manual:end -->

<!-- manual:all materials:read materials:write presentations:read unit:measures-read -->
### Registrar un artículo durante la compra

Seleccione primero el proveedor de la compra. El selector de artículos consulta el catálogo completo de Materiales o Consumibles, incluidos los que aún no están vinculados con ese proveedor. Busque y agregue sólo los artículos comprados; al guardar, Nexus crea los vínculos faltantes y recibe sus cantidades.

<!-- module:any reference compras-materiales -->

En **Material**, **escriba el nombre completo** del artículo que falta, espere la
búsqueda y revise las opciones. Si necesita el alta, pulse
**Registrar material «texto escrito»** al final de la lista o presione **Enter**.
Con el selector vacío
no aparece el botón.

<!-- module:end -->

<!-- module:any reference compras-consumibles -->

En **Consumible**, **escriba el nombre completo** del artículo que falta, espere
la búsqueda y revise las opciones. Si necesita el alta, pulse
**Registrar consumible «texto escrito»** al final de la lista o presione **Enter**.
Con el selector vacío
no aparece el botón.

<!-- module:end -->

También puede pulsar **Enter** en el selector para abrir el alta cuando el nombre es nuevo.
Complete el formulario auxiliar y guarde. En consumibles, revise la sección de medidas: seleccionar la presentación KILOGRAMOS o METRO LINEAL fija ambas medidas en 1 × 1 y oculta esos campos durante el alta. Después de pulsar **Agregar**, la tabla de detalles muestra medidas, unidad y cantidad convertida. El artículo nuevo queda seleccionado;
todavía debe capturar **Cantidad** y **Costo por presentación**,
pulsar **Agregar** y guardar la compra. El alta auxiliar guarda sólo la identidad del catálogo: no crea vínculo con el proveedor ni existencia. Si cancela la compra, el artículo queda disponible en el catálogo. La asociación y la existencia se registran al guardar la compra.
<!-- manual:end -->

## Editar o corregir

- Desde **Consultar compra**, pulse **Editar compra** para modificar los datos autorizados del encabezado o agregar partidas. Guarde con **Actualizar**.
- **Agregar detalles:** prepare las nuevas partidas y confirme; compruebe la existencia recibida.
- Para corregir una partida activa, abra **Consultar compra** y pulse **Corregir detalle**. Puede cambiar la cantidad, el costo sin IVA o ambos; al menos uno debe cambiar. La cantidad debe ser positiva y no puede superar la recibida; el costo sin IVA debe ser positivo. Capture el costo en **Costo por presentación correcto** o **Costo total correcto sin IVA**, según el modo registrado. Revise los nuevos totales y confirme. Si sólo corrige el costo, conserve la cantidad original.
- **Cancelar detalle:** compruebe la partida y confirme la reversión de su existencia.

| Operación | Campos habilitados | Datos de consulta o conservados |
| --- | --- | --- |
| Editar una compra no cancelada | Tipo de comprobante, factura cuando aplica, receptor, fecha/hora y observaciones; puede agregar nuevas partidas. | Proveedor, folio y partidas ya registradas. Los importes se calculan. |
| Corregir detalle activo | Cantidad y costo sin IVA. | Artículo, proveedor, presentación, medidas y modo de costo. La cantidad corregida no puede superar la vigente. |
| Cancelar detalle | Confirmación de la partida seleccionada, sin capturar otros datos. | Resto del encabezado y partidas; compruebe que la existencia permita la reversión. |
| Consultar compra cancelada | Ninguno. | Encabezado, partidas y totales históricos; no se agregan ni corrigen detalles. |

Las partidas nuevas se preparan con artículo, cantidad y costo por presentación.
Puede retirar una partida nueva antes de guardar. Las partidas ya registradas se
atienden con **Corregir detalle** o **Cancelar detalle**, no sobrescribiendo la fila.
Al elegir Remisión, no se captura número de factura. Los selectores requieren los
permisos de consulta correspondientes.

<!-- module:any reference compras-materiales -->

![Corrección de una partida registrada.](images/21-purchase-correction.png)

<!-- module:end -->

Cambiar sólo el costo recalcula los importes, guarda el costo anterior y el nuevo
en el historial de la partida, y conserva las existencias y los movimientos
registrados. El costo máximo de la oferta se gestiona en **Editar existencia**
en Almacén. Si reduce la cantidad, Nexus descuenta la diferencia de las existencias.

Para consultar costos históricos y ajustes, use [Movimientos](13-movements.md).
El ajuste por reducción o cancelación conserva el costo unitario que tenía la
partida antes de ese cambio.

Si la compra ya se utilizó, su reversión puede rechazarse. Cancelar la confirmación
no modifica datos.
<!-- manual:end -->

## Consultar una compra

**Consultar compra** es la acción de cada fila del listado. Muestra encabezado,
partidas y totales. Use **Regresar** para cerrar. En una compra nueva, el selector
incluye artículos habilitados aunque estén agotados y omite el saldo actual.

| Situación | Qué muestra la compra |
| --- | --- |
| Confirmada | Tiene partidas activas. |
| Partidas activas y canceladas | Sólo las activas integran los totales. |
| Cancelada | Totales históricos. Sólo consulta. |

Las partidas canceladas se conservan sin botones de acción.

<!-- module:any reference compras-materiales -->

![Consulta de una compra registrada.](images/20-purchase-view.png)

<!-- module:end -->

<!-- module:any reference compras-materiales -->

![Compra de materiales cancelada con totales históricos.](images/20c-purchase-canceled.png)

<!-- module:end -->

<!-- module:any reference compras-consumibles -->

![Compra de consumibles cancelada con totales históricos.](images/20d-purchase-canceled.png)

<!-- module:end -->

Los totales de una compra cancelada conservan el saldo que había inmediatamente
antes de cancelar su última partida, sin sumar de nuevo las partidas canceladas antes.
No representan existencia vigente
ni se suman en los reportes de compras activas.

<!-- manual:any warehouse:reports-read -->
## Exportar compras

Pulse **Exportar Excel**, seleccione el alcance y confirme **Descargar Excel**.
Consulte [Reportes](14-reports.md) para elegir periodo o filtros.
<!-- manual:end -->

Sin la opción de costo total, el importe sin IVA es Cantidad comprada × Costo por presentación. Las medidas representan la conversión de la unidad.

### Capturar el costo total del detalle

El campo y la columna se llaman **Costo por presentación**; capture siempre el importe sin IVA.
Marque **Usar el costo por presentación como costo total** cuando el importe ingresado
cubra toda la cantidad de esa partida, para cualquier presentación.
Por ejemplo, cantidad 10 y costo total sin IVA $500 dan costo unitario $50,
subtotal $500 y total con IVA $580. Para partidas en m² cuyo comprobante indique el importe total, active también **Calcular costo por m²**. La compra conserva el importe capturado y Nexus lo divide entre el área total recibida para valorar el inventario.
Sin marcar, el costo se interpreta por presentación y el subtotal es cantidad × costo.
La tabla y el Excel identifican el alcance del costo. La corrección conserva el modo
registrado; su campo de costo muestra si corresponde al total o por presentación.

Con presentación **KILOGRAMOS** o **METRO LINEAL**, las medidas son `1 × 1` y no se capturan. Puede comprar fracciones, por ejemplo `0.75`; el stock aumenta en esa misma cantidad. En KILOGRAMOS y METRO LINEAL con medidas `1 × 1`, la opción de costo total se activa automáticamente y no puede desmarcarse. En otras presentaciones se elige manualmente. Por ejemplo, `0.75 kg` con costo total de `$150` produce costo unitario de `$200`, subtotal de `$150` y total con IVA de `$174`.

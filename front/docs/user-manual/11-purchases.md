# 11. Compras

<!-- module:any reference -->

Abra **Compras** y elija **Materiales** o **Consumibles**. Busque por folio,
factura, proveedor, persona, artículo o fecha y pulse **Buscar**.

<!-- module:end -->

<!-- module:any reference compras-materiales -->

![Listado de compras con filtros y acciones.](images/18-purchases-list.png)

<!-- module:end -->

<!-- manual:any inventory:adjust-stock-manual -->

## Corregir una diferencia de inventario

En **Nueva compra**, marque **Ajuste de inventario** y seleccione la existencia.
Capture el saldo contado en **Nuevo stock**, seleccione el motivo y pulse
**Aplicar ajuste**. Consulte el ajuste en [Movimientos](13-movements.md).

<!-- manual:end -->

<!-- manual:any goods:receipts-manage -->
## Registrar una compra

Use este recorrido cuando reciba material o consumibles de un proveedor.

1. Abra **Compras**, elija **Materiales** o **Consumibles** y pulse **Nueva compra**.
   El título del formulario indica el tipo seleccionado.
2. Elija el proveedor activo y la persona que recibe. Revise la fecha y seleccione
   **Factura** o **Remisión**. Si es factura, capture el número.
3. Seleccione el artículo, capture la cantidad recibida y el **Costo por presentación**
   sin IVA. Pulse **Agregar** por cada partida.
4. Revise cantidades e importes y pulse **Guardar**.
5. Compruebe el folio en el listado. Al guardar, Nexus suma las unidades recibidas.

Si se cierra el formulario, vuelva a abrir la misma compra o el mismo tipo de
**Nueva compra** y elija **Continuar borrador** o **Descartar borrador**. Use la
misma cuenta y navegador. Si aparece **Guardado pendiente**, seleccione
**Recuperar guardado** en el listado.

<!-- manual:all material-catalogs:manage -->
En **SKU / Código**, escanee el `NX-ART` o busque por nombre o por el inicio del
código. Si una etiqueta del proveedor es desconocida, identifique el artículo
antes de usar **Vincular código** con el proveedor seleccionado.
<!-- manual:end -->

<!-- module:any reference compras-materiales -->

![Compra preparada con encabezado, partidas e importes.](images/19-purchase-create.png)

<!-- module:end -->

### Capturar el costo total del detalle

Si el comprobante indica el importe de toda la partida, marque **Usar el costo
por presentación como costo total**. Para calcular el costo de inventario por m²,
active también **Calcular costo por m²** cuando esté disponible.

En **KILOGRAMOS** y **METRO LINEAL**, capture la cantidad, incluidas fracciones,
y el costo total sin IVA. Por ejemplo, `0.75 kg` con un total de `$150` da un costo
unitario de `$200`. Nexus conserva el importe capturado y redondea hacia abajo
los costos e importes que calcula.

Una recepción puede elevar el **Costo máximo unitario** de la oferta. Para
cambiarlo manualmente, abra **Editar existencia** en Almacén.

<!-- manual:all suppliers:manage suppliers:read -->
### Registrar un proveedor durante la compra

Escriba el nombre comercial en **Proveedor** y espere la búsqueda. Si no aparece,
pulse **Registrar proveedor «texto escrito»**. Complete **Razón social**, revise
**Nombre comercial** y **Activo**, y pulse **Guardar**. El proveedor queda seleccionado.
<!-- manual:end -->

<!-- manual:all materials:read materials:write presentations:read unit:measures-read -->
### Registrar un artículo durante la compra

Seleccione el proveedor y busque el artículo en el catálogo, aunque todavía no
esté vinculado a ese proveedor.

<!-- module:any reference compras-materiales -->

Si el artículo no aparece en **Material**, pulse **Registrar material «texto escrito»**.

<!-- module:end -->

<!-- module:any reference compras-consumibles -->

Si el artículo no aparece en **Consumible**, pulse **Registrar consumible «texto escrito»**.

<!-- module:end -->

Complete el formulario y guarde. Nexus selecciona el artículo.

<!-- manual:all material-catalogs:manage -->
Revise el código en **SKU / Código**. Pulse **Editar SKU** si necesita
personalizarlo. **Guardar SKU** aplica el cambio en Artículos y actualiza la partida.
<!-- manual:end -->

Capture cantidad y costo y pulse **Agregar**. Guardar la compra crea el vínculo
con el proveedor y recibe el stock.
Si abandona la compra, el artículo permanece en **Artículos**.
<!-- manual:end -->

## Editar o corregir

En **Consultar compra**, elija la acción según el cambio:

- **Editar compra**. Cambie el comprobante, receptor, fecha u observaciones, o agregue partidas. Pulse **Actualizar**. El proveedor y el folio se conservan.
- **Corregir detalle**. Cambie la cantidad o el costo sin IVA de una partida activa y confirme. Use valores positivos. La cantidad corregida debe ser menor o igual a la vigente.
- **Cancelar detalle**. Seleccione la partida y confirme la reversión. Si ya se utilizó la existencia, Nexus puede rechazarla.

<!-- module:any reference compras-materiales -->

![Corrección de una partida registrada.](images/21-purchase-correction.png)

<!-- module:end -->

Corregir sólo el costo actualiza el historial y conserva el stock. Reducir la
cantidad descuenta la diferencia. Consulte el ajuste en [Movimientos](13-movements.md).
<!-- manual:end -->

## Consultar una compra

Abra **Consultar compra** en el listado para ver el encabezado, las partidas y
los totales. Pulse **Regresar** para cerrar.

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

<!-- manual:any warehouse:reports-read -->
## Exportar compras

Pulse **Exportar Excel**, seleccione el alcance y confirme **Descargar Excel**.
Consulte [Reportes](14-reports.md) para elegir periodo o filtros.
<!-- manual:end -->

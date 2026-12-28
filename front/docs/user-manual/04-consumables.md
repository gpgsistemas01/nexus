# 4. Consumibles

## Consultar consumibles

Abra **Almacén → Existencias de consumibles**. En **Stock general**, **Stock total**
y **Stock mínimo total** suman las ofertas y los proveedores activos por artículo.
Pulse **Por proveedor** para consultar o gestionar una oferta.

<!-- manual:any inventory:costs-read -->
El costo máximo unitario del resumen es el mayor de las ofertas disponibles.
<!-- manual:end -->

<!-- manual:all materials:read -->
<!-- manual:any inventory:costs-read materials:adjust-stock -->
<!-- manual:any materials:write materials:adjust-stock -->
## Importar desde Excel

Pulse **Importar Excel** y siga los [pasos de importación](03-materials.md#importar-materiales-o-consumibles-desde-excel).
En altas de **KILOGRAMOS** o **METRO LINEAL**, deje **Base** y **Altura** vacías
o capture `1` en ambas.

![Importación de consumibles con la operación y sus instrucciones.](images/06a-consumable-import.png)

<!-- manual:end -->
<!-- manual:end -->
<!-- manual:end -->

![Listado de consumibles y sus existencias.](images/06-consumables-list.png)

<!-- manual:any materials:write -->
## Registrar un consumible

1. Pulse **Nueva existencia**.
2. Elija **Consumible** y **Proveedor**.
3. Capture **Cantidad inicial**, **Stock mínimo**, **Costo máximo unitario** y **Observaciones**. Revise **Activo**.
4. Pulse **Guardar** y compruebe el saldo en **Por proveedor**.

Use **0** como mínimo para desactivar la alerta de esa oferta. **PIEZA** admite
enteros. **KILOGRAMOS** y **METRO LINEAL** admiten decimales y fijan medidas `1 × 1`.

Si falta el artículo, escriba su nombre y pulse **Registrar consumible «texto escrito»**.
Guarde el artículo y después la existencia para completar el vínculo con el proveedor.

<!-- manual:all suppliers:manage suppliers:read -->
Si falta el proveedor, escriba su nombre comercial y pulse **Registrar proveedor «texto escrito»**.
Complete **Razón social** y guarde. El proveedor queda seleccionado.
<!-- manual:end -->

![Alta de existencia con los datos del consumible seleccionado como referencia.](images/07-consumable-create.png)

En una primera compra, Nexus crea la oferta con mínimo **0** al guardar la recepción.
<!-- manual:end -->

<!-- manual:any materials:write -->
## Editar una existencia

En **Por proveedor**, pulse **Editar existencia**. Cambie **Stock mínimo**,
**Costo máximo unitario** o **Activo** y pulse **Guardar**. Use **Editar artículo**
para cambiar el nombre y **Editar proveedor** para cambiar sus datos comerciales.

![Edición de oferta con datos de referencia y campos editables.](images/07a-consumable-offer-edit.png)
<!-- manual:end -->

<!-- manual:any inventory:adjust-stock-manual -->
## Ajustar el saldo

Para corregir un conteo:

1. Abra **Por proveedor** y pulse **Ajustar stock** en la oferta correspondiente.
2. En **Existencias**, revise el saldo actual y seleccione **Motivo del ajuste**.
3. Escriba el saldo final en **Nuevo stock**, no la diferencia.
4. Explique la corrección en **Observaciones** y pulse **Aplicar ajuste**.
5. Compruebe el saldo actualizado y, cuando corresponda, su movimiento.

Utilice **Compras → Consumibles** para recepciones y **Salidas → Consumibles**
para entregas. Los ajustes corrigen el saldo; no sustituyen esos documentos.
<!-- manual:end -->

<!-- manual:any materials:write -->
## Disponibilidad e incidencias

**Eliminar** está disponible cuando la oferta tiene stock cero y carece de compras,
salidas y otros registros de inventario. Revise el proveedor antes de confirmar. El
artículo se conserva en **Artículos**. Para dejar de usar una oferta con historial en
operaciones nuevas, desmarque **Activo** en **Editar existencia**.
<!-- manual:end -->

<!-- manual:any warehouse:reports-read -->
## Descargar el inventario

Pulse **Exportar Excel** después de revisar la consulta.
El [capítulo de reportes](14-reports.md) explica su alcance.
<!-- manual:end -->

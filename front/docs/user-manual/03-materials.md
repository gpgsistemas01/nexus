# 3. Materiales

## Consultar existencias

Abra **Almacén → Existencias de materiales**. **Tabla de Existencias de materiales** muestra material, proveedor,
presentación, unidad y stock. Las columnas agrupadas distinguen dimensiones y conversión.
La cantidad convertida se muestra con dos decimales. Nexus la calcula a partir del
stock físico y las medidas del material. Cuando se agota el stock, la cantidad
convertida queda en cero.
Busque y filtre para localizar el registro correcto.

<!-- manual:all materials:read -->
<!-- manual:any inventory:costs-read materials:adjust-stock -->
<!-- manual:any materials:write materials:adjust-stock -->
## Importar materiales o consumibles desde Excel

Cada archivo de hasta **500 filas y 2 MiB** corresponde a una operación. Descargue la plantilla desde **Importar Excel**; no use el reporte de **Exportar Excel** como plantilla.

1. Elija la operación y, si corresponde, el proveedor o los filtros. Para más de 500 registros, trabaje con grupos filtrados.
2. Descargue la plantilla actual. Conserve las hojas, encabezados e IDs/versiones; capture sólo en las columnas blancas.
3. Seleccione la misma operación, cargue el `.xlsx` y pulse **Validar archivo**.
4. Revise todas las páginas. Si hay errores, descárguelos, corrija el archivo original, descarte el borrador y vuelva a validar.
5. Pulse **Confirmar importación** una sola vez y compruebe el recibo y el inventario.

<!-- manual:all materials:write inventory:costs-read -->
**Alta:** capture cantidad inicial y datos por oferta. Nexus genera los IDs, activa las ofertas y calcula la conversión. Puede escribir una observación común en **Instrucciones** (B4).

**Editar datos:** permite cambiar mínimo, costo máximo y estado activo. El nombre se edita en **Artículos**; los datos del proveedor, en **Proveedores**. Se conservan stock, medidas, presentación, unidad e IDs/versiones.
<!-- manual:end -->

<!-- manual:any materials:adjust-stock -->
**Ajustar existencias:** capture **Stock contado**. Si una fila queda en blanco, se omite; cero sí cuenta como conteo. Si cambia algún saldo, capture una sola vez **Motivo** (B4) y **Observaciones** (B5), aplicables a todo el documento.

La plantilla de ajuste vence a las 24 horas. Conserve su sello y evite movimientos durante el conteo. El recibo muestra un folio AJU sólo si cambió al menos un saldo; si nada cambia, confirma sin crear documento. Cada partida corresponde a una existencia que cambió.
<!-- manual:end -->

<!-- module:any reference almacen-materiales -->

![Importación de materiales: operación, plantilla y selección del archivo.](images/03b-material-import.png)

<!-- module:end -->

<!-- module:any reference consumables -->

En altas de consumibles con presentación **KILOGRAMOS** o **METRO LINEAL**, puede dejar Base y Altura vacías; Nexus guarda `1 × 1`.

<!-- module:end -->

Si una fila incluida tiene datos inválidos, ID repetido o versión desactualizada, se bloquea el archivo completo. En **Activo**, use **SI** o **NO**. Capture números con punto decimal, sin símbolos de moneda. No cambie IDs, versiones, columnas grises ni encabezados.

<!-- manual:all materials:write inventory:costs-read -->
Un alta sin costo máximo positivo no podrá usarse en salidas hasta que Almacén complete ese dato.
<!-- manual:end -->

<!-- manual:any materials:adjust-stock -->
En una misma plantilla, motivo y observaciones aplican a todo el ajuste. Si requieren motivos distintos, haga archivos separados. No retire hojas ni columnas de **Catalogos**.
<!-- manual:end -->

El servidor descarta el archivo tras validarlo. Vista previa y errores se eliminan al confirmar, descartar o vencer el borrador; el recibo confirmado se conserva. Si se pierde la respuesta, use **Revisar y reintentar confirmación** para comprobar el mismo envío; no vuelva a cargar el archivo.
<!-- manual:end -->
<!-- manual:end -->
<!-- manual:end -->
![Tabla de existencias de materiales con filtros y acciones.](images/03-materials-list.png)

<!-- manual:any materials:write -->
## Registrar un material

1. Pulse **Nueva existencia** para abrir **Registrar existencia de material**.
2. Elija **Material** y **Proveedor**. La búsqueda incluye todo el catálogo, aunque el artículo todavía no tenga proveedor.
3. En **Existencias**, capture **Cantidad inicial** y revise **Cantidad convertida inicial**. Complete **Stock mínimo**, **Costo máximo unitario**, **Activo** y **Observaciones**. El motivo se asigna como **Stock inicial**.
4. Pulse **Guardar**. Se vincula el artículo al proveedor y se registra el stock inicial en una sola operación.

Nombre, presentación, unidad y medidas pertenecen al catálogo; no se vuelven a capturar aquí. PIEZA exige cantidades enteras; KILOGRAMOS y METRO LINEAL admiten decimales y conservan `1 × 1`.

Si falta el artículo, **escriba el nombre en Material** y espere la búsqueda. Pulse **Registrar material «texto escrito»** o presione **Enter** en el selector. Complete **Presentación**, **Unidad de medida**; capture medidas sólo cuando la presentación las requiera. KILOGRAMOS y METRO LINEAL fijan `1 × 1` y ocultan esos campos. No necesita elegir antes un proveedor. El artículo queda seleccionado; todavía debe guardar el formulario principal para vincularlo y registrar existencias. Cancelar el modal conserva la captura principal. Para corregir un artículo existente, use **Almacén → Artículos**.

<!-- manual:all suppliers:manage suppliers:read -->
Si falta el proveedor, **escriba su nombre comercial completo dentro de Proveedor**
y espere la búsqueda. Si ya existe, selecciónelo; si falta, pulse
**Registrar proveedor «texto escrito»** al final de la lista o presione **Enter**.
Abrir el selector
vacío no muestra el botón. Complete **Razón social**, revise **Nombre comercial**,
guarde y compruebe que el proveedor nuevo queda seleccionado en esta captura.
<!-- manual:end -->

![Formulario para crear un material.](images/04-material-create.png)

Si una compra crea una oferta, su mínimo empieza en **0**. La recepción registra
la existencia y eleva el costo máximo de la oferta sólo si el mayor costo unitario
sin IVA de las partidas nuevas supera el valor guardado. No duplique la entrada.
<!-- manual:end -->

<!-- manual:any materials:write -->
## Editar una existencia

1. Localice el registro y pulse **Editar existencia**.
2. En **Existencias**, consulte el saldo actual y cambie **Stock mínimo**, **Costo máximo unitario** o **Activo**.
3. Pulse **Guardar** y compruebe el registro actualizado.

Use **Editar artículo** para cambiar el nombre y **Editar proveedor**
para cambiar sus datos comerciales. Cada botón abre su formulario en un modal
cuando la cuenta tiene el permiso correspondiente.

![Edición de oferta con los datos del artículo y el proveedor como referencia.](images/05a-material-offer-edit.png)
<!-- manual:end -->

<!-- manual:any inventory:adjust-stock-manual -->
## Ajustar el saldo

Use este recorrido si el conteo físico difiere del saldo. Compruebe el artículo,
el proveedor y la causa de la diferencia.

1. Abra **Almacén → Materiales** y pulse **Ajustar stock** en la oferta correspondiente.
2. En **Existencias**, compruebe **Stock actual** y **Cantidad convertida actual**.
3. Seleccione **Motivo del ajuste**.
4. En **Nuevo stock**, escriba el saldo final que debe quedar y capture las
   **Observaciones** que explican la corrección.
5. Pulse **Aplicar ajuste**, confirme si se solicita y compruebe el nuevo saldo.

![Ajuste de existencias con saldo actual, motivo y nuevo saldo.](images/05-material-stock.png)

Si hay 10 unidades y el conteo correcto es 12, capture **12** en **Nuevo stock**.
Compruebe el historial en **Movimientos → Materiales**. Ante un conflicto, siga
[Errores y recuperación](15-errors-and-recovery.md#conflictos-de-edición).
<!-- manual:end -->

<!-- manual:any materials:write -->
## Retirar un registro

**Eliminar** está disponible cuando la oferta tiene stock cero y carece de compras,
salidas y otros registros de inventario. Revise el proveedor antes de confirmar. El
artículo se conserva en **Artículos**. Para dejar de usar una oferta con historial en
operaciones nuevas, desmarque **Activo** en **Editar existencia**.
<!-- manual:end -->

<!-- manual:any warehouse:reports-read -->
## Descargar el inventario

Revise los filtros y pulse **Exportar Excel**. El archivo incluye todos los
resultados de la consulta.
<!-- manual:end -->

<!-- manual:any materials:write -->
Al seleccionar el artículo, **Datos del material** muestra Base, Altura,
Presentación y Unidad de medida con los valores de Artículos.
Son campos de sólo lectura en el alta y la edición. La cantidad inicial se
registra en **Cantidad inicial**; **Costo máximo unitario** y **Activo** corresponden
a las columnas del mismo nombre.
<!-- manual:end -->

<!-- manual:any inventory:adjust-stock-manual -->
El stock se modifica mediante **Ajustar stock**.
<!-- manual:end -->

# Artículos

Abra **Almacén → Artículos**. La tabla muestra una fila por artículo. Combine
**Nombre**, **Tipo**, **Presentación** y **Unidad de medida**, y pulse **Buscar**.
Los filtros de presentación y unidad también admiten opciones inactivas.
Para consultar stock, abra **Existencias de materiales** o **Existencias de consumibles**.

![Listado de artículos sin proveedor ni existencia.](images/11a-articles-list.png)

## Libro de códigos

1. Pulse **Libro de códigos**. Elija **Compras** o **Salidas** y el **Tipo de artículo**.
2. En **Opciones avanzadas**, use **Artículo** y **SKU** para filtrar. Escriba el SKU completo o su inicio. En **Salidas**, **Proveedor** filtra materiales.
3. Pulse **Imprimir o guardar PDF**. Imprima al 100 % para conservar el tamaño de las etiquetas.

Los consumibles usan la misma etiqueta, `NX-ART`, en [Compras](11-purchases.md)
y [Salidas](12-issues.md). Para materiales, el libro de Salidas usa `NX-INV`
por proveedor.

## Registrar y editar artículos

1. Busque el nombre antes de registrar. Pulse **Nuevo artículo**.
2. Capture **Nombre**, seleccione **Tipo**, **Presentación** y **Unidad de medida**.
3. Deje **Base** y **Altura** vacías cuando no apliquen, o capture ambas. KILOGRAMOS y METRO LINEAL fijan `1 × 1` y ocultan estas entradas durante el alta.
4. Pulse **Guardar**. Nexus asigna el SKU interno. Consúltelo en **Códigos internos**
   desde la ficha del artículo. El alta no crea proveedor, existencia ni movimiento.
5. Para cambiar la ficha, pulse **Editar registro**. Revise los campos habilitados y pulse **Actualizar**.

Cambie el tipo sólo si el artículo carece de salidas y ajustes pendientes. Use
**Eliminar artículo** sólo si carece de proveedores vinculados e historial.

Si necesita otra presentación, unidad o medida para un artículo con proveedor,
registre un artículo nuevo. Gestione las ofertas en [Existencias de materiales](03-materials.md)
o [Existencias de consumibles](04-consumables.md). Si otro usuario modificó la ficha,
actualice el catálogo y vuelva a abrir la edición.

![Formulario de alta de un artículo.](images/12a-article-form.png)

## Cambiar un SKU

1. En **Editar artículo**, abra **Códigos internos**.
2. Elija **Compras** o **Salidas**, pulse **Buscar códigos** y seleccione el código.
3. Escriba un sufijo con al menos una letra y pulse **Guardar SKU**. Puede usar números y guiones. Deje el campo vacío para volver al SKU automático.

Las etiquetas anteriores siguen identificando el mismo artículo u oferta.

<!-- manual:all materials:merge -->
## Unificar artículos similares

1. En **Almacén → Artículos**, pulse **Unificar artículos**.
2. Elija el artículo que se retirará. Puede elegir el destino entre los **Artículos sugeridos** o buscarlo en el segundo selector. Los sugeridos comparten tipo, presentación, unidad y medidas, y consideran variantes como `3 mm` y `3mm`.
3. Pulse **Revisar unificación** y compruebe qué artículo se retira y cuál se conserva. Use el final del ID para distinguir nombres iguales.
4. Revise las ofertas, existencias, referencias y el SKU que permanecerá. Si ambos artículos tienen oferta del mismo proveedor, se consolidan en una sola.
5. Escriba el motivo y pulse **Confirmar unificación**. El artículo destino permanece; las referencias operativas se trasladan y el nombre capturado en documentos históricos no cambia.

Si los datos cambiaron desde la vista previa, genere otra revisión antes de confirmar. Si ocurre un error, no se aplica una parte de la unificación.
<!-- manual:end -->

## Importar artículos desde Excel

1. Pulse **Importar Excel** y elija **Alta** o **Editar datos**. Descargue la plantilla de esa operación.
2. En **Datos**, capture nombre, tipo, presentación, unidad y, si aplican, base y altura. Use los valores de **Catalogos** y conserve los encabezados.
3. Para editar, puede filtrar por nombre al descargar. Conserve el **ID artículo** y la **Versión**. Con proveedor vinculado, conserve presentación, unidad y medidas. El cambio de tipo requiere que el artículo no tenga operaciones pendientes.
4. Cargue el archivo con la misma operación y pulse **Validar archivo**. Revise la vista previa y corrija las filas señaladas antes de confirmar.
5. Pulse **Confirmar importación**. El lote admite hasta 500 filas y 2 MiB. Trabaja sólo con el catálogo de artículos.

![Selección de operación y plantilla para importar artículos.](images/12b-article-import.png)

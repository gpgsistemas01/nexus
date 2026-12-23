# Artículos

Abra **Almacén → Artículos**. La tabla muestra materiales y consumibles una sola
vez por identidad; no incluye proveedor, stock, costo ni estado activo. Combine
**Nombre**, **Tipo**, **Presentación** y **Unidad de medida** en los filtros; las
opciones inactivas también se pueden buscar. Para consultar stock por proveedor,
abra **Existencias de materiales** o **Existencias de consumibles**.

Pulse **Buscar** para ver las coincidencias desde la primera página y use
**Limpiar filtros** para volver a la consulta general.

![Listado de artículos sin proveedor ni existencia.](images/11a-articles-list.png)

## Libro de códigos

1. Pulse **Libro de códigos** y elija **Compras** o **Salidas**. Los consumibles tienen una sola etiqueta `NX-ART`, válida en ambas operaciones. Para materiales, **Compras** imprime `NX-ART` por artículo y **Salidas** imprime `NX-INV` por proveedor vinculado.
2. Filtre por tipo y nombre del artículo. En **Salidas**, el filtro **Proveedor** se aplica a materiales.
3. Pulse **Generar libro** y luego **Imprimir o guardar PDF**. El PDF agrupa por familia, como **Foamboard**, **Lona Mesh**, **Vinil de corte**, **Cinta** y **Brocas**. Las variantes reconocidas tienen su propio subtítulo. Si el nombre solo indica un color, se usa **Materiales** o **Consumibles** según el tipo del artículo.

Imprima al 100 % para conservar el tamaño de las barras y su margen blanco.

Genere el libro de nuevo si cambia el catálogo. El stock se consulta en Nexus y no se imprime en el libro. Los SKU se conservan al reimprimir. Después de unificar artículos, regenere las páginas de las ofertas afectadas.

Almacén y Sistemas pueden elegir un registro en **SKU interno para editar** y
guardar un sufijo con letras, números y guiones. Use al menos una letra. Deje
el campo vacío para volver al SKU automático. Las etiquetas anteriores siguen
identificando el mismo artículo u oferta. Regenere el libro para imprimir el
código vigente.

Los SKU internos se imprimen en **Code 128**. Un lector USB en modo teclado
entrega el valor leído a Compras y Salidas. Una etiqueta externa puede usar un
GTIN de GS1 si el fabricante lo asignó. Compras permite vincular varias etiquetas
al mismo artículo para un proveedor. Salidas utiliza los códigos internos.
La lectura exacta conserva los ceros iniciales.

## Registrar y editar artículos

1. Busque el nombre antes de registrar. Pulse **Nuevo artículo**.
2. Capture **Nombre**, seleccione **Tipo**, **Presentación** y **Unidad de medida**.
3. Deje **Base** y **Altura** vacías cuando no apliquen, o capture ambas. KILOGRAMOS y METRO LINEAL fijan `1 × 1` y ocultan estas entradas durante el alta.
4. Pulse **Guardar**. El alta no crea proveedor, existencia ni movimiento.
5. Para editar, pulse **Editar registro**. Si el artículo no tiene proveedores vinculados, todos sus campos están habilitados. Con un proveedor vinculado, puede cambiar **Nombre** y, si no hay salidas o ajustes pendientes, **Tipo**. La presentación, unidad y medidas quedan protegidas. Pulse **Actualizar**. El nombre actualizado aparece en Existencias y en las partidas nuevas. Las partidas registradas conservan su nombre, tipo y medidas originales si se corrige la ficha.

6. Use **Eliminar artículo** para retirar un registro sin proveedores vinculados ni historial de inventario. Revise el nombre y confirme la baja.

Una compra o salida registrada impide retirar el vínculo de esa oferta, aunque el saldo
llegue a cero o el documento se cancele. Para dejar de usarla en operaciones nuevas,
desmarque **Activo** desde **Editar existencia** en Existencias. Las partidas históricas
conservan su artículo, proveedor y especificaciones.

Si necesita cambiar la presentación, unidad o medidas de un artículo con proveedor vinculado, registre otro artículo con los datos correctos. En Catálogos, una presentación o unidad vinculada conserva su nombre y, cuando aplica, su símbolo. Se puede cambiar su estado.

Almacén y Sistemas acceden a esta sección según su rol. El proveedor se vincula al registrar el artículo en Almacén o confirmar una compra; los ajustes de stock se realizan en Almacén. Si otro usuario modificó el artículo, actualice el catálogo y vuelva a abrir la edición.

![Formulario de alta de un artículo.](images/12a-article-form.png)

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

Para registrar existencias, vincular proveedores, definir su mínimo o ajustar stock, utilice
**Existencias de materiales** o **Existencias de consumibles**. Proveedores continúa
en **Directorio comercial** y las clasificaciones auxiliares en **Catálogos**.

# Artículos

Abra **Almacén → Artículos**. La **Tabla de Artículos** reúne materiales y consumibles
sin duplicarlos por proveedor. En **Filtros de búsqueda**, combine el nombre con
**Tipo**, **Presentación** y **Unidad de medida**. Las presentaciones y
unidades inactivas también se pueden buscar. Para consultar por proveedor, abra
**Existencias de materiales** o **Existencias de consumibles**.

Pulse **Buscar** para ver las coincidencias desde la primera página y use
**Limpiar filtros** para volver a la consulta general.

La **existencia** reúne el saldo, el mínimo, el costo y el estado de un material o consumible con
un proveedor específico. Una merma tiene su propio saldo. Al registrarla, seleccione
el material de origen.

![Listado de artículos sin proveedor ni existencia.](images/11a-articles-list.png)

## Registrar y editar artículos

La tabla incluye materiales y consumibles una vez por identidad, con tipo, presentación, unidad y medidas. No muestra proveedor, stock, costo ni Activo.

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

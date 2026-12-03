# 2. Navegación y controles comunes

## Abrir una sección

Pulse **Menú**, abra el grupo y elija la página. Sólo aparecen las secciones permitidas para su cuenta. Puede guardar una página como favorito.

**Almacén → Artículos** administra materiales y consumibles. **Existencias** muestra sus proveedores, costos y stock; **Mermas** tiene su propio registro.

### Áreas operativas: Almacén y Salidas

Las áreas operativas consultan inventarios y registran solicitudes de sus áreas. No administran existencias ni costos, no registran clientes ni proveedores y no surten ni reciben devoluciones. Si necesitan una corrección, solicítenla a Almacén.

Almacén y Sistemas tienen funciones propias. Cuando una cuenta tiene varias asignaciones, ve la unión de los permisos autorizados.

![Menú expandido con los grupos y páginas disponibles para la cuenta.](images/02-navigation.png)

## Buscar y recorrer una tabla

1. Escriba un texto o seleccione filtros y pulse **Buscar**.
2. Para filtrar columnas, pulse **Filtrar por columna**, complete los campos y seleccione **Aplicar filtros**.
3. Recorra las páginas o cambie **Registros por página**. Use un encabezado para ordenar cuando esté disponible.
4. Pulse **Limpiar filtros** para volver a la consulta general.

En teléfono, cada registro aparece como ficha; desde 600 px, como tabla. Si no caben todas las columnas, use las flechas o la barra horizontal de la tabla. La búsqueda, los filtros y la paginación no cambian los registros.

La actualización automática conserva los filtros y espera mientras el formulario está abierto. Si una consulta falla, use **Actualizar** o **Reintentar**. En los encabezados, las flechas muestran el sentido del orden aplicado.

## Consultar documentos

Pulse **Consultar** en la fila. Espere la carga; si la consulta falla, use **Reintentar consulta**. **Cancelar consulta** cierra la lectura sin guardar cambios. Si el documento cambió o ya no está disponible, actualice el listado.

## Seleccionar registros relacionados

Abra el selector, escriba parte del nombre y **elija una opción**. Escribir texto no selecciona el registro. Algunos campos dependen de otro; por ejemplo, en Mermas elija primero proveedor y luego material de referencia.

La búsqueda carga después de una breve pausa. Desplácese al final para ver más opciones; si no carga, pulse **Reintentar catálogo**. En Salidas, el área permitida puede venir seleccionada automáticamente.

<!-- manual:any suppliers:manage clients:create materials:write -->
### Registrar un dato desde un selector

1. Escriba el nombre completo y espere a que termine la búsqueda.
2. Si no existe, pulse **Registrar …** al final de las opciones o presione **Enter**.
3. Complete el formulario secundario y pulse **Guardar**.
4. Confirme que el nuevo registro quedó seleccionado en el formulario principal.

El botón aparece sólo con texto, permiso y búsqueda válida. Si el dato ya existe, selecciónelo. Un registro guardado permanece aunque cierre el formulario principal; cerrar el formulario secundario sin guardar conserva la captura principal.
<!-- manual:end -->

## Usar formularios

Corrija los campos que muestran un error. **Guardar** registra; **Actualizar** aplica una edición. Espere el resultado sin repetir el envío. **Cerrar** o **Regresar** descarta los cambios sin guardar.

Los selectores deben usar una opción de Nexus; las sugerencias del navegador no sirven como selección. Campos de consulta muestran datos guardados o calculados y no se editan en esa operación. Los controles disponibles dependen del permiso y el estado del documento.

Para presentación **PIEZA**, capture cantidades enteras. Las medidas, costos y conversiones admiten la precisión indicada por cada campo.

## Campos de captura y de consulta

Los campos de captura reciben datos; los de consulta muestran valores guardados o calculados. Cada procedimiento indica cuáles puede cambiar.

Las fechas se muestran como día/mes/año; los reportes mensuales, como mes/año. **Tab** pasa por los campos editables.

## Archivos en su equipo

Distinga reportes, plantillas e informes de errores. Mantenga `.xlsx` y una copia de trabajo hasta comprobar el resultado. Los archivos pueden incluir costos y datos personales; compártalos sólo con quienes los necesitan.

<!-- manual:any goods:receipts-page-view goods:issues-page-view waste:issues-page-view -->
## Leer las partidas

La tabla identifica primero artículo, medidas y presentación. En Compras muestra cantidad, costo, conversión e importes; en Salidas, cantidad solicitada y datos de surtido o devolución. Use el desplazamiento de la tabla si no ve todas las columnas.
<!-- manual:end -->

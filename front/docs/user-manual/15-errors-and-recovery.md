# 15. Errores y recuperación

Use la tabla para elegir una acción según el mensaje o estado.

## Elegir la acción adecuada

| Situación observable | Qué hacer | Cómo comprobar la recuperación |
| --- | --- | --- |
| Un campo señala un dato requerido o inválido. | Corrija el campo y vuelva a enviar. | Se confirma el guardado. |
| Falta una opción en el selector. | Busque el nombre y revise la selección previa, por ejemplo el proveedor. | Puede seleccionar el registro correcto. |
| La tabla está vacía. | Limpie filtros, revise contexto y fechas, y vuelva a buscar. | La consulta general muestra los registros esperados o confirma que no existen. |
| La consulta informa un error de carga. | Compruebe conexión y pulse **Reintentar**. | Se muestran los datos. |
| Aparece Página no encontrada. | Revise el enlace o pulse **Volver al inicio**. | Se abre el acceso a Nexus. |
| Aparece No se pudo cargar la aplicación. | Compruebe conexión y pulse **Volver a intentar**. | Se carga la página; si persiste, solicite soporte. |
| Aparece Acceso no permitido. | Solicite revisión de permisos para esa función. | La persona autorizada puede entrar con su propia cuenta. |
| Aparece No se pudo comprobar la sesión. | Mantenga la pestaña visible o pulse **Volver a comprobar el acceso**. Ingrese de nuevo si se solicita. | Nexus recupera la página cuando se restablece el acceso. |
| El registro cambió durante la edición. | Siga **Conflictos de edición**, abajo. | Puede revisar y guardar la corrección vigente. |
| El archivo no se puede abrir o no conserva su formato. | Conserve el original y obtenga una descarga nueva; renombrar la extensión no convierte el contenido. | Puede revisar un archivo válido sin perder la copia anterior. |
| Se perdió la respuesta al guardar. | Siga **Resultado incierto al guardar**, abajo. | Comprueba si el envío anterior se registró. |

<!-- manual:any materials:write materials:adjust-stock wastes:write wastes:add-stock wastes:adjust-stock goods:receipts-manage goods:issue-details-manage waste:issues-supply -->
Si el saldo o el estado impiden operar, vuelva a consultar el documento y las existencias.
<!-- manual:end -->

## Costo sin registrar

El costo puede ser cero sólo en el alta inicial. Si un artículo sin costo impide
registrar o surtir una salida, solicite su configuración al responsable de **Almacén**.
Al recibir una compra, Nexus eleva el costo máximo de la oferta si el costo unitario
sin IVA de una partida nueva supera el valor guardado. Las correcciones y cancelaciones
de partidas no recalculan ese máximo.

<!-- manual:any materials:write wastes:write -->
En **Almacén**, edite la oferta correspondiente y capture un costo máximo mayor que cero.
Un costo vacío o cero impide guardar la edición.
<!-- manual:end -->

<!-- manual:any goods:issues-page-view waste:issues-page-view -->
## Una salida antigua entregada sigue pendiente

Anote el folio y los artículos entregados. Pida a Almacén que revise la
regularización de la salida. El registro histórico actualiza el estado y
conserva las existencias.

<!-- manual:any issues:reconcile -->
En el listado de **Salidas**, pulse **Registrar entregas históricas** para
revisar los documentos elegibles.
<!-- manual:end -->

Si el conteo físico también muestra una diferencia, informe por separado a
Almacén el artículo, proveedor, saldo contado y motivo.

<!-- manual:any inventory:adjust-stock-manual -->
Para aplicar el saldo contado desde Salidas, abra **Nueva salida**, marque
**Ajuste de inventario** y seleccione la existencia.
<!-- manual:end -->
<!-- manual:end -->

## Conflictos de edición

El formulario conserva su captura y bloquea el envío. Un campo de consulta, un
selector pendiente de otra selección y un registro en conflicto tienen causas
distintas: compruebe el [estado de los campos](02-navigation-and-controls.md#campos-de-captura-y-de-consulta). Use **Cerrar y actualizar
listado**, o cierre y vuelva a abrir el registro. Compare los datos actuales antes
de preparar otra corrección.

## Resultado incierto al guardar

El cambio puede haberse guardado aunque se haya perdido la respuesta.

<!-- manual:any goods:receipts-manage goods:issues-manage goods:issue-details-manage waste:issues-manage waste:issues-supply -->
En **Compras** o **Salidas**, cierre el formulario y pulse **Recuperar guardado**
en el listado. Use la misma pestaña y cuenta, incluso si tuvo que volver a iniciar
sesión. Nexus recupera el resultado del envío anterior y actualiza el listado.
<!-- manual:end -->

Si el listado no ofrece recuperación, consulte el folio, las partidas y el historial
antes de repetir la captura. Pida ayuda si sigue sin poder confirmar el resultado.

<!-- manual:any wastes:write wastes:add-stock -->
En Mermas, use **Recuperar captura** cuando aparezca. Conserva el intento anterior;
abrir otra alta puede duplicarlo.

<!-- manual:end -->

## Solicitar soporte

Informe módulo, acción, hora, folio y mensaje. Indique si pulsó guardar y si pudo
consultar el resultado. Adjunte una captura cuando su organización lo permita.
No comparta su contraseña.

# 5. Mermas

<!-- manual:all wastes:read -->
<!-- manual:any inventory:costs-read wastes:adjust-stock -->
<!-- manual:any wastes:write wastes:adjust-stock -->
## Importar desde Excel

Elija una operación para todo el archivo. Las plantillas admiten hasta **500 registros** y conservan los registros individuales aunque los reportes agrupen totales.

1. Pulse **Importar Excel**. En Alta, elija proveedor y material de referencia antes de descargar; para editar o ajustar, use filtros para acotar registros.
2. Descargue la plantilla actual. Conserve hojas, encabezados, columnas grises e IDs/versiones; capture sólo en las blancas.
3. Seleccione la misma operación, cargue el `.xlsx` y pulse **Validar archivo**.
4. Revise la vista previa. Si hay errores, descárguelos, corrija el original, descarte el borrador y vuelva a validar.
5. Pulse **Confirmar importación** una vez y compruebe el recibo.

![Importación de mermas: operación, plantilla y archivo Excel.](images/08a-waste-import.png)

<!-- manual:all wastes:write inventory:costs-read -->
**Alta:** elija el material de referencia y capture mínimo, costo y cantidad inicial. Nexus usa el nombre del artículo y calcula la conversión. Puede escribir observaciones comunes en **Instrucciones** (B4).

**Editar datos:** permite cambiar mínimo, costo máximo y estado activo. El nombre y los datos del material se muestran en las columnas de consulta.
<!-- manual:end -->

<!-- manual:any wastes:adjust-stock -->
**Ajustar existencias:** capture **Stock contado**; las filas en blanco se omiten y cero es válido. Si cambia algún saldo, registre un solo **Motivo** (B4) y **Observaciones** (B5) para todo el ajuste.

La plantilla vence a las 24 horas. Conserve el sello y evite movimientos durante el conteo. El folio AME incluye sólo mermas cuyo saldo cambió; si no hay cambios, se confirma sin crear documento. Use archivos separados si necesita motivos distintos.
<!-- manual:end -->

<!-- manual:all wastes:write inventory:costs-read -->
Para una merma de rollo, capture pesos en kg: rollo completo con cono, cono de la merma y merma con cono. Nexus calcula las medidas. Cada fila representa una merma.
<!-- manual:end -->

<!-- manual:any wastes:adjust-stock -->
En **Activo**, use **SI** o **NO**. Capture números con punto decimal; no cambie IDs, versiones, medidas, pesos ni columnas grises. Si una fila está repetida o inválida, no se aplica ninguna.
<!-- manual:end -->

Descargue siempre una plantilla actual. El reporte de **Exportar Excel** es de consulta. El archivo subido se descarta tras validarlo; vista previa y errores se eliminan al confirmar, descartar o vencer el borrador. Si se pierde la respuesta, use **Revisar y reintentar confirmación**; no vuelva a cargar el archivo.
<!-- manual:end -->
<!-- manual:end -->
<!-- manual:end -->
## Consultar una merma

Abra **Almacén → Mermas**. Identifique la merma por su nombre y proveedor.
Después aparecen **Medidas**, **Presentación** y **Pesos de la merma (kg/unidad)**:
cono de la merma, merma con cono y neto de la merma. El neto es el peso del
sobrante sin el cono.
**Existencias** reúne el stock actual y el mínimo. **Conversión** muestra la
cantidad y su unidad. El costo, estado y acciones aparecen al final según su permiso.

<!-- manual:any wastes:write wastes:adjust-stock wastes:add-stock -->
**Referencia del material de origen** muestra el peso del rollo completo con cono;
no es el peso por unidad de merma. Los registros históricos también pueden mostrar
el largo y el peso neto de referencia. El botón aparece cuando esos datos están
disponibles; **Cerrar detalles** termina esa consulta.
<!-- manual:end -->

![Tabla de mermas con sus medidas y existencias.](images/08-wastes-list.png)

<!-- manual:any wastes:write -->
## Registrar una merma

**Antes de empezar:** debe existir el material de referencia del proveedor. Para
rollos, capture pesos en kg y medidas en metros; el peso del rollo es de referencia
y los otros pesos corresponden a una unidad de merma.

1. Pulse **Nueva merma**.
2. Seleccione **Proveedor** y luego **Material de referencia del proveedor**.
3. Confirme presentación y unidad; el nombre se toma del material de referencia.
4. Capture los pesos o las medidas habilitadas y revise la vista previa.
5. Capture **Stock mínimo**, **Costo máximo unitario**, **Activo**,
   **Cantidad inicial** y **Observaciones**, según corresponda. Pulse **Guardar**
   una vez y confirme el registro y su existencia.

| Campo para rollos | Significado |
| --- | --- |
| Peso del rollo completo de origen con cono (kg) | Peso de referencia del material de origen. No es el peso de la unidad de merma. |
| Peso del cono de la merma (kg) | Peso del cono que se descuenta para obtener el peso neto. |
| Peso de la merma con cono (kg) | Peso total de una unidad de la merma, incluido su cono. |
| Peso neto de la merma (kg) | Resultado de consulta; no se captura como un total independiente. |
| Base, Altura | Se calculan para rollos; en otros casos se capturan cuando están habilitadas. |
| Cantidad inicial | Número de unidades de esa merma, distinto del peso por unidad. |

![Selección del material de origen e identidad de la merma.](images/09-waste-create.png)

![Referencia del rollo, pesos y medidas calculadas de la merma.](images/09a-waste-measurements.png)

![Existencia inicial y observaciones de la merma antes de guardar.](images/09b-waste-stock.png)

Capture los pesos de una unidad. Los pesos con cono deben superar el peso del cono;
revise las medidas calculadas antes de guardar.
<!-- manual:end -->

<!-- manual:any wastes:add-stock -->
## Merma existente y entradas adicionales

Si aparece una merma existente, compruebe su identidad antes de continuar.

**Antes de confirmar.** La entrada suma unidades al saldo. No repita una cantidad
ya registrada; compruebe el resultado si se interrumpió el envío.

Para una entrada posterior, use **Agregar stock** cuando esté disponible en el registro:

1. Compruebe el nombre y las características de la merma.
2. En **Cantidad a agregar**, capture la entrada positiva.
3. Explique la entrada en **Observaciones** y pulse **Guardar**.
4. Compruebe el saldo incrementado y el movimiento correspondiente.

![Entrada adicional a una merma existente.](images/10-waste-add-stock.png)

Use esta acción para unidades que ingresan. Si el conteo físico difiere del saldo,
avise al responsable del inventario.
<!-- manual:end -->

<!-- manual:any wastes:write -->
## Editar datos

Use **Editar** para cambiar **Stock mínimo**, **Costo máximo unitario** y **Activo**.
El nombre procede del material de referencia y no se edita. Proveedor, presentación,
unidad, medidas y pesos permanecen de consulta. El material de origen y la existencia
se conservan. **Referencia histórica**
muestra la muestra guardada; no debe recapturarla. Guarde y compruebe los datos actualizados.

![Edición de una merma y sus campos modificables.](images/08b-waste-edit.png)
<!-- manual:end -->

<!-- manual:any inventory:adjust-stock-manual -->
## Ajustar el saldo

El ajuste reemplaza el saldo con un conteo comprobado. Para recibir otras unidades,
use **Agregar stock**.

1. Localice la merma y pulse **Ajustar stock**.
2. Compruebe nombre, proveedor, medidas y **Stock actual**.
3. Seleccione **Motivo del ajuste**.
4. Capture en **Nuevo stock** la cantidad total que debe quedar. Puede ser cero;
   no escriba la diferencia que desea sumar o restar.
5. Explique la corrección en **Observaciones** y pulse **Aplicar ajuste**.
6. Espere la confirmación, compruebe el saldo y consulte su movimiento cuando tenga acceso.

![Formulario de ajuste con el saldo actual y el nuevo stock.](images/08c-waste-adjust.png)

El ajuste conserva identidad y pesos. Ante un conflicto, siga
[Errores y recuperación](15-errors-and-recovery.md#conflictos-de-edición).
<!-- manual:end -->

<!-- manual:any warehouse:reports-read -->
## Descargar el inventario

Revise la búsqueda y el proveedor, seleccione **Incluir en Excel** y pulse
**Exportar Excel**. En Mermas, el proveedor elegido sí delimita el archivo.
Revise cantidades y pesos; un peso desconocido no es cero. Las opciones de inclusión
se explican en [Reportes](14-reports.md).
<!-- manual:end -->

<!-- manual:any wastes:write wastes:add-stock -->
## Recuperar una captura pendiente

Pulse **Recuperar captura** para comprobar el envío anterior. Conserve sus datos y
evite abrir otra alta. Si el servicio no responde, consulte
[Errores y recuperación](15-errors-and-recovery.md).
<!-- manual:end -->

# 14. Reportes y descargas

## Descargar Excel

1. Aplique los filtros que necesite y pulse **Exportar Excel**.
2. Revise el alcance y pulse **Descargar Excel**.

<!-- module:any warehouse -->
<!-- manual:any warehouse:reports-read -->
## Inventario

En **Exportar inventario actual**, elija **Incluir en Excel**. **Con stock** viene
seleccionado. Use **Activos o con stock** para incluir también registros activos
sin saldo, o **Activos** para limitar el archivo a registros activos.

En Consumibles, elija antes la vista **Stock general** para exportar un total por
artículo o **Por proveedor** para exportar ofertas. Los reportes por oferta incluyen
todos los proveedores del tipo elegido. Mermas aplica el filtro de proveedor.

![Descarga de las existencias actuales con el alcance Con stock.](images/27a-inventory-current-report.png)
<!-- manual:end -->
<!-- module:end -->

<!-- module:any purchases issues movements -->
<!-- manual:any warehouse:reports-read admin:reports-read -->
<!-- manual:any warehouse:reports-read movements:read -->
## Compras, salidas y movimientos

En **Alcance del reporte**, elija:

| Opción | Contenido |
| --- | --- |
| Filtros aplicados en la tabla | Búsqueda, filtros y orden actuales, en todas las páginas. |
| Mes actual | Mes completo según el horario de Ciudad de México. |
| Mes específico | Mes completo del año y mes capturados. |

Los alcances mensuales omiten los filtros de la tabla.

<!-- module:any reference -->

Compras y Salidas separan los registros por mes y año, según el horario de
Ciudad de México y en orden cronológico. Compras usa la fecha de recepción;
Salidas, la fecha de solicitud. Cada hoja de Compras calcula sus propios totales.
Si no hay registros, se conserva una hoja con los encabezados del reporte.

<!-- module:end -->

<!-- module:any reference salidas-materiales salidas-consumibles salidas-mermas -->
<!-- manual:all inventory:costs-read -->
Con permiso de costos, Salidas incluye el **Costo unitario de conversión**. El
**Costo de proyecto** lo multiplica por la cantidad de proyecto y redondea
hacia abajo a dos decimales.
<!-- manual:end -->
<!-- module:end -->

<!-- module:any reference movements -->

![Selección del alcance y periodo de la exportación.](images/27-report.png)

<!-- module:end -->
<!-- manual:end -->
<!-- manual:end -->
<!-- module:end -->

<!-- module:any persons -->
<!-- manual:all persons:page-view person:reports-read -->
## Personas

En **Personas**, quite el filtro por rol para habilitar la descarga. Puede filtrar por área.
<!-- manual:end -->
<!-- module:end -->

## Si falla la descarga

Lea el aviso, revise la conexión y vuelva a pulsar **Descargar Excel**.
El diálogo conserva la selección. Descargar otra vez no modifica inventario.

## Distinguir el tipo de archivo

| Archivo | Uso |
| --- | --- |
| Reporte de **Exportar Excel** | Consultar o compartir los resultados y totales del alcance elegido. No modifica registros ni es una plantilla de importación. |
<!-- module:any import -->

| Archivo | Uso |
| --- | --- |
| Plantilla de **Importar Excel**, cuando tiene acceso | Preparar una operación sobre el inventario indicado; incluye las columnas de referencia y la captura necesaria. |
| Informe de **Descargar errores** | Localizar filas y columnas que debe corregir en el archivo de captura; no se importa como una plantilla. |

Los reportes de Compras, Salidas, Personas, Usuarios, Directorio y Movimientos no
permiten importar cambios desde esas pantallas. Conserve los originales y sus copias
según el [manejo de archivos en su equipo](02-navigation-and-controls.md#archivos-en-su-equipo).

<!-- module:end -->

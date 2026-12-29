# 13. Movimientos

## Consultar el historial

<!-- module:any reference -->

Abra **Movimientos** y elija **Materiales**, **Consumibles** o **Mermas**. El
historial es de consulta; no modifica existencias.

<!-- module:end -->

1. Si necesita un artículo concreto, seleccione primero **Proveedor** y después
   **Material**, **Consumible** o **Merma**.
2. Complete **Fecha de inicio**, **Fecha de fin**, tipo o texto de búsqueda cuando
   correspondan.
3. Abra **Filtrar por columna** para limitar por fecha, tipo, folio, artículo,
   medidas, proveedor o saldos; pulse **Aplicar filtros**.
4. Pulse **Buscar** y recorra los resultados. Ambos filtros se combinan y abarcan
   todas las páginas.
5. Ordene por los encabezados disponibles o use **Limpiar filtros** para regresar
   a la consulta general.

<!-- module:any reference movimientos-materiales -->

![Historial de movimientos con saldos antes y después de cada operación.](images/26-movements.png)

<!-- module:end -->

<!-- module:any reference movimientos-consumibles -->

![Historial de movimientos de consumibles.](images/26a-movements-consumables.png)

<!-- module:end -->

<!-- module:any reference movimientos-mermas -->

![Historial de movimientos de mermas.](images/26b-movements-wastes.png)

<!-- module:end -->

## Interpretar un movimiento

| Columna               | Interpretación                                                      |
| --------------------- | ------------------------------------------------------------------- |
| Fecha                 | Momento de la operación registrada.                                 |
| Tipo                  | Clasificación del movimiento.                                       |
| Folio                 | Referencia de la operación cuando existe.                           |
| Material o Consumible | Artículo afectado; en Mermas revise también la identidad y medidas. |
| Base y Altura         | Medidas disponibles del registro.                                   |
| Proveedor             | Proveedor del artículo.                                             |
| Stock anterior        | Existencia antes del movimiento.                                    |
| Movimiento            | Variación registrada; interprete su signo junto con el tipo.        |
| Nuevo stock           | Saldo resultante de esa operación.                                  |
| Costo unitario sin IVA | Con permiso de costos, muestra el costo de la partida recibida o ajustada, el máximo vigente al surtir o el costo del surtido devuelto, en la unidad de conversión. La entrada de un sobrante de rollo usa el costo del corte. |

**Sin verificar** indica que el historial disponible no permite recuperar el
costo del movimiento. Un guion indica que la operación no tiene valoración.

Lea **Tipo** y **Folio** juntos. Una recepción aparece como **Entrada** con el
folio de compra. Un surtido aparece como **Salida** con el folio de la solicitud.
**Ajuste** puede corresponder a un conteo (folio **AJU** o **AME**) o a una corrección
o cancelación vinculada a una compra.

Compare movimientos del mismo artículo y proveedor. Revise la fecha y el orden
para identificar movimientos posteriores al saldo que consulta.

## Investigar una diferencia

1. Identifique el artículo y proveedor exactos en el inventario.
2. Filtre el historial de ese registro y el periodo relevante.
3. Localice el cambio por fecha, tipo y folio.
4. Consulte la compra o salida relacionada cuando corresponda.
5. Si necesita corregir, revise la operación de origen con su responsable.
   El historial no se modifica desde esta tabla.

<!-- manual:any admin:reports-read -->

Use **Exportar Excel** para descargar la consulta o un mes completo. Consulte [Reportes](14-reports.md).
<!-- manual:end -->

Ante un fallo, pulse **Reintentar**. Si no hay resultados, revise fechas y filtros.

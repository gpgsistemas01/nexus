# CP-VUE-SEL-001-02 — proveedor y artículo desde una compra

## Diseño y trazabilidad

`CU-CAT-02`, `CU-ALM-02/18`, `CU-ENT-02/08`, `RF-CAT-035/036` y `DP-VUE-SEL-001`. Variantes para Materiales y Consumibles.

## Especificación del caso y datos

| ID de caso | Precondiciones y estado inicial | Datos de prueba | Acción / pasos | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- | --- |
| `CP-VUE-SEL-001-02` | Chromium con API simulada y permisos de Compras, Proveedores y Artículos. | Compra sin guardar, proveedor y artículo nuevos, SKU generado y sufijo personalizado. | Crear ambos registros desde los selectores. Capturar cantidad y costo, editar el SKU del artículo y agregar la partida. | Quedan seleccionados los registros nuevos. El alta envía `creationContext=goodsReceipt` y omite `newStock`. La partida muestra el SKU devuelto por la edición y conserva la captura. | Se cierra el contexto de Playwright. |

## Fuente ejecutable y alcance

[selectCreation.spec.ts](../../../tests/e2e/selectCreation.spec.ts), `select compras materials: crea proveedor y artículo desde el desplegable con contexto de compra` y variante `consumables`. Contextos aislados y API simulada. Comprueba el SKU devuelto por el alta, su edición en la captura y el código en la partida. La persistencia se verifica en `materialControllerDbTest.js` y `goodsReceiptContextDbTest.js`.

[purchases.spec.ts](../../../tests/e2e/purchases.spec.ts) comprueba también que no
haya botones de alta separados de los selectores. Los recorridos de alta con detalles
deshabilitan `crypto.randomUUID`, como ocurre al acceder por HTTP desde la red local,
y verifican el detalle y su payload sin errores de ejecución.

# CP-VUE-IMP-001-01 — recuperar una importación

`DP-VUE-IMP-001`; `RF-VUE-015`, `RF-IMP-002`. Transición borrador → confirmación
incierta → recarga → recibo o reintento del mismo comando.

| Precondiciones y datos | Acción | Resultado esperado | Limpieza |
| --- | --- | --- | --- |
| Cuenta con lectura/escritura/costos. Lote: Lona, cantidad inicial 2, costo 10, versión 0. API simulada pierde la respuesta del POST y después devuelve COMPLETED. | Validar, revisar cantidad, confirmar, recargar, abrir Importar Excel y revisar confirmación. | Se presenta el recibo; sólo hubo un POST de confirmación. Storage conserva sólo ID, versión y clave por cuenta/recurso y se limpia al recuperar. Con DRAFT, el reintento lleva la misma clave. | Desmontar composable, restaurar adaptador y limpiar Storage/contexto del navegador. |

La variante de duplicados presenta dos filas de Lona, la segunda señalada como
repetida de la fila 2. La vista previa avisa que ninguna se guardó, permite descargar
el informe y bloquea la confirmación. Ante pérdida de respuesta, no muestra ese aviso
como certeza sobre la operación pendiente.

[Unitarias](../../../tests/unit/modules/warehouse/inventoryImportTest.ts) cubren
contrato, aislamiento, error y reintento. [Chromium](../../../tests/e2e/inventoryImport.spec.ts)
comprueba controles, recarga, permisos y ausencia de desbordamiento a 320 px.
La API simulada no prueba stock; la
[integración HTTP/Prisma](../../../../back/tests/integration/controllers/inventoryImportControllerDbTest.js)
comprueba recibos, movimientos, versiones y rollback reales.

La variante de conteo selecciona Ajustar existencias para todo el archivo y muestra
stock 2→0 y cantidad convertida 26.13→0.00 en la vista previa y el recibo. Cambiar
de Alta a Ajustar retira el archivo previo y exige cargarlo otra
vez. La vista previa muestra el motivo y las observaciones comunes una sola vez. Se confirma una sola solicitud y se muestra el folio común una sola vez. La
variante con saldos iguales y celdas en blanco avisa por qué se omiten las filas y
las marca como **Sin conteo** en la vista previa y el recibo. La vista previa
permite confirmar con los conteos disponibles y explica cómo incluir las filas en
blanco en una nueva validación. La confirmación muestra el aviso
de importación sin cambios y omite el folio. Las plantillas conservan su operación en los
parámetros y nombre de descarga, no envían página, y la pantalla explica las columnas
grises, las opciones de **Catalogos** y los filtros. Un archivo incompatible muestra
el rechazo sin confirmación. En un móvil de 320 px con el formulario desplazado,
una plantilla de ajuste vencida muestra el aviso junto a **Validar archivo**.
Conserva el archivo seleccionado y deja elegir un reemplazo en el mismo diálogo.
Un operador de ajuste sin lectura de costos sólo ve
Ajustar existencias; sin escritura/costos ni ajuste, el botón permanece oculto.
La integración contrasta columnas del reporte, IDs/versiones, conservación del destino,
conteo real y recuperación de la misma confirmación.

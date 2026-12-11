# CP-VUE-CAT-005-01 — unificación manual de artículos

## Diseño y trazabilidad

`RF-CAT-034`, `CU-CAT-27`; permiso específico, elección manual del origen y destino y confirmación informada, `DP-VUE-CAT-005`.

## Especificación del caso y datos

| ID de caso | Precondiciones y estado inicial | Datos de prueba | Acción / pasos | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- | --- |
| `CP-VUE-CAT-005-01` | Chromium con Artículos disponible y estado aislado por prueba. Ejecutar una sesión sin `materials:merge` y otra con `material-catalogs:manage` más `materials:merge`. | Artículo origen y destino con tipo, presentación, unidad y medidas; vista previa con una oferta combinada, otra transferida y una referencia; motivo `Unificación manual`. Revisión hexadecimal de 64 caracteres. | Comprobar la acción sin permiso; con permiso, buscar y seleccionar cada artículo, revisar la vista previa, escribir motivo y confirmar. | Sin el permiso específico no aparece la acción. Con permiso la API recibe el ID destino y, al confirmar, la misma revisión y motivo; muestra existencias y referencias recibidas sin calcularlas en el navegador. El listado se actualiza al finalizar. | Estado Playwright simulado y adaptadores se descartan con la página; sin escrituras SQL. |

## Fuente ejecutable y alcance

[catalogs.spec.ts](../../../tests/e2e/catalogs.spec.ts) y
[materialMergeServiceTest.ts](../../../tests/unit/modules/catalogs/materialMergeServiceTest.ts).
No comprueba autorización real de Express ni persistencia, cubiertas por pruebas del backend.

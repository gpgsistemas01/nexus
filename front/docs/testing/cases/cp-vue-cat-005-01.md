# CP-VUE-CAT-005-01 — unificación manual de artículos

## Diseño y trazabilidad

`RF-CAT-034`, `CU-CAT-27`; permiso específico, elección manual del origen y destino y confirmación informada, `DP-VUE-CAT-005`.

## Especificación del caso y datos

| ID de caso | Precondiciones y estado inicial | Datos de prueba | Acción / pasos | Resultado esperado | Limpieza |
| --- | --- | --- | --- | --- | --- |
| `CP-VUE-CAT-005-01` | Chromium con Artículos disponible. Ejecutar con y sin `materials:merge`, además de `material-catalogs:manage`. | Dos artículos compatibles y uno de otra medida. Vista previa con ofertas, referencias y revisión de 64 caracteres. | Elegir el origen y comprobar que el destino siga vacío al aparecer la sugerencia. Revisar los filtros, elegir la sugerencia, revisar y confirmar con motivo. | Sólo la sesión autorizada ve la acción. El navegador muestra qué artículo se retira y cuál se conserva, y envía el destino, el motivo y la revisión. El listado se actualiza al finalizar. | Estado simulado en Playwright. |

## Fuente ejecutable y alcance

[catalogs.spec.ts](../../../tests/e2e/catalogs.spec.ts) y
[materialMergeServiceTest.ts](../../../tests/unit/modules/catalogs/materialMergeServiceTest.ts).
No comprueba autorización real de Express ni persistencia, cubiertas por pruebas del backend.

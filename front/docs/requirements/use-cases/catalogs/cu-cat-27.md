# `CU-CAT-27` — Unificar artículos seleccionados manualmente

| Sección | Información relevante |
| --- | --- |
| Identificador | `CU-CAT-27` |
| Nombre | Unificar artículos seleccionados manualmente. |
| Actor | Administrador del sistema, Responsable de almacén o Coordinador de almacén con `materials:merge`. |
| Disparador | En **Almacén → Artículos**, selecciona **Unificar artículos**. |
| Precondiciones | 1. El actor inició sesión y tiene acceso a Artículos.<br>2. El actor cuenta con el permiso específico `materials:merge`.<br>3. Existen los dos artículos que se van a revisar. |
| Flujo principal | 1. **Actor:** busca y selecciona manualmente el artículo que se retirará y el que se conservará.<br>2. **Actor:** solicita revisar la unificación.<br>3. **Nexus:** valida en el servidor que tipo, presentación, unidad y medidas sean iguales. Si no coinciden, rechaza la operación **(ver E2)**.<br>4. **Nexus:** muestra las ofertas por proveedor, referencias que se reasignarán, SKU que se conservará y una revisión de los datos actuales.<br>5. **Actor:** escribe el motivo y confirma.<br>6. **Nexus:** bloquea las identidades y ofertas, verifica que la revisión siga vigente, consolida las ofertas, reasigna referencias y retira el artículo origen. Conserva los nombres y capturas históricas de los documentos. Registra la auditoría en la misma transacción **(ver E3)**.<br>7. **Nexus:** actualiza el listado e informa que la unificación concluyó. |
| Flujos alternativos | **A1 — Consolidar ofertas del mismo proveedor (después del paso 4):** Nexus suma existencias y cantidades convertidas; conserva el máximo de costo y stock mínimo y activa la oferta si cualquiera estaba activa. Si sólo el origen tenía oferta con ese proveedor, la transfiere.<br>**A2 — Conservar SKU (después del paso 4):** el SKU del artículo destino prevalece; si está vacío, se conserva el SKU del origen. El SKU no determina compatibilidad. |
| Acciones de la pantalla | **Consultar artículos:** [CU-ALM-25](../warehouse/cu-alm-25.md)<br>**Unificar artículos seleccionados manualmente:** `CU-CAT-27`. |
| Excepciones | **E1 — Acceso rechazado (en cualquier paso):** Nexus rechaza la solicitud y no modifica registros.<br>**E2 — Especificaciones incompatibles (después del paso 2):** Nexus rechaza la vista previa y no modifica registros.<br>**E3 — Datos modificados, registros en uso o auditoría fallida (durante el paso 6):** Nexus rechaza la confirmación; si falla, revierte todos los cambios. El actor debe generar otra vista previa cuando corresponda. |
| Postcondiciones (éxito y fallo) | 1. **Éxito:** existe el artículo destino con las ofertas y referencias consolidadas; el artículo origen fue retirado y queda auditoría del motivo y resultado.<br>2. **Fallo:** origen, destino, ofertas y referencias conservan su estado previo.<br>**Alcance:** no combina artículos con distinta identidad técnica ni reescribe los nombres y especificaciones capturados históricamente. |
| Requisitos relacionados | `RF-CAT-034`. |

Realización de interfaz: [Artículos](../../../architecture/views/logical/components/03-catalogs.md). Contrato HTTP: `/api/admin/catalogs/materials/{id}/merge-preview` y `/api/admin/catalogs/materials/{id}/merge`.

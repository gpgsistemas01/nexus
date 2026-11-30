# `CU-SAL-06` — Devolver material surtido

| Sección | Información relevante |
| --- | --- |
| Identificador | `CU-SAL-06` |
| Nombre | Devolver material surtido. |
| Actor | Personal de almacén o Administrador del sistema. |
| Disparador | Recibe de vuelta material surtido y abre la devolución del detalle. |
| Precondiciones | 1. El actor inició sesión.<br>2. El actor cuenta con el permiso operativo.<br>3. La salida y el detalle existen.<br>4. La salida está aprobada y su cumplimiento es `Surtido parcial` o `Surtido`.<br>5. El detalle conserva saldo entregado positivo. |
| Flujo principal | 1. **Actor:** pulsa **Consultar salida**, abre la salida de material y pulsa **Devolver detalle de salida** en la partida correspondiente **(ver E1)**.<br>2. **Nexus:** muestra el folio original, el artículo y el saldo disponible para devolver.<br>3. **Actor:** captura la cantidad recibida de vuelta, registra las observaciones y selecciona «Devolver» **(ver A1)**.<br>4. **Nexus:** valida que la salida tenga surtido parcial o completo y que la cantidad positiva no exceda el saldo entregado; reintegra existencia, acumula la devolución, conserva las cantidades solicitada y surtida y sus estados de cumplimiento, registra el movimiento inverso y confirma **(ver EOP)**. |
| Flujos alternativos | **A1 — Datos inválidos (después del paso 3):**<br>1. **Nexus:** señala los campos que no cumplen las reglas y conserva la captura sin guardar cambios.<br>2. **Actor:** corrige los campos y pulsa **Devolver**; continúa en el paso 4 del flujo principal. |
| Excepciones | **E1 — Acceso rechazado (después del paso 1 o durante el paso 4):**<br>1. **Nexus:** rechaza la solicitud, comunica el motivo y no presenta información ni ejecuta cambios fuera de la autorización del actor; termina el caso de uso.<br>**EOP — Operación no confirmada (durante el paso 4):**<br>1. **Nexus:** comunica que no pudo confirmar el resultado y no anuncia éxito; conserva la captura cuando el formulario sigue disponible. Termina el caso de uso. |
| Postcondiciones (éxito y fallo) | 1. **Éxito:** La existencia aumenta en la cantidad devuelta y se registra el movimiento inverso con su origen.<br>2. **Éxito:** El detalle acumula lo devuelto y conserva su cumplimiento. El encabezado mantiene su estado y el listado deriva la condición de devolución al comparar cada partida surtida con su devolución acumulada.<br>3. **Fallo:** Un rechazo conserva la situación anterior y el alcance autorizado. |
| Requisitos relacionados | `RF-ISS-003`, `RN-002`, `RN-011`, `RN-013`, `RN-014`, `RN-028`, `RN-029`. |

Familia: [objetivos y realización](index.md).

Si la partida es una tira, el actor confirma el regreso de su altura completa.
Se recibe una pieza con la misma base y la altura de esa tira, con el costo
del corte de origen. La confirmación aplica `CA-RF-ISS-003-3` y conserva
las cantidades solicitadas y surtidas.

## Diagramas de realización

- [Salida: devolución por saldo leído](../../../architecture/views/processes/07-issues/03-issue-return.md).

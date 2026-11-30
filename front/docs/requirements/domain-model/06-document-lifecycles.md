# Ciclos de estado de los documentos

Las figuras muestran estados de negocio, no modos de formulario. La notación **acción
[guarda] / efecto** identifica la acción, su condición y resultado. La tabla común detalla
los efectos de inventario para evitar repetirlos en las flechas.

## Cumplimiento de una salida de material, consumible o merma

**Identificador:** `DIA-VUE-REQ-EST-001`. **Pregunta:** ¿Cuándo una salida queda pendiente, surtida parcialmente, surtida o cancelada?
**Fuente normativa:** catálogo de requisitos y casos de uso de Compras/Salidas.
**Notación:** estados de negocio, guardas entre corchetes y final del ciclo operativo.
**Lectura visual:** [estados y transiciones](../../architecture/views/diagram-reading.md#estados).

El ciclo es común a los tres tipos de salida. Cada detalle acumula las entregas indicadas.
La salida queda parcialmente surtida si conserva saldo pendiente después de una entrega.
Una salida con surtido parcial o completo admite devoluciones sobre las partidas con saldo entregado.

```mermaid
stateDiagram-v2
    direction TB
    state "Pendiente" as Pendiente
    state "Surtido parcial" as Parcial
    state "Surtido" as Surtido
    [*] --> Pendiente: registrar salida
    Pendiente --> Parcial: surtir [queda saldo pendiente]
    Pendiente --> Surtido: surtir [todos los detalles pendientes]
    Parcial --> Parcial: surtir con saldo pendiente o devolver
    Parcial --> Surtido: surtir [todos los pendientes]
    Surtido --> Surtido: devolver
```

El listado deriva la condición de devolución por partida. Una devolución es total
si se devolvió todo lo entregado en cada partida que tuvo surtido. Puede haber
cantidades pendientes de surtir en esa misma salida. Los documentos previamente
cancelados permanecen consultables con su estado histórico.

## Cumplimiento de un detalle de material, consumible o merma

**Identificador:** `DIA-VUE-REQ-EST-002`. **Pregunta:** ¿Cómo cambia el cumplimiento de un detalle al surtir o devolver?
**Fuente normativa:** catálogo de requisitos y casos de uso de Compras/Salidas.
**Notación:** estados de negocio, guardas entre corchetes y final del ciclo operativo.
**Lectura visual:** [estados y transiciones](../../architecture/views/diagram-reading.md#estados).

El saldo entregado es la cantidad surtida menos las devoluciones anteriores.
Una devolución acumula lo devuelto y conserva lo solicitado, lo surtido y el
cumplimiento del detalle.

```mermaid
stateDiagram-v2
    direction TB
    state "Pendiente" as Pendiente
    state "Surtido" as Surtido
    state "Surtido parcial" as Parcial
    [*] --> Pendiente: registrar detalle
    Pendiente --> Parcial: surtir [entrega menor que el pendiente]
    Parcial --> Parcial: surtir con saldo pendiente o devolver
    Parcial --> Surtido: surtir [completa el saldo pendiente]
    Pendiente --> Surtido: surtir toda la cantidad pendiente
    Surtido --> Surtido: devolver
```

## Estado de una compra de material o consumible

**Identificador:** `DIA-VUE-REQ-EST-003`. **Pregunta:** ¿Cuándo la cancelación de detalles cancela la compra?
**Fuente normativa:** catálogo de requisitos y casos de uso de Compras/Salidas.
**Notación:** estados de negocio, guardas entre corchetes y final del ciclo operativo.
**Lectura visual:** [estados y transiciones](../../architecture/views/diagram-reading.md#estados).

La compra recibida queda `Confirmada`. Cancelar algunos detalles conserva ese estado;
cancelar el último detalle activo deja la compra `Cancelada`.

```mermaid
stateDiagram-v2
    direction TB
    state "Confirmada" as Confirmada
    state "Cancelada" as Cancelada
    [*] --> Confirmada: registrar compra
    Confirmada --> Confirmada: cancelar detalle [quedan otros activos]
    Confirmada --> Cancelada: cancelar detalle [último activo]
    Cancelada --> [*]
```

## Estado de un detalle de compra

**Identificador:** `DIA-VUE-REQ-EST-004`. **Pregunta:** ¿Qué conservan la corrección y la cancelación de una recepción?
**Fuente normativa:** catálogo de requisitos y casos de uso de Compras/Salidas.
**Notación:** estados de negocio, guardas entre corchetes y final del ciclo operativo.
**Lectura visual:** [estados y transiciones](../../architecture/views/diagram-reading.md#estados).

Corregir cantidad o costo conserva el detalle `Activo` y su historia.
Cancelar el detalle lo deja `Cancelado`.

```mermaid
stateDiagram-v2
    direction TB
    state "Activo" as Activo
    state "Cancelado" as Cancelado
    [*] --> Activo: registrar detalle
    Activo --> Activo: corregir cantidad o costo
    Activo --> Cancelado: cancelar recepción
    Cancelado --> [*]
```

## Reglas y efectos comunes

Todas las acciones requieren autorización y datos válidos. Surtir exige existencia
suficiente; devolver no puede superar el saldo entregado; reducir o cancelar una
recepción exige existencia suficiente para revertirla. Un rechazo conserva el estado
y no confirma cambios.

| Acción | Efecto breve | Cambio de existencia |
| --- | --- | --- |
| Registrar salida pendiente o editar datos generales | Sin cambio | Ninguno. Si se surte al crear, se aplica el efecto de Surtir en la misma operación. |
| Registrar compra o detalle | Incorporar recepción | + cantidad recibida. |
| Surtir | Descontar entrega | − cantidad entregada en unidades directas o rollos completos. En tiras, − una unidad de origen por grupo y + una del sobrante cuando queda largo. |
| Devolver | Reponer devolución | + cantidad devuelta en unidades directas o rollos completos. Una tira completa ingresa como una pieza de sus medidas. |
| Corregir cantidad recibida | Aplicar diferencia | + (cantidad corregida − cantidad anterior). |
| Corregir sólo costo de compra | Sin cambio de cantidad | Ninguno; conserva el cambio de costo e importes. |
| Cancelar detalle de compra | Revertir recepción | − cantidad recibida vigente del detalle. |

Los signos resumen cambios en la unidad de existencia del recurso, con su conversión
cuando corresponda. Documento y detalle muestran la misma operación a distinta escala;
no duplican el efecto. Otros datos modificados se especifican en la SRS.

El final cierra el ciclo operativo; los documentos, detalles y su historia permanecen
consultables. Los campos, condiciones de edición y reglas completas se mantienen en
[Modos, precondiciones y efectos](../requirements-specification/06-operation-modes-and-effects.md)
y en el [catálogo de casos de uso](../use-cases/index.md).

| Ciclo | Requisitos y casos relacionados |
| --- | --- |
| Cumplimiento de Salida y detalle | `RF-ISS-001` a `RF-ISS-006`, `RF-WST-002` a `RF-WST-006`, `RN-003`, `RN-014` a `RN-016`, `RN-028`, `RN-029`; familias `CU-SAL-*`. |
| Estado de Compra y detalle | `RF-REC-002`, `RF-REC-007`, `RF-REC-008`, `RN-005`, `RN-017`; familias `CU-ENT-*`. |

El cliente muestra el estado recibido y lo actualiza tras confirmar una operación. Abrir
un formulario no cambia ese estado. Los modos de captura y recuperación se explican en
[Arquitectura](../../architecture/views/logical/states/index.md).

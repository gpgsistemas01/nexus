# 6. Operaciones, campos y efectos

Cada tabla indica cuándo está disponible una acción, qué datos pueden cambiar y
qué resultado produce. Los permisos por actor están en
[Actores y responsabilidades](03-actors-and-system-responsibilities.md).

En catálogos, **Activo** es un campo de alta o edición que conserva identidad,
relaciones, stock e historia. Los estados de Compras y Salidas se derivan de las
operaciones; no se eligen libremente.

## Materiales y Consumibles

| Acción y condición previa | Datos editables | Efecto |
| --- | --- | --- |
| **Crear existencia**: artículo y proveedor seleccionados. | artículo, proveedor, stock mínimo, costo máximo, estado de la oferta, existencia inicial y observaciones | crea la oferta proveedor–artículo y su stock inicial; presentación, unidad y medidas se consultan en el artículo. Una oferta repetida se rechaza sin alterar stock ni costo. |
| **Registrar artículo desde una compra**: artículo ausente en el catálogo. | nombre, tipo, presentación, unidad y medidas aplicables | crea sólo la identidad del artículo, sin proveedor, costo ni existencias. Al confirmar la compra, el artículo se vincula al proveedor y recibe las cantidades de sus detalles. Una oferta nueva inicia con mínimo cero. |
| **Editar existencia**: relación existente. | stock mínimo, costo máximo y estado de la oferta seleccionada | conserva existencias e identidad; el nombre se edita en **Artículos**, y los datos del proveedor en **Proveedores** |
| **Ajustar**: relación existente. | nueva existencia total, motivo y observaciones | crea ajuste y movimiento; no permite elegir otro proveedor, no cambia identidad ni interpreta la cantidad como incremento |
| **Eliminar oferta**: saldo cero y sin historial para el par artículo y proveedor. | confirmación | retira el vínculo y conserva el artículo |
| **Eliminar artículo**: sin proveedores vinculados ni referencias de inventario. | confirmación | elimina el registro de Artículos |

## Mermas

| Acción y condición previa | Datos editables | Efecto |
| --- | --- | --- |
| **Crear**: no existe la combinación de nombre, proveedor, dimensiones y pesos. | proveedor, material de referencia, nombre, base, altura, stock mínimo, costo máximo, estado, existencia inicial, observaciones y, para Rollo, peso del cono editable, total de merma con cono y total del rollo completo con cono; dimensiones calculadas | crea la merma y, con cantidad positiva, una entrada de merma (`EME`) con movimiento; cantidad cero no crea documento ni consume folio; una identidad repetida se rechaza sin sumar stock |
| **Editar**: merma existente. | nombre, stock mínimo, costo máximo y estado | proveedor, material de referencia, presentación, unidad y dimensiones permanecen bloqueados; no cambia existencia |
| **Ajustar**: merma existente. | nuevo stock total, motivo y observaciones | crea ajuste de merma (`AME`) y su movimiento; no cambia identidad ni interpreta el stock como incremento |
| **Agregar stock**: merma existente. | cantidad positiva y observaciones opcionales | crea una entrada de merma (`EME`) vinculada a su movimiento; suma la cantidad sin reemplazar el saldo |

## Compras

| Acción y condición previa | Datos editables | Efecto |
| --- | --- | --- |
| **Crear**: documento nuevo. | tipo de comprobante, factura cuando aplica, proveedor, receptor, fecha de recepción, observaciones y detalles | incrementa existencias y registra movimientos sin cambios parciales |
| **Editar**: entrada no cancelada. | tipo de comprobante, factura cuando aplica, receptor, fecha, observaciones y detalles **nuevos** | el proveedor permanece bloqueado; un detalle persistido se cambia mediante la corrección, sin sobrescribirlo |
| **Consultar compra cancelada**: entrada cancelada. | ninguno | consulta los totales vigentes inmediatamente antes de cancelar la última partida activa; formulario y detalles permanecen en sólo lectura |
| **Corregir detalle**: detalle activo y entrada habilitada. | cantidad corregida positiva no mayor que la recibida vigente; costo positivo | registra el motivo según el cambio y requiere una diferencia real de cantidad o costo; reducir cantidad exige existencia suficiente y genera movimiento; corregir sólo costo conserva cantidades e historia sin movimiento de inventario |
| **Cancelar detalle**: detalle activo y existencia suficiente para revertirlo. | sin captura adicional | registra el motivo y la reversión; revierte la cantidad vigente, excluye el detalle de totales activos y conserva su historia; si no quedan detalles activos, la compra queda cancelada |

## Salidas

| Acción y condición previa | Datos editables | Efecto |
| --- | --- | --- |
| **Crear**: documento nuevo. | cliente, asesor, área, solicitante, número de proyecto, fecha de solicitud, observaciones y detalles solicitados | guarda la solicitud pendiente o surte junto con el alta según `RF-ISS-004` y `RF-WST-002` |
| **Editar encabezado y detalles**: salida pendiente. | encabezado y detalles nuevos o cantidades todavía no surtidas | no reescribe cantidades ya surtidas o devueltas |
| **Editar encabezado**: salida aprobada, con surtido parcial o completo y sin regularización histórica. | cliente, asesor, área, solicitante, número de proyecto, fecha de solicitud y observaciones | los detalles permanecen en sólo lectura y se conserva el inventario |
| **Agregar detalles**: salida aprobada, totalmente surtida y sin regularización histórica. | partidas nuevas | conserva encabezado, folio y partidas previas. La salida queda parcialmente surtida. Las nuevas partidas quedan pendientes y conservan el inventario hasta su entrega |
| **Surtir**: detalle con cantidad pendiente; la salida puede estar pendiente o parcialmente surtida. | selección del detalle, Cantidad a surtir y Cantidad de proyecto | descuenta sólo la entrega indicada; acumula lo surtido y completa el detalle al cubrir lo solicitado. El proyecto conserva su valor y puede producir una diferencia negativa. El encabezado permanece bloqueado y saldo, movimiento y estados se confirman juntos |
| **Devolver**: salida aprobada con surtido parcial o completo y partida vigente con saldo entregado. | cantidad positiva no mayor que lo surtido menos devoluciones anteriores; observaciones y origen cuando se requiere | incrementa existencia y crea el movimiento inverso; conserva las cantidades solicitadas y surtidas y el cumplimiento del detalle y la salida |
| **Ver salida cancelada**: salida cancelada. | ninguno | formulario y detalles permanecen en sólo lectura |

El alta con surtido inmediato admite una cantidad de proyecto por partida y usa
su conversión como valor predeterminado. Las partidas con entregas muestran el
valor registrado y la diferencia en consulta y en la edición del encabezado.

Cada tira conserva su partida. Al surtir, se asigna a un rollo de origen y, si
queda largo, se registra el sobrante (`CA-RF-ISS-002-3`). La devolución ingresa
la tira completa con sus medidas (`CA-RF-ISS-003-3`).

Los [estados de los documentos](../domain-model/06-document-lifecycles.md)
describen sus transiciones. La
[regla de actividad](catalog/05-cross-cutting-business-policies.md#identidad-y-estado-de-registros)
precisa el uso de registros inactivos.

## Separación de documentos e historia

Compras separa materiales y consumibles; Salidas añade mermas. Cada documento requiere al
menos un detalle y todos, incluso los cancelados, deben pertenecer a su contexto. Los
históricos vacíos o mixtos se conservan fuera de la operación; su regularización aún
requiere un flujo aprobado.
[`RN-034`](catalog/05-cross-cutting-business-policies.md#identidad-y-estado-de-registros)
define la separación en consultas, reportes y escrituras.

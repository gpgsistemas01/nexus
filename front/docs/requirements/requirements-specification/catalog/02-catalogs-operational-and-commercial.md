# 4.2 Catálogos operativos y comerciales

La administración compartida comprende exactamente **Áreas**, **Roles**,
**Presentaciones**, **Unidades de medida**, **Motivos de ajuste** y **Estados de
cumplimiento**. Clientes, proveedores, materiales y mermas permanecen en sus requisitos
y módulos propietarios; no se interpretan como variantes del catálogo auxiliar.

| ID | Requisito | Estado |
| --- | --- | --- |
| RF-CAT-001 | Nexus debe permitir a los usuarios autorizados de áreas operativas, al Personal de almacén o al Administrador del sistema consultar materiales y sus ofertas de proveedor sin modificar existencias. | Implementado |
| RF-CAT-002 | Nexus debe permitir al Personal de almacén y al Administrador del sistema consultar proveedores en su página independiente; la edición requiere su permiso específico. | Implementado |
| RF-CAT-003 | Nexus debe permitir al Administrador del sistema de Sistemas consultar clientes autorizados en su página independiente sin modificar sus datos; Almacén conserva las lecturas de los selectores operativos. | Implementado |
| RF-CAT-004 | Nexus debe permitir a los usuarios autorizados de áreas operativas, al Personal de almacén o al Administrador del sistema consultar existencias de merma sin modificar sus datos ni existencias. | Implementado |
| RF-CAT-005 | Nexus debe permitir al usuario autorizado consultar presentaciones activas sin modificar el catálogo. | Implementado |
| RF-CAT-006 | Nexus debe permitir al Personal de almacén o al Administrador del sistema crear un material y su oferta de proveedor con identidad y datos válidos; el efecto inicial depende del alta directa o contextual según sus criterios. | Implementado |
| RF-CAT-007 | Nexus debe permitir al Personal de almacén o al Administrador del sistema editar el stock mínimo, el costo máximo y el estado de una oferta de material desde Existencias; el nombre se edita en Artículos. Ninguna de estas acciones cambia existencias. | Implementado |
| RF-CAT-008 | Nexus debe permitir al Personal de almacén o al Administrador del sistema retirar una oferta de material cuando su existencia sea cero y no haya compras, salidas ni otros registros de inventario para ese artículo y proveedor; conserva la identidad del artículo y los documentos históricos, incluso al retirar la última oferta. | Implementado |
| RF-CAT-009 | Nexus debe permitir sólo al Administrador del sistema establecer la nueva existencia de un material mediante un ajuste trazable, con motivo y observaciones, conforme a `RF-ADJ-001`. | Implementado |
| RF-CAT-010 | Nexus debe permitir al Personal de almacén o al Administrador del sistema crear un proveedor con razón social, nombre comercial y estado activo o inactivo. Debe asignarle un código único; el acceso contextual de Almacén sigue sus criterios. | Implementado |
| RF-CAT-011 | Nexus debe permitir al Administrador del sistema de Sistemas actualizar los datos admitidos y el estado activo de un proveedor sin eliminar sus relaciones o historia. | Implementado |
| RF-CAT-012 | Nexus debe rechazar una oferta de proveedor duplicada sin modificar sus datos, existencia ni costo. | Implementado |
| RF-CAT-013 | Nexus debe permitir al Personal de almacén o al Administrador del sistema crear un cliente con nombre y estado activo o inactivo. El acceso contextual de Almacén sigue sus criterios. | Implementado |
| RF-CAT-014 | Nexus debe permitir al Administrador del sistema de Sistemas actualizar los datos admitidos y el estado activo de un cliente sin eliminar sus relaciones o historia. | Implementado |
| RF-CAT-015 | Nexus debe permitir al Personal de almacén o al Administrador del sistema crear una merma con datos propios a partir de un material y proveedor usados como plantilla. | Implementado |
| RF-CAT-016 | Nexus debe impedir que una edición de merma cambie su proveedor, presentación, unidad de medida o dimensiones, para conservar su identidad física. | Implementado |
| RF-CAT-017 | Nexus debe permitir al Personal de almacén o al Administrador del sistema actualizar el stock mínimo, costo unitario máximo y estado activo de una merma. La edición conserva el nombre, las existencias y el historial conforme a `RF-MER-003`. | Implementado |
| RF-CAT-018 | Nexus debe permitir sólo al Administrador del sistema establecer la nueva existencia de una merma mediante un ajuste trazable, con motivo y observaciones, conforme a `RF-ADJ-001`. | Implementado |
| RF-CAT-019 | Nexus debe permitir al usuario operativo autorizado consultar unidades de medida activas para las operaciones que las requieren; su mantenimiento se rige por `RF-CAT-022` a `RF-CAT-024`. | Implementado |
| RF-CAT-020 | Nexus debe permitir al usuario autorizado consultar motivos de ajuste activos para las operaciones que los requieren; su mantenimiento se rige por `RF-CAT-022` a `RF-CAT-024`. | Implementado |
| RF-CAT-021 | Nexus debe permitir al usuario autorizado consultar estados de cumplimiento activos; su mantenimiento se rige por `RF-CAT-022` a `RF-CAT-024` y no permite asignar libremente el estado de un documento. | Implementado |
| RF-CAT-022 | Nexus debe permitir sólo al Administrador del sistema de Sistemas abrir y consultar las pantallas de los seis catálogos auxiliares administrables. | Implementado |
| RF-CAT-023 | Nexus debe permitir al Administrador del sistema autorizado crear una entrada activa o inactiva en Áreas, Roles, Presentaciones, Unidades de medida, Motivos de ajuste o Estados de cumplimiento, capturando únicamente los campos admitidos para el recurso. | Implementado |
| RF-CAT-024 | Nexus debe permitir al Administrador del sistema autorizado editar los datos admitidos y el estado activo de una opción de los seis catálogos auxiliares; debe rechazarse un recurso o dato no admitido sin modificar el catálogo. | Implementado |
| RF-CAT-025 | Los usuarios autorizados pueden consultar y buscar consumibles por artículo, con el stock y el mínimo sumados entre ofertas y proveedores activos. **Por proveedor** permite filtrar ofertas y ejecutar las acciones autorizadas. La consulta conserva las existencias. | Implementado |
| RF-CAT-026 | Nexus debe permitir al Personal de almacén o al Administrador del sistema crear un consumible y su oferta de proveedor con presentación y unidad explícitas, con medida por pieza para las presentaciones KILOGRAMOS y METRO LINEAL (Base = 1, Altura = 1 y presentación KILOGRAMOS o METRO LINEAL); su existencia inicial sigue las variantes de alta directa y desde compra de los criterios de `RF-CAT-006`. | Implementado |
| RF-CAT-027 | Nexus debe permitir al Personal de almacén o al Administrador del sistema editar el stock mínimo, el costo máximo y el estado de una oferta de consumible desde Existencias; el nombre se edita en Artículos. Ninguna de estas acciones cambia el tipo ni la existencia. | Implementado |
| RF-CAT-028 | Nexus debe permitir al Personal de almacén o al Administrador del sistema retirar una oferta de consumible cuando su existencia sea cero y no haya compras, salidas ni otros registros de inventario para ese artículo y proveedor; conserva la identidad del artículo y los documentos históricos, incluso al retirar la última oferta. | Implementado |
| RF-CAT-029 | Nexus debe permitir al Administrador del sistema ajustar la existencia de un consumible mediante motivo y observaciones, conservando el ajuste y movimiento trazables; un recurso de otro tipo debe rechazarse. | Implementado |

| RF-CAT-030 | Nexus debe permitir al Personal de almacén y al Administrador con material-catalogs:manage consultar, buscar y paginar la tabla Material desde Almacén → Artículos, con filtros combinables por tipo, presentación y unidad de medida, incluyendo ambos tipos sin ofertas duplicadas; crear identidades sin proveedor, costo ni stock, y editar todos sus datos con expectedVersion mientras no tengan proveedores vinculados. Con proveedor vinculado, el nombre puede editarse y el tipo puede cambiar sin operaciones pendientes. Las especificaciones físicas quedan protegidas. Compras, salidas, ajustes y movimientos conservan el tipo histórico. Puede eliminar el artículo si no tiene proveedores vinculados ni referencias de inventario. | Implementado |
| RF-CAT-031 | El alta en Almacén debe seleccionar artículo y proveedor por ID y capturar stock mínimo, costo máximo, disponibilidad, cantidad inicial y observaciones. La identidad procede del catálogo; el modal auxiliar usa el catálogo de materiales para registrar el artículo faltante, sin requerir proveedor previo ni crear existencias o vínculo hasta confirmar el formulario principal. | Implementado |
| RF-CAT-032 | Nexus debe permitir a quien administre Artículos importar un XLSX de alta o edición de catálogo. La edición conserva ID y versión y, con proveedor vinculado, protege presentación, unidad y medidas. La reclasificación exige que no haya operaciones pendientes. Se valida todo el lote antes de confirmar. Un error impide aplicar cualquier fila. La importación opera sobre la tabla Material. | Implementado |
| RF-CAT-033 | Sistemas, con permiso `clients:merge`, puede revisar candidatos por nombre normalizado, elegir el cliente activo que se conserva y confirmar la unificación con motivo y vista previa vigente. Nexus reasigna los folios, retira el duplicado y registra la auditoría en una sola transacción. | Implementado |
| RF-CAT-034 | Administración del sistema y responsables de almacén con `materials:merge` pueden revisar hasta cinco sugerencias con nombres casi idénticos al elegir el origen. La búsqueda considera equivalentes los espacios entre un número y su unidad, como `3 mm` y `3mm`. El usuario elige el destino sugerido o lo busca manualmente y revisa su compatibilidad antes de unificar. La operación sólo procede si tipo, presentación, unidad y medidas coinciden. El artículo elegido como destino permanece; las referencias se reasignan y las ofertas del mismo proveedor consolidan existencias y cantidades convertidas por suma, máximos de costo y stock mínimo, y estado activo si cualquiera estaba activo. La confirmación requiere motivo y vista previa vigente, y registra auditoría en la misma transacción. | Implementado |
| RF-CAT-035 | Nexus asigna un SKU interno por artículo y otro por oferta. Almacén y Sistemas con permiso de Artículos preparan y abren la impresión del libro Code 128 con una sola acción. El libro agrupa por familia y variante. Cada consumible tiene una sola etiqueta para Compras y Salidas. Los materiales se imprimen por artículo en Compras y por oferta activa de proveedor activo en Salidas. **Opciones avanzadas** reúne los filtros de nombre, proveedor y SKU interno completo o por prefijo. El filtro de proveedor aplica a materiales en Salidas. **Códigos internos**, en la edición del artículo, permite cambiar su código o el de una oferta. Las etiquetas anteriores conservan su identidad. | Implementado |
| RF-CAT-036 | Almacén y Sistemas pueden usar **SKU / Código** en Compras y Salidas de materiales y consumibles. El campo se sincroniza con el selector por nombre. La escritura sugiere por nombre o prefijo de código y Enter resuelve el texto exacto, incluidos los ceros iniciales. En Compras se prioriza el `NX-ART` y se admiten códigos externos del proveedor seleccionado. Una lectura desconocida muestra un aviso. Con permiso de Compras, el usuario puede abrir **Vincular código** para asociar una etiqueta externa verificada. Salidas utiliza el `NX-INV` para seleccionar artículo y proveedor. La cantidad, el costo en Compras y las confirmaciones conservan el flujo de captura. | Implementado |

## Criterios de alta de artículos

- **CA-RF-CAT-006-1:** en el alta directa se requieren costo máximo y existencia
  inicial no negativos; se conserva el ajuste inicial con sus observaciones.
- **CA-RF-CAT-006-2:** desde una compra no se solicitan costo máximo, existencia
  inicial, stock mínimo, estado de oferta, motivo ni observaciones de ajuste. Se registra o recupera
  sólo la identidad del catálogo; la oferta y su existencia se crean al confirmar la compra.
  La recepción actualiza el costo máximo según
  `CA-RF-REC-007-3`. La configuración manual del costo se realiza en Almacén.
- **CA-RF-CAT-006-3:** si la identidad ya existe para otro proveedor, se reutiliza y se
  crea únicamente la oferta nueva en el alta directa; si esa oferta ya existe, el alta directa se rechaza sin modificarla. El alta desde compra devuelve la identidad existente sin crear otra oferta.
- **CA-RF-CAT-026-1:** las mismas variantes se aplican al consumible con clasificación
  explícita y con medida por pieza para las presentaciones KILOGRAMOS y METRO LINEAL (Base = 1, Altura = 1 y presentación KILOGRAMOS o METRO LINEAL); su unidad de medida no está restringida a «pieza».
- El costo máximo puede ser cero sólo en el alta inicial. La edición y el uso en
  salidas requieren un costo mayor que cero. La recepción eleva el costo máximo cuando corresponde y las correcciones de compras no lo modifican.

## Criterios de alta comercial

- **CA-RF-CAT-010-1:** Almacén inicia el alta desde el selector de proveedor de un
  material, consumible o compra autorizada. Al confirmar, vuelve a la captura con
  el nuevo proveedor seleccionado y los datos principales conservados.
- **CA-RF-CAT-013-1:** Almacén inicia el alta desde el selector de cliente de una
  salida autorizada. Al confirmar, vuelve a la salida con el cliente seleccionado
  y la captura conservada.
- **CA-RF-CAT-013-2:** Directorio, Salidas y el reporte comparan nombres de cliente
  sin acentos, mayúsculas ni espacios repetidos. Distinguen ñ de n y conservan el
  nombre capturado. El alta, el cambio de nombre y la reactivación rechazan una
  coincidencia con otro registro, incluso si está inactivo. Los duplicados previos
  conservan sus documentos hasta su revisión.
- Las páginas independientes, su edición y reportes requieren el acceso de Sistemas
  definido en [Actores y responsabilidades](../03-actors-and-system-responsibilities.md#alta-contextual-de-clientes-y-proveedores).

Las [equivalencias históricas](../05-requirement-traceability-rules.md#equivalencias-de-requisitos)
identifican los requisitos que describen una misma garantía de merma.

Para presentaciones KILOGRAMOS o METRO LINEAL, el alta del consumible define Base = 1 y Altura = 1, con presentación KILOGRAMOS o METRO LINEAL. La conversión conserva la cantidad comprada. Los nombres de presentación y unidad se guardan en mayúsculas.

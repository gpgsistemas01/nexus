# Diseño de pruebas: Salidas

## Salidas de Materiales, Consumibles y Mermas

| ID de diseño     | Requisito / riesgo                                                                           | Nivel y técnica                                                                                                                | Condición que se cubrirá                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Casos asociados                                                                                                                                                                                                                                                                        |
| ---------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DP-VUE-ISS-001` | RF-VUE-010 y RD-VUE-007; estados de salida                                                   | Unitario y navegador; particiones por recurso y permiso                                                                        | Rutas Vue y menú protegido, API de cada recurso, rechazo de tipos cruzados y éxito de otro recurso. Una cantidad surtida `null` de Materiales/Consumibles se adapta a cero; ausentes, negativos o texto inválido se rechazan. Mermas exige un número. Sin permiso no accede ni muestra surtido.                                                                                                                                                                                                                                                                                                                                                                                                                                  | [issueTest.ts](../../../tests/unit/modules/issues/issueTest.ts); [issues.spec.ts](../../../tests/e2e/issues.spec.ts)                                                                                                                                                                   |
| `DP-VUE-ISS-002` | RF-VUE-010; estados de salida                                                                | Unitario y navegador; transición pendiente → surtido → devolución y fronteras de cantidad                                      | Pendiente permite detalles; después sólo encabezado. Surtido exige selección, cantidad de entrega positiva dentro del pendiente y proyecto. Dos entregas de un rollo completan una partida de dos rollos; donde la presentación admite fracciones, 0.5, 0.5 y 1 completan una partida de 2. El proyecto 250 conserva la diferencia negativa y cada envío lleva el acumulado leído. Devolución bloquea mayor al saldo leído, permite saldo exacto y conserva captura tras rechazo.                                                                                                                                                                                                                                                | [CP-VUE-ISS-002-01](../cases/cp-vue-iss-002-01.md); [CP-VUE-ISS-002-02](../cases/cp-vue-iss-002-02.md); [CP-VUE-ISS-002-03](../cases/cp-vue-iss-002-03.md)                                                                                                                             |
| `DP-VUE-ISS-007` | `CA-RF-ISS-001-2`; costos y totales de salida                                                | Unitario y navegador; restricciones por permiso, escritorio/móvil y transición entrega → devolución                            | El costo máximo unitario se presenta después de Conversión. La valoración conserva las fracciones, resta lo devuelto y excluye partidas canceladas. Una cuenta operativa consulta cantidades sin ver importes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | [issueTest.ts](../../../tests/unit/modules/issues/issueTest.ts); [issues.spec.ts](../../../tests/e2e/issues.spec.ts)                                                                                                                                                                   |
| `DP-VUE-ISS-003` | RF-VUE-010 y CA-RF-ISS-004-1; captura y agrupación                                           | Unitario y navegador; decisiones de payload y selección                                                                        | Agregar el mismo par material/proveedor en partidas directas o de rollos completos suma cantidades y conversión sin mutar el detalle anterior; otro proveedor conserva una fila distinta. El surtido envía sólo los IDs pendientes seleccionados; desmarcar limpia Cantidad de proyecto. Las escrituras no envían saldos derivados. Abrir o mover el foco no valida sin captura. En alta y edición de Materiales se incluyen ofertas material-proveedor con stock cero; Consumibles y Mermas conservan el filtro positivo.                                                                                                                                                                                                                 | [issueTest.ts](../../../tests/unit/modules/issues/issueTest.ts); [detailEntry.spec.ts](../../../tests/e2e/detailEntry.spec.ts); [issues.spec.ts](../../../tests/e2e/issues.spec.ts)                                                                                                   |
| `DP-VUE-ISS-004` | RF-VUE-010; estados de salida                                                                | Unitario y navegador; filtros aplicados, fronteras de captura, exportación y escritorio/móvil                                  | Excel conserva filtros sin paginación. Cliente/área limpian dependencias y conservan filtros operativos de personas y proyecto interno. Proyecto admite hasta 10 caracteres y observaciones hasta 500. Presentación se consulta y limpia al agregar; el alta de cliente se ofrece sólo dentro del selector. Columnas y cantidades visibles según alta, surtido o devolución. En Mermas se separan Conversión, Surtido registrado, Captura de surtido y Devolución según la operación; Área del listado sólo para Almacén/Sistemas. Consultar es la única acción de cada fila. Editar y Surtir aparecen en la consulta según permisos y la devolución se ofrece por partida elegible. La consulta conserva sus acciones en móvil. | [issueTest.ts](../../../tests/unit/modules/issues/issueTest.ts); [issues.spec.ts](../../../tests/e2e/issues.spec.ts)                                                                                                                                                                   |
| `DP-VUE-ISS-005` | RF-VUE-010; selector de área fuera del alcance del usuario o precarga que altera una edición | Unitario y navegador; particiones cero/una/varias áreas, página parcial y búsqueda; transiciones error/reintento y cancelación | Consulta `context=issues`. Una única opción disponible en respuesta completa sin búsqueda precarga y bloquea el área; varias áreas o un resultado de búsqueda conservan la selección. La edición no cambia área/solicitante/proyecto. Limpiar filtros mantiene el área obligatoria; el payload conserva su ID. El servidor verifica por separado el acceso ante manipulación.                                                                                                                                                                                                                                                                                                                                                    | [CP-VUE-ISS-005-01](../cases/cp-vue-iss-005-01.md); [issueDepartmentsTest.ts](../../../tests/unit/modules/issues/issueDepartmentsTest.ts); [issueTest.ts](../../../tests/unit/modules/issues/issueTest.ts); [manualProfilesTest.ts](../../../tests/unit/tooling/manualProfilesTest.ts) |

La cobertura de cliente vive en `tests/unit/modules/issues/issueTest.ts` y
`tests/e2e/issues.spec.ts`. Reutiliza fixtures y el transporte de prueba existentes;
los dobles HTTP no demuestran persistencia. El backend mantiene las integraciones
de salidas, devoluciones y concurrencia con base aislada.

Las pruebas de conversión distinguen una diferencia real de una diferencia por
redondeo. Una conversión de `10.615` frente a `10.62` da `0.00`. Frente a `10.70`
da `-0.08`. El reporte Excel aplica esos mismos operandos redondeados.

`CA-RF-VUE-010-6` cubre la selección de área al elegir un coordinador de GPG
INTERNO. Las pruebas unitarias comprueban asignación única, múltiple, fuera de
alcance y área bloqueada. El recorrido de Chromium verifica área, proyecto y
habilitación de Solicitante cuando el área está fuera de la página inicial.

`CA-RF-CAT-013-2` verifica en `issues.spec.ts` que una búsqueda sin acentos y
con espacios repetidos ofrece el cliente existente con su nombre registrado.

`DP-VUE-ISS-004` cubre el alta de proveedor externo con el catálogo vacío. El
[recorrido de Chromium](../../../tests/e2e/issues.spec.ts) verifica el área heredada
en el alta rápida, el filtro por área, el cambio entre tipos de solicitante, la
gestión desde Directorio comercial y el foco al guardar sin proveedor o sin área.
La tabla y las fichas muestran al proveedor externo una vez y conservan el área.
La navegación sin permiso oculta el acceso y rechaza la ruta directa.

`DP-VUE-ISS-003` verifica que la fila de captura sólo valida al pulsar
**Agregar**. Guardar un alta o actualizar una salida envía las partidas de la tabla
aunque la fila de captura esté incompleta. Al agregar una partida, el foco vuelve al selector. La edición muestra la marca de las partidas surtidas.

Para `CA-RF-VUE-010-7`, el recorrido de Salidas comprueba que cada opción muestra
en una línea el artículo, proveedor y stock destacado, incluida una oferta de
Materiales con stock cero; también comprueba su selección al editar. El nombre se
abrevia tras elegir. Las pruebas unitarias cubren rollos, piezas, kilos, metros
lineales, saldo cero y saldos ausentes. El stock se actualiza al
reabrir y durante la consulta visible. Se comprueba que la búsqueda y las
partidas y páginas cargadas se conservan, que las lecturas no se solapan y que el refresco se pausa
al cerrar el selector u ocultar la pestaña.

`DP-VUE-ISS-003` cubre también `CA-RF-ISS-002-4` y la excepción a la
agrupación de `CA-RF-ISS-004-1`. El [recorrido de ambos perfiles](../../../tests/e2e/issues.spec.ts)
comprueba las casillas de kilos y metros lineales, la base del rollo de sólo
lectura, dos tiras iguales en renglones separados y el recálculo del sobrante
al reasignar una tira y el aviso de ingreso a Mermas. La [prueba unitaria](../../../tests/unit/modules/issues/issueTest.ts)
comprueba la cantidad convertida y la captura sucesiva sin volver a seleccionar
el artículo. Los efectos persistidos remiten a
[`CP-INT-ISS-ROLL-001`](../../../../back/docs/testing/automated-test-case-index.md#cortes-de-rollo-en-salidas).

`DP-VUE-ISS-002` verifica que las salidas parciales y surtidas muestran el proyecto
registrado y permiten editar sólo el encabezado. El alta con surtido envía la
cantidad de proyecto capturada; si se deja vacía, usa la conversión redondeada a
dos decimales (`CP-INT-ISS-010`). [Recorridos de Salidas](../../../tests/e2e/issues.spec.ts).

`CA-RF-ISS-006-2` verifica **Agregar detalles** en un documento surtido, con
encabezado de sólo lectura y envío exclusivo de partidas nuevas. Tras el alta
queda habilitado el surtido del pendiente. [Recorrido de Salidas](../../../tests/e2e/issues.spec.ts).

`DP-VUE-ISS-002` incluye las partidas canceladas: editar no ofrece eliminarlas en
ninguno de los tres recursos. El composable conserva partidas canceladas y ya
surtidas incluso ante una llamada directa a quitar; retirar una pendiente
conserva el historial y el documento original.

## Entregas históricas

| Diseño           | Requisito / riesgo                                                                          | Nivel y técnica                                                                                                                     | Condición observable                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Casos                                              |
| ---------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| `DP-VUE-ISS-006` | `RF-VUE-010`, `RF-ISS-009`: duplicación por desconexión o declarar una entrega sin revisión | Unitario/transporte y Chromium; decisiones de permiso/declaración y transición selección → confirmación incierta → recarga → recibo | Pendientes y parcialmente surtidas cargan automáticamente con hora actual como corte, sin captura de fecha ni filtro de folio/proyecto. Hasta 100 seleccionadas con revisión original. La casilla del encabezado agrega salidas de la página visible hasta completar 100. Al quitar su selección conserva los folios de las demás páginas y sus revisiones. Filas alternables individualmente. Declaración obligatoria; sin permiso no hay acción. Reintento conserva comando/clave y recupera recibo. Procedencia visible y devolución histórica exige entrada física actual. | [CP-VUE-ISS-006-01](../cases/cp-vue-iss-006-01.md) |

La paginación histórica usa la tabla compartida y 100 registros por página: con 101
salidas se ven 100 y 1, con rango y total visibles en escritorio y móvil. La selección
se conserva al navegar. El total cuenta sólo salidas con partidas realmente pendientes,
antes de paginar; se excluyen detalles cancelados, completos o marcados surtidos.
La integración HTTP cubre los tres recursos y el saldo suministrado nulo.

`DP-VUE-ISS-006` incluye un recibo incompleto después de confirmar: el adaptador
lanza `ApiError` local y el coordinador conserva captura/clave; recuperar confirma
la misma captura y limpia el pendiente únicamente al recibir un recibo válido.

`DP-VUE-ISS-002` comprueba la recuperación de una devolución total tras recargar
el listado. Las integraciones PostgreSQL repiten altas surtidas y devoluciones
en los tres contextos y verifican cantidades y movimientos.
[issues.spec.ts](../../../tests/e2e/issues.spec.ts),
[goodsIssueControllerDbTest.js](../../../../back/tests/integration/controllers/goodsIssueControllerDbTest.js)
y [wasteIssueControllerDbTest.js](../../../../back/tests/integration/controllers/wasteIssueControllerDbTest.js).

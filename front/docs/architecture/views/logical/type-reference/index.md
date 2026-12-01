# Referencia de contratos TypeScript

Generado desde `src/` con `npm run docs:generate`. No editar manualmente.

Se inspeccionan 215 archivos TS/SFC y se describen 276 contratos declarados.

| Ámbito | Contratos | Miembros directos |
| --- | --- | --- |
| [app](app.md) | 11 | 26 |
| [auth](auth.md) | 11 | 22 |
| [catalogs](catalogs.md) | 15 | 64 |
| [directory](directory.md) | 12 | 35 |
| [identity](identity.md) | 21 | 82 |
| [issues](issues.md) | 57 | 281 |
| [movements](movements.md) | 10 | 40 |
| [purchases](purchases.md) | 36 | 178 |
| [warehouse](warehouse.md) | 43 | 232 |
| [shared](shared.md) | 60 | 202 |

## Alcance y notación

Incluye interfaces, aliases, clases, enums y contratos tipados de props, eventos y slots declarados en `src/`.
Cada contrato conserva su nombre, fuente y firmas. Los objetos anónimos y callbacks permanecen en la declaración que los contiene.
Las uniones, intersecciones y utilidades como Pick, Record o ReturnType se presentan tal como están escritas, sin expandirlas en estructuras inferidas.
Las tablas relacionan sólo contratos propios mencionados en las propiedades, parámetros, aliases y cláusulas extends/implements. Los tipos externos conservan su nombre dentro de las firmas.
La organización por ámbito sigue las carpetas de `src/`. Los retornos sin anotación se consultan en el código y en su referencia de exports.
Los [modelos estructurales](../class-and-type-models/index.md) presentan los diagramas seleccionados por responsabilidad; esta referencia reúne las declaraciones para consulta.

# Nexus · Frontend Vue

Cliente web construido con Vue 3, TypeScript, Composition API y Vite. Presenta los
flujos de inventario, compras, salidas, movimientos, catálogos, personas, usuarios,
clientes y proveedores según los permisos de la cuenta.

## Inicio local

Sigue la [guía de inicio local de Nexus](docs/development/01-getting-started.md)
para preparar la API, Vue y PostgreSQL. Las pruebas, las capturas y el despliegue
se consultan en [Desarrollo](docs/development/index.md).

## Cómo está construido

El [índice de documentación](docs/index.md) responde dónde encontrar reglas del
producto, arquitectura y contratos, pruebas y manuales. La
[arquitectura Vue](docs/architecture/index.md) describe navegación, componentes,
procesos, estado y comunicación con la API.

Las fuentes Markdown están en `docs/`. Los contratos TypeScript compartidos se
originan en `back/src/shared/`; Vite los incorpora durante la compilación. Los
comandos para validar y exportar documentación están en la sección de desarrollo.

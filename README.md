# Nexus

Sistema de control operativo para inventario, compras, salidas y movimientos.
El backend Express y Prisma está en `back/`; el cliente Vue 3 y TypeScript está
en `front/`.

## Inicio local

La [guía de inicio local](front/docs/development/01-getting-started.md) reúne los
pasos para instalar dependencias, configurar PostgreSQL y arrancar la API y Vue.

## Despliegue en HostGator

El destino de producción es un VPS Linux de HostGator. `compose.vps.yml` reúne
Nginx con Vue y HTTPS, la API y PostgreSQL persistente. Render y Supabase se
mantienen durante la transición. Consulta la [guía de despliegue y operación](back/docs/architecture/views/physical/01-system-runtime-and-deployment.md#despliegue-con-docker-compose-en-un-vps)
y el [procedimiento de respaldo y recuperación](back/docs/architecture/views/physical/03-supabase-backup-and-restore.md#respaldar-y-restaurar-el-vps).

## Documentación

- [Comandos de desarrollo y pruebas](front/docs/development/00-commands.md).
- [Arquitectura backend](back/docs/architecture/index.md) y [arquitectura Vue](front/docs/architecture/index.md).
- [Manuales de usuario](front/docs/user-manual/index.md).
- [Requisitos y casos de uso](front/docs/requirements/index.md).

## Repositorio

```text
back/                 API Express, Prisma y documentación del backend
front/                Aplicación Vue y documentación del cliente
.github/workflows/    Integración continua
Dockerfile            Imagen del backend
docker-compose.yml    Backend local con Docker Compose
compose.vps.yml       Nexus completo en el VPS Linux de HostGator
```

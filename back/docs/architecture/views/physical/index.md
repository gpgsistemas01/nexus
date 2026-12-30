# Ejecución y despliegue de la API

## Contenido

Esta vista describe el proceso API, sus conexiones a PostgreSQL, el ciclo de vida y
las topologías de despliegue documentadas. El cliente Vue aparece como consumidor;
su construcción y alojamiento se mantienen en la documentación del frontend.

1. [Ejecución y despliegue de la API](01-system-runtime-and-deployment.md) cubre
   el proceso Node, PostgreSQL, el VPS de HostGator y el entorno transitorio.
2. [Separación de cuentas PostgreSQL para migraciones y aplicación](02-postgresql-runtime-and-migration-roles.md):
   aprovisionamiento, privilegios y recuperación operativa de migraciones.

3. [Respaldo y restauración de PostgreSQL](03-supabase-backup-and-restore.md) cubre
   las copias programadas del VPS, la restauración de prueba y el traslado desde Supabase.

El primer capítulo describe el proceso que atiende las rutas; el segundo detalla el
aprovisionamiento y la recuperación de migraciones. Las identidades PostgreSQL no
sustituyen las reglas de autenticación y autorización de la API.

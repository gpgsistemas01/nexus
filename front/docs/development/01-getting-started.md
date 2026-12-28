# Inicio local de Nexus

Ejecuta los comandos desde la raíz del repositorio, donde están `back/` y `front/`.

## 1. Prepara el entorno

Necesitas Git, npm, Node 24 LTS desde **24.15.0** y una base PostgreSQL de desarrollo.
Consulta las versiones admitidas en los manifiestos de [API](../../../back/package.json)
y [Vue](../../package.json). Para iniciar sesión necesitas una cuenta activa de Nexus
en esa base.

Si aún no tienes el repositorio, clónalo:

```bash
git clone --branch features https://github.com/gpgsistemas01/nexus.git
cd nexus
```

Instala las dependencias de ambas aplicaciones:

```bash
npm --prefix back ci --include=dev
npm --prefix front ci --include=dev
```

Repite la instalación al actualizar los archivos de dependencias.

## 2. Configura PostgreSQL y la API

Si ya tienes `back/.env`, conserva los valores de tu entorno de desarrollo.
Para una instalación nueva, crea el archivo con estos campos y sustituye
los datos de ejemplo:

```dotenv
NODE_ENV=development
DATABASE_URL=postgresql://usuario:contrasena@localhost:5432/nexus_dev?schema=public
JWT_SECRET_ACCESS=secreto-local-distinto-para-acceso
JWT_SECRET_REFRESH=secreto-local-distinto-para-renovacion
```

Usa dos secretos propios y distintos. Si la migración requiere una conexión
directa, agrega `DIRECT_URL` para la misma base. Mantén `back/.env` fuera de Git.

Confirma que la conexión apunta a tu base de desarrollo y aplica las migraciones:

```bash
npm --prefix back run db:migrate
```

El comando aplica migraciones pendientes y genera el cliente Prisma. Si el
esquema ya está al día y sólo falta generar el cliente, ejecuta
`npm --prefix back run db:generate`. Las pruebas con PostgreSQL usan
[una base aislada](../testing/06-test-files-and-credentials.md).

## 3. Arranca Nexus

1. En la primera terminal, ejecuta la API:

   ```bash
   npm --prefix back run dev
   ```

2. En una segunda terminal, ejecuta Vue:

   ```bash
   npm --prefix front run dev
   ```

3. Abre [Nexus](http://localhost:5173/inicio-sesion) e inicia sesión con tu cuenta.
   [Estado de la API](http://localhost:3000/health/ready) debe responder con HTTP 200.

Deja abiertas las dos terminales. Pulsa **Ctrl+C** en cada una para detener los
procesos. Para volver a iniciar, repite este paso.

## Configurar `front/.env.local` para Vue

Con la API en el puerto 3000 puedes usar la configuración predeterminada. Si
cambias `PORT` en `back/.env`, configura el mismo puerto en `front/.env.local`:

```dotenv
BACKEND_PROXY_TARGET=http://127.0.0.1:3001
```

Usa el origen de la API sin `/api`. Reinicia Vite después de cambiar el archivo.
La URL de Vue conserva el puerto 5173. Si necesitas un logotipo distinto,
`VITE_LOGIN_LOGO_URL` admite una ruta pública como `/logo.png` o una URL pública.
Mantén las credenciales en `back/.env`; los valores `VITE_*` se publican en Vue.

Para acceder desde otro equipo de la misma red, abre
`http://<IP_LOCAL_DEL_EQUIPO>:5173/inicio-sesion` y habilita el puerto 5173 en
el firewall local. El proxy sigue apuntando a la API desde el equipo que ejecuta Vite.

## Si el arranque falla

| Síntoma | Qué revisar |
| --- | --- |
| `ENOENT ... package.json` | Abre la raíz y ejecuta el comando con `--prefix back` o `--prefix front`. |
| `EBADENGINE` | Comprueba la versión de Node de la terminal. |
| `EADDRINUSE` | Libera el puerto que usa el proceso anterior o elige otro puerto y actualiza el proxy. |
| Falta `back/generated/prisma/client.ts` | Ejecuta `npm --prefix back run db:generate` y reinicia la API. |
| Vite informa `502` o `ECONNREFUSED` | Comprueba que la API responde en el puerto configurado y revisa `BACKEND_PROXY_TARGET`. |
| Prisma informa `tenant/user … not found` | Comprueba `DATABASE_URL` y, si usas Supabase, el usuario y host del [pooler del proyecto](https://supabase.com/kb/troubleshooting/tenant-or-user-not-found). |
| Nexus muestra `401` o `403` al operar | Revisa tu sesión y los permisos de tu cuenta. |

### Dependencias no resueltas en Vite

Si faltan módulos como `@fontsource-variable/inter/wght.css`, detén Vite,
repite `npm --prefix front ci --include=dev` y vuelve a iniciarlo. Para los
imports `@nexus/*`, conserva juntos `front/` y `back/` en el mismo repositorio.

## Otras formas de trabajar

- [Comandos de pruebas y compilación](00-commands.md).
- [API local con Grafana Alloy](../../../back/docs/development/local-development.md#arrancar-node-con-logs-en-grafana-cloud).
- [Configuración de despliegue](03-build-and-deployment.md).

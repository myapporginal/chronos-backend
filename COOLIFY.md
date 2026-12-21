# Despliegue del backend en Coolify

## 1. Crear PostgreSQL

En el mismo proyecto, ambiente, servidor y destino donde estará la API:

1. Crea un recurso **PostgreSQL** y conserva el acceso privado.
2. Inícialo y espera a que aparezca como healthy.
3. Copia los componentes de su URL interna: host, puerto, usuario, contraseña y base.
4. Configura backups programados antes de cargar información real.

## 2. Crear la aplicación

Crea una aplicación desde el repositorio `chronos-backend` y selecciona:

- Build Pack: `Dockerfile`
- Base Directory: `/`
- Dockerfile Location: `/Dockerfile`
- Ports Exposes: `8000`
- Dominio: por ejemplo `https://api.chronos.example.com`

No publiques el puerto 8000 directamente en el host; Coolify lo alcanza mediante su proxy.

## 3. Variables de entorno

Configura estas variables únicamente como variables de runtime:

```dotenv
NODE_ENV=production
PORT=8000
CORS_ORIGIN=https://chronos.example.com

DB_HOST=<host de la URL interna de PostgreSQL>
DB_PORT=5432
DB_USER=<usuario de PostgreSQL>
DB_PASSWORD=<contraseña de PostgreSQL>
DB_NAME=<base de datos de PostgreSQL>

JWT_SECRET=<secreto aleatorio largo y único>
JWT_EXPIRES_IN=86400

PRIVATE_STORAGE_PATH=/app/storage/private
RUN_MIGRATIONS=true
```

Genera `JWT_SECRET` fuera de Coolify, por ejemplo con `openssl rand -hex 64`, y guárdalo
como secreto. No uses los valores de `.env.example` en producción.

## 4. Almacenamiento persistente

En **Persistent Storage**, agrega un `Volume Mount` cuyo destino dentro del contenedor sea:

```text
/app/storage/private
```

Aquí se almacenan las evidencias privadas. El volumen persiste los redeploys, pero no reemplaza
un backup externo.

## 5. Health check y primer deploy

El Dockerfile ya incluye un health check en:

```text
GET http://localhost:8000/api/v1/health
```

Deja deshabilitado el health check del panel para usar el del Dockerfile. Si prefieres activarlo
en Coolify, configura puerto `8000` y path `/api/v1/health`.

En cada arranque se ejecutan únicamente las migraciones pendientes antes de iniciar Nest. Para
una operación manual, configura temporalmente `RUN_MIGRATIONS=false` y ejecuta dentro del
contenedor:

```bash
npm run migration:run:prod
```

Después del deploy verifica:

```bash
curl --fail https://api.chronos.example.com/api/v1/health
```

La documentación OpenAPI queda en `/api/docs`.

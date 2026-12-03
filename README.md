# Belleza y Relajación

Aplicación integrada con sitio público, API REST en Express, PostgreSQL, registro/login y panel privado para administrar servicios, clientes y reservas.

## Ejecutar localmente

Requisitos: Node.js 20 o posterior y una instancia PostgreSQL.

1. Crea una base de datos vacía en PostgreSQL.
2. Desde `belleza-relajacion-web`, instala dependencias con `npm install`.
3. Configura las variables de entorno a partir de `belleza-relajacion-web/.env.example`:
   - `DATABASE_URL`: URL de conexión de PostgreSQL.
   - `SESSION_SECRET`: cadena aleatoria larga y privada.
   - `PORT`: opcional; por defecto `3000`.
   - `DATABASE_SSL`: usa `true` si tu proveedor exige TLS.
4. Inicia el sitio con `npm start` y abre `http://localhost:3000`.
5. Registra la cuenta de administración en `acceso.html`. El cierre de sesión destruye la sesión del servidor y elimina la cookie `spa.sid`.

El esquema y unos servicios iniciales se crean automáticamente al arrancar. Las contraseñas se guardan con hash bcrypt; el panel requiere sesión y sus consultas SQL usan parámetros.

## Pruebas de flujo completo

Configura `TEST_DATABASE_URL` para apuntar a una base PostgreSQL de pruebas separada de producción y ejecuta `npm test`. La prueba cubre registro/login, cookie y logout, rutas sin autorización, datos vacíos, correo duplicado y operaciones CRUD de servicios, clientes y reservas. Si no se configura esa variable, Node informa que la prueba de integración quedó omitida.

## Render + PostgreSQL administrado

El repositorio existente es `JoseCarVal/ProyectoWeb`. El archivo `render.yaml` configura el servicio web, el directorio de la aplicación y una clave de sesión generada por Render. Para desplegar:

1. Crea una base PostgreSQL en Supabase o Render y copia su URL de conexión; usa una base persistente para datos reales.
2. En Render, crea un Blueprint desde el repositorio y selecciona `render.yaml`, ubicado en la raíz del repositorio.
3. Cuando Render solicite `DATABASE_URL`, pega la URL de PostgreSQL. Revisa `DATABASE_SSL`: Supabase normalmente requiere TLS; una conexión privada interna de Render puede no requerirlo.
4. Confirma los recursos/costos mostrados por el proveedor antes de aprovisionarlos. Render publica el servicio en un subdominio `onrender.com` con HTTPS; verifica `https://<dominio-asignado>/api/catalogo`.
5. No subas `.env`, contraseñas ni URLs privadas al repositorio.

El despliegue no se ha ejecutado desde este entorno porque requiere acceso a GitHub/Render y la decisión de visibilidad del repositorio. Antes de publicar, decide si `JoseCarVal/ProyectoWeb` será público o privado y sube los cambios desde Git.

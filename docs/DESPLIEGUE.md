# Despliegue del backend (FlightPHP + MySQL + proxy de APIs)

itch.io solo hospeda archivos estáticos, así que la carpeta `api/` se publica en un servidor propio con HTTPS. El frontend la encuentra con la variable `VITE_API_URL` del build.

Requisitos del servidor: HTTPS, PHP 8.x, MySQL/MariaDB (opcional: sin BD el proxy usa caché en archivos), cURL saliente y encabezados CORS.

## Despliegue usado: Render (Docker) + TiDB Cloud

Backend en producción: **https://practica-07-itchio.onrender.com** (`/health`).

- **Render** (*New → Web Service → Docker*, conectado al repo y a la rama `main`) construye el `Dockerfile` de la raíz, da HTTPS y redespliega en cada push. El plan gratuito se duerme tras ~15 min sin visitas y tarda 30–60 s en despertar: la primera visita entra en modo demo y la app ofrece volver a modo en vivo en cuanto el servidor responde. El disco es efímero, así que la caché en archivos se pierde al dormir; con MySQL conectado la caché persiste.
- Render no ofrece MySQL gratuito (su base gratuita es PostgreSQL), por eso la base va en **TiDB Cloud** (sección 1-bis).
- Variables de entorno en Render (*Environment → Add Environment Variable*, luego *Save, rebuild, and deploy*): `DB_HOST`, `DB_PORT=4000`, `DB_NAME=observatorio`, `DB_USER`, `DB_PASS`, `DB_SSL_CA=sistema`.

## Otras opciones: Koyeb (Docker desde GitHub) + MySQL en la nube

Se eligió así por tres razones:

- **Koyeb** despliega el `Dockerfile` del repo en cada push y no tiene el sistema anti-bots de InfinityFree, que bloquea los `fetch` desde el iframe de itch.io.
- Koyeb no incluye MySQL, así que la base va en un servicio aparte con plan gratuito: **Aiven for MySQL** (MySQL 8 real) o **TiDB Cloud Serverless** (compatible con MySQL).
- Si la base de datos no está disponible, el proxy sigue funcionando con caché en archivos, y el frontend tiene el modo demo.

### 1. Base de datos (Aiven)

1. Crea una cuenta en aiven.io y un servicio **MySQL** con el plan **Free**.
2. En *Connection information* anota `Host`, `Port`, `User` (avnadmin), `Password` y `Database` (defaultdb), y descarga el **CA certificate** (`ca.pem`).
3. Genera el SQL sin `CREATE DATABASE` ni `USE`:
   ```bash
   npm run sql:hosting
   ```
4. Impórtalo con el script de PHP, que usa la misma conexión PDO que el backend (cambia los valores):
   ```bash
   C:/xampp/php/php.exe scripts/importar-bd.php --host=HOST --port=PUERTO --user=avnadmin --pass=CLAVE --db=defaultdb --ca=ca.pem
   ```
   Al terminar muestra las filas de cada tabla: 5 especies, 35 umbrales, 10 ubicaciones, 3 simulaciones y 10 análisis. Se recomienda este método porque el cliente `mysql` de XAMPP es MariaDB y suele fallar contra MySQL 8 en la nube con el error `caching_sha2_password`. También puedes importar `release/instalar_hosting.sql` con DBeaver, HeidiSQL o MySQL Workbench.

### 1-bis. Alternativa: TiDB Cloud (compatible con MySQL)

1. Crea una cuenta en tidbcloud.com y un clúster **Starter** (gratuito). Elige la región AWS más cercana.
2. En el clúster entra a **SQL Editor** y ejecuta `CREATE DATABASE observatorio;`.
3. En **Connect** elige *Connect with: General*, genera la contraseña y anota `HOST`, `PORT` (4000), `USERNAME` (con el formato `xxxxxxxx.root`) y la contraseña. Descarga el **CA cert** (`isrgrootx1.pem`).
4. Genera el SQL e impórtalo:
   ```bash
   npm run sql:hosting
   ```
   ```bash
   C:/xampp/php/php.exe scripts/importar-bd.php --host=HOST --port=4000 --user=USUARIO --pass=CLAVE --db=observatorio --ca=isrgrootx1.pem
   ```
5. En Koyeb usa `DB_NAME=observatorio`, `DB_PORT=4000` y `DB_SSL_CA=sistema`. TiDB usa un certificado público (Let's Encrypt), que ya viene en la imagen de Docker.

### 2. Servicio web (Koyeb)

1. Crea una cuenta en koyeb.com, que pide verificación.
2. Elige **Create Web Service → GitHub**, selecciona el repo `practica-07-itchio` y la rama `main`.
3. En **Builder** elige **Dockerfile**: Koyeb usa el `Dockerfile` de la raíz, que solo copia `api/`.
4. En **Instance** elige **Free**.
5. En **Ports** pon `8000`, HTTP.
6. En **Health checks** pon HTTP con la ruta `/health`.
7. En **Environment variables** configura (usa *Secret* para la contraseña y el certificado):

   | Variable | Valor |
   |---|---|
   | `DB_HOST` | host de Aiven/TiDB |
   | `DB_PORT` | puerto (Aiven usa uno distinto de 3306) |
   | `DB_NAME` | `defaultdb` |
   | `DB_USER` | `avnadmin` |
   | `DB_PASS` | contraseña (Secret) |
   | `DB_SSL_CA` | contenido completo de `ca.pem` (Secret), o `sistema` en TiDB |
   | `CONTACTO` | correo real para el User-Agent de Nominatim (opcional) |
   | `CORS_ORIGINS` | opcional; por defecto `https://*.itch.zone,https://*.hwcdn.net,https://itch.io,…` |

8. Pulsa **Deploy**. La URL queda como `https://NOMBRE-ORG.koyeb.app`.
9. Comprueba en el navegador `https://NOMBRE-ORG.koyeb.app/health`. Debe responder con `"ok": true` y `"mysql": true`.

> Render funciona con el mismo Dockerfile (*New → Web Service → Docker*), pero el plan gratuito se duerme y tarda 30–60 s en despertar. En ese caso, la primera visita entra en modo demo y el botón "Reintentar conexión" vuelve al modo en vivo.

## Alternativa: InfinityFree (hosting compartido)

1. Crea una cuenta y un sitio, y activa el SSL gratuito.
2. Crea una base MySQL e importa `release/instalar_hosting.sql` desde phpMyAdmin.
3. Sube el **contenido** de `api/` a `htdocs/` por FTP o con el administrador de archivos, junto con `.htaccess` y `lib/`.
4. Copia `config.example.php` como `config.php` y escribe los datos de la base en lugar de las variables de entorno.
5. **Haz la prueba de `/health` desde itch.io.** InfinityFree tiene un sistema anti-bots que responde con una página HTML que carga `aes.js` y exige una cookie. Desde el navegador directo el sitio se ve bien, pero el `fetch` del iframe recibe ese HTML en lugar de JSON. Si pasa eso, usa Koyeb.

## Conectar el frontend

1. Escribe la URL en `.env.production`:
   ```
   VITE_API_URL=https://NOMBRE-ORG.koyeb.app
   ```
2. Genera el zip:
   ```bash
   npm run release
   ```
3. Sube `release/observatorio-cultivos-v1.0.0.zip` a itch.io. Los pasos están en [ITCHIO.md](ITCHIO.md).

## Prueba obligatoria de /health (para la entrega)

1. Abre el proyecto en itch.io y entra al juego.
2. Abre las DevTools (F12) → **Console**. En el selector de contexto, arriba de la consola, elige el iframe (`html-classic.itch.zone` o `index.html`). Así la prueba se hace desde el mismo origen que la app.
3. Ejecuta (cambia la URL):
   ```js
   fetch('https://NOMBRE-ORG.koyeb.app/health').then(r => r.json()).then(console.log)
   ```
4. El resultado esperado es un objeto con `ok: true`, `mysql: true` y `origen: "https://html-classic.itch.zone"`. Toma la captura.
5. En la pestaña **Network**, abre la petición `health` y verifica que el encabezado `Access-Control-Allow-Origin` sea el dominio de itch.io. Esa captura demuestra que no hay errores de CORS.

## Verificación local de CORS

```bash
curl -i -H "Origin: https://html-classic.itch.zone" https://NOMBRE-ORG.koyeb.app/health
```

```bash
curl -i -X OPTIONS -H "Origin: https://html-classic.itch.zone" -H "Access-Control-Request-Method: POST" https://NOMBRE-ORG.koyeb.app/geo/analisis
```

La primera debe incluir `Access-Control-Allow-Origin: https://html-classic.itch.zone`; la segunda debe responder `204 No Content`. Un origen que no esté en la lista no recibe el encabezado, y el navegador bloquea la respuesta.

# Práctica 07 - Observatorio Global de Cultivos en itch.io

**Autores:** Chavarin & Godinez
**Materia:** Bioinformática y Biología Computacional Avanzados · Profesor José Luis David Bonilla Carranza

Publicación del Observatorio Global de Cultivos de la [Práctica 06](https://github.com/MGGodo/practica-06-geovisualizacion) como producto público: un globo 3D (Three.js) donde se consulta en cualquier punto del planeta clima (NASA POWER, Open-Meteo), suelo (SoilGrids) y biodiversidad (GBIF) reales, se calcula la idoneidad para el agave y se simulan 7 años de crecimiento.

| | |
|---|---|
| Proyecto en itch.io | https://chavarin69.itch.io/observatorio-global-de-cultivos |
| Backend (Render + TiDB Cloud) | https://practica-07-itchio.onrender.com/health |
| Build descargable | [Releases](../../releases) → `observatorio-cultivos-v1.0.0.zip` |

## Arquitectura de tres capas

```
┌─────────── itch.io (iframe, HTTPS) ───────────┐
│ Build estático de Vite (index.html en la raíz)│
│ Three.js · Chart.js · motor agronómico en JS  │
│ data/demo.json  ← capa de respaldo (demo)     │
└──────────────┬────────────────────────────────┘
               │ fetch HTTPS + CORS (VITE_API_URL)
┌──────────────▼─────── Backend propio ─────────┐      ┌─ APIs públicas ─┐
│ FlightPHP (Docker en Koyeb / Render, o        │ cURL │ NASA POWER      │
│ hosting compartido) · CORS · /health          ├─────►│ Open-Meteo      │
│ Proxy cURL en paralelo (curl_multi)           │      │ SoilGrids       │
│ Caché MySQL (o archivos si no hay BD)         │      │ GBIF · Nominatim│
└───────────────────────────────────────────────┘      └─────────────────┘
```

1. **Cliente (itch.io):** HTML/JS/CSS estáticos. No contiene ninguna API key: solo conoce la URL del backend.
2. **Servidor:** la API FlightPHP de la P06 con CORS limitado a los dominios de itch.io (`*.itch.zone`, `*.hwcdn.net`) y el endpoint `/health`.
3. **Respaldo (modo demo):** datos reales de 10 zonas de referencia en `public/data/demo.json`. Si `/health` falla o tarda más de 4 s, la app cambia sola a modo demo y lo indica con un banner.

## Estructura

```
index.html, main.js, style.css   Frontend (entrada de Vite)
js/                              Globo, observatorio, motor agronómico, cliente API + modo demo, interfaz
assets/texturas/                 Texturas del globo en WebP
public/data/                     demo.json y capas de densidad GBIF (se copian tal cual al build)
api/                             Backend FlightPHP (se despliega aparte)
  lib/Cors.php                   Configuración de CORS
database/                        schema.sql y seed.sql
scripts/                         generar-demo, empaquetar (zip para itch.io), sql-hosting
Dockerfile                       Imagen del backend para Koyeb / Render
.github/workflows/               Publicación automática con butler
docs/                            Despliegue, página de itch.io, respuestas
```

## Desarrollo local

Requisitos: Node 18+, XAMPP (Apache + MySQL, PHP 8).

1. Importa la base de datos:
   ```bash
   mysql -u root --default-character-set=utf8mb4 < database/schema.sql
   ```
   ```bash
   mysql -u root --default-character-set=utf8mb4 < database/seed.sql
   ```
2. Con Apache encendido, el backend responde en `http://localhost/git/practica-07-itchio/api/health` (valor de `.env.development`).
3. Instala dependencias y levanta Vite:
   ```bash
   npm install
   ```
   ```bash
   npm run dev
   ```
4. Abre `http://localhost:5173`. Agrega `?demo=1` a la URL para forzar el modo demo.

## Build de producción y zip para itch.io

1. Escribe la URL HTTPS del backend en `.env.production` (`VITE_API_URL=https://...`, sin barra final). Si se deja vacía, el build funciona solo en modo demo.
2. Genera el build y el zip:
   ```bash
   npm run release
   ```
   Crea `release/observatorio-cultivos-v1.0.0.zip` con `index.html` en la raíz. El script valida los límites de itch.io (1,000 archivos, 500 MB), que no haya rutas absolutas y que no haya API keys en el build.
3. Para revisar el build localmente:
   ```bash
   npm run preview
   ```

Optimizaciones del build: `base: './'` (rutas relativas), minificación, Three.js en un chunk aparte, texturas convertidas de JPG/PNG a WebP (1.8 MB → 235 KB) y dependencias empaquetadas en lugar de CDNs. Antes: 15 archivos y 3.4 MB (7 de ellos desde CDNs). Después: 7 archivos de la app y 1.1 MB (≈ 0.5 MB con gzip), más 250 KB de datos demo.

## Despliegue

- **Backend:** [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md) (Render + TiDB Cloud; alternativas Koyeb, Aiven e InfinityFree), variables de entorno y la prueba de `/health`.
- **itch.io:** [docs/ITCHIO.md](docs/ITCHIO.md) (configuración de la página, textos, etiquetas, capturas y devlog).
- **Automatizado:** al crear un tag `v*`, [publicar-itchio.yml](.github/workflows/publicar-itchio.yml) compila, sube a itch.io con butler y adjunta el zip al Release.

### Configuración de CORS del backend

[`api/lib/Cors.php`](api/lib/Cors.php) refleja el `Origin` solo si está en la lista blanca (`CORS_ORIGINS` o el valor por defecto de [`api/config.example.php`](api/config.example.php)) y responde el preflight `OPTIONS` con `204`:

```
Access-Control-Allow-Origin: https://html-classic.itch.zone
Access-Control-Allow-Methods: GET, POST, OPTIONS
Access-Control-Allow-Headers: Content-Type
Access-Control-Max-Age: 86400
Vary: Origin
```

## Regenerar los datos del modo demo

Con el backend local funcionando (por ejemplo `php -S 127.0.0.1:8765 index.php` dentro de `api/`):

```bash
npm run demo
```

## Documentación

- [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md): hosting del backend y prueba obligatoria de `/health`.
- [docs/ITCHIO.md](docs/ITCHIO.md): página del proyecto, materiales de difusión y devlog.
- [docs/RESPUESTAS_P07.md](docs/RESPUESTAS_P07.md): respuestas a las preguntas de la Práctica 07.
- [docs/investigacion_metricas_agave.md](docs/investigacion_metricas_agave.md): modelo agronómico (de la P06).
- [docs/RESPUESTAS.md](docs/RESPUESTAS.md) y [docs/VERIFICACION_APIS.md](docs/VERIFICACION_APIS.md): respuestas y verificación de APIs de la P06.

## Créditos y licencias de datos

GBIF (CC0 / CC BY / CC BY-NC según conjunto de datos) · NASA POWER (NASA Langley Research Center) · Open-Meteo (CC BY 4.0) · SoilGrids, ISRIC (CC BY 4.0) · Nominatim / OpenStreetMap (ODbL) · Texturas NASA Blue Marble (dominio público).
Herramientas: Three.js, Chart.js, marked, Vite, PHP + FlightPHP, MySQL.

# Respuestas - Práctica 07 (Publicación en itch.io)

> Las respuestas marcadas con **✍️ Completar** dependen del hosting que se use al final o de las pruebas con personas, y hay que llenarlas después de publicar.

## 1. ¿Qué partes del proyecto se pudieron subir a itch.io y cuáles no? ¿Por qué?

**Se subieron** todos los archivos estáticos del cliente, empaquetados por Vite en un zip con `index.html` en la raíz:

- La interfaz y el globo 3D (Three.js).
- La parcela 3D con la línea del tiempo.
- Las gráficas (Chart.js).
- El motor agronómico (`js/agronomia.js`), que calcula idoneidad, reglas, daño y simulación en el navegador.
- Las texturas WebP.
- Los datos del modo demo (`data/demo.json` y las capas de densidad PNG).

**No se pudieron subir** el backend PHP (FlightPHP), el proxy cURL hacia las APIs ni la base MySQL (caché de APIs, análisis y simulaciones guardadas). itch.io solo sirve archivos estáticos desde un CDN dentro de un iframe: no ejecuta PHP, no tiene base de datos y no permite guardar secretos. Además, las APIs externas se consultan desde el servidor para centralizar el caché, respetar los límites de uso (SoilGrids permite 5 consultas por minuto) y no exponer credenciales. Por eso el backend vive en un hosting propio con HTTPS.

## 2. ¿Qué hosting gratuito se eligió para el backend y por qué? ¿Qué limitaciones aparecieron?

**✍️ Completar con lo que se haya usado.** Propuesta preparada en el repositorio: **Koyeb** con el `Dockerfile` del proyecto, más **MySQL en Aiven** (o TiDB Cloud). Se eligió por estas razones:

- Despliega directo desde GitHub y redespliega en cada push.
- Usa PHP 8.2 oficial con cURL y HTTPS automático.
- **No tiene la página anti-bots de InfinityFree**, que exige una cookie generada con JavaScript y rompe los `fetch` desde el iframe de itch.io.

Limitaciones esperadas:

- Koyeb no incluye MySQL, por eso la base va en otro servicio, y esos servicios exigen TLS (soportado con `DB_SSL_CA`).
- La instancia gratuita es pequeña (0.1 vCPU, 512 MB), así que la primera consulta de un punto nuevo tarda lo que tarden las APIs externas.
- Si la base de datos falla, el proxy usa caché en archivos y el frontend cae a modo demo.
- En Render el servidor gratuito se duerme y tarda 30–60 s en despertar: la primera visita entraría en modo demo.

## 3. Flujo completo

1. **Navegador:** el usuario abre la página del proyecto en itch.io.
2. **Iframe de itch.io:** la app se carga desde `https://html-classic.itch.zone/...` (HTTPS). Al arrancar hace `fetch(VITE_API_URL + '/health')` con un límite de 4 s.
3. **Backend con HTTPS:** el usuario hace clic en el globo y la app pide `GET https://backend/geo/punto?lat=20.88&lon=-103.84&radio=100`. Como el origen es distinto, el navegador manda el encabezado `Origin`. `Cors.php` lo compara con la lista blanca y responde con `Access-Control-Allow-Origin` (en peticiones POST con JSON, primero resuelve el preflight `OPTIONS` con 204).
4. **Proxy cURL:** `HttpCliente::multi` arma las URLs de NASA POWER, Open-Meteo, SoilGrids, GBIF (una por especie) y Nominatim.
5. **Caché MySQL:** para cada URL calcula `sha1(fuente|url)` y busca en `api_cache`. Si hay una copia vigente (HIT), no toca la red.
6. **API externa:** las que faltan se piden **en paralelo** con `curl_multi`. Las respuestas 2xx se guardan en `api_cache` con su TTL (NASA 30 días, Open-Meteo 1 h, SoilGrids 180 días, GBIF 7 días). Si una API falla y hay una copia vieja, se sirve esa (STALE).
7. **JSON:** `GeoServicios` normaliza cada respuesta (unidades, promedios 2019-2025, ET₀, aridez, textura) y devuelve un solo JSON con `cache_por_fuente` y `tiempo_ms`.
8. **De vuelta en el navegador:** el motor agronómico calcula la idoneidad y la simulación, y el globo dibuja el resultado.

## 4. Errores de CORS y de mixed content, y cómo se resolvieron

| Problema | Causa | Solución |
|---|---|---|
| `Access-Control-Allow-Origin: *` demasiado abierto | La API de la P06 aceptaba cualquier origen | `api/lib/Cors.php` refleja el `Origin` solo si coincide con la lista blanca (`https://*.itch.zone`, `https://*.hwcdn.net`, `https://itch.io` y localhost de desarrollo) y agrega `Vary: Origin` |
| Preflight de los POST (`Content-Type: application/json`) | El navegador manda `OPTIONS` antes del POST | `OPTIONS` responde `204 No Content` con `Allow-Methods` y `Allow-Headers` antes de ejecutar cualquier ruta, con caché de 24 h (`Max-Age`) |
| La capa de densidad GBIF no se dibujaba (WebGL `SecurityError`) | Una imagen de otro dominio "contamina" el canvas y WebGL no puede usarla como textura | `img.crossOrigin = 'anonymous'` en el frontend; el backend manda el encabezado CORS también en el PNG |
| Rutas rotas al desplegar en la raíz del dominio | `Flight.php` quitaba `dirname(SCRIPT_NAME)` con `str_replace`; en la raíz eso es `/` y borraba todas las barras (`/geo/punto` → `geopunto`) | Solo se quita el prefijo del directorio si existe y no es la raíz |
| Mixed content | itch.io se sirve por HTTPS y el navegador bloquea `fetch('http://…')` | El backend se publica solo con HTTPS. `VITE_API_URL` siempre es `https://` en producción, y las texturas, que venían de unpkg, ahora van dentro del build |

Encabezados configurados (respuesta real de `/health` con `Origin: https://html-classic.itch.zone`):

```
HTTP/1.1 200 OK
Vary: Origin
Access-Control-Allow-Origin: https://html-classic.itch.zone
Access-Control-Allow-Methods: GET, POST, OPTIONS
Access-Control-Allow-Headers: Content-Type
Access-Control-Max-Age: 86400
```

**✍️ Agregar** la captura de la consola de itch.io sin errores y la del encabezado en la pestaña Network.

## 5. ¿Cómo funciona el modo demo? ¿Qué ubicaciones y datos se incluyeron y por qué?

`js/api.js` decide el modo al arrancar:

1. Si `VITE_API_URL` está vacía, o la URL lleva `?demo=1`, entra directo en modo demo.
2. Si no, hace `fetch(API + '/health')` con un `AbortController` de **4 s**.
3. Si la respuesta no llega, no es `ok` o tarda más, carga `./data/demo.json`, muestra el banner **"🗂️ Modo demo: datos precargados"** con el motivo y cambia los indicadores a "Modo demo".
4. Si el backend deja de responder a mitad de la sesión (error de red), cambia a modo demo en ese momento.

Las funciones `apiGet` y `apiPost` atienden las mismas rutas desde los datos precargados, así que el resto de la app no sabe en qué modo está:

- `/geo/punto` busca la zona de referencia más cercana dentro de ~60 km.
- `/geo/buscar` filtra las 10 zonas por nombre.
- Lo que se guarda (análisis y simulaciones) se queda en el `localStorage` del navegador.

El botón "🔄 Reintentar conexión" vuelve a probar `/health` y, si responde, recarga en modo en vivo.

**Datos incluidos** (≈ 250 KB, generados con `npm run demo` desde el backend real):

- Las respuestas completas de `/geo/punto` de las 10 zonas: clima NASA POWER 2019-2025, condiciones Open-Meteo, suelo SoilGrids, conteos GBIF por especie y nombre del lugar.
- Las ocurrencias GBIF de las 5 especies (hasta 900 puntos cada una) y sus capas de densidad PNG.
- El catálogo de especies con sus umbrales.
- Los análisis, las simulaciones de ejemplo y los reportes.

**Por qué esas ubicaciones:** son las 10 zonas de referencia de la P06, elegidas para cubrir todo el rango del modelo:

- **Zonas productoras reales** de cada especie: Tequila y Arandas (agave azul), Santiago Matatlán (espadín), Apan (pulquero) y Chilapa (papalote).
- **Extremos que matan o estresan a la planta:** Toluca (heladas), Almería (aridez) e Iquitos (encharcamiento).
- **El par A/B que pide el enunciado:** Jutiapa y Córdoba.

Así, en modo demo se pueden probar todos los casos: idoneidad alta, media y nula, muerte por helada, comparación A/B y ranking.

## 6. Optimizaciones del build, con tamaños antes y después

| | Antes (P06) | Después (P07, Vite) |
|---|---|---|
| Archivos que descarga la app | 15 (8 locales + 7 de CDNs) | 7 (`index.html`, 1 CSS, 3 JS, 2 WebP) |
| Tamaño | 3,510 KB | 1,102 KB (≈ 500 KB con gzip) |
| Texturas del globo | JPG 1,428 KB + PNG 369 KB (unpkg) | WebP 217 KB + 13 KB (incluidas en el build) |
| Three.js | `three.module.js` sin minificar, 1,243 KB | chunk minificado de 472 KB (≈ 120 KB con gzip), solo con lo que se usa |
| Dependencias | CDNs de terceros (unpkg, jsDelivr) | todo en el build: funciona aunque un CDN falle y no hay mixed content |
| Datos demo | — | +250 KB (11 archivos), solo se descargan en modo demo |
| **zip para itch.io** | — | **18 archivos, 538 KB** |

Técnicas aplicadas:

- `base: './'` para usar rutas relativas.
- Minificación con esbuild.
- `manualChunks`: Three.js en un archivo y gráficas en otro, para que el navegador los guarde en caché entre versiones.
- Hash en los nombres de archivo.
- Texturas reducidas a 2048 × 1024 y convertidas a WebP con `sharp`.
- El Markdown de metodología va dentro del bundle (`?raw`).

El proyecto no usa modelos glTF, así que no hizo falta Draco ni KTX2.

## 7. ¿Cómo se garantizó que ninguna API key quede expuesta en el build? ¿Cómo se verificó?

- **Por diseño:** el navegador solo conoce `VITE_API_URL`, que es una URL pública y no un secreto. Las APIs integradas no exigen key, y las que se agreguen van en `api/config.php` o en variables de entorno del servidor (`GBIF_USUARIO`, `MAPBOX_TOKEN`…), que solo lee PHP.
- **En el repositorio:** `config.php` y los archivos `*.local` están en `.gitignore`, y `.dockerignore` excluye `config.php` de la imagen.
- **En el servidor:** el error de conexión a MySQL ya no envía al navegador el detalle de PDO, que podía incluir el host y el usuario.
- **Verificación automática:** `scripts/empaquetar.mjs` revisa todos los `.js`, `.html`, `.json` y `.css` de `dist/` antes de crear el zip. Busca patrones de keys de Google (`AIza…`), OpenAI (`sk-…`), Mapbox (`pk.eyJ…`), AWS (`AKIA…`) y asignaciones tipo `api_key = "…"`. Si encuentra alguno, aborta. También rechaza rutas absolutas (`/assets/...`).
- **Verificación manual:** buscar en `dist/` con `grep -rE "key|token|secret|password" dist/` y revisar en DevTools → Network que las únicas peticiones vayan al backend propio y a archivos del propio build.

## 8. Decisiones en la página del proyecto (para que un agrónomo lo entienda en 10 segundos)

- **Título** descriptivo y sin siglas: "Observatorio Global de Cultivos".
- **Lema** que dice qué hace y para qué: "Globo 3D con datos reales de clima, suelo y biodiversidad para decidir dónde crece el agave".
- **Portada** con el globo, los pines de zonas productoras y los puntos GBIF: se entiende de inmediato que es un mapa científico, no un juego.
- **Descripción:**
  - Abre con una pregunta de agrónomo ("¿Dónde crecería mejor un agave?").
  - Lista las fuentes de datos con sus nombres reconocidos (NASA POWER, GBIF, SoilGrids), porque dan credibilidad.
  - Explica el uso en 4 pasos.
- **Etiquetas** de dominio (`agriculture`, `science`, `climate`, `biology`) además de las técnicas.
- **Clasificación** *Tools* en lugar de *Games*.
- **Créditos y licencias** visibles en la página y dentro de la app.

## 9. Comportamiento en pantallas pequeñas y en pantalla completa

- **Pantalla completa:** se usa el botón de itch.io (*Fullscreen button* en las opciones de embed) y también el botón ⛶ de la app (Fullscreen API, si el iframe lo permite). Al cambiar de tamaño, los lienzos de Three.js recalculan cámara y renderer con el evento `resize`.
- **Iframe de 1280 × 720:** a menos de 1340 px la barra de modo se vuelve una franja superior, y el banner demo se coloca debajo de ella sin tapar los paneles.
- **Tablet (< 900 px):** los paneles ocupan el ancho y el panel de datos baja.
- **Celular (< 600 px):**
  - Los paneles empiezan **plegados** (botón ▸/▾ en cada encabezado) para que se vea el globo. El panel de datos se despliega solo al consultar un punto.
  - Botones más compactos, banner de una línea y modales al 96 % del ancho.
  - Se usa `100dvh` para que la barra del navegador móvil no corte los paneles.
- **Teclado dentro del iframe:** los lienzos reciben foco al hacer clic (`tabindex`), y Esc cierra cualquier ventana.

Probado en el navegador a 800 × 600 (iframe pequeño), en 375 × 812 (celular) y en escritorio. **✍️ Completar** con la prueba en un celular real desde itch.io.

## 10. Prueba con 2 personas externas

**✍️ Completar después de la prueba.** Guía sugerida:

- Pedir que abran el enlace sin explicarles nada y observar dónde hacen clic primero.
- Ver si entienden el índice de idoneidad y si encuentran "Simular aquí" y la comparación A/B.
- Anotar en qué dispositivo lo probaron, qué les costó y qué cambiarían.

Plantilla:

| Persona | Perfil y dispositivo | Qué observé | Qué cambiaría |
|---|---|---|---|
| 1 | | | |
| 2 | | | |

## 11. ¿Cómo automatizar la publicación de nuevas versiones (butler + GitHub Actions)?

Ya está preparado en [`.github/workflows/publicar-itchio.yml`](../.github/workflows/publicar-itchio.yml):

1. Se crea un tag de versión: `git tag v1.1.0 && git push --tags`.
2. GitHub Actions instala Node y ejecuta `npm ci` y `npm run release`. Este paso compila con `VITE_API_URL` (variable del repositorio), valida el zip y busca API keys.
3. Descarga **butler** y ejecuta `butler push dist usuario/observatorio-global-cultivos:html5 --userversion 1.1.0`. La clave `BUTLER_API_KEY` es un *secret* del repositorio y nunca aparece en el código.
4. Adjunta el zip al Release de GitHub.

butler solo sube los archivos que cambiaron (parches binarios), e itch.io actualiza el juego sin borrar la página, las estadísticas ni los comentarios. Después se publica un devlog con los cambios. El backend se actualiza solo: Koyeb redespliega el Dockerfile en cada push a `main`.

## 12. Ventajas y desventajas de itch.io frente a GitHub Pages, Netlify o un hosting propio

| | itch.io | GitHub Pages | Netlify | Hosting propio |
|---|---|---|---|---|
| Página de producto (portada, capturas, devlog, comentarios, estadísticas) | ✅ incluida | ❌ | ❌ | hay que hacerla |
| Público y descubrimiento | comunidad de juegos y herramientas; poco público científico | desarrolladores | ninguno | ninguno |
| Backend / funciones serverless | ❌ | ❌ | ✅ (Functions) | ✅ completo |
| URL y dominio propio | subdominio fijo, la app vive en un iframe | dominio propio | dominio propio | dominio propio |
| Despliegue | zip o butler | push a una rama | push + build automático | manual o CI |
| Restricciones | iframe (foco, tamaño, CORS desde `*.itch.zone`), 1,000 archivos, 500 MB | sitio estático, 1 GB | límites del plan gratuito | mantenimiento y seguridad |
| Costo | gratis | gratis | gratis (con límites) | gratis o de pago según el proveedor |

Para una herramienta científica, itch.io es ideal como **escaparate** y para difundir con poco trabajo. Las desventajas:

- Obliga a separar el backend.
- El iframe complica CORS, el foco del teclado y el tamaño de pantalla.
- El público no es el académico.
- No sirve para citar con un DOI ni para un dominio institucional.

GitHub Pages o Netlify son mejores para una versión documentada y versionada junto al código (Netlify incluso podría alojar el proxy como funciones). Un hosting propio da control total (backend, base de datos y dominio en un solo lugar) a cambio de administrarlo. La combinación usada (itch.io para el frontend, un servidor propio para el backend y el modo demo como respaldo) aprovecha la página de producto de itch.io sin depender de que el servidor gratuito esté siempre activo.

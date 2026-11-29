# Publicación en itch.io

## 1. Prueba de empaquetado (recomendado)

1. Crea un `index.html` vacío con el texto "Hola itch.io", comprímelo en un zip y súbelo como se explica en el paso 2.
2. Si itch.io lo muestra, el flujo funciona y ya puedes subir el build real. Así descartas errores de empaquetado.

## 2. Crear el proyecto

En itch.io entra a **Dashboard → Create new project** y llena estos campos:

| Campo | Valor |
|---|---|
| Title | **Observatorio Global de Cultivos** |
| Project URL | `observatorio-global-cultivos` |
| Short description or tagline | Globo 3D con datos reales de clima, suelo y biodiversidad para decidir dónde crece el agave |
| Classification | **Tools** |
| Kind of project | **HTML** |
| Release status | Released |
| Pricing | **No payments** |
| Uploads | `observatorio-cultivos-v1.0.0.zip` → marcar **This file will be played in the browser** |
| Embed options | Viewport **1280 × 720** · ✅ Mobile friendly (orientación automática) · ✅ Fullscreen button · ✅ Enable scrollbars: no |
| Frame options | Click to launch in fullscreen: **no** (que se vea en la página) |
| Genre | Simulation / Educational |
| Tags | ver abajo |
| AI generation disclosure | Indica si usaste herramientas de IA en el desarrollo |
| Cover image | 630 × 500 (ver sección 4) |
| Screenshots | 3–5 capturas + el GIF |
| Visibility | **Draft** → probar → **Restricted** (con contraseña para el profesor) → **Public** |

**Etiquetas** (itch.io permite hasta 10): `agriculture`, `science`, `simulation`, `3d`, `globe`, `data-visualization`, `educational`, `threejs`, `climate`, `biology`.

**Accesibilidad** (sección *Accessibility*): compatible con teclado (Esc cierra ventanas), textos con buen contraste, sin sonido, sin luces intermitentes.

## 3. Descripción (copiar y pegar)

> **¿Dónde crecería mejor un agave? Haz clic en cualquier punto del planeta y descúbrelo con datos reales.**
>
> El **Observatorio Global de Cultivos** es una herramienta científica en el navegador. Para cada punto que eliges consulta:
>
> - 🛰️ **Clima histórico 2019-2025** (NASA POWER): temperatura, heladas, lluvia y radiación solar
> - 🌦️ **Condiciones actuales** (Open-Meteo)
> - 🪨 **Suelo** (SoilGrids, ISRIC): pH, textura, carbono y nitrógeno
> - 🌿 **Biodiversidad** (GBIF): registros reales de cada especie de agave cerca del lugar
>
> Con esos datos calcula un **índice de idoneidad (0-100)** para 5 especies, explica las decisiones agronómicas (riesgo de helada, sequía, suelo pesado…) y **simula 7 años de crecimiento** en una parcela 3D usando el clima real del sitio, desde el crecimiento favorable hasta la muerte irreversible de la planta.
>
> **Cómo se usa**
> 1. Haz clic en el globo o en una zona de referencia (pines azules).
> 2. Revisa la idoneidad y el ranking de especies en el panel derecho.
> 3. **▶️ Simular aquí** abre la parcela 3D con los 7 años de clima real.
> 4. **Fija A y B → ⚖️ Comparar** para enfrentar dos ubicaciones (prueba el ejemplo 🇬🇹 Jutiapa vs 🇪🇸 Córdoba).
>
> **Modo demo:** si el servidor de datos no responde, la app sigue funcionando con datos reales precargados de 10 zonas (Tequila, Apan, Oaxaca, Toluca, Almería, Iquitos…) y lo indica con un banner.
>
> **Créditos**
> Desarrollado por **Chavarin & Godinez** como proyecto de la clase *Bioinformática y Biología Computacional Avanzados*, impartida por el **Profesor José Luis David Bonilla Carranza**.
> Herramientas: Three.js, Chart.js, Vite, PHP + FlightPHP, MySQL.
>
> **Fuentes de datos y licencias:** GBIF.org (CC0 / CC BY 4.0 / CC BY-NC 4.0 según conjunto de datos) · NASA Langley Research Center POWER Project · Open-Meteo.com (CC BY 4.0) · SoilGrids 2.0, ISRIC (CC BY 4.0) · © colaboradores de OpenStreetMap (ODbL) · Texturas NASA Blue Marble (dominio público).
>
> Código fuente: https://github.com/MGGodo/practica-07-itchio

## 4. Materiales de difusión

**Portada (630 × 500).** Debe tener el globo con los pines de referencia, los puntos GBIF verdes, la capa de densidad y el título encima.

1. Abre la app a pantalla completa y oculta los paneles con ▸.
2. Gira el globo hasta México.
3. Toma la captura y recórtala a 630 × 500 (Paint, Canva o Photopea). Agrega el título "Observatorio Global de Cultivos" y el lema "Datos reales · 5 agaves · 7 años".

**Capturas sugeridas:**
1. El globo con las ocurrencias GBIF y el panel de Tequila (idoneidad 100).
2. La comparación A/B Jutiapa vs Córdoba (Córdoba muere por helada).
3. La parcela 3D a media simulación, con la línea del tiempo de años reales.
4. El ranking de especies × ubicaciones.
5. El modo demo activo, con el banner visible.

**GIF o video de 10–20 s.** Graba con ScreenToGif, la Xbox Game Bar (Win + G) o OBS.

1. Clic en una zona.
2. El panel se llena de datos.
3. ▶️ Simular aquí.
4. Las plantas crecen.
5. Comparar A/B.

Exporta a menos de 3 MB para que itch.io lo acepte en las capturas.

## 5. Devlog v1.0 (copiar en *Devlog → Create post*)

> **v1.0: El Observatorio llega a itch.io 🌍**
>
> Primera versión pública del Observatorio Global de Cultivos.
>
> **Novedades respecto a la versión local (Práctica 06)**
> - El frontend ahora es un build de producción con Vite: rutas relativas, código minificado, Three.js en un archivo aparte y texturas en WebP (de 3.4 MB y 15 archivos a 1.1 MB y 7 archivos).
> - El backend PHP + MySQL vive en un servidor propio con HTTPS y CORS limitado a itch.io.
> - **Modo demo automático:** si el servidor no responde en 4 s, la app usa datos reales precargados de 10 zonas y lo indica con un banner. Lo que guardes en modo demo se queda en tu navegador.
> - Pantalla de créditos, botón de pantalla completa y paneles plegables para celular.
>
> **Próximos pasos:** más especies (sorgo, maíz criollo), exportar el análisis a PDF y comparar escenarios de cambio climático.

## 6. Antes de hacerlo público

- [ ] Probar en otra computadora y en el celular (modo Draft o Restricted).
- [ ] Ejecutar la prueba de `/health` desde la consola del iframe y guardar la captura (ver [DESPLIEGUE.md](DESPLIEGUE.md)).
- [ ] Forzar el modo demo para la captura: detener el backend o probar el build con la URL `index.html?demo=1` en `npm run preview`.
- [ ] Verificar que la consola no muestre errores de CORS ni de mixed content.
- [ ] Publicar el devlog v1.0 y cambiar la visibilidad a **Public**.

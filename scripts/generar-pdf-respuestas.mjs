/**
 * Genera docs/Respuestas_P07_Chavarin_Godinez.pdf a partir de docs/RESPUESTAS_P07.md:
 * portada con los datos de la entrega, cada pregunta con su texto original del enunciado y la respuesta.
 * Imprime el HTML con Edge o Chrome en modo headless (Windows).
 *
 * Uso: npm run pdf
 */
import { existsSync } from 'node:fs';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { marked } from 'marked';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const salida = join(raiz, 'docs', 'Respuestas_P07_Chavarin_Godinez.pdf');
const REPO = 'https://github.com/MGGodo/practica-07-itchio';

const DATOS = {
    practica: 'Proyecto Final: Publicación del Observatorio Global de Cultivos en itch.io',
    materia: 'Bioinformática y Biología Computacional Avanzados',
    profesor: 'José Luis David Bonilla Carranza',
    alumnos: ['Miguel Godínez González', 'Jonathan Josué Chavarín Jiménez'],
    enlaces: [
        ['Proyecto en itch.io', 'https://chavarin69.itch.io/observatorio-global-de-cultivos'],
        ['Repositorio', REPO],
        ['Backend (Render)', 'https://practica-07-itchio.onrender.com/health'],
        ['Base de datos', 'TiDB Cloud Starter (compatible con MySQL)']
    ]
};

// Texto original de las preguntas del enunciado
const PREGUNTAS = [
    '¿Qué partes de tu proyecto pudiste subir a itch.io y cuáles no? ¿Por qué?',
    '¿Qué hosting gratuito elegiste para el backend y por qué? ¿Qué limitaciones encontraste (sueño del servidor, cuotas, base de datos, bloqueos)?',
    'Describe el flujo completo: navegador → iframe de itch.io → backend con HTTPS → proxy cURL → API externa → caché MySQL → JSON.',
    '¿Qué errores de CORS o de mixed content encontraste y cómo los resolviste? Muestra los encabezados que configuraste.',
    '¿Cómo funciona tu modo demo? ¿Qué ubicaciones y datos incluiste y por qué esas?',
    '¿Qué optimizaciones aplicaste al build? Compara el tamaño y el número de archivos antes y después.',
    '¿Cómo garantizaste que ninguna API key quede expuesta en el build publicado? ¿Cómo lo verificaste?',
    '¿Qué decisiones tomaste en la página del proyecto (título, portada, etiquetas, descripción) para que un agrónomo o investigador entienda la herramienta en 10 segundos?',
    '¿Cómo se comporta la app en pantallas pequeñas y en pantalla completa? ¿Qué ajustaste?',
    'Pide a 2 personas externas que usen tu proyecto en itch.io. ¿Qué observaste? ¿Qué cambiarías?',
    '¿Cómo automatizarías la publicación de nuevas versiones (butler + GitHub Actions)?',
    '¿Qué ventajas y desventajas tiene itch.io frente a GitHub Pages, Netlify o un hosting propio para este tipo de herramienta científica?'
];

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const md = (await readFile(join(raiz, 'docs', 'RESPUESTAS_P07.md'), 'utf8'))
    .replace(/\]\(\.\.\//g, `](${REPO}/blob/main/`);   // enlaces relativos del repo → GitHub

// Secciones "## N. ..." → { n, cuerpo }
const secciones = [...md.matchAll(/^## (\d+)\.[^\n]*\n([\s\S]*?)(?=^## \d+\.|(?![\s\S]))/gm)]
    .map(m => ({ n: +m[1], cuerpo: m[2].trim() }));
if (secciones.length !== PREGUNTAS.length) throw new Error(`Se esperaban ${PREGUNTAS.length} preguntas y hay ${secciones.length}`);

const cuerpoHtml = secciones.map(({ n, cuerpo }) => `
    <section class="pregunta">
        <div class="enunciado"><span class="num">Pregunta ${n}</span>${esc(PREGUNTAS[n - 1])}</div>
        <div class="respuesta">${marked.parse(cuerpo).replace(/<p><strong>Pendiente:<\/strong>/g, '<p class="pendiente"><strong>Pendiente:</strong>')}</div>
    </section>`).join('');

const fecha = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });

const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Respuestas · ${esc(DATOS.practica)}</title>
<style>
    @page { size: Letter; margin: 22mm 20mm 20mm; }
    * { box-sizing: border-box; }
    body { font-family: "Segoe UI", Calibri, Arial, sans-serif; color: #1d232b; font-size: 10.5pt; line-height: 1.5; margin: 0; }
    .portada { height: 230mm; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; }
    .portada .marca { border-left: 4px solid #3b9c8e; padding-left: 14px; }
    .portada .materia { text-transform: uppercase; letter-spacing: .08em; font-size: 9pt; color: #5b6573; margin: 0 0 6px; }
    .portada h1 { font-size: 24pt; line-height: 1.2; margin: 0 0 10px; font-weight: 600; }
    .portada .sub { font-size: 12pt; color: #3d4652; margin: 0; }
    .ficha { width: 100%; border-collapse: collapse; font-size: 10.5pt; }
    .ficha th { text-align: left; width: 34%; color: #5b6573; font-weight: 500; padding: 7px 0; border-bottom: 1px solid #e3e7ec; vertical-align: top; }
    .ficha td { padding: 7px 0; border-bottom: 1px solid #e3e7ec; }
    .ficha a { color: #1f6f63; text-decoration: none; }
    .pie { font-size: 9pt; color: #5b6573; }
    .pregunta { margin-bottom: 18px; }
    .enunciado { background: #f1f5f4; border-left: 3px solid #3b9c8e; padding: 9px 12px; font-weight: 600; font-size: 11pt; margin-bottom: 8px; page-break-after: avoid; break-after: avoid; }
    .enunciado .num { display: block; font-size: 8pt; letter-spacing: .08em; text-transform: uppercase; color: #1f6f63; margin-bottom: 2px; }
    .respuesta p { margin: 6px 0; }
    .respuesta ul, .respuesta ol { margin: 6px 0; padding-left: 20px; }
    .respuesta li { margin: 2px 0; }
    code { font-family: Consolas, "Cascadia Mono", monospace; font-size: 9pt; background: #eef1f4; padding: 0 3px; border-radius: 2px; }
    pre { background: #f5f7f9; border: 1px solid #e3e7ec; padding: 8px 10px; border-radius: 3px; font-size: 8.8pt; white-space: pre-wrap; page-break-inside: avoid; }
    pre code { background: none; padding: 0; }
    table { border-collapse: collapse; width: 100%; margin: 8px 0; font-size: 9pt; page-break-inside: auto; }
    th, td { border: 1px solid #d9dee4; padding: 5px 7px; text-align: left; vertical-align: top; }
    thead th { background: #eef2f1; font-weight: 600; }
    tr { page-break-inside: avoid; }
    a { color: #1f6f63; word-break: break-all; }
    .pendiente { background: #fff6e0; border-left: 3px solid #d4a03a; padding: 6px 10px; }
</style></head>
<body>
    <section class="portada">
        <div class="marca">
            <p class="materia">${esc(DATOS.materia)}</p>
            <h1>${esc(DATOS.practica)}</h1>
            <p class="sub">Respuestas a las preguntas de la práctica</p>
        </div>
        <table class="ficha">
            <tr><th>Alumnos</th><td>${DATOS.alumnos.map(esc).join('<br>')}</td></tr>
            <tr><th>Profesor</th><td>${esc(DATOS.profesor)}</td></tr>
            <tr><th>Materia</th><td>${esc(DATOS.materia)}</td></tr>
            ${DATOS.enlaces.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v.startsWith('http') ? `<a href="${v}">${esc(v)}</a>` : esc(v)}</td></tr>`).join('')}
            <tr><th>Infraestructura</th><td>Frontend estático en itch.io · Backend FlightPHP en Render (Docker, HTTPS) · Base de datos en TiDB Cloud · Modo demo con datos precargados como respaldo</td></tr>
        </table>
        <p class="pie">${esc(fecha)}</p>
    </section>
    ${cuerpoHtml}
</body></html>`;

const dir = await mkdtemp(join(tmpdir(), 'respuestas-p07-'));
const archivoHtml = join(dir, 'respuestas.html');
await writeFile(archivoHtml, html);
if (process.env.PDF_HTML) await writeFile(process.env.PDF_HTML, html);   // copia para revisar el diseño

const navegadores = [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe'
];
const navegador = navegadores.find(existsSync);
if (!navegador) throw new Error('No se encontró Edge ni Chrome para imprimir el PDF');

execFileSync(navegador, [
    '--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--run-all-compositor-stages-before-draw',
    `--user-data-dir=${join(dir, 'perfil')}`, `--print-to-pdf=${salida}`, pathToFileURL(archivoHtml).href
], { stdio: 'ignore' });
console.log(`✔ ${salida}`);

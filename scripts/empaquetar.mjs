/**
 * Empaqueta dist/ en release/observatorio-cultivos-v<versión>.zip para itch.io:
 *   - index.html en la RAÍZ del zip (no dentro de dist/)
 *   - rutas con "/" (itch.io corre en Linux; Compress-Archive de Windows puede usar "\")
 *   - valida los límites de itch.io (1,000 archivos, 500 MB en total, 200 MB por archivo)
 *   - verifica que no haya rutas absolutas ni API keys en el build
 */
import { createWriteStream } from 'node:fs';
import { mkdir, readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import archiver from 'archiver';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const dist = join(raiz, 'dist');
const { version } = JSON.parse(await readFile(join(raiz, 'package.json'), 'utf8'));

async function listar(dir) {
    const salida = [];
    for (const e of await readdir(dir, { withFileTypes: true })) {
        const ruta = join(dir, e.name);
        if (e.isDirectory()) salida.push(...await listar(ruta));
        else salida.push(ruta);
    }
    return salida;
}

const archivos = await listar(dist);
const rel = archivos.map(f => relative(dist, f).split(sep).join('/'));
if (!rel.includes('index.html')) throw new Error('dist/index.html no existe: ejecuta primero `npm run build`.');

let total = 0;
for (const f of archivos) {
    const { size } = await stat(f);
    total += size;
    if (size > 200 * 1024 * 1024) throw new Error(`${f} supera 200 MB`);
}
if (archivos.length > 1000) throw new Error(`El build tiene ${archivos.length} archivos (máximo 1,000)`);
if (total > 500 * 1024 * 1024) throw new Error('El build supera 500 MB');

// Revisiones de seguridad y rutas
const html = await readFile(join(dist, 'index.html'), 'utf8');
const absolutas = [...html.matchAll(/(?:src|href)="(\/[^/][^"]*)"/g)].map(m => m[1]);
if (absolutas.length) throw new Error(`index.html tiene rutas absolutas que fallan en itch.io: ${absolutas.join(', ')}`);

const patronesSecretos = [
    /AIza[0-9A-Za-z_-]{35}/,            // Google
    /sk-[A-Za-z0-9]{20,}/,              // OpenAI y similares
    /pk\.eyJ[A-Za-z0-9._-]{20,}/,       // Mapbox
    /AKIA[0-9A-Z]{16}/,                 // AWS
    /(api[_-]?key|secret|password|clave)\s*[:=]\s*["'][^"']{8,}["']/i
];
for (const f of archivos.filter(f => /\.(js|html|json|css)$/.test(f))) {
    const texto = await readFile(f, 'utf8');
    for (const p of patronesSecretos) {
        if (p.test(texto)) throw new Error(`Posible secreto en ${relative(dist, f)} (${p})`);
    }
}

await mkdir(join(raiz, 'release'), { recursive: true });
const destino = join(raiz, 'release', `observatorio-cultivos-v${version}.zip`);
const zip = archiver('zip', { zlib: { level: 9 } });
const flujo = createWriteStream(destino);
const listo = new Promise((ok, mal) => { flujo.on('close', ok); zip.on('error', mal); });
zip.pipe(flujo);
archivos.forEach((f, i) => zip.file(f, { name: rel[i] }));
await zip.finalize();
await listo;

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`✔ ${relative(raiz, destino)}`);
console.log(`  ${archivos.length} archivos · ${kb(total)} sin comprimir · ${kb(zip.pointer())} en el zip`);
console.log('  index.html en la raíz · sin rutas absolutas · sin API keys detectadas');

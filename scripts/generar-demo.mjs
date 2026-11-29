/**
 * Genera los datos del modo demo (public/data/) consultando un backend que funcione:
 *   - demo.json: especies, 10 zonas de referencia con su /geo/punto completo (NASA POWER, Open-Meteo,
 *     SoilGrids, GBIF, Nominatim), ocurrencias GBIF por especie, análisis, simulaciones y reportes.
 *   - densidad/<especie>-<x>.png: capa de densidad GBIF de cada especie (hemisferio oeste y este).
 *
 * Uso:  npm run demo                       (backend en http://127.0.0.1:8765)
 *       DEMO_API=https://mi-backend npm run demo
 */
import { mkdir, writeFile } from 'node:fs/promises';

const API = (process.env.DEMO_API || 'http://127.0.0.1:8765').replace(/\/+$/, '');
const RADIO_KM = 100;
const SALIDA = new URL('../public/data/', import.meta.url);

async function get(ruta, params = {}, binario = false) {
    const qs = new URLSearchParams(params).toString();
    const url = `${API}${ruta}${qs ? '?' + qs : ''}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
    return binario ? Buffer.from(await res.arrayBuffer()) : res.json();
}

const clave = (lat, lon) => `${(+lat).toFixed(2)},${(+lon).toFixed(2)}`;

const salud = await get('/health');
console.log(`Backend ${API} · PHP ${salud.php} · caché ${salud.cache}`);

const especies = await get('/especies');
const ubicaciones = (await get('/geo/ubicaciones')).filter(u => u.tipo === 'referencia');

const puntos = {};
for (const u of ubicaciones) {
    const p = await get('/geo/punto', { lat: u.latitud, lon: u.longitud, radio: RADIO_KM });
    puntos[clave(u.latitud, u.longitud)] = p;
    const fuentes = Object.values(p.cache_por_fuente || {});
    console.log(`  ${u.nombre.padEnd(22)} clima:${p.clima?.disponible ? 'sí' : 'NO'} suelo:${p.suelo?.disponible ? 'sí' : 'NO'} ` +
        `gbif:${p.gbif?.disponible ? 'sí' : 'NO'} · ${fuentes.filter(c => c === 'HIT').length}/${fuentes.length} desde caché`);
}

const ocurrencias = {};
await mkdir(new URL('densidad/', SALIDA), { recursive: true });
for (const e of especies) {
    ocurrencias[e.id] = await get('/geo/ocurrencias', { especie_id: e.id, limite: 900 });
    for (const x of [0, 1]) {
        try {
            const png = await get('/geo/mapa-densidad', { especie_id: e.id, x }, true);
            await writeFile(new URL(`densidad/${e.id}-${x}.png`, SALIDA), png);
        } catch (err) {
            console.warn(`  sin capa de densidad ${e.id}-${x}: ${err.message}`);
        }
    }
    console.log(`  ocurrencias ${e.nombre_comun}: ${ocurrencias[e.id].mostrados} puntos`);
}

const analisis = await get('/geo/analisis');
const simulaciones = await get('/simulaciones');
const detalleSimulaciones = {};
for (const s of simulaciones) detalleSimulaciones[s.id] = await get(`/simulaciones/${s.id}`);
const reportes = await get('/reportes');

const demo = {
    version: 1,
    generado: new Date().toISOString(),
    radio_km: RADIO_KM,
    nota: 'Datos reales consultados con el backend del Observatorio y guardados para el modo demo (sin conexión).',
    especies, ubicaciones, puntos, ocurrencias, analisis, simulaciones, detalle_simulaciones: detalleSimulaciones, reportes
};
const json = JSON.stringify(demo);
await writeFile(new URL('demo.json', SALIDA), json);
console.log(`public/data/demo.json: ${(json.length / 1024).toFixed(0)} KB, ${ubicaciones.length} ubicaciones`);

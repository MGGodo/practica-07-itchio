/**
 * Acceso a la API FlightPHP y modo demo.
 *
 * El navegador SOLO habla con nuestro backend (VITE_API_URL): las APIs externas (NASA POWER, Open-Meteo,
 * SoilGrids, GBIF, Nominatim) se consultan desde el proxy PHP, así que el build publicado no contiene
 * ninguna API key.
 *
 * Al arrancar se consulta /health con un timeout de 4 s. Si falla, tarda demasiado, no hay backend
 * configurado o la URL lleva ?demo=1, la app cambia a MODO DEMO: las mismas rutas se responden con
 * ./data/demo.json (datos reales ya consultados de 10 zonas de referencia). Si el backend deja de
 * responder a mitad de la sesión, también se cambia a modo demo.
 *
 * Si el backend responde pero no tiene base de datos (/health → mysql: false), el clima, el suelo y GBIF
 * siguen en vivo, y solo las rutas que dependen de MySQL (catálogo, historial, reportes y guardados) se
 * atienden con los datos precargados ("demo sin BD").
 *
 * Los servidores gratuitos se duermen: si se entró en modo demo por falta de respuesta, se sigue probando
 * /health en segundo plano y se avisa a la interfaz cuando el servidor ya está disponible.
 */
const API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const TIMEOUT_SALUD_MS = 4000;
const RADIO_DEMO_GRADOS = 0.6;   // ~60 km: tolerancia para reconocer una zona de referencia en modo demo
const CLAVE_LOCAL = 'observatorio-demo-guardados';
const REINTENTOS_FONDO = { intervaloMs: 15000, maximo: 12 };   // ~3 min esperando a que despierte el servidor
// Rutas que necesitan MySQL; sin base de datos se responden con los datos precargados
const RUTAS_BD = /^\/(especies|reportes|simulaciones(\/-?\d+)?|geo\/(ubicaciones|analisis|cache))$/;

// modo: 'vivo' | 'demo'. bd: 'mysql' | 'demo' (de dónde salen catálogo, historial y guardados).
// disponible: true cuando, estando en modo demo, el servidor ya respondió y se puede volver a modo en vivo.
export const conexion = { modo: 'pendiente', bd: null, motivo: '', backend: API_URL || null, salud: null, disponible: false };

const oyentes = new Set();
let arranque = null;
let demo = null;

/** Se llama con el estado de conexión cada vez que cambia (vivo / demo). */
export function alCambiarConexion(fn) {
    oyentes.add(fn);
    if (conexion.modo !== 'pendiente') fn(conexion);
}

function emitir() {
    oyentes.forEach(fn => { try { fn(conexion); } catch (e) { console.error(e); } });
}

async function fetchConTimeout(url, ms, opciones = {}) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
        return await fetch(url, { ...opciones, signal: ctrl.signal });
    } finally {
        clearTimeout(t);
    }
}

/** Comprueba el backend una sola vez; todas las llamadas esperan a que termine. */
export function iniciarConexion() {
    if (!arranque) arranque = detectarModo();
    return arranque;
}

async function detectarModo() {
    if (new URLSearchParams(location.search).has('demo')) return activarDemo('Modo demo forzado con ?demo=1');
    if (!API_URL) return activarDemo('No hay backend configurado en este build');
    try {
        const res = await fetchConTimeout(`${API_URL}/health`, TIMEOUT_SALUD_MS);
        const salud = await res.json();
        if (!res.ok || !salud.ok) throw new Error(`HTTP ${res.status}`);
        conexion.modo = 'vivo';
        conexion.motivo = '';
        conexion.salud = salud;
        conexion.bd = salud.mysql === false ? 'demo' : 'mysql';
        if (conexion.bd === 'demo') {
            await cargarDemo();
            console.info('[Observatorio] Servidor en vivo sin base de datos: catálogo y guardados con datos precargados');
        }
        emitir();
    } catch (e) {
        const motivo = e.name === 'AbortError'
            ? `El backend no respondió en ${TIMEOUT_SALUD_MS / 1000} s`
            : 'No se pudo conectar con el backend';
        return activarDemo(motivo);
    }
}

async function cargarDemo() {
    if (!demo) demo = await (await fetch('./data/demo.json')).json();
}

async function activarDemo(motivo) {
    await cargarDemo();
    const yaEstaba = conexion.modo === 'demo';
    conexion.modo = 'demo';
    conexion.bd = 'demo';
    conexion.motivo = motivo;
    if (!yaEstaba) {
        console.info(`[Observatorio] Modo demo: ${motivo}`);
        emitir();
        if (API_URL && !new URLSearchParams(location.search).has('demo')) vigilarServidor();
    }
}

/** Sigue probando /health en segundo plano (el servidor gratuito puede estar despertando). */
function vigilarServidor() {
    let intentos = 0;
    const id = setInterval(async () => {
        intentos++;
        if (await reintentarConexion()) {
            clearInterval(id);
            conexion.disponible = true;
            console.info('[Observatorio] El servidor ya responde: se puede volver a modo en vivo');
            emitir();
        } else if (intentos >= REINTENTOS_FONDO.maximo) {
            clearInterval(id);
        }
    }, REINTENTOS_FONDO.intervaloMs);
}

/** Vuelve a probar el backend. Devuelve true si ya responde. */
export async function reintentarConexion() {
    if (!API_URL) return false;
    try {
        const res = await fetchConTimeout(`${API_URL}/health`, TIMEOUT_SALUD_MS);
        return res.ok && (await res.json()).ok === true;
    } catch (e) {
        return false;
    }
}

/** Construye la URL de una ruta del backend con parámetros. */
export function urlApi(ruta, params = {}) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null)).toString();
    return `${API_URL}${ruta}${qs ? '?' + qs : ''}`;
}

/** URL de la capa de densidad GBIF (PNG): del backend o del build en modo demo. */
export function urlDensidad(especieId, x) {
    return conexion.modo === 'demo'
        ? `./data/densidad/${especieId}-${x}.png`
        : urlApi('/geo/mapa-densidad', { especie_id: especieId, x });
}

async function leerRespuesta(res) {
    let data = null;
    try { data = await res.json(); } catch (e) { /* respuesta no JSON */ }
    if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
    return data;
}

/** Error de red/CORS (el backend no responde), no un error HTTP de la API. */
const esErrorDeRed = (e) => e instanceof TypeError || e.name === 'AbortError';

/** La ruta se atiende con datos precargados: modo demo, o servidor en vivo sin base de datos. */
const usarDemo = (ruta) => conexion.modo === 'demo' || (conexion.bd === 'demo' && RUTAS_BD.test(ruta));

export async function apiGet(ruta, params = {}) {
    await iniciarConexion();
    if (usarDemo(ruta)) return demoGet(ruta, params);
    try {
        return await leerRespuesta(await fetch(urlApi(ruta, params)));
    } catch (e) {
        // La base de datos dejó de responder (HTTP 500) en una ruta que la necesita: datos precargados
        if (RUTAS_BD.test(ruta) && /MySQL/i.test(e.message)) {
            await cargarDemo();
            conexion.bd = 'demo';
            emitir();
            return demoGet(ruta, params);
        }
        if (!esErrorDeRed(e)) throw e;
        await activarDemo('El backend dejó de responder');
        return demoGet(ruta, params);
    }
}

export async function apiPost(ruta, cuerpo) {
    await iniciarConexion();
    if (usarDemo(ruta)) return demoPost(ruta, cuerpo);
    try {
        return await leerRespuesta(await fetch(urlApi(ruta), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(cuerpo)
        }));
    } catch (e) {
        if (!esErrorDeRed(e)) throw e;
        await activarDemo('El backend dejó de responder');
        return demoPost(ruta, cuerpo);
    }
}

/* =====================================================================
 *  Modo demo: mismas rutas, respondidas con ./data/demo.json
 * ===================================================================== */

const sinAcentos = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function guardadosLocales() {
    try {
        return JSON.parse(localStorage.getItem(CLAVE_LOCAL)) || { analisis: [], simulaciones: [] };
    } catch (e) {
        return { analisis: [], simulaciones: [] };
    }
}

function escribirLocales(g) {
    try { localStorage.setItem(CLAVE_LOCAL, JSON.stringify(g)); } catch (e) { /* almacenamiento bloqueado: solo en memoria */ }
}

/** Zona de referencia más cercana dentro de la tolerancia, con su respuesta /geo/punto precargada. */
function puntoDemo(lat, lon) {
    let mejor = null;
    for (const u of demo.ubicaciones) {
        const d = Math.hypot(+u.latitud - lat, +u.longitud - lon);
        if (d <= RADIO_DEMO_GRADOS && (!mejor || d < mejor.d)) mejor = { u, d };
    }
    if (!mejor) {
        throw new Error('Modo demo: solo hay datos precargados de las 10 zonas de referencia. ' +
            'Elige una en la lista "Zonas de referencia" o haz clic en un pin azul.');
    }
    const p = demo.puntos[`${(+mejor.u.latitud).toFixed(2)},${(+mejor.u.longitud).toFixed(2)}`];
    return { ...p, modo_demo: true, cache_por_fuente: Object.fromEntries(Object.keys(p.cache_por_fuente || {}).map(k => [k, 'DEMO'])), tiempo_ms: 0 };
}

function demoGet(ruta, params) {
    const locales = guardadosLocales();
    const lat = +params.lat, lon = +params.lon;
    const idSim = ruta.match(/^\/simulaciones\/(-?\d+)$/);

    switch (true) {
        case ruta === '/health':
            return { ok: true, servicio: 'Modo demo (datos precargados)', version: demo.version, generado: demo.generado };
        case ruta === '/especies':
            return demo.especies;
        case ruta === '/geo/ubicaciones':
            return [...demo.ubicaciones, ...locales.analisis.map(a => ({
                id: a.ubicacion_id, nombre: a.nombre, region: a.region, pais: a.pais, latitud: a.latitud, longitud: a.longitud,
                tipo: 'guardada', total_analisis: 1, mejor_idoneidad: a.idoneidad
            }))];
        case ruta === '/geo/punto':
            return puntoDemo(lat, lon);
        case ['/geo/clima', '/geo/actual', '/geo/suelo', '/geo/biodiversidad', '/geo/lugar'].includes(ruta): {
            const p = puntoDemo(lat, lon);
            return { '/geo/clima': p.clima, '/geo/actual': p.actual, '/geo/suelo': p.suelo, '/geo/biodiversidad': p.gbif, '/geo/lugar': p.lugar }[ruta];
        }
        case ruta === '/geo/ocurrencias':
            return demo.ocurrencias[params.especie_id] || { puntos: [], mostrados: 0, total_registros: 0, paises: [] };
        case ruta === '/geo/buscar': {
            const q = sinAcentos(params.q);
            return {
                modo_demo: true,
                resultados: demo.ubicaciones
                    .filter(u => sinAcentos(`${u.nombre} ${u.region} ${u.pais}`).includes(q))
                    .map(u => ({ nombre: u.nombre, region: u.region, pais: u.pais, codigo_pais: u.codigo_pais, lat: +u.latitud, lon: +u.longitud }))
            };
        }
        case ruta === '/geo/analisis': {
            const todos = [...locales.analisis, ...demo.analisis];
            return params.especie_id ? todos.filter(a => +a.especie_id === +params.especie_id) : todos;
        }
        case ruta === '/simulaciones':
            return [...locales.simulaciones.map(s => s.resumen), ...demo.simulaciones];
        case !!idSim: {
            const id = +idSim[1];
            const sim = id < 0 ? locales.simulaciones.find(s => s.resumen.id === id)?.detalle : demo.detalle_simulaciones[id];
            if (!sim) throw new Error('Simulación no encontrada');
            return sim;
        }
        case ruta === '/reportes':
            return demo.reportes;
        case ruta === '/geo/cache':
            return { por_fuente: [], modo_demo: true };
        default:
            throw new Error('Función no disponible en modo demo');
    }
}

function demoPost(ruta, cuerpo) {
    const g = guardadosLocales();
    const id = -(Date.now() % 1e9);   // ids negativos: guardados solo en este navegador
    const especie = demo.especies.find(e => +e.id === +cuerpo.especie_id);
    const fecha = new Date().toISOString().slice(0, 19).replace('T', ' ');

    const filaAnalisis = (a, simulacionId = null, sim = null) => ({
        id, especie_id: a.especie_id, simulacion_id: simulacionId, idoneidad: a.idoneidad, clase_idoneidad: a.clase_idoneidad,
        ocurrencias_gbif: a.datos?.ocurrencias_gbif, temp_media: a.datos?.temp_media, precipitacion_anual: a.datos?.precipitacion_anual,
        radiacion_solar: a.datos?.radiacion_solar, ph_suelo: a.datos?.ph_suelo, arcilla_pct: a.datos?.arcilla_pct,
        periodo_clima: a.datos?.periodo_clima, fecha_creacion: fecha, ubicacion_id: id,
        nombre: a.ubicacion?.nombre, region: a.ubicacion?.region, pais: a.ubicacion?.pais,
        latitud: a.ubicacion?.lat, longitud: a.ubicacion?.lon, nombre_comun: especie?.nombre_comun,
        biomasa_final: sim?.biomasa_final ?? null, estado_final: sim?.estado_final ?? null
    });

    if (ruta === '/geo/analisis') {
        g.analisis.unshift(filaAnalisis(cuerpo));
        escribirLocales(g);
        return { mensaje: 'Análisis guardado en este navegador (modo demo)', id, ubicacion_id: id, modo_demo: true };
    }
    if (ruta === '/simulaciones') {
        const resumen = {
            id, nombre: cuerpo.nombre, especie_id: cuerpo.especie_id, nombre_comun: especie?.nombre_comun,
            ubicacion_nombre: cuerpo.analisis_geo?.ubicacion?.nombre || null, modelo_matematico: cuerpo.modelo_matematico,
            biomasa_final: (+cuerpo.biomasa_final).toFixed(2), estado_final: cuerpo.estado_final, fecha_creacion: fecha
        };
        const detalle = {
            ...cuerpo, id, fecha_creacion: fecha,
            analisis_geo: cuerpo.analisis_geo ? {
                ...cuerpo.analisis_geo, ubicacion_nombre: cuerpo.analisis_geo.ubicacion?.nombre,
                latitud: cuerpo.analisis_geo.ubicacion?.lat, longitud: cuerpo.analisis_geo.ubicacion?.lon,
                periodo_clima: cuerpo.analisis_geo.datos?.periodo_clima
            } : null
        };
        g.simulaciones.unshift({ resumen, detalle });
        if (cuerpo.analisis_geo) g.analisis.unshift(filaAnalisis(cuerpo.analisis_geo, id, cuerpo));
        escribirLocales(g);
        return { mensaje: 'Simulación guardada en este navegador (modo demo)', id, analisis_id: cuerpo.analisis_geo ? id : null, modo_demo: true };
    }
    throw new Error('Función no disponible en modo demo');
}

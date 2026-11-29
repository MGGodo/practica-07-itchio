/**
 * Piezas de interfaz para la versión publicada (itch.io): banner de modo demo, créditos,
 * metodología (Markdown), pantalla completa y paneles plegables en pantallas pequeñas.
 */
import { marked } from 'marked';
import metodologiaMd from '../docs/RESPUESTAS.md?raw';
import { alCambiarConexion, reintentarConexion } from './api.js';

const $ = (id) => document.getElementById(id);

export function iniciarInterfaz() {
    // Banner de modo demo
    alCambiarConexion(({ modo, motivo, disponible }) => {
        $('banner-demo').classList.toggle('hidden', modo !== 'demo');
        $('banner-demo-motivo').textContent = disponible ? '(El servidor ya respondió)' : (motivo ? `(${motivo})` : '');
        document.body.classList.toggle('con-banner', modo === 'demo');
        const btn = $('btn-reintentar-backend');
        btn.textContent = disponible ? 'Cambiar a modo en vivo' : 'Reintentar conexión';
        btn.classList.toggle('btn-primary', !!disponible);
    });
    $('btn-reintentar-backend').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.textContent = 'Probando…';
        if (await reintentarConexion()) {
            const url = new URL(location.href);
            url.searchParams.delete('demo');
            location.replace(url);
            return;
        }
        btn.textContent = 'Sin respuesta';
        setTimeout(() => { btn.disabled = false; btn.textContent = 'Reintentar conexión'; }, 2000);
    });

    // Metodología: el Markdown va dentro del bundle (no hay que pedir otro archivo)
    $('qa-contenido').innerHTML = marked.parse(metodologiaMd);

    // Créditos: se muestran al entrar (una vez por sesión) y desde el botón "Créditos"
    const abrir = () => $('creditos-modal').classList.remove('hidden');
    const cerrar = () => {
        $('creditos-modal').classList.add('hidden');
        try { sessionStorage.setItem('observatorio-creditos-vistos', '1'); } catch (e) { /* sin almacenamiento */ }
        // Devuelve el foco al lienzo para que el teclado funcione dentro del iframe
        document.querySelector('#globe-container canvas, #parcela-container canvas')?.focus?.();
    };
    $('btn-creditos').addEventListener('click', abrir);
    $('btn-close-creditos').addEventListener('click', cerrar);
    $('btn-comenzar').addEventListener('click', cerrar);
    let vistos = false;
    try { vistos = sessionStorage.getItem('observatorio-creditos-vistos') === '1'; } catch (e) { /* sin almacenamiento */ }
    if (!vistos) abrir();

    // Esc cierra cualquier modal abierto
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
    });

    // Pantalla completa (itch.io también tiene su propio botón; este funciona si el iframe lo permite)
    const btnFs = $('btn-pantalla-completa');
    const soportaFs = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    if (!soportaFs) btnFs.classList.add('hidden');
    btnFs.addEventListener('click', () => {
        if (document.fullscreenElement || document.webkitFullscreenElement) {
            (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        } else {
            const el = document.documentElement;
            (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
        }
    });
    document.addEventListener('fullscreenchange', () => {
        btnFs.classList.toggle('activo', !!document.fullscreenElement);
        window.dispatchEvent(new Event('resize'));
    });

    // Paneles plegables: en pantallas pequeñas cada panel puede reducirse a su encabezado
    document.querySelectorAll('.panel > .panel-header').forEach(cab => {
        const btn = document.createElement('button');
        btn.className = 'btn-plegar';
        btn.title = 'Plegar / desplegar panel';
        btn.setAttribute('aria-label', 'Plegar panel');
        btn.addEventListener('click', () => cab.parentElement.classList.toggle('plegado'));
        cab.appendChild(btn);
    });
    // En celulares los paneles empiezan plegados para que se vea el globo
    if (matchMedia('(max-width: 600px)').matches) {
        document.querySelectorAll('.panel').forEach(p => p.classList.add('plegado'));
    }

    // Los lienzos pueden recibir foco (teclado dentro del iframe de itch.io)
    document.querySelectorAll('.vista-3d').forEach(v => {
        v.querySelector('canvas')?.setAttribute('tabindex', '0');
        v.addEventListener('pointerdown', () => v.querySelector('canvas')?.focus?.({ preventScroll: true }));
    });
}

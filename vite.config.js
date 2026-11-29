import { defineConfig } from 'vite';

// Build estático para itch.io: rutas relativas (el juego vive en un subdirectorio del CDN de itch.io),
// index.html en la raíz de dist/ y archivos con hash para caché.
export default defineConfig({
    base: './',
    publicDir: 'public',
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        target: 'es2020',
        assetsInlineLimit: 4096,
        chunkSizeWarningLimit: 900,
        rollupOptions: {
            output: {
                // Three.js en su propio archivo: cambia poco y el navegador lo guarda en caché entre versiones
                manualChunks: { three: ['three'], graficas: ['chart.js', 'marked'] }
            }
        }
    },
    server: { port: 5173 },
    preview: { port: 4173 }
});

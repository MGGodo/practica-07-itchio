<?php
/**
 * Configuración del servidor (Práctica 07).
 *
 * Cada valor se toma de una variable de entorno si existe (Koyeb, Render, Docker) y si no,
 * del valor por defecto para XAMPP. En un hosting compartido (InfinityFree) puedes copiar este
 * archivo como `config.php` y escribir los valores directamente. `config.php` está en .gitignore:
 * las credenciales y API keys viven solo en el servidor y NUNCA se envían al navegador.
 */
$env = fn($nombre, $defecto = '') => getenv($nombre) !== false && getenv($nombre) !== '' ? getenv($nombre) : $defecto;

return [
    'db' => [
        'host'    => $env('DB_HOST', '127.0.0.1'),
        'puerto'  => (int)$env('DB_PORT', '3306'),
        'nombre'  => $env('DB_NAME', 'practica06_geovisualizacion'),
        'usuario' => $env('DB_USER', 'root'),
        'clave'   => $env('DB_PASS', ''),   // En XAMPP por defecto es vacío
        'charset' => 'utf8mb4',
        // MySQL en la nube exige TLS. DB_SSL_CA puede ser: "sistema" (certificados del sistema, TiDB Cloud),
        // el texto PEM del certificado (Aiven) o la ruta a un archivo .pem. Vacío = sin TLS (XAMPP).
        'ssl_ca'  => $env('DB_SSL_CA', ''),
    ],

    // Orígenes que pueden llamar a la API desde el navegador (CORS). Separados por coma en CORS_ORIGINS.
    // itch.io sirve los juegos HTML5 dentro de un iframe en html-classic.itch.zone / *.hwcdn.net.
    'cors' => explode(',', $env('CORS_ORIGINS', implode(',', [
        'https://*.itch.zone',
        'https://*.hwcdn.net',
        'https://itch.io',
        'https://*.itch.io',
        'http://localhost',
        'http://localhost:5173',     // vite dev
        'http://localhost:4173',     // vite preview
        'http://127.0.0.1:5173',
        'http://127.0.0.1:4173',
    ]))),

    // Identificación ante las APIs públicas (va en el User-Agent). Nominatim rechaza correos de
    // dominios de ejemplo (example.com): usa un correo real o déjalo vacío.
    'contacto' => $env('CONTACTO', ''),

    // API keys opcionales. Ninguna de las APIs integradas exige key, pero si se agregan
    // (p. ej. un token de Mapbox o credenciales de descarga de GBIF) se colocan aquí y
    // solo las usa el proxy PHP. El frontend jamás las recibe.
    'keys' => [
        'gbif_usuario' => $env('GBIF_USUARIO', ''),
        'gbif_clave'   => $env('GBIF_CLAVE', ''),
        'mapbox_token' => $env('MAPBOX_TOKEN', ''),
    ],

    // Tiempos de vida del caché (segundos). Se guarda en MySQL; sin MySQL, en archivos temporales.
    'ttl' => [
        'nasa_power'   => 60 * 60 * 24 * 30,   // 30 días: históricos de años cerrados, casi nunca cambian
        'open_meteo'   => 60 * 60,             // 1 hora: condiciones actuales
        'soilgrids'    => 60 * 60 * 24 * 180,  // 180 días: mapa de suelos estático (versión 2.0)
        'gbif_conteo'  => 60 * 60 * 24 * 7,    // 7 días: GBIF indexa registros nuevos semanalmente
        'gbif_puntos'  => 60 * 60 * 24 * 7,
        'gbif_mapa'    => 60 * 60 * 24 * 7,
        'gbif_especie' => 60 * 60 * 24 * 90,
        'geocodificar' => 60 * 60 * 24 * 90,   // nombres de lugares
    ],

    // Redondeo de coordenadas para la llave de caché (2 decimales ≈ 1.1 km)
    'decimales_cache' => 2,

    'curl' => [
        'timeout'         => 30,
        'connect_timeout' => 8,
    ],
];

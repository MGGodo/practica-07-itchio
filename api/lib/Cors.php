<?php
/**
 * CORS para que el frontend publicado en itch.io (iframe servido desde *.itch.zone / *.hwcdn.net)
 * pueda llamar a esta API desde otro dominio.
 *
 * - Solo se refleja el Origin si coincide con la lista blanca (no se usa "*").
 * - Las solicitudes OPTIONS (preflight) se responden con 204 sin ejecutar ninguna ruta.
 * - "Vary: Origin" evita que un proxy/CDN sirva la respuesta de un origen a otro.
 */
class Cors {
    /** @param string[] $permitidos Orígenes exactos o con comodín de subdominio: https://*.itch.zone */
    public static function aplicar(array $permitidos) {
        header('Vary: Origin');
        $origen = $_SERVER['HTTP_ORIGIN'] ?? '';

        if ($origen !== '' && self::permitido($origen, $permitidos)) {
            header('Access-Control-Allow-Origin: ' . $origen);
            header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
            header('Access-Control-Allow-Headers: Content-Type');
            header('Access-Control-Max-Age: 86400');
        }

        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
            http_response_code(204);
            exit;
        }
    }

    public static function permitido($origen, array $permitidos) {
        foreach ($permitidos as $patron) {
            $patron = trim($patron);
            if ($patron === '') continue;
            if ($patron === '*') return true;
            // https://*.itch.zone → ^https://([a-z0-9-]+\.)+itch\.zone$
            $regex = '#^' . str_replace('\*\.', '([a-z0-9-]+\.)+', preg_quote($patron, '#')) . '$#i';
            if (preg_match($regex, $origen)) return true;
        }
        return false;
    }
}

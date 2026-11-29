<?php
class Database {
    private static $pdo = null;
    private static $fallo = false;

    public static function config() {
        static $cfg = null;
        if ($cfg === null) {
            $archivo = file_exists(__DIR__ . '/config.php') ? __DIR__ . '/config.php' : __DIR__ . '/config.example.php';
            $cfg = require $archivo;
        }
        return $cfg;
    }

    private static function conectar() {
        $db = self::config()['db'];
        $puerto = $db['puerto'] ?? 3306;
        $dsn = "mysql:host={$db['host']};port={$puerto};dbname={$db['nombre']};charset={$db['charset']}";
        $options = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false, // Protección estricta contra SQL Injection
            PDO::ATTR_TIMEOUT            => 5,     // Que /health no se quede colgado si la BD no responde
        ];
        // TLS para MySQL en la nube (Aiven, TiDB Cloud)
        if (!empty($db['ssl_ca'])) {
            if (strpos($db['ssl_ca'], '-----BEGIN') !== false) {
                // El certificado completo viene en la variable de entorno (Aiven entrega su propio CA)
                $ca = sys_get_temp_dir() . '/observatorio-db-ca.pem';
                if (!is_file($ca)) file_put_contents($ca, str_replace('\n', "\n", $db['ssl_ca']));
            } elseif ($db['ssl_ca'] === 'sistema') {
                $ca = openssl_get_cert_locations()['default_cert_file'] ?? '/etc/ssl/certs/ca-certificates.crt';
            } else {
                $ca = $db['ssl_ca'];
            }
            if (!is_file($ca)) $ca = '/etc/ssl/certs/ca-certificates.crt';
            $options[PDO::MYSQL_ATTR_SSL_CA] = $ca;
            $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
        }
        return new PDO($dsn, $db['usuario'], $db['clave'], $options);
    }

    public static function getConnection() {
        if (self::$pdo === null) {
            try {
                self::$pdo = self::conectar();
            } catch (PDOException $e) {
                http_response_code(500);
                header('Content-Type: application/json; charset=utf-8');
                // El detalle de PDO puede incluir host y usuario: no se envía al navegador
                error_log('MySQL: ' . $e->getMessage());
                echo json_encode([
                    'error' => 'Error de conexión a MySQL. Verifica que MySQL esté activo y que se haya importado schema.sql.'
                ]);
                exit;
            }
        }
        return self::$pdo;
    }

    /** Conexión no fatal: el proxy geoespacial sigue funcionando (sin caché) si MySQL no está disponible. */
    public static function tryConnection() {
        if (self::$pdo !== null) return self::$pdo;
        if (self::$fallo) return null;
        try {
            self::$pdo = self::conectar();
        } catch (PDOException $e) {
            self::$fallo = true;
            return null;
        }
        return self::$pdo;
    }
}

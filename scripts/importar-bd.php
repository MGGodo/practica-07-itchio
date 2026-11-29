<?php
/**
 * Importa el esquema y los datos iniciales en una base MySQL remota (Aiven, TiDB Cloud) usando PDO,
 * la misma conexión que usa el backend. Sirve cuando el cliente `mysql` de XAMPP (MariaDB) no puede
 * autenticarse contra MySQL 8 en la nube (plugin caching_sha2_password).
 *
 * Uso (desde la raíz del proyecto, después de `npm run sql:hosting`):
 *   php scripts/importar-bd.php --host=HOST --port=PUERTO --user=avnadmin --pass=CLAVE --db=defaultdb --ca=ruta/ca.pem
 *
 * --ca es opcional: "sistema" usa los certificados del sistema (TiDB Cloud); sin --ca no se usa TLS (XAMPP local).
 */
$op = getopt('', ['host:', 'port::', 'user:', 'pass::', 'db:', 'ca::', 'archivo::']);
foreach (['host', 'user', 'db'] as $req) {
    if (empty($op[$req])) {
        fwrite(STDERR, "Falta --$req. Uso: php scripts/importar-bd.php --host=HOST --port=PUERTO --user=USUARIO --pass=CLAVE --db=BASE [--ca=ca.pem]\n");
        exit(1);
    }
}
$archivo = $op['archivo'] ?? __DIR__ . '/../release/instalar_hosting.sql';
if (!is_file($archivo)) {
    fwrite(STDERR, "No existe $archivo. Ejecuta primero: npm run sql:hosting\n");
    exit(1);
}

$opciones = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 15];
if (!empty($op['ca'])) {
    $ca = $op['ca'] === 'sistema'
        ? (openssl_get_cert_locations()['default_cert_file'] ?? '')
        : realpath($op['ca']);
    if (!$ca || !is_file($ca)) {
        fwrite(STDERR, "No se encontró el certificado CA: {$op['ca']}\n");
        exit(1);
    }
    $opciones[PDO::MYSQL_ATTR_SSL_CA] = $ca;
    $opciones[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
}

$dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $op['host'], $op['port'] ?? 3306, $op['db']);
try {
    $pdo = new PDO($dsn, $op['user'], $op['pass'] ?? '', $opciones);
} catch (PDOException $e) {
    fwrite(STDERR, 'No se pudo conectar: ' . $e->getMessage() . "\n");
    exit(1);
}
echo "Conectado a {$op['host']} · MySQL " . $pdo->query('SELECT VERSION()')->fetchColumn() . "\n";

// Separa las sentencias por ";" al final de línea, ignorando líneas de comentario
$sql = preg_replace('/^\s*--.*$/m', '', file_get_contents($archivo));
$sentencias = array_filter(array_map('trim', preg_split('/;\s*(?:\r?\n|$)/', $sql)), 'strlen');
$n = 0;
foreach ($sentencias as $s) {
    try {
        $pdo->exec($s);
        $n++;
    } catch (PDOException $e) {
        fwrite(STDERR, "\nError en la sentencia " . ($n + 1) . ': ' . $e->getMessage() . "\n" . substr($s, 0, 200) . "…\n");
        exit(1);
    }
}
echo "$n sentencias ejecutadas.\n\nFilas por tabla:\n";
foreach (['especies', 'umbrales_ambientales', 'ubicaciones', 'simulaciones', 'analisis_geo', 'mediciones', 'decisiones', 'api_cache'] as $t) {
    printf("  %-22s %d\n", $t, $pdo->query("SELECT COUNT(*) FROM $t")->fetchColumn());
}

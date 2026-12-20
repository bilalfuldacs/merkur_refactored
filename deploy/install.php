<?php

/**
 * One-time browser installer. There is no shell access on the server.
 * Open /merkur_beta/install.php?token=... once, then use the site normally.
 */

declare(strict_types=1);

@set_time_limit(0);
@ini_set('memory_limit', '512M');
ignore_user_abort(true);

$root = dirname(__DIR__);
$envFile = $root.'/.env';
$sqlFile = $root.'/database/merkur_beta.sql';
$lockFile = $root.'/storage/app/db-imported';

$env = readEnv($envFile);
$token = (string) ($env['INSTALL_TOKEN'] ?? '');
$given = (string) ($_POST['token'] ?? $_GET['token'] ?? '');

if ($token === '' || $given === '' || ! hash_equals($token, $given)) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=UTF-8');
    exit('Not found');
}

header('Content-Type: text/html; charset=UTF-8');
header('X-Robots-Tag: noindex');
header('Cache-Control: no-store');

if (is_file($lockFile)) {
    render('MERKURflow is already installed.', 'Open the site and sign in with your usual account.', true);
    exit;
}

$values = [
    'host' => trim((string) ($_POST['host'] ?? ($env['DB_HOST'] ?? '127.0.0.1'))),
    'port' => (int) ($_POST['port'] ?? ($env['DB_PORT'] ?? 3306)),
    'database' => trim((string) ($_POST['database'] ?? ($env['DB_DATABASE'] ?? 'merkur_beta'))),
    'username' => trim((string) ($_POST['username'] ?? ($env['DB_USERNAME'] ?? 'root'))),
    'password' => (string) ($_POST['password'] ?? ($env['DB_PASSWORD'] ?? '')),
];

$error = null;
$asked = $_SERVER['REQUEST_METHOD'] === 'POST';

if ($values['port'] < 1 || $values['port'] > 65535) {
    $error = 'The database port is not valid.';
} elseif (! preg_match('/^[A-Za-z0-9_]+$/', $values['database'])) {
    $error = 'The database name may only use letters, numbers, and underscores.';
} elseif ($values['host'] === '' || preg_match('/[\s\'"\\\\]/', $values['host'])) {
    $error = 'The database host is not valid.';
} elseif ($asked || ! $asked) {
    try {
        $db = connectDatabase($values);
        if (tableExists($db, 'dynamic__users')) {
            writeLock($lockFile);
            render('The database is already loaded.', 'Open the site and sign in with your usual account.', true);
            exit;
        }
        if (! is_file($sqlFile)) {
            throw new RuntimeException('The database file database/merkur_beta.sql is missing from the folder.');
        }
        importSql($db, (string) file_get_contents($sqlFile), $values['database']);
        if (! tableExists($db, 'dynamic__users')) {
            throw new RuntimeException('The import finished, but the users table is missing.');
        }
        saveDatabaseEnv($envFile, $values);
        writeLock($lockFile);
        @unlink($sqlFile);
        render('MERKURflow is installed.', 'Open the site and sign in with the same account you use on your Mac. Later updates can replace every file except .env.', true);
        exit;
    } catch (Throwable $exception) {
        $error = $exception->getMessage();
        if (! $asked) {
            $error = 'Could not load the database with the saved login. Enter the MySQL details for this server. '.$error;
        }
    }
}

renderForm($values, $given, $error);

function connectDatabase(array $values): mysqli
{
    mysqli_report(MYSQLI_REPORT_OFF);

    $db = mysqli_init();
    if ($db === false) {
        throw new RuntimeException('PHP could not start a database connection.');
    }
    $db->options(MYSQLI_OPT_CONNECT_TIMEOUT, 8);

    $connected = @$db->real_connect(
        $values['host'],
        $values['username'],
        $values['password'],
        $values['database'],
        $values['port'],
    );

    if (! $connected) {
        $withoutDb = mysqli_init();
        $withoutDb->options(MYSQLI_OPT_CONNECT_TIMEOUT, 8);
        $serverOnly = @$withoutDb->real_connect(
            $values['host'],
            $values['username'],
            $values['password'],
            '',
            $values['port'],
        );
        if (! $serverOnly) {
            $reason = $db->connect_error ?: 'Connection refused.';
            throw new RuntimeException('Database login failed: '.$reason);
        }
        $name = $values['database'];
        if (! $withoutDb->query("CREATE DATABASE IF NOT EXISTS `{$name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")) {
            throw new RuntimeException('Could not create the database. Create an empty database named '.$name.' in the hosting panel, then submit this form again. '.$withoutDb->error);
        }
        if (! $withoutDb->select_db($name)) {
            throw new RuntimeException('The database was created but could not be opened. '.$withoutDb->error);
        }
        $db = $withoutDb;
    }

    $db->set_charset('utf8mb4');

    return $db;
}

function tableExists(mysqli $db, string $table): bool
{
    $safe = $db->real_escape_string($table);
    $result = $db->query("SHOW TABLES LIKE '{$safe}'");

    return $result instanceof mysqli_result && $result->num_rows > 0;
}

function importSql(mysqli $db, string $sql, string $database): void
{
    $sql = str_replace("\r\n", "\n", $sql);
    $sql = str_replace('`merkur_laravel`', '`'.$database.'`', $sql);
    $sql = preg_replace('/\/\*M!999999\\\\- enable the sandbox mode \*\//', '', $sql) ?? $sql;
    $db->query('SET FOREIGN_KEY_CHECKS=0');
    $db->query("SET SQL_MODE='NO_AUTO_VALUE_ON_ZERO'");

    foreach (sqlStatements($sql) as $statement) {
        $statement = preg_replace('/DEFINER\s*=\s*(`[^`]+`@`[^`]+`|\'[^\']+\'@\'[^\']+\'|[^\s]+)\s*/i', '', $statement) ?? $statement;
        $statement = preg_replace('/\/\*!50017 DEFINER=`[^`]+`@`[^`]+`\*\/\s*/i', '', $statement) ?? $statement;
        if (isCommentOnly($statement)) {
            continue;
        }
        if (! $db->query($statement)) {
            $preview = substr(preg_replace('/\s+/', ' ', $statement) ?? $statement, 0, 180);
            throw new RuntimeException('Import stopped: '.$db->error.' — '.$preview);
        }
    }

    $db->query('SET FOREIGN_KEY_CHECKS=1');
}

function sqlStatements(string $sql): Generator
{
    $delimiter = ';';
    $buffer = '';
    $length = strlen($sql);
    $inSingle = false;
    $inDouble = false;
    $inLine = false;
    $inBlock = false;

    for ($i = 0; $i < $length; $i++) {
        $ch = $sql[$i];
        $next = $i + 1 < $length ? $sql[$i + 1] : '';

        if ($inLine) {
            $buffer .= $ch;
            if ($ch === "\n") {
                $inLine = false;
            }
            continue;
        }

        if ($inBlock) {
            $buffer .= $ch;
            if ($ch === '*' && $next === '/') {
                $buffer .= '/';
                $i++;
                $inBlock = false;
            }
            continue;
        }

        if ($inSingle) {
            $buffer .= $ch;
            if ($ch === '\\' && $next !== '') {
                $buffer .= $next;
                $i++;
                continue;
            }
            if ($ch === "'" && $next === "'") {
                $buffer .= "'";
                $i++;
                continue;
            }
            if ($ch === "'") {
                $inSingle = false;
            }
            continue;
        }

        if ($inDouble) {
            $buffer .= $ch;
            if ($ch === '\\' && $next !== '') {
                $buffer .= $next;
                $i++;
                continue;
            }
            if ($ch === '"') {
                $inDouble = false;
            }
            continue;
        }

        if (trim($buffer) === '' && preg_match('/\GDELIMITER\s+(\S+)\s*/A', $sql, $match, 0, $i)) {
            $delimiter = $match[1];
            $i += strlen($match[0]) - 1;
            $buffer = '';
            continue;
        }

        if ($ch === '-' && $next === '-') {
            $inLine = true;
            $buffer .= $ch;
            continue;
        }
        if ($ch === '#') {
            $inLine = true;
            $buffer .= $ch;
            continue;
        }
        if ($ch === '/' && $next === '*') {
            $inBlock = true;
            $buffer .= $ch;
            continue;
        }
        if ($ch === "'") {
            $inSingle = true;
            $buffer .= $ch;
            continue;
        }
        if ($ch === '"') {
            $inDouble = true;
            $buffer .= $ch;
            continue;
        }

        if (substr($sql, $i, strlen($delimiter)) === $delimiter) {
            $statement = trim($buffer);
            $buffer = '';
            $i += strlen($delimiter) - 1;
            if ($statement !== '') {
                yield $statement;
            }
            continue;
        }

        $buffer .= $ch;
    }

    $tail = trim($buffer);
    if ($tail !== '') {
        yield $tail;
    }
}

function isCommentOnly(string $sql): bool
{
    // MySQL conditional comments (/*!50003 ... */) are real statements.
    $stripped = preg_replace('/\/\*(?!\!).*?\*\//s', '', $sql) ?? $sql;
    $stripped = preg_replace('/^\s*(--|#).*$/m', '', $stripped) ?? $stripped;

    return trim($stripped) === '';
}

function readEnv(string $path): array
{
    if (! is_file($path)) {
        return [];
    }
    $env = [];
    foreach (file($path, FILE_IGNORE_NEW_LINES) ?: [] as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || ! str_contains($line, '=')) {
            continue;
        }
        [$key, $value] = explode('=', $line, 2);
        $env[trim($key)] = trim($value, " \t\"'");
    }

    return $env;
}

function saveDatabaseEnv(string $path, array $values): void
{
    $updates = [
        'DB_CONNECTION' => 'mysql',
        'DB_HOST' => $values['host'],
        'DB_PORT' => (string) $values['port'],
        'DB_DATABASE' => $values['database'],
        'DB_USERNAME' => $values['username'],
        'DB_PASSWORD' => $values['password'],
    ];
    $lines = file($path, FILE_IGNORE_NEW_LINES);
    if ($lines === false) {
        throw new RuntimeException('The .env file could not be read.');
    }
    $seen = [];
    foreach ($lines as &$line) {
        foreach ($updates as $key => $value) {
            if (preg_match('/^\s*'.preg_quote($key, '/').'\s*=/', $line)) {
                $line = $key.'='.envLiteral($value);
                $seen[$key] = true;
            }
        }
    }
    unset($line);
    foreach ($updates as $key => $value) {
        if (! isset($seen[$key])) {
            $lines[] = $key.'='.envLiteral($value);
        }
    }
    if (file_put_contents($path, implode("\n", $lines)."\n") === false) {
        throw new RuntimeException('The .env file could not be saved. Make the site folder writable and try again.');
    }
}

function envLiteral(string $value): string
{
    if ($value === '' || preg_match('/[\s#\'"\\\\]/', $value)) {
        return '"'.str_replace(['\\', '"'], ['\\\\', '\\"'], $value).'"';
    }

    return $value;
}

function writeLock(string $path): void
{
    $dir = dirname($path);
    if (! is_dir($dir) && ! mkdir($dir, 0775, true) && ! is_dir($dir)) {
        throw new RuntimeException('storage/app is not writable. In the file manager, allow writing for the storage folder and bootstrap/cache, then reload this page.');
    }
    if (file_put_contents($path, gmdate('c')."\n") === false) {
        throw new RuntimeException('storage/app is not writable. In the file manager, allow writing for the storage folder and bootstrap/cache, then reload this page.');
    }
}

function render(string $title, string $message, bool $ready): void
{
    $title = htmlspecialchars($title, ENT_QUOTES, 'UTF-8');
    $message = htmlspecialchars($message, ENT_QUOTES, 'UTF-8');
    echo '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
    echo '<title>'.$title.'</title></head><body style="margin:0;font-family:sans-serif;background:#f4f6f8;color:#142033">';
    echo '<main style="max-width:34rem;margin:10vh auto;padding:2rem;background:#fff;border-radius:12px">';
    echo '<h1 style="font-size:1.4rem">'.$title.'</h1><p>'.$message.'</p>';
    if ($ready) {
        echo '<p><a href="/merkur_beta/">Open MERKURflow</a></p>';
    }
    echo '</main></body></html>';
}

function renderForm(array $values, string $token, ?string $error): void
{
    $h = static fn (string $value): string => htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
    echo '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
    echo '<title>Install MERKURflow</title></head>';
    echo '<body style="margin:0;font-family:sans-serif;background:#f4f6f8;color:#142033">';
    echo '<main style="max-width:34rem;margin:8vh auto;padding:2rem;background:#fff;border-radius:12px">';
    echo '<h1 style="font-size:1.4rem">Install MERKURflow</h1>';
    echo '<p>This loads a copy of your Mac database into the server. It runs once.</p>';
    if ($error) {
        echo '<p style="color:#8d1d1d">'.$h($error).'</p>';
    }
    echo '<form method="post" action="install.php?token='.$h($token).'">';
    echo '<input type="hidden" name="token" value="'.$h($token).'">';
    echo field('host', 'Database host', $values['host']);
    echo field('port', 'Port', (string) $values['port']);
    echo field('database', 'Database name', $values['database']);
    echo field('username', 'Username', $values['username']);
    echo '<label style="display:block;margin:.8rem 0">Password<br><input name="password" type="password" value="'.$h($values['password']).'" style="width:100%;padding:.55rem;margin-top:.25rem"></label>';
    echo '<button type="submit" style="margin-top:1rem;padding:.7rem 1rem;background:#022052;color:#fff;border:0;border-radius:8px">Install database</button>';
    echo '</form></main></body></html>';
}

function field(string $name, string $label, string $value): string
{
    $h = static fn (string $item): string => htmlspecialchars($item, ENT_QUOTES, 'UTF-8');

    return '<label style="display:block;margin:.8rem 0">'.$h($label).'<br><input name="'.$h($name).'" value="'.$h($value).'" required style="width:100%;padding:.55rem;margin-top:.25rem"></label>';
}

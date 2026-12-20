<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

$uri = rawurldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
if (str_starts_with($uri, '/merkur_beta')) {
    $uri = substr($uri, strlen('/merkur_beta')) ?: '/';
}
$uri = '/'.ltrim($uri, '/');
if (str_starts_with($uri, '/index.php')) {
    $uri = substr($uri, strlen('/index.php')) ?: '/';
    $uri = '/'.ltrim($uri, '/');
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$isApi = $uri === '/up' || $uri === '/up/' || $uri === '/api' || str_starts_with($uri, '/api/');
$extension = strtolower(pathinfo($uri, PATHINFO_EXTENSION));

// Pages are the built React file. API calls continue into Laravel below.
if (! $isApi && in_array($method, ['GET', 'HEAD'], true)) {
    if (in_array($extension, ['js', 'css', 'svg', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'woff', 'woff2', 'ttf', 'map', 'webmanifest', 'txt', 'json'], true)) {
        http_response_code(404);
        header('Content-Type: text/plain; charset=UTF-8');
        echo 'Not found';
        exit;
    }

    $shell = __DIR__.'/index.html';
    if (is_file($shell)) {
        header('Content-Type: text/html; charset=UTF-8');
        header('Content-Length: '.(string) filesize($shell));
        if ($method === 'GET') {
            readfile($shell);
        }
        exit;
    }
}

if (file_exists($maintenance = __DIR__.'/../storage/framework/maintenance.php')) {
    require $maintenance;
}

require __DIR__.'/../vendor/autoload.php';

/** @var Application $app */
$app = require_once __DIR__.'/../bootstrap/app.php';

// TLS ends in front of Apache. Without this, PHP treats the request as
// http and redirects /merkur_beta/ to /merkur_beta/merkur_beta.
$forwardedProto = strtolower(trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''))[0]));
if ($forwardedProto !== 'http') {
    $_SERVER['HTTPS'] = 'on';
    $_SERVER['SERVER_PORT'] = '443';
    $_SERVER['REQUEST_SCHEME'] = 'https';
}

$app->handleRequest(Request::capture());

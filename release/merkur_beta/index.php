<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

$originalPath = rawurldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
$uri = $originalPath;
if (str_starts_with($uri, '/merkur_beta')) {
    $uri = substr($uri, strlen('/merkur_beta')) ?: '/';
}
$uri = '/'.ltrim($uri, '/');
if (str_starts_with($uri, '/index.php')) {
    $uri = substr($uri, strlen('/index.php')) ?: '/';
    $uri = '/'.ltrim($uri, '/');
}

// Laravel builds links from these values. If they still contain /merkur_beta,
// redirects become /merkur_beta/merkur_beta or /index.php/merkur_beta/index.php.
$query = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_QUERY);
$_SERVER['REQUEST_URI'] = $uri.($query ? '?'.$query : '');
$_SERVER['SCRIPT_NAME'] = '/index.php';
$_SERVER['PHP_SELF'] = '/index.php';
$_SERVER['SCRIPT_FILENAME'] = __FILE__;

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$isApi = $uri === '/up' || $uri === '/up/' || $uri === '/api' || str_starts_with($uri, '/api/');
$extension = strtolower(pathinfo($uri, PATHINFO_EXTENSION));

if ($uri === '/install.php' && is_file(__DIR__.'/public/install.php')) {
    require __DIR__.'/public/install.php';
    exit;
}

$publicFile = realpath(__DIR__.'/public'.$uri);
$publicRoot = realpath(__DIR__.'/public');
if (
    in_array($method, ['GET', 'HEAD'], true)
    && is_string($publicFile)
    && is_string($publicRoot)
    && str_starts_with($publicFile, $publicRoot.DIRECTORY_SEPARATOR)
    && is_file($publicFile)
) {
    $mime = match ($extension) {
        'js' => 'application/javascript; charset=UTF-8',
        'css' => 'text/css; charset=UTF-8',
        'svg' => 'image/svg+xml',
        'png' => 'image/png',
        'jpg', 'jpeg' => 'image/jpeg',
        'gif' => 'image/gif',
        'webp' => 'image/webp',
        'ico' => 'image/x-icon',
        'woff' => 'font/woff',
        'woff2' => 'font/woff2',
        'ttf' => 'font/ttf',
        'map', 'json', 'webmanifest' => 'application/json; charset=UTF-8',
        'txt' => 'text/plain; charset=UTF-8',
        'html' => 'text/html; charset=UTF-8',
        default => 'application/octet-stream',
    };
    header('Content-Type: '.$mime);
    header('Content-Length: '.(string) filesize($publicFile));
    if ($method === 'GET') {
        readfile($publicFile);
    }
    exit;
}

// Pages are the built React file. API calls continue into Laravel below.
if (! $isApi && in_array($method, ['GET', 'HEAD'], true)) {
    if (in_array($extension, ['js', 'css', 'svg', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'woff', 'woff2', 'ttf', 'map', 'webmanifest', 'txt', 'json'], true)) {
        http_response_code(404);
        header('Content-Type: text/plain; charset=UTF-8');
        echo 'Not found';
        exit;
    }

    $shell = __DIR__.'/public/index.html';
    if (is_file($shell)) {
        // Pretty URLs like /merkur_beta/login 404 on this host. Send the browser
        // to /merkur_beta/index.php/... which Apache already executes.
        if (! str_contains($originalPath, '/index.php')) {
            $rest = $uri === '/' ? '/' : $uri;
            $target = '/merkur_beta/index.php'.($rest === '/' ? '/' : $rest);
            if ($query) {
                $target .= '?'.$query;
            }
            header('Location: '.$target, true, 302);
            exit;
        }

        header('Content-Type: text/html; charset=UTF-8');
        header('Content-Length: '.(string) filesize($shell));
        if ($method === 'GET') {
            readfile($shell);
        }
        exit;
    }
}

$installed = __DIR__.'/storage/app/db-imported';
if (! is_file($installed)) {
    http_response_code(503);
    header('Content-Type: text/html; charset=UTF-8');
    echo '<!doctype html><meta charset="utf-8"><title>MERKURflow</title>';
    echo '<p style="font-family:sans-serif">MERKURflow beta is not installed yet. Open the install link that was prepared with this folder.</p>';
    exit;
}

if (file_exists($maintenance = __DIR__.'/storage/framework/maintenance.php')) {
    require $maintenance;
}

require __DIR__.'/vendor/autoload.php';

/** @var Application $app */
$app = require_once __DIR__.'/bootstrap/app.php';

// This file lives in the site folder, not in public/. Keep public files addressable.
$app->usePublicPath(__DIR__.'/public');

// TLS ends in front of Apache. Without this, PHP treats the request as
// http and redirects /merkur_beta/ to /merkur_beta/merkur_beta.
$forwardedProto = strtolower(trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''))[0]));
if ($forwardedProto !== 'http') {
    $_SERVER['HTTPS'] = 'on';
    $_SERVER['SERVER_PORT'] = '443';
    $_SERVER['REQUEST_SCHEME'] = 'https';
}

$app->handleRequest(Request::capture());

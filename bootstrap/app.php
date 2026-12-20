<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->prepend(\App\Http\Middleware\RestoreAuthorizationHeader::class);
        $middleware->append(\App\Http\Middleware\SecurityHeaders::class);
        $middleware->append(\App\Http\Middleware\ForceHttps::class);
        $middleware->alias([
            'mars.token' => \App\Http\Middleware\AuthenticateMarsToken::class,
        ]);
        $middleware->trustProxies(at: '*');
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
        $exceptions->render(function (\Illuminate\Auth\AuthenticationException $exception, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json(['message' => 'Unauthenticated.'], 401);
            }
        });
        $exceptions->respond(function ($response, \Throwable $exception) {
            if ($response->getStatusCode() < 500) {
                return $response;
            }

            $root = $exception->getPrevious() ?: $exception;
            $detail = $root::class.': '.$root->getMessage().' @ '.$root->getFile().':'.$root->getLine();
            $response->headers->set('X-Error-Detail', substr(str_replace(["\r", "\n"], ' ', $detail), 0, 400));

            return $response;
        });
    })->create();

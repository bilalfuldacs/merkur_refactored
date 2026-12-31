<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CompressJsonResponse
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (! $this->shouldCompress($request, $response)) {
            return $response;
        }

        $content = $response->getContent();
        if (! is_string($content) || strlen($content) < 1024) {
            return $response;
        }

        $compressed = gzencode($content, 5);
        if ($compressed === false) {
            return $response;
        }

        $response->setContent($compressed);
        $response->headers->set('Content-Encoding', 'gzip');
        $response->headers->set('Vary', 'Accept-Encoding', false);
        $response->headers->remove('Content-Length');

        return $response;
    }

    private function shouldCompress(Request $request, Response $response): bool
    {
        if ($response->headers->has('Content-Encoding')) {
            return false;
        }

        if (! str_contains(strtolower((string) $request->header('Accept-Encoding', '')), 'gzip')) {
            return false;
        }

        if (! function_exists('gzencode')) {
            return false;
        }

        if ($response instanceof JsonResponse) {
            return true;
        }

        return str_contains(strtolower((string) $response->headers->get('Content-Type', '')), 'json');
    }
}

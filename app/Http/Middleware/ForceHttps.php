<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ForceHttps
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        // The public site is already HTTPS. A redirect from PHP repeats the
        // /merkur_beta folder and sends people to /merkur_beta/merkur_beta.
        if (app()->environment(['production', 'testing']) || $this->alreadyHttps($request)) {
            return $next($request);
        }

        // Use the path inside the app. The full request URI already contains
        // /merkur_beta, and redirect()->secure() would add that folder again.
        $target = rtrim((string) config('app.url'), '/');
        $path = trim($request->path(), '/');
        if ($path !== '') {
            $target .= '/'.$path;
        }

        if ($query = $request->getQueryString()) {
            $target .= '?'.$query;
        }

        return redirect()->away($target, 301);
    }

    private function alreadyHttps(Request $request): bool
    {
        if ($request->secure()) {
            return true;
        }

        $forwarded = strtolower((string) $request->headers->get('X-Forwarded-Proto', ''));
        foreach (explode(',', $forwarded) as $proto) {
            if (trim($proto) === 'https') {
                return true;
            }
        }

        // TLS ends before Apache, so PHP sees http. The public address is
        // already https. Redirecting from here repeats /merkur_beta.
        $appUrl = (string) config('app.url');
        $host = parse_url($appUrl, PHP_URL_HOST);

        return str_starts_with($appUrl, 'https://')
            && is_string($host)
            && strcasecmp($request->getHost(), $host) === 0;
    }
}

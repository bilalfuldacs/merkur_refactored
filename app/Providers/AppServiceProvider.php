<?php

namespace App\Providers;

use App\Support\SchemaMemo;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(SchemaMemo::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if ($this->app->environment('production')) {
            $appUrl = rtrim((string) config('app.url'), '/');
            if (str_starts_with($appUrl, 'https://')) {
                URL::forceRootUrl($appUrl);
                URL::forceScheme('https');
            }

            // The site folder is not writable by PHP. Keep sessions and cache
            // off the database and out of a folder PHP cannot create.
            $sessionDir = $this->writableRuntimeDir(storage_path('framework/sessions'), 'sessions');
            $cacheDir = $this->writableRuntimeDir(storage_path('framework/cache/data'), 'cache');
            config([
                'session.driver' => 'file',
                'session.files' => $sessionDir,
                'cache.default' => 'file',
                'cache.stores.file.path' => $cacheDir,
                'cache.stores.file.lock_path' => $cacheDir,
            ]);

            $logDir = storage_path('logs');
            if (! is_dir($logDir) || ! is_writable($logDir)) {
                config(['logging.default' => 'errorlog']);
            }
        }

        RateLimiter::for('login', function (Request $request) {
            $username = strtolower((string) $request->input('username', ''));

            return [
                Limit::perMinute(5)->by($request->ip().'|'.$username),
                Limit::perMinute(20)->by($request->ip()),
            ];
        });

        RateLimiter::for('password-reset', function (Request $request) {
            return [
                Limit::perMinute(3)->by($request->ip()),
                Limit::perHour(10)->by(strtolower((string) $request->input('email', $request->ip()))),
            ];
        });

        RateLimiter::for('api', function (Request $request) {
            $userId = optional($request->user())->getAuthIdentifier();

            return Limit::perMinute(180)->by($userId ? 'user:'.$userId : 'ip:'.$request->ip());
        });
    }

    private function writableRuntimeDir(string $preferred, string $name): string
    {
        if (is_dir($preferred) && is_writable($preferred)) {
            return $preferred;
        }

        $fallback = rtrim(sys_get_temp_dir(), '/').'/merkur_beta_'.$name;
        if (! is_dir($fallback)) {
            @mkdir($fallback, 0777, true);
        }

        return is_dir($fallback) && is_writable($fallback) ? $fallback : $preferred;
    }
}

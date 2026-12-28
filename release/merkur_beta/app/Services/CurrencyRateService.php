<?php

namespace App\Services;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;

class CurrencyRateService
{
    private const REMOTE = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json';

    private const INTERVAL = 18000;

    /**
     * @return array{date: string, rate: float, rate_rounded: float, inverse_base: float, inverse: float, inverse_rounded: float}|null
     */
    public function eurQuote(?string $code): ?array
    {
        $code = strtoupper(trim((string) $code));
        if ($code === '' || $code === 'EUR') {
            return null;
        }

        $payload = $this->payload();
        if ($payload === null) {
            return null;
        }

        $rate = $payload['eur'][strtolower($code)] ?? null;
        if (! is_numeric($rate) || (float) $rate <= 0) {
            return null;
        }

        $rate = (float) $rate;
        $inverseBase = $rate >= 1000 ? 1000.0 : ($rate >= 100 ? 100.0 : ($rate >= 10 ? 10.0 : 1.0));
        $inverse = $inverseBase / $rate;

        return [
            'date' => (string) $payload['date'],
            'rate' => $rate,
            'rate_rounded' => round($rate, 2),
            'inverse_base' => $inverseBase,
            'inverse' => $inverse,
            'inverse_rounded' => round($inverse, 2),
        ];
    }

    /**
     * @return array{date: string, eur: array<string, float|int>}|null
     */
    private function payload(): ?array
    {
        $path = storage_path('app/exchange-rates/eur.json');
        $stale = ! is_file($path) || (time() - (int) filemtime($path) > self::INTERVAL);
        if ($stale) {
            try {
                $response = Http::timeout(4)->get(self::REMOTE);
                if ($response->successful()) {
                    File::ensureDirectoryExists(dirname($path));
                    File::put($path, $response->body());
                }
            } catch (\Throwable) {
                // Keep the last cached file when the remote quote is unavailable.
            }
        }

        if (! is_file($path)) {
            return null;
        }

        $decoded = json_decode((string) file_get_contents($path), true);
        if (! is_array($decoded) || ! isset($decoded['date'], $decoded['eur']) || ! is_array($decoded['eur'])) {
            return null;
        }

        return [
            'date' => (string) $decoded['date'],
            'eur' => $decoded['eur'],
        ];
    }
}

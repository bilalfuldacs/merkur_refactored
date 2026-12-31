<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Throwable;

/**
 * Request- and cache-backed schema lookups.
 *
 * Laravel builds a new Schema builder for every Schema:: call, and hasColumn()
 * re-reads information_schema each time. Table screens, search, and reports
 * were issuing hundreds of those queries per request.
 */
final class SchemaMemo
{
    private const TTL_SECONDS = 600;

    private const TABLES_KEY = 'schema:tables';

    private const COLUMN_TABLES_KEY = 'schema:column-tables';

    /** @var array<string, true>|null */
    private ?array $tables = null;

    /** @var array<string, list<array<string, mixed>>> */
    private array $columns = [];

    public static function hasTable(string $table): bool
    {
        return self::memo()->tableExists($table);
    }

    public static function hasColumn(string $table, string $column): bool
    {
        return self::memo()->columnExists($table, $column);
    }

    /**
     * @return list<array<string, mixed>>
     */
    public static function getColumns(string $table): array
    {
        return self::memo()->columnsFor($table);
    }

    /**
     * @return list<string>
     */
    public static function getColumnListing(string $table): array
    {
        return array_values(array_filter(array_map(
            static fn (array $column): string => (string) ($column['name'] ?? ''),
            self::getColumns($table),
        )));
    }

    public static function flush(?string $table = null): void
    {
        self::memo()->forget($table);
    }

    public static function generation(): int
    {
        try {
            $value = Cache::get('schema:generation', 1);

            return is_numeric($value) ? (int) $value : 1;
        } catch (Throwable) {
            return 1;
        }
    }

    private static function memo(): self
    {
        return app(self::class);
    }

    public function tableExists(string $table): bool
    {
        $name = strtolower($table);
        if ($name === '') {
            return false;
        }

        return isset($this->tableSet()[$name]);
    }

    public function columnExists(string $table, string $column): bool
    {
        $want = strtolower($column);
        foreach ($this->columnsFor($table) as $info) {
            if (strtolower((string) ($info['name'] ?? '')) === $want) {
                return true;
            }
        }

        return false;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function columnsFor(string $table): array
    {
        $key = strtolower($table);
        if ($key === '') {
            return [];
        }

        if (isset($this->columns[$key])) {
            return $this->columns[$key];
        }

        if (! $this->tableExists($table)) {
            return $this->columns[$key] = [];
        }

        $cached = $this->cacheGet($this->columnsKey($key));
        if (is_array($cached)) {
            return $this->columns[$key] = $cached;
        }

        try {
            $loaded = Schema::getColumns($table);
        } catch (Throwable) {
            $loaded = [];
        }

        $this->cachePut($this->columnsKey($key), $loaded);
        $this->rememberColumnTable($key);

        return $this->columns[$key] = $loaded;
    }

    public function forget(?string $table = null): void
    {
        $this->tables = null;
        $this->cacheForget(self::TABLES_KEY);
        try {
            Cache::add('schema:generation', 1);
            Cache::increment('schema:generation');
        } catch (Throwable) {
            // Payload caches expire on their own if the generation key cannot be bumped.
        }

        if ($table !== null && $table !== '') {
            $key = strtolower($table);
            unset($this->columns[$key]);
            $this->cacheForget($this->columnsKey($key));

            return;
        }

        $this->columns = [];
        $known = $this->cacheGet(self::COLUMN_TABLES_KEY);
        if (is_array($known)) {
            foreach ($known as $name) {
                if (is_string($name) && $name !== '') {
                    $this->cacheForget($this->columnsKey($name));
                }
            }
        }
        $this->cacheForget(self::COLUMN_TABLES_KEY);
    }

    /**
     * @return array<string, true>
     */
    private function tableSet(): array
    {
        if ($this->tables !== null) {
            return $this->tables;
        }

        $cached = $this->cacheGet(self::TABLES_KEY);
        if (is_array($cached)) {
            /** @var array<string, true> $cached */
            return $this->tables = $cached;
        }

        $tables = [];
        try {
            foreach (Schema::getTables() as $row) {
                $name = strtolower((string) ($row['name'] ?? ''));
                if ($name !== '') {
                    $tables[$name] = true;
                }
            }
        } catch (Throwable) {
            $tables = [];
        }

        $this->cachePut(self::TABLES_KEY, $tables);

        return $this->tables = $tables;
    }

    private function rememberColumnTable(string $table): void
    {
        $known = $this->cacheGet(self::COLUMN_TABLES_KEY);
        $known = is_array($known) ? $known : [];
        if (! in_array($table, $known, true)) {
            $known[] = $table;
            $this->cachePut(self::COLUMN_TABLES_KEY, $known);
        }
    }

    private function columnsKey(string $table): string
    {
        return 'schema:columns:'.$table;
    }

    private function cacheGet(string $key): mixed
    {
        try {
            return Cache::get($key);
        } catch (Throwable) {
            return null;
        }
    }

    private function cachePut(string $key, mixed $value): void
    {
        try {
            Cache::put($key, $value, self::TTL_SECONDS);
        } catch (Throwable) {
            // Live schema lookups still work when the cache store is unavailable.
        }
    }

    private function cacheForget(string $key): void
    {
        try {
            Cache::forget($key);
        } catch (Throwable) {
            // Ignore cache-store failures during invalidation.
        }
    }
}

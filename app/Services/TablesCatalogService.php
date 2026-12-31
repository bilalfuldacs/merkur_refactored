<?php

namespace App\Services;

use App\Models\ConfigTable;
use App\Models\User;
use App\Support\SchemaMemo;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Throwable;

class TablesCatalogService
{
    /**
     * @return array{groups: list<array{title: string, tables: list<array<string, mixed>>}>}
     */
    public function payload(User $user): array
    {
        $canEditItems = $user->canCreateUpdateItems();
        $canEditSystem = $user->isSuperuser();
        $counts = $this->itemCounts();

        $rows = ConfigTable::query()
            ->whereNotNull('title')
            ->orderBy('ID')
            ->get();

        $groups = [];
        $currentTitle = '';
        $currentTables = [];
        $index = 0;

        foreach ($rows as $config) {
            $groupName = trim((string) $config->group);
            if ($groupName !== '') {
                if ($currentTables !== []) {
                    $groups[] = [
                        'title' => $currentTitle,
                        'tables' => $currentTables,
                    ];
                }
                $index++;
                $currentTitle = $index.' '.$groupName;
                $currentTables = [];
            }

            $isSystem = $config->isSystem();
            $tableName = (string) $config->table;
            $faded = $tableName === 'test' || (string) $config->table_type === 'secondary';

            $currentTables[] = [
                'id' => $config->ID,
                'table' => $tableName,
                'title' => $config->title ?: $config->item_name ?: $tableName,
                'description' => $this->plainDescription((string) $config->short_description),
                'color' => $config->color ?: '#E83181',
                'icon' => $config->icon,
                'item_count' => $counts[$tableName] ?? $this->itemCount($tableName),
                'has_history' => (bool) $config->has_history || SchemaMemo::hasTable($tableName.'_history'),
                'is_system' => $isSystem,
                'faded' => $faded,
                'can_edit' => $isSystem ? $canEditSystem : $canEditItems,
            ];
        }

        if ($currentTables !== []) {
            $groups[] = [
                'title' => $currentTitle,
                'tables' => $currentTables,
            ];
        }

        return ['groups' => $groups];
    }

    private function plainDescription(string $value): string
    {
        return html_entity_decode(strip_tags($value), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }

    /**
     * @return array<string, int>
     */
    private function itemCounts(): array
    {
        $cacheKey = 'tables-catalog:counts:'.SchemaMemo::generation();

        try {
            $cached = Cache::get($cacheKey);
            if (is_array($cached)) {
                return $cached;
            }
        } catch (Throwable) {
            $cached = null;
        }

        $counts = [];
        $tables = ConfigTable::query()->whereNotNull('title')->pluck('table');
        foreach ($tables as $table) {
            $name = (string) $table;
            $counts[$name] = $this->itemCount($name);
        }

        try {
            Cache::put($cacheKey, $counts, 60);
        } catch (Throwable) {
            // Live counts are still returned when cache writes fail.
        }

        return $counts;
    }

    private function itemCount(string $table): int
    {
        if (! $this->isSafeName($table) || ! SchemaMemo::hasTable($table)) {
            return 0;
        }

        try {
            return (int) DB::table($table)->count();
        } catch (Throwable) {
            return 0;
        }
    }

    private function isSafeName(string $name): bool
    {
        return (bool) preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $name);
    }
}

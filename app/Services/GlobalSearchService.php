<?php

namespace App\Services;

use App\Models\ConfigTable;
use App\Models\Jurisdiction;
use App\Models\User;
use App\Support\SchemaMemo;
use Illuminate\Support\Facades\DB;
use Throwable;

class GlobalSearchService
{
    private const TABLE_ALIASES = [
        'users' => 'dynamic__users',
        'statuses' => 'config__statuses',
    ];

    /**
     * @return array<string, mixed>
     */
    public function payload(User $user, string $query, int $limitPerCategory = 100): array
    {
        $started = microtime(true);
        $query = trim($query);
        if ($query === '' || mb_strlen($query) > 30) {
            return [
                'query' => $query,
                'total' => 0,
                'elapsed' => 0,
                'limit' => $limitPerCategory,
                'categories' => [],
            ];
        }

        if (preg_match('/\A#m([A-Za-z]{2})\z/', $query, $isoMatch) === 1) {
            return $this->jurisdictionByIso($user, strtoupper($isoMatch[1]), $limitPerCategory, $started);
        }

        $onlyId = preg_match('/\A#(\d+)\z/', $query, $matches) === 1 ? (int) $matches[1] : null;
        $like = '%'.addcslashes($onlyId === null ? $query : (string) $onlyId, '%_\\').'%';
        $categories = [];
        $total = 0;

        $configs = ConfigTable::query()
            ->where('in_global_search', true)
            ->whereNotNull('title')
            ->orderBy('ID')
            ->get();

        foreach ($configs as $config) {
            $category = $this->searchTable($user, $config, $query, $like, $onlyId, $limitPerCategory);
            if ($category === null || $category['items'] === []) {
                continue;
            }
            $total += $category['count'];
            $categories[] = $category;
        }

        return [
            'query' => $query,
            'total' => $total,
            'elapsed' => round(microtime(true) - $started, 2),
            'limit' => $limitPerCategory,
            'categories' => $categories,
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function searchTable(
        User $user,
        ConfigTable $config,
        string $query,
        string $like,
        ?int $onlyId,
        int $limit,
    ): ?array {
        $logical = (string) $config->table;
        $source = $this->resolveTableName(
            is_string($config->view) && $config->view !== '' ? (string) $config->view : $logical,
        );
        if ($source === null) {
            return null;
        }

        $preview = array_values(array_filter(array_map(
            trim(...),
            explode(',', (string) $config->search_preview_columns),
        )));
        if ($preview === []) {
            $preview = ['ID'];
        }

        try {
            $schemaColumns = SchemaMemo::getColumns($source);
        } catch (Throwable) {
            return null;
        }

        $columns = [];
        foreach ($schemaColumns as $column) {
            $key = (string) $column['name'];
            $comment = (string) ($column['comment'] ?? '');
            $flags = $this->flags($comment);
            if ($key === 'mod_date' || $key === 'mod_by' || $key === 'password' || in_array('hidden', $flags, true)) {
                continue;
            }
            if (in_array('tlp_red', $flags, true) && ! $user->canUseTlpRed()) {
                continue;
            }
            $foreign = $this->foreignKey($comment);
            $related = $foreign !== null ? $this->resolveTableName($foreign['table']) : null;
            $columns[$key] = [
                'key' => $key,
                'foreign' => $foreign,
                'related' => $related,
                'display' => $foreign['column'] ?? null,
            ];
        }

        if ($columns === []) {
            return null;
        }

        $builder = DB::table($source.' as t')->select('t.ID');
        $usedAliases = [];
        $joinIndex = 0;

        foreach ($columns as $meta) {
            $key = $meta['key'];
            if ($meta['related'] !== null && is_string($meta['display']) && SchemaMemo::hasColumn($meta['related'], $meta['display'])) {
                $joinIndex++;
                $alias = 'j'.$joinIndex;
                $usedAliases[$key] = $alias;
                $builder->leftJoin($meta['related'].' as '.$alias, $alias.'.ID', '=', 't.'.$key);
                $builder->addSelect($alias.'.'.$meta['display'].' as '.$key);
            } else {
                $builder->addSelect('t.'.$key);
            }
        }

        if (in_array($logical, ['markets_landbased', 'markets_online'], true) && ! $user->canAccessUnsubscribedMarkets()) {
            $stakeIds = $user->jurisdictionStakes()->pluck('jurisdiction_ID');
            if ($stakeIds->isEmpty()) {
                return null;
            }
            $builder->whereIn('t.jurisdiction_ID', $stakeIds);
        }

        if ($onlyId !== null) {
            $builder->where('t.ID', $onlyId);
        } else {
            $builder->where(function ($outer) use ($columns, $usedAliases, $like): void {
                foreach ($columns as $meta) {
                    $key = $meta['key'];
                    if (isset($usedAliases[$key])) {
                        $outer->orWhere($usedAliases[$key].'.'.$meta['display'], 'like', $like);
                    } else {
                        $outer->orWhere('t.'.$key, 'like', $like);
                    }
                }
            });
        }

        $builder->orderByDesc('t.ID')->limit($limit);

        try {
            $rows = $builder->get();
        } catch (Throwable) {
            return null;
        }

        if ($rows->isEmpty()) {
            return null;
        }

        $preview = array_values(array_filter(
            $preview,
            fn (string $column): bool => $column === 'ID' || isset($columns[$column]),
        ));
        if ($preview === []) {
            $preview = ['ID'];
        }

        $titleColumn = $preview[0];
        $detailColumns = array_slice($preview, 1);
        $format = is_string($config->search_preview_format) && $config->search_preview_format !== ''
            ? $config->search_preview_format
            : null;

        $items = [];
        foreach ($rows as $row) {
            $data = (array) $row;
            $title = trim((string) ($data[$titleColumn] ?? ''));
            if ($title === '') {
                $title = 'Item #'.($data['ID'] ?? '');
            }
            $details = [];
            foreach ($detailColumns as $column) {
                $value = $data[$column] ?? null;
                $details[] = $value === null || $value === '' ? 'NULL' : (string) $value;
            }
            $subtitle = implode(' · ', $details);
            if ($format !== null && $details !== []) {
                try {
                    $formatted = vsprintf($format, $details);
                    if (is_string($formatted)) {
                        $subtitle = $formatted;
                    }
                } catch (Throwable) {
                    $subtitle = implode(' · ', $details);
                }
            }

            $items[] = [
                'id' => (int) $data['ID'],
                'title' => $title,
                'subtitle' => $subtitle !== '' ? $subtitle : null,
            ];
        }

        return [
            'table' => $logical,
            'title' => $config->title ?: $config->item_name ?: $logical,
            'color' => $config->color ?: '#E83181',
            'icon' => $config->icon,
            'count' => count($items),
            'capped' => count($items) === $limit,
            'query' => $query,
            'items' => $items,
        ];
    }

    /**
     * @return list<string>
     */
    private function flags(string $comment): array
    {
        $clean = trim((string) preg_replace('/\[.*?\]|\{.*?\}|\(.*?\)/', '', $comment));
        if ($clean === '') {
            return [];
        }

        return array_values(array_filter(preg_split('/\s+/', $clean) ?: []));
    }

    /**
     * @return array{table: string, column: string}|null
     */
    private function foreignKey(string $comment): ?array
    {
        if (preg_match('/^@(@!?)?([A-Za-z_][A-Za-z0-9_]{0,39})\.([A-Za-z_][A-Za-z0-9_]{0,39})/', $comment, $matches) !== 1) {
            return null;
        }

        return [
            'table' => $matches[2],
            'column' => $matches[3],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function jurisdictionByIso(User $user, string $iso, int $limit, float $started): array
    {
        unset($user);
        $row = Jurisdiction::query()->where('iso3166', $iso)->first(['ID', 'name', 'name_english', 'iso3166']);
        $items = [];
        if ($row !== null) {
            $items[] = [
                'id' => (int) $row->ID,
                'title' => (string) ($row->name_english ?: $row->name ?: $iso),
                'subtitle' => $iso,
            ];
        }

        return [
            'query' => '#m'.$iso,
            'total' => count($items),
            'elapsed' => round(microtime(true) - $started, 2),
            'limit' => $limit,
            'categories' => $items === [] ? [] : [[
                'table' => 'jurisdictions',
                'title' => 'People & Markets',
                'color' => '#009FE3',
                'icon' => null,
                'count' => count($items),
                'capped' => false,
                'query' => '#m'.$iso,
                'items' => $items,
            ]],
        ];
    }

    private function resolveTableName(string $name): ?string
    {
        if (! preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $name)) {
            return null;
        }

        $candidate = self::TABLE_ALIASES[$name] ?? $name;
        if (SchemaMemo::hasTable($candidate)) {
            return $candidate;
        }

        $lower = strtolower($candidate);
        if ($lower !== $candidate && SchemaMemo::hasTable($lower)) {
            return $lower;
        }

        return null;
    }
}

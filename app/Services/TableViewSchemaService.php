<?php

namespace App\Services;

use App\Models\ConfigTable;
use App\Models\ConfigTableViewPreset;
use App\Models\MatrixTemplate;
use App\Models\User;
use App\Support\NiceFieldName;
use App\Support\SchemaMemo;
use App\Support\TableResourceMap;
use App\Support\TableTagMapping;
use App\Support\TableViewQuery;
use Illuminate\Support\Facades\Cache;
use InvalidArgumentException;
use Throwable;

class TableViewSchemaService
{
    public const PRIMARY_COLUMN_COUNT = 10;

    /**
     * @return array<string, mixed>
     */
    public function payload(string $table, User $user): array
    {
        $cacheKey = $this->payloadCacheKey($table, $user);
        try {
            $cached = Cache::get($cacheKey);
            if (is_array($cached)) {
                return $cached;
            }
        } catch (Throwable) {
            $cached = null;
        }

        $payload = $this->buildPayload($table, $user);

        try {
            Cache::put($cacheKey, $payload, 300);
        } catch (Throwable) {
            // The live schema payload is still returned when cache writes fail.
        }

        return $payload;
    }

    /**
     * @return array<string, mixed>
     */
    private function buildPayload(string $table, User $user): array
    {
        if (! preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $table)) {
            throw new InvalidArgumentException('Unknown table.');
        }

        $config = ConfigTable::query()->where('table', $table)->first();
        if ($config === null || $config->title === null) {
            throw new InvalidArgumentException('Unknown table.');
        }

        $tableName = $this->resolveTableName((string) $config->table);
        $viewName = is_string($config->view) && $config->view !== ''
            ? $this->resolveTableName($config->view)
            : null;

        if ($tableName === null) {
            throw new InvalidArgumentException('Unknown table.');
        }

        $columnSource = $viewName ?? $tableName;
        $isSystem = $config->isSystem();
        $canEdit = $isSystem ? $user->isSuperuser() : $user->canCreateUpdateItems();
        $matrixColumns = $this->activeMatrixColumns((string) $config->table);
        $columns = $this->columns($columnSource, $config, $user, $matrixColumns);
        $columnKeys = array_column($columns, 'key');
        [$sortBy, $sortDir, $sortBy2, $sortDir2] = $this->defaultOrder((string) $config->default_view_order, $columnKeys);

        $browseKeys = array_values(array_filter(
            $columnKeys,
            function (string $key) use ($columns): bool {
                foreach ($columns as $column) {
                    if (($column['key'] ?? null) === $key) {
                        return empty($column['hidden_mutable']);
                    }
                }

                return true;
            },
        ));

        $visible = array_values(array_filter(
            array_map(trim(...), explode(',', (string) $config->default_view_columns)),
            fn (string $key): bool => in_array($key, $browseKeys, true),
        ));

        if ($visible === []) {
            $visible = array_slice($browseKeys, 0, 5);
        }

        $binding = TableResourceMap::forSource($tableName);
        $incrementing = true;
        if ($binding !== null) {
            $model = new $binding->model;
            $incrementing = $model->getIncrementing();
        }

        return [
            'table' => $config->table,
            'source' => $tableName,
            'title' => $config->title ?: $config->item_name ?: $config->table,
            'item_name' => $config->item_name,
            'default_view_name' => $config->default_view_name ?: 'Default',
            'link_column' => $config->link_column,
            'has_history' => (bool) $config->has_history || SchemaMemo::hasTable($tableName.'_history'),
            'icon' => $config->icon,
            'color' => $config->color ?: '#E83181',
            'infobox' => (string) $config->infobox,
            'can_edit' => $canEdit,
            'can_delete' => $canEdit && $user->canDeleteItems(),
            'edit_extras' => $config->edit_extras,
            'has_backlink' => $config->has_backlink ?: 'none',
            'incrementing' => $incrementing,
            'collapse_item' => $config->collapse_item,
            'primary_column_count' => self::PRIMARY_COLUMN_COUNT,
            'page_size_options' => TableViewQuery::PAGE_SIZE_OPTIONS,
            'has_section_metadata' => (bool) $config->has_section_metadata,
            'view_presets' => $this->viewPresets($config),
            'defaults' => [
                'sort_by' => $sortBy,
                'sort_dir' => $sortDir,
                'sort_by2' => $sortBy2,
                'sort_dir2' => $sortDir2,
                'per_page' => TableViewQuery::DEFAULT_PAGE_SIZE,
                'width_mode' => 's',
                'visible_columns' => $visible,
            ],
            'columns' => $columns,
        ];
    }

    /**
     * @param  list<string>  $matrixColumns
     * @return list<array<string, mixed>>
     */
    private function columns(string $source, ConfigTable $config, User $user, array $matrixColumns = []): array
    {
        $itemName = (string) $config->item_name;
        $linkColumn = $config->link_column;
        $columns = [];
        $usedAliases = [];

        foreach (SchemaMemo::getColumns($source) as $column) {
            $key = (string) $column['name'];
            $comment = (string) ($column['comment'] ?? '');
            $flags = $this->flags($comment);

            if ($key === 'mod_date' || $key === 'mod_by' || in_array('hidden', $flags, true)) {
                continue;
            }

            if (in_array('tlp_red', $flags, true) && ! $user->canUseTlpRed()) {
                continue;
            }

            $foreign = $this->foreignKey($comment);
            $tagMapping = TableTagMapping::fromComment($comment);
            $kind = $this->kind(
                $key,
                (string) ($column['type_name'] ?? ''),
                $flags,
                $foreign !== null,
                $comment,
                $tagMapping !== null,
                in_array($key, $matrixColumns, true),
            );
            $sortJoin = null;
            $relatedTable = $foreign !== null ? $this->resolveTableName($foreign['table']) : null;
            if ($foreign !== null && $relatedTable !== null) {
                $alias = $this->joinAlias($key, $usedAliases);
                $usedAliases[] = $alias;
                $sortJoin = [
                    'table' => $relatedTable,
                    'column' => $this->joinColumn($foreign, $relatedTable),
                    'alias' => $alias,
                ];
            }

            $help = null;
            if (preg_match('/\[(.*?)\]/', $comment, $helpMatch) === 1) {
                $help = trim($helpMatch[1]);
            }

            $placeholder = null;
            if (preg_match('/\((.*?)\)/', $comment, $placeholderMatch) === 1) {
                $placeholder = trim($placeholderMatch[1]);
            }

            $sectionTitle = null;
            $sectionId = null;
            if (preg_match('/\{([^}|]+)(?:\|([^}]+))?\}/', $comment, $sectionMatch) === 1) {
                $sectionTitle = trim($sectionMatch[1]);
                $sectionId = isset($sectionMatch[2]) ? trim($sectionMatch[2]) : null;
            }

            $enumOptions = $this->enumOptions((string) ($column['type'] ?? ''));
            if ($key === 'field_trial_status') {
                $kind = 'enum';
                $enumOptions = ['planned', 'intended', 'live', 'stopped'];
            }

            $columns[] = [
                'key' => $key,
                'label' => NiceFieldName::label($key, $itemName),
                'kind' => $kind,
                'link' => $key === $linkColumn,
                'primary' => $key === 'ID',
                'relation_key' => $foreign !== null ? $this->relationKey($key) : null,
                'related_table' => $relatedTable,
                'related_display' => $foreign !== null ? $foreign['column'] : null,
                'open_related' => $foreign !== null && str_starts_with(ltrim($comment), '@@'),
                'relation_filter' => $foreign['filter'] ?? null,
                'sort_join' => $sortJoin,
                'nullable' => $kind === 'tags' ? false : (bool) ($column['nullable'] ?? false),
                'disabled' => in_array('disabled', $flags, true),
                'multiline' => in_array(strtolower((string) ($column['type_name'] ?? '')), ['text', 'longtext', 'mediumtext', 'tinytext'], true),
                'max_length' => isset($column['length']) && is_numeric($column['length']) ? (int) $column['length'] : null,
                'enum_options' => $enumOptions,
                'help' => $help !== '' ? $help : null,
                'placeholder' => $placeholder !== '' ? $placeholder : null,
                'tag_mapping' => $tagMapping,
                'section_title' => $sectionTitle !== '' ? $sectionTitle : null,
                'section_id' => $sectionId !== '' ? $sectionId : null,
                'hidden_mutable' => in_array('hidden-mutable', $flags, true),
                'no_print' => in_array('no_print', $flags, true),
                'geo_link' => in_array('geo_link', $flags, true),
            ];
        }

        return $columns;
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
     * @return array{table: string, column: string, sort_column: string|null, filter: string|null}|null
     */
    private function foreignKey(string $comment): ?array
    {
        if (preg_match('/^@(@!?)?([A-Za-z_][A-Za-z0-9_]{0,39})\.([A-Za-z_][A-Za-z0-9_]{0,39})(?:[<>]([A-Za-z_][A-Za-z0-9_]{0,39}))?/', $comment, $matches) !== 1) {
            return null;
        }

        $filter = null;
        if (preg_match('/#"([^"]+)"/', $comment, $filterMatch) === 1) {
            $candidate = trim($filterMatch[1]);
            if (preg_match('/^[A-Za-z0-9_.<>=\'"\\s()]+$/', $candidate) === 1) {
                $filter = $candidate;
            }
        }

        return [
            'table' => $matches[2],
            'column' => $matches[3],
            'sort_column' => $matches[4] ?? null,
            'filter' => $filter,
        ];
    }

    /**
     * @return list<array{id: int, name: string, parameters: string}>
     */
    private function viewPresets(ConfigTable $config): array
    {
        if (! SchemaMemo::hasTable('config__table-view-presets')) {
            return [];
        }

        return ConfigTableViewPreset::query()
            ->where('table_ID', $config->ID)
            ->orderBy('ID')
            ->get(['ID', 'name', 'parameters'])
            ->map(fn (ConfigTableViewPreset $preset): array => [
                'id' => (int) $preset->ID,
                'name' => (string) $preset->name,
                'parameters' => (string) $preset->parameters,
            ])
            ->all();
    }

    /**
     * @param  array{table: string, column: string, sort_column: string|null}  $foreign
     */
    private function joinColumn(array $foreign, string $relatedTable): string
    {
        $preferred = $foreign['sort_column'];
        if (is_string($preferred) && $preferred !== '' && SchemaMemo::hasColumn($relatedTable, $preferred)) {
            return $preferred;
        }

        if (SchemaMemo::hasColumn($relatedTable, $foreign['column'])) {
            return $foreign['column'];
        }

        return SchemaMemo::hasColumn($relatedTable, 'name') ? 'name' : 'ID';
    }

    private function resolveTableName(string $name): ?string
    {
        if (! preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $name)) {
            return null;
        }

        return TableTagMapping::resolveTableName($name);
    }

    /**
     * @param  list<string>  $usedAliases
     */
    private function joinAlias(string $key, array $usedAliases): string
    {
        $safe = preg_replace('/[^A-Za-z0-9_]+/', '_', $key) ?: 'col';
        $alias = 'sort_'.$safe;
        $suffix = 2;
        while (in_array($alias, $usedAliases, true)) {
            $alias = 'sort_'.$safe.'_'.$suffix;
            $suffix++;
        }

        return $alias;
    }

    private function relationKey(string $column): string
    {
        return match ($column) {
            '3rd_party' => 'third_party',
            'pry_design_target_mkt' => 'primary_design_target_market',
            'variant_of_concept_ID' => 'variant_of',
            'pm_owner_ID' => 'pm_owner',
            default => str_ends_with($column, '_ID') ? substr($column, 0, -3) : $column,
        };
    }

    /**
     * @return list<string>
     */
    private function activeMatrixColumns(string $table): array
    {
        if ($table === '' || ! SchemaMemo::hasTable('matrix_templates')) {
            return [];
        }

        return MatrixTemplate::query()
            ->where('table', $table)
            ->where('active', true)
            ->pluck('column')
            ->filter(fn (mixed $column): bool => is_string($column) && $column !== '')
            ->values()
            ->all();
    }

    /**
     * @param  list<string>  $flags
     */
    private function kind(
        string $key,
        string $typeName,
        array $flags,
        bool $isForeign,
        string $comment,
        bool $isTags,
        bool $hasMatrixTemplate = false,
    ): string {
        if ($key === 'ID') {
            return 'id';
        }

        if ($isTags) {
            return 'tags';
        }

        if ($isForeign) {
            return 'relation';
        }

        if (in_array('boolean', $flags, true)) {
            return 'boolean';
        }

        if (in_array('color', $flags, true)) {
            return 'color';
        }

        if (in_array('traffic-light', $flags, true)) {
            return 'traffic_light';
        }

        if (in_array('status-indicator', $flags, true)) {
            return 'status_indicator';
        }

        if (in_array('link', $flags, true)) {
            return 'url';
        }

        if ($typeName === 'enum') {
            return 'enum';
        }

        if (in_array('matrix', $flags, true) || $hasMatrixTemplate) {
            return 'matrix';
        }

        if ($typeName === 'json' || str_contains(strtolower($comment), 'json')) {
            return 'json';
        }

        if (in_array($typeName, ['int', 'integer', 'bigint', 'smallint', 'mediumint', 'decimal', 'numeric', 'float', 'double', 'real'], true)) {
            return 'number';
        }

        if (in_array($typeName, ['date', 'datetime', 'timestamp'], true)) {
            return 'date';
        }

        return 'text';
    }

    /**
     * @return list<string>
     */
    private function enumOptions(string $type): array
    {
        if (preg_match_all("/'((?:\\\\'|[^'])*)'/", $type, $matches) < 1) {
            return [];
        }

        return array_values(array_map(
            static fn (string $value): string => str_replace("\\'", "'", $value),
            $matches[1],
        ));
    }

    /**
     * @param  list<string>  $columnKeys
     * @return array{0: string, 1: string, 2: string, 3: string}
     */
    private function defaultOrder(string $order, array $columnKeys): array
    {
        $sortBy = in_array('ID', $columnKeys, true) ? 'ID' : ($columnKeys[0] ?? 'ID');
        $sortDir = 'DESC';
        $sortBy2 = '';
        $sortDir2 = 'ASC';

        if (preg_match('/^(<|>)(\w+)(?:(<|>)(\w+))?$/', $order, $matches) === 1) {
            $first = $this->visibleSortKey($matches[2], $columnKeys);
            if ($first !== null) {
                $sortBy = $first;
                $sortDir = $matches[1] === '<' ? 'ASC' : 'DESC';
            }

            if (! empty($matches[4])) {
                $second = $this->visibleSortKey($matches[4], $columnKeys);
                if ($second !== null) {
                    $sortBy2 = $second;
                    $sortDir2 = $matches[3] === '<' ? 'ASC' : 'DESC';
                }
            }
        }

        return [$sortBy, $sortDir, $sortBy2, $sortDir2];
    }

    /**
     * @param  list<string>  $columnKeys
     */
    private function visibleSortKey(string $key, array $columnKeys): ?string
    {
        if (in_array($key, $columnKeys, true)) {
            return $key;
        }

        if (str_ends_with($key, '_name_SORT')) {
            $candidate = substr($key, 0, -strlen('_name_SORT')).'_ID';
            if (in_array($candidate, $columnKeys, true)) {
                return $candidate;
            }
        }

        return null;
    }

    private function payloadCacheKey(string $table, User $user): string
    {
        return implode(':', [
            'table-view',
            SchemaMemo::generation(),
            $table,
            $user->canUseTlpRed() ? '1' : '0',
            $user->isSuperuser() ? '1' : '0',
            $user->canCreateUpdateItems() ? '1' : '0',
            $user->canDeleteItems() ? '1' : '0',
        ]);
    }
}

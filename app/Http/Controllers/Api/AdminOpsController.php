<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\SchemaMemo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use SplFileInfo;

class AdminOpsController extends Controller
{
    public function stats(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isSuperuser(), 403, 'Superuser access required.');

        $previous = $this->calendarWeekPeriod(2);
        $current = $this->calendarWeekPeriod(1);
        $previousLogins = $this->loginCount($previous['start'], $previous['end']);
        $currentLogins = $this->loginCount($current['start'], $current['end']);
        $change = $previousLogins > 0
            ? round((($currentLogins / $previousLogins) - 1) * 100, 1)
            : null;

        return response()->json([
            'previous' => [
                'start' => $previous['start']->toDateTimeString(),
                'end' => $previous['end']->toDateTimeString(),
                'logins' => $previousLogins,
            ],
            'current' => [
                'start' => $current['start']->toDateTimeString(),
                'end' => $current['end']->toDateTimeString(),
                'logins' => $currentLogins,
            ],
            'change_percent' => $change,
        ]);
    }

    public function activeUsers(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isSuperuser(), 403, 'Superuser access required.');

        $usernames = DB::table('dynamic__users')
            ->where('active', 1)
            ->orderBy('username')
            ->pluck('username')
            ->filter(fn ($name) => is_string($name) && $name !== '')
            ->values()
            ->all();

        return response()->json([
            'count' => count($usernames),
            'usernames' => $usernames,
            'joined' => implode('; ', $usernames),
        ]);
    }

    public function constraints(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isSuperuser(), 403, 'Superuser access required.');

        $table = trim($request->string('table')->toString());
        $id = $request->integer('id');
        if ($table === '' || ! preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $table) || ! SchemaMemo::hasTable($table)) {
            return response()->json(['message' => 'Choose a known table.'], 422);
        }

        $database = (string) config('database.connections.'.config('database.default').'.database');
        $constraints = DB::select(
            'SELECT TABLE_NAME, COLUMN_NAME, item_name, info_column
             FROM information_schema.KEY_COLUMN_USAGE
             LEFT JOIN config__tables ON `table` = TABLE_NAME
             WHERE TABLE_SCHEMA = ? AND REFERENCED_TABLE_NAME = ? AND REFERENCED_COLUMN_NAME = ?
             ORDER BY config__tables.ID ASC',
            [$database, $table, 'ID'],
        );

        $references = [];
        foreach ($constraints as $constraint) {
            $refTable = (string) $constraint->TABLE_NAME;
            $refColumn = (string) $constraint->COLUMN_NAME;
            if (! preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $refTable) || ! preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $refColumn)) {
                continue;
            }
            if (! SchemaMemo::hasTable($refTable) || ! SchemaMemo::hasColumn($refTable, $refColumn) || ! SchemaMemo::hasColumn($refTable, 'ID')) {
                continue;
            }
            $infoColumn = is_string($constraint->info_column) && preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $constraint->info_column)
                ? $constraint->info_column
                : 'ID';
            $labelColumn = SchemaMemo::hasColumn($refTable, $infoColumn) ? $infoColumn : 'ID';
            $query = DB::table($refTable)->select($labelColumn === 'ID' ? ['ID'] : ['ID', $labelColumn]);
            if ($id > 0) {
                $query->where($refColumn, $id);
            } else {
                $query->whereNotNull($refColumn)->where($refColumn, '!=', 0);
            }
            foreach ($query->limit(50)->get() as $row) {
                $label = trim((string) ($row->{$labelColumn} ?? ''));
                $references[] = [
                    'table' => $refTable,
                    'id' => (int) $row->ID,
                    'label' => $label !== '' ? $label : '#'.$row->ID,
                    'column' => $refColumn,
                    'item_name' => is_string($constraint->item_name) ? $constraint->item_name : null,
                ];
            }
        }

        return response()->json([
            'table' => $table,
            'id' => $id > 0 ? $id : null,
            'references' => $references,
        ]);
    }

    public function findAttachment(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isSuperuser(), 403, 'Superuser access required.');

        $needle = trim($request->string('q')->toString());
        $files = [];
        foreach ($this->assetRoots() as $root) {
            if (! is_dir($root)) {
                continue;
            }
            $iterator = new RecursiveIteratorIterator(
                new RecursiveDirectoryIterator($root, RecursiveDirectoryIterator::SKIP_DOTS),
            );
            foreach ($iterator as $file) {
                if (! $file instanceof SplFileInfo || ! $file->isFile()) {
                    continue;
                }
                $path = $file->getPathname();
                if (preg_match('/^(.+)\/(\d+~\d+~\d+~.+)$/i', str_replace('\\', '/', $path), $match) !== 1) {
                    continue;
                }
                $name = $match[2];
                if ($needle !== '' && stripos($name, $needle) === false && stripos($path, $needle) === false) {
                    continue;
                }
                $files[] = [
                    'name' => $name,
                    'path' => $path,
                    'size' => $file->getSize(),
                ];
                if (count($files) >= 500) {
                    break 2;
                }
            }
        }

        return response()->json(['files' => $files]);
    }

    /**
     * @return array{start: Carbon, end: Carbon}
     */
    private function calendarWeekPeriod(int $periodsBack): array
    {
        $now = Carbon::now();
        $currentMonday = $now->copy()->startOfWeek(Carbon::MONDAY)->startOfDay();
        $periodEndMonday = $currentMonday->copy()->subDays(28 * ($periodsBack - 1));
        $start = $periodEndMonday->copy()->subDays(28);
        $end = $periodEndMonday->copy()->subSecond();

        return ['start' => $start, 'end' => $end];
    }

    private function loginCount(Carbon $start, Carbon $end): int
    {
        if (! SchemaMemo::hasTable('dynamic__logins')) {
            return 0;
        }

        return (int) DB::table('dynamic__logins')
            ->whereBetween('when', [$start->toDateTimeString(), $end->toDateTimeString()])
            ->count();
    }

    /**
     * @return list<string>
     */
    private function assetRoots(): array
    {
        $roots = [];
        $local = storage_path('app/private/table-assets');
        if (is_dir($local)) {
            $roots[] = $local;
        }
        $legacy = config('merkur.assets_path');
        if (is_string($legacy) && $legacy !== '' && is_dir($legacy) && rtrim($legacy, '/\\') !== $local) {
            $roots[] = rtrim($legacy, '/\\');
        }

        return $roots;
    }
}

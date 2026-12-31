<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach ($this->changeReportTables() as $table) {
            if (! Schema::hasTable($table) || ! Schema::hasColumn($table, 'mod_date')) {
                continue;
            }

            $index = $table.'_mod_date_index';
            if ($this->hasIndex($table, $index) || $this->hasModDateIndex($table)) {
                continue;
            }

            Schema::table($table, function (Blueprint $blueprint) use ($index): void {
                $blueprint->index('mod_date', $index);
            });
        }
    }

    public function down(): void
    {
        foreach ($this->changeReportTables() as $table) {
            $index = $table.'_mod_date_index';
            if (! Schema::hasTable($table) || ! $this->hasIndex($table, $index)) {
                continue;
            }

            Schema::table($table, function (Blueprint $blueprint) use ($index): void {
                $blueprint->dropIndex($index);
            });
        }
    }

    /**
     * @return list<string>
     */
    private function changeReportTables(): array
    {
        if (! Schema::hasTable('config__tables')) {
            return [];
        }

        return DB::table('config__tables')
            ->where('change_report', true)
            ->pluck('table')
            ->filter(fn (mixed $table): bool => is_string($table) && preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $table) === 1)
            ->values()
            ->all();
    }

    private function hasIndex(string $table, string $index): bool
    {
        foreach (Schema::getIndexes($table) as $info) {
            if (($info['name'] ?? null) === $index) {
                return true;
            }
        }

        return false;
    }

    private function hasModDateIndex(string $table): bool
    {
        foreach (Schema::getIndexes($table) as $info) {
            $columns = $info['columns'] ?? [];
            if (is_array($columns) && ($columns[0] ?? null) === 'mod_date') {
                return true;
            }
        }

        return false;
    }
};

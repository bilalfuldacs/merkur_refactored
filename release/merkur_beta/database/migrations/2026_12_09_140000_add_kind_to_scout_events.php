<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('scout_events') && ! Schema::hasColumn('scout_events', 'kind')) {
            Schema::table('scout_events', function (Blueprint $table) {
                $table->string('kind', 16)->default('exhibition')->after('name');
            });
        }

        if (! Schema::hasTable('scout_events') || ! Schema::hasColumn('scout_events', 'kind')) {
            return;
        }

        DB::table('scout_events')->whereNull('kind')->orWhere('kind', '')->update(['kind' => 'exhibition']);

        if (DB::table('scout_events')->where('slug', 'location')->exists()) {
            return;
        }

        $max = (int) DB::table('scout_events')->max('sort_order');
        DB::table('scout_events')->insert([
            'slug' => 'location',
            'name' => 'Location based',
            'kind' => 'market_visit',
            'year' => null,
            'icon' => 'fa-location-dot',
            'active' => 1,
            'sort_order' => $max + 1,
            'created_at' => now(),
        ]);
    }

    public function down(): void
    {
        if (Schema::hasTable('scout_events') && Schema::hasColumn('scout_events', 'kind')) {
            Schema::table('scout_events', function (Blueprint $table) {
                $table->dropColumn('kind');
            });
        }
    }
};

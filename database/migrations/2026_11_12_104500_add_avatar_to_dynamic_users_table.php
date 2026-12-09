<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('dynamic__users', 'avatar')) {
            Schema::table('dynamic__users', function (Blueprint $table) {
                $table->string('avatar', 120)->nullable()->after('initials');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('dynamic__users', 'avatar')) {
            Schema::table('dynamic__users', function (Blueprint $table) {
                $table->dropColumn('avatar');
            });
        }
    }
};

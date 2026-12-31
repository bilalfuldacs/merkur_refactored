<?php

use App\Support\SchemaMemo;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('dynamic__users')) {
            Schema::table('dynamic__users', function (Blueprint $table) {
                if (! Schema::hasColumn('dynamic__users', 'totp_secret')) {
                    $table->string('totp_secret', 512)->nullable()->after('password');
                }
                if (! Schema::hasColumn('dynamic__users', 'totp_enabled')) {
                    $table->boolean('totp_enabled')->default(false)->after('totp_secret');
                }
                if (! Schema::hasColumn('dynamic__users', 'totp_confirmed_at')) {
                    $table->dateTime('totp_confirmed_at')->nullable()->after('totp_enabled');
                }
                if (! Schema::hasColumn('dynamic__users', 'totp_last_step')) {
                    $table->unsignedInteger('totp_last_step')->nullable()->after('totp_confirmed_at');
                }
            });
            SchemaMemo::flush('dynamic__users');
        }

        if (! Schema::hasTable('dynamic__totp_recovery_codes')) {
            Schema::create('dynamic__totp_recovery_codes', function (Blueprint $table) {
                $table->increments('ID');
                $table->unsignedInteger('user_ID');
                $table->string('code_hash', 255);
                $table->dateTime('used_at')->nullable();
                $table->index('user_ID', 'idx_totp_recovery_user');
            });
            SchemaMemo::flush('dynamic__totp_recovery_codes');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('dynamic__totp_recovery_codes');

        if (Schema::hasTable('dynamic__users')) {
            Schema::table('dynamic__users', function (Blueprint $table) {
                foreach (['totp_last_step', 'totp_confirmed_at', 'totp_enabled', 'totp_secret'] as $column) {
                    if (Schema::hasColumn('dynamic__users', $column)) {
                        $table->dropColumn($column);
                    }
                }
            });
            SchemaMemo::flush('dynamic__users');
        }
    }
};

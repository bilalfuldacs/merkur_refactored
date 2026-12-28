<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('field_trial_catalog')) {
            Schema::create('field_trial_catalog', function (Blueprint $table) {
                $table->unsignedInteger('ID')->primary();
                $table->longText('payload');
                $table->unsignedInteger('mod_by')->nullable();
                $table->timestamp('mod_date')->useCurrent()->useCurrentOnUpdate();
            });
        }

        if (! Schema::hasTable('field_trial_assets')) {
            Schema::create('field_trial_assets', function (Blueprint $table) {
                $table->increments('ID');
                $table->string('owner_key', 191);
                $table->string('original_name', 180);
                $table->string('stored_name', 80);
                $table->string('mime', 120)->nullable();
                $table->unsignedInteger('bytes')->default(0);
                $table->unsignedInteger('uploaded_by')->nullable();
                $table->timestamp('uploaded_at')->useCurrent();
                $table->index('owner_key', 'idx_ft_assets_owner');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('field_trial_assets');
        Schema::dropIfExists('field_trial_catalog');
    }
};

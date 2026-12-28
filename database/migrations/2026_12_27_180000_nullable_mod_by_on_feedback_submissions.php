<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('feedback_submissions')) {
            return;
        }

        DB::statement('ALTER TABLE feedback_submissions DROP FOREIGN KEY feedback_submissions_ibfk_1');
        DB::statement('ALTER TABLE feedback_submissions MODIFY mod_by INT UNSIGNED NULL');
        DB::statement('ALTER TABLE feedback_submissions ADD CONSTRAINT feedback_submissions_ibfk_1 FOREIGN KEY (mod_by) REFERENCES dynamic__users (ID) ON UPDATE CASCADE ON DELETE RESTRICT');
    }

    public function down(): void
    {
        if (! Schema::hasTable('feedback_submissions')) {
            return;
        }

        DB::statement('ALTER TABLE feedback_submissions DROP FOREIGN KEY feedback_submissions_ibfk_1');
        DB::statement('ALTER TABLE feedback_submissions MODIFY mod_by INT UNSIGNED NOT NULL');
        DB::statement('ALTER TABLE feedback_submissions ADD CONSTRAINT feedback_submissions_ibfk_1 FOREIGN KEY (mod_by) REFERENCES dynamic__users (ID) ON UPDATE CASCADE ON DELETE RESTRICT');
    }
};

<?php

namespace App\Services;

use App\Models\User;
use App\Support\SchemaMemo;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;
use InvalidArgumentException;

class FieldTrialCatalogService
{
    private const EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'mp3', 'mp4'];

    private const MAX_BYTES = 20 * 1024 * 1024;

    /**
     * @return array<string, mixed>
     */
    public function catalog(): array
    {
        $this->ensureTables();

        $row = DB::table('field_trial_catalog')->where('ID', 1)->first();
        if ($row === null || ! is_string($row->payload) || $row->payload === '') {
            return $this->emptyCatalog();
        }

        $decoded = json_decode($row->payload, true);

        return $this->normalize(is_array($decoded) ? $decoded : []);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function save(User $user, array $payload): array
    {
        $this->assertCanEdit($user);
        $this->ensureTables();

        $catalog = $this->normalize($payload);
        $json = json_encode($catalog, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if (! is_string($json)) {
            throw new InvalidArgumentException('The Field Trial catalog could not be saved.');
        }

        $exists = DB::table('field_trial_catalog')->where('ID', 1)->exists();
        $values = [
            'payload' => $json,
            'mod_by' => $user->ID,
            'mod_date' => now(),
        ];
        if ($exists) {
            DB::table('field_trial_catalog')->where('ID', 1)->update($values);
        } else {
            DB::table('field_trial_catalog')->insert(['ID' => 1] + $values);
        }

        $this->writeMarketStatuses($catalog);

        return $catalog;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listAssets(string $ownerKey): array
    {
        $this->ensureTables();
        $ownerKey = $this->ownerKey($ownerKey);

        return DB::table('field_trial_assets')
            ->where('owner_key', $ownerKey)
            ->orderByDesc('uploaded_at')
            ->orderByDesc('ID')
            ->get()
            ->map(fn ($row) => $this->assetPayload($row))
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function storeAsset(User $user, string $ownerKey, UploadedFile $file): array
    {
        $this->assertCanEdit($user);
        $this->ensureTables();
        $ownerKey = $this->ownerKey($ownerKey);

        $extension = strtolower((string) $file->getClientOriginalExtension());
        if (! in_array($extension, self::EXTENSIONS, true)) {
            throw new InvalidArgumentException('Use a PDF, JPG, PNG, MP3 or MP4 file.');
        }
        if ($file->getSize() > self::MAX_BYTES) {
            throw new InvalidArgumentException('The file is larger than 20 MB.');
        }

        $stored = bin2hex(random_bytes(8)).'.'.$extension;
        $directory = $this->assetDirectory();
        File::ensureDirectoryExists($directory);
        $file->move($directory, $stored);

        $id = DB::table('field_trial_assets')->insertGetId([
            'owner_key' => $ownerKey,
            'original_name' => mb_substr((string) $file->getClientOriginalName(), 0, 180),
            'stored_name' => $stored,
            'mime' => (string) ($file->getClientMimeType() ?: 'application/octet-stream'),
            'bytes' => (int) $file->getSize(),
            'uploaded_by' => $user->ID,
            'uploaded_at' => now(),
        ]);

        $row = DB::table('field_trial_assets')->where('ID', $id)->first();
        if ($row === null) {
            throw new InvalidArgumentException('The file could not be saved.');
        }

        return $this->assetPayload($row);
    }

    public function assetPath(int $id): string
    {
        $this->ensureTables();
        $row = DB::table('field_trial_assets')->where('ID', $id)->first();
        if ($row === null) {
            throw new InvalidArgumentException('Unknown file.');
        }

        $path = $this->assetDirectory().DIRECTORY_SEPARATOR.$row->stored_name;
        if (! is_file($path)) {
            throw new InvalidArgumentException('Unknown file.');
        }

        return $path;
    }

    public function assetDownloadName(int $id): string
    {
        $row = DB::table('field_trial_assets')->where('ID', $id)->first();

        return $row !== null ? (string) $row->original_name : 'asset';
    }

    public function deleteAsset(User $user, int $id): void
    {
        $this->assertCanEdit($user);
        $this->ensureTables();
        $row = DB::table('field_trial_assets')->where('ID', $id)->first();
        if ($row === null) {
            throw new InvalidArgumentException('Unknown file.');
        }

        $path = $this->assetDirectory().DIRECTORY_SEPARATOR.$row->stored_name;
        if (is_file($path)) {
            File::delete($path);
        }
        DB::table('field_trial_assets')->where('ID', $id)->delete();
    }

    public function ensureTables(): void
    {
        if (! SchemaMemo::hasTable('field_trial_catalog')) {
            Schema::create('field_trial_catalog', function (Blueprint $table) {
                $table->unsignedInteger('ID')->primary();
                $table->longText('payload');
                $table->unsignedInteger('mod_by')->nullable();
                $table->timestamp('mod_date')->useCurrent()->useCurrentOnUpdate();
            });
            SchemaMemo::flush('field_trial_catalog');
        }

        if (! SchemaMemo::hasTable('field_trial_assets')) {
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
            SchemaMemo::flush('field_trial_assets');
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function emptyCatalog(): array
    {
        return [
            'markets' => [],
            'partners' => [],
            'venues' => [],
            'venueEdits' => [],
            'installations' => [],
            'issues' => [],
            'plans' => [],
            'performance' => [],
            'insights' => new \stdClass,
            'uploads' => [],
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function normalize(array $payload): array
    {
        $insights = $payload['insights'] ?? [];
        if (! is_array($insights)) {
            $insights = [];
        }

        return [
            'markets' => $this->list($payload['markets'] ?? []),
            'partners' => $this->list($payload['partners'] ?? []),
            'venues' => $this->list($payload['venues'] ?? []),
            'venueEdits' => $this->list($payload['venueEdits'] ?? []),
            'installations' => $this->list($payload['installations'] ?? []),
            'issues' => $this->list($payload['issues'] ?? []),
            'plans' => $this->list($payload['plans'] ?? []),
            'performance' => $this->list($payload['performance'] ?? []),
            'insights' => $insights === [] ? new \stdClass : $insights,
            'uploads' => $this->list($payload['uploads'] ?? []),
        ];
    }

    /**
     * @return list<mixed>
     */
    private function list(mixed $value): array
    {
        return is_array($value) ? array_values($value) : [];
    }

    /**
     * @param  array<string, mixed>  $catalog
     */
    private function writeMarketStatuses(array $catalog): void
    {
        if (! SchemaMemo::hasTable('markets_landbased') || ! SchemaMemo::hasColumn('markets_landbased', 'field_trial_status')) {
            return;
        }

        foreach ($catalog['markets'] as $market) {
            if (! is_array($market)) {
                continue;
            }
            $status = trim((string) ($market['status'] ?? ''));
            if (! in_array($status, ['planned', 'intended', 'live', 'stopped'], true)) {
                continue;
            }
            $marketId = isset($market['marketId']) ? (int) $market['marketId'] : 0;
            $jurisdictionId = isset($market['jurisdictionId']) ? (int) $market['jurisdictionId'] : 0;
            $query = DB::table('markets_landbased');
            if ($marketId > 0) {
                $query->where('ID', $marketId);
            } elseif ($jurisdictionId > 0) {
                $query->where('jurisdiction_ID', $jurisdictionId);
            } else {
                continue;
            }
            $query->update(['field_trial_status' => $status]);
        }
    }

    private function ownerKey(string $ownerKey): string
    {
        $ownerKey = trim($ownerKey);
        if ($ownerKey === '' || strlen($ownerKey) > 191 || str_contains($ownerKey, '..') || preg_match('/[\/\\\\]/', $ownerKey)) {
            throw new InvalidArgumentException('Unknown Field Trial record.');
        }

        return $ownerKey;
    }

    private function assetDirectory(): string
    {
        return storage_path('app/field-trials/assets');
    }

    /**
     * @return array<string, mixed>
     */
    private function assetPayload(object $row): array
    {
        return [
            'id' => (string) $row->ID,
            'ownerKey' => (string) $row->owner_key,
            'name' => (string) $row->original_name,
            'type' => (string) ($row->mime ?? ''),
            'size' => (int) $row->bytes,
            'uploadedAt' => (string) $row->uploaded_at,
        ];
    }

    private function assertCanEdit(User $user): void
    {
        $user->loadMissing('role');
        if (! $user->canCreateUpdateItems()) {
            throw new InvalidArgumentException('You cannot change Field Trial records.');
        }
    }
}

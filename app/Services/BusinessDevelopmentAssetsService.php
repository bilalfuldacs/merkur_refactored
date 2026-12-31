<?php

namespace App\Services;

use App\Models\User;
use App\Support\SchemaMemo;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use InvalidArgumentException;

class BusinessDevelopmentAssetsService
{
    private const TABLES = ['bd_markets', 'bd_segments'];

    private const TLPS = ['amber', 'green', 'clear'];

    /**
     * @return array{files: list<array<string, mixed>>, can_edit: bool}
     */
    public function list(string $table, int $id, User $user): array
    {
        $this->assertRecord($table, $id);

        $files = [];
        $seen = [];
        foreach ($this->storageRoots() as $root) {
            foreach (self::TLPS as $tlp) {
                $base = $root.DIRECTORY_SEPARATOR.$table.DIRECTORY_SEPARATOR.$tlp.DIRECTORY_SEPARATOR.$id;
                if (! is_dir($base)) {
                    continue;
                }
                foreach (File::allFiles($base) as $entry) {
                    $name = $entry->getFilename();
                    if (str_ends_with(strtolower($name), '.json')) {
                        continue;
                    }
                    $relative = ltrim(str_replace($base, '', $entry->getPathname()), DIRECTORY_SEPARATOR);
                    $folder = dirname($relative);
                    $folder = $folder === '.' ? null : str_replace(DIRECTORY_SEPARATOR, '/', $folder);
                    $key = $tlp.'|'.$relative;
                    if (isset($seen[$key])) {
                        continue;
                    }
                    $seen[$key] = true;
                    $files[] = [
                        'filename' => $name,
                        'name' => $this->displayName($name),
                        'tlp' => $tlp,
                        'tlp_label' => strtoupper($tlp),
                        'asset_class' => '',
                        'folder' => $folder,
                        'size' => $entry->getSize(),
                        'size_label' => $this->sizeLabel($entry->getSize()),
                        'uploaded_at' => date('Y-m-d H:i:s', $entry->getMTime()),
                        'description' => null,
                        'draft' => false,
                        'featured' => false,
                        'is_image' => (bool) preg_match('/\.(png|jpe?g|gif|webp)$/i', $name),
                        'uploader' => null,
                    ];
                }
            }
        }

        return [
            'files' => $files,
            'can_edit' => $user->canCreateUpdateItems(),
        ];
    }

    public function path(string $table, int $id, string $tlp, string $filename, ?string $folder = null): string
    {
        $this->assertRecord($table, $id);
        if (! in_array($tlp, self::TLPS, true)) {
            throw new InvalidArgumentException('Unknown file.');
        }
        $safeName = basename($filename);
        if ($safeName === '' || $safeName !== $filename) {
            throw new InvalidArgumentException('Unknown file.');
        }
        $folder = $folder !== null ? trim(str_replace('\\', '/', $folder), '/') : '';
        if ($folder !== '' && (str_contains($folder, '..') || str_contains($folder, '/'))) {
            throw new InvalidArgumentException('Unknown file.');
        }

        foreach ($this->storageRoots() as $root) {
            $parts = [$root, $table, $tlp, (string) $id];
            if ($folder !== '') {
                $parts[] = $folder;
            }
            $parts[] = $safeName;
            $candidate = implode(DIRECTORY_SEPARATOR, $parts);
            if (is_file($candidate)) {
                return $candidate;
            }
        }

        throw new InvalidArgumentException('File not found.');
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function history(string $table, int $id): array
    {
        $this->assertRecord($table, $id);
        $historyTable = $table.'_history';
        $rows = [];
        if (SchemaMemo::hasTable($historyTable)) {
            $rows = DB::table($historyTable)
                ->where('ID', $id)
                ->orderBy('revision')
                ->get()
                ->map(fn ($row) => (array) $row)
                ->all();
        }

        if ($rows === []) {
            $row = DB::table($table)->where('ID', $id)->first();
            if ($row === null) {
                return [];
            }
            $rows = [(array) $row];
        }

        $skip = ['ID', 'revision', 'history_ID'];
        $changes = [];
        $previous = null;
        foreach ($rows as $row) {
            if ($previous !== null) {
                foreach ($row as $field => $value) {
                    if (in_array($field, $skip, true)) {
                        continue;
                    }
                    $before = $previous[$field] ?? null;
                    if ((string) $before !== (string) $value) {
                        $changes[] = [
                            'revision' => $row['revision'] ?? null,
                            'mod_date' => $row['mod_date'] ?? null,
                            'field' => $field,
                            'from' => $before,
                            'to' => $value,
                        ];
                    }
                }
            }
            $previous = $row;
        }

        if ($changes === []) {
            return [[
                'revision' => $rows[array_key_last($rows)]['revision'] ?? 1,
                'mod_date' => $rows[array_key_last($rows)]['mod_date'] ?? null,
                'name' => $rows[array_key_last($rows)]['name'] ?? '',
            ]];
        }

        return array_reverse($changes);
    }

    public function store(string $table, int $id, User $user, UploadedFile $file, string $tlp = 'amber'): void
    {
        if (! $user->canCreateUpdateItems()) {
            throw new InvalidArgumentException('You cannot add assets.');
        }
        $this->assertRecord($table, $id);
        if (! in_array($tlp, self::TLPS, true)) {
            $tlp = 'amber';
        }
        $original = preg_replace('/[^\w.\- ]+/', '_', (string) $file->getClientOriginalName()) ?: 'file';
        $storedName = $user->ID.'~'.time().'~~'.$original;
        $directory = storage_path('app/private/table-assets'.DIRECTORY_SEPARATOR.$table.DIRECTORY_SEPARATOR.$tlp.DIRECTORY_SEPARATOR.$id);
        if (! is_dir($directory) && ! mkdir($directory, 0775, true) && ! is_dir($directory)) {
            throw new InvalidArgumentException('The asset folder could not be created.');
        }
        try {
            $file->move($directory, $storedName);
        } catch (\Throwable) {
            throw new InvalidArgumentException('The file could not be saved.');
        }
    }

    private function assertRecord(string $table, int $id): void
    {
        if (! in_array($table, self::TABLES, true) || $id < 1 || ! SchemaMemo::hasTable($table)) {
            throw new InvalidArgumentException('Unknown item.');
        }
        if (! DB::table($table)->where('ID', $id)->exists()) {
            throw new InvalidArgumentException('Unknown item.');
        }
    }

    /**
     * @return list<string>
     */
    private function storageRoots(): array
    {
        $roots = [];
        $local = storage_path('app/private/table-assets');
        if (is_dir($local)) {
            $roots[] = $local;
        }
        $legacy = config('merkur.assets_path');
        if (is_string($legacy) && $legacy !== '' && is_dir($legacy) && $legacy !== $local) {
            $roots[] = rtrim($legacy, '/\\');
        }

        return $roots;
    }

    private function displayName(string $filename): string
    {
        if (preg_match('/^\d+~\d+~~(.+)$/', $filename, $match) === 1) {
            return $match[1];
        }

        return $filename;
    }

    private function sizeLabel(int $bytes): string
    {
        if ($bytes < 1024) {
            return $bytes.' B';
        }
        if ($bytes < 1024 * 1024) {
            return round($bytes / 1024, 1).' KB';
        }

        return round($bytes / (1024 * 1024), 1).' MB';
    }
}

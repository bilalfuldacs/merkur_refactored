<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\FieldTrialCatalogService;
use App\Services\FieldTrialLookupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class FieldTrialController extends Controller
{
    public function lookups(Request $request, FieldTrialLookupService $lookups): JsonResponse
    {
        try {
            return response()->json(
                $lookups->lookups($this->user($request)),
                200,
                [],
                JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE,
            );
        } catch (\Throwable $exception) {
            report($exception);

            return response()->json(['error' => 'Field Trial lookups could not be loaded.'], 500);
        }
    }

    public function catalog(Request $request, FieldTrialCatalogService $catalog): JsonResponse
    {
        return $this->run(fn () => $catalog->catalog());
    }

    public function saveCatalog(Request $request, FieldTrialCatalogService $catalog): JsonResponse
    {
        return $this->run(fn () => $catalog->save($this->user($request), $request->all()));
    }

    public function assets(Request $request, FieldTrialCatalogService $catalog): JsonResponse
    {
        return $this->run(fn () => [
            'assets' => $catalog->listAssets((string) $request->query('owner_key', '')),
        ]);
    }

    public function uploadAsset(Request $request, FieldTrialCatalogService $catalog): JsonResponse
    {
        return $this->run(function () use ($request, $catalog) {
            $file = $request->file('file');
            if ($file === null) {
                throw new InvalidArgumentException('Choose a file to upload.');
            }

            return [
                'asset' => $catalog->storeAsset(
                    $this->user($request),
                    (string) $request->input('owner_key', ''),
                    $file,
                ),
            ];
        });
    }

    public function assetFile(Request $request, FieldTrialCatalogService $catalog, int $id): BinaryFileResponse|JsonResponse
    {
        try {
            $path = $catalog->assetPath($id);

            return response()->download($path, $catalog->assetDownloadName($id));
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 400);
        }
    }

    public function deleteAsset(Request $request, FieldTrialCatalogService $catalog, int $id): JsonResponse
    {
        return $this->run(function () use ($request, $catalog, $id) {
            $catalog->deleteAsset($this->user($request), $id);

            return ['ok' => true];
        });
    }

    private function user(Request $request): User
    {
        /** @var User $user */
        $user = $request->user();
        $user->loadMissing('role');

        return $user;
    }

    /**
     * @param  callable(): array<string, mixed>  $callback
     */
    private function run(callable $callback): JsonResponse
    {
        try {
            return response()->json($callback());
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 400);
        }
    }
}

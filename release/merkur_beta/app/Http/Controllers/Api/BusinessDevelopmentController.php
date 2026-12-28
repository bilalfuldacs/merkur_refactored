<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\BusinessDevelopmentAssetsService;
use App\Services\BusinessDevelopmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class BusinessDevelopmentController extends Controller
{
    public function show(Request $request, BusinessDevelopmentService $bd): JsonResponse
    {
        return $this->run(fn () => $bd->payload($this->user($request)));
    }

    public function createMarket(Request $request, BusinessDevelopmentService $bd): JsonResponse
    {
        return $this->run(fn () => $bd->createMarket($this->user($request), $request->all()));
    }

    public function updateMarket(Request $request, BusinessDevelopmentService $bd): JsonResponse
    {
        return $this->run(fn () => $bd->updateMarket($this->user($request), $request->all()));
    }

    public function createSegment(Request $request, BusinessDevelopmentService $bd): JsonResponse
    {
        return $this->run(fn () => $bd->createSegment($this->user($request), $request->all()));
    }

    public function updateSegment(Request $request, BusinessDevelopmentService $bd): JsonResponse
    {
        return $this->run(fn () => $bd->updateSegment($this->user($request), $request->all()));
    }

    public function assets(Request $request, string $table, int $id, BusinessDevelopmentAssetsService $assets): JsonResponse
    {
        return $this->run(fn () => $assets->list($table, $id, $this->user($request)));
    }

    public function assetFile(Request $request, string $table, int $id, BusinessDevelopmentAssetsService $assets): BinaryFileResponse
    {
        try {
            $path = $assets->path(
                $table,
                $id,
                (string) $request->query('tlp', 'amber'),
                (string) $request->query('f', ''),
                $request->query('sf') !== null ? (string) $request->query('sf') : null,
            );
        } catch (InvalidArgumentException $e) {
            abort(404, $e->getMessage());
        }

        return response()->file($path);
    }

    public function history(Request $request, string $table, int $id, BusinessDevelopmentAssetsService $assets): JsonResponse
    {
        return $this->run(fn () => ['revisions' => $assets->history($table, $id)]);
    }

    public function storeAsset(Request $request, string $table, int $id, BusinessDevelopmentAssetsService $assets): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:10240'],
            'tlp' => ['nullable', 'string'],
        ]);

        return $this->run(function () use ($request, $table, $id, $assets) {
            $file = $request->file('file');
            if ($file === null) {
                throw new InvalidArgumentException('Choose a file.');
            }
            $assets->store($table, $id, $this->user($request), $file, (string) $request->input('tlp', 'amber'));

            return $assets->list($table, $id, $this->user($request));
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

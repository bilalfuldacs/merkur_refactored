<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductPanoramaResource;
use App\Models\Version;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ProductPanoramaController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $scope = $this->scope($request);

        $query = Version::query()
            ->with(Version::panoramaEagerLoads())
            ->withCount(['focusGroups', 'installations']);

        match ($scope) {
            'inactive' => $query
                ->where('status_ID', '<=', 199)
                ->orderBy('status_ID')
                ->orderBy('platform_ID')
                ->orderByDesc('name_SORT'),
            'preparing' => $query
                ->whereBetween('status_ID', [200, 599])
                ->orderByDesc('status_ID')
                ->orderBy('platform_ID')
                ->orderBy('name_SORT'),
            'discontinued' => $query
                ->where('status_ID', '>=', 700)
                ->orderBy('status_ID')
                ->orderBy('platform_ID')
                ->orderByDesc('name_SORT'),
            default => $query
                ->whereBetween('status_ID', [600, 699])
                ->orderBy('status_ID')
                ->orderBy('platform_ID')
                ->orderByDesc('name_SORT'),
        };

        if ($request->filled('platform_ID')) {
            $query->where('platform_ID', $request->integer('platform_ID'));
        }

        return ProductPanoramaResource::collection($query->get())
            ->additional([
                'meta' => [
                    'scope' => $scope,
                ],
            ]);
    }

    public function resolveLink(Request $request): JsonResponse
    {
        $table = (string) $request->query('t', 'versions');
        $id = (int) $request->query('ID', $request->query('id', 0));
        $allowed = ['versions', 'games', 'features', 'builds', 'availabilities', 'version_milestones', 'releases', 'build_milestones'];
        if ($id < 1 || ! in_array($table, $allowed, true) || ! Schema::hasTable($table)) {
            return response()->json(['message' => 'Unknown product link.'], 404);
        }

        $versionId = $id;
        if ($table === 'games') {
            $versionId = (int) DB::table('games')->where('ID', $id)->value('version_from_ID');
        } elseif (in_array($table, ['features', 'builds', 'availabilities', 'version_milestones'], true)) {
            $versionId = (int) DB::table($table)->where('ID', $id)->value('version_ID');
        } elseif (in_array($table, ['releases', 'build_milestones'], true)) {
            $versionId = (int) DB::table($table)
                ->leftJoin('builds', 'builds.ID', '=', $table.'.build_ID')
                ->where($table.'.ID', $id)
                ->value('builds.version_ID');
        }

        if ($versionId < 1) {
            return response()->json(['message' => 'Unknown product link.'], 404);
        }

        $status = (int) DB::table('versions')->where('ID', $versionId)->value('status_ID');
        $scope = 'available';
        if ($status <= 199) {
            $scope = 'inactive';
        } elseif ($status <= 599) {
            $scope = 'preparing';
        } elseif ($status >= 700) {
            $scope = 'discontinued';
        }

        return response()->json(['version_ID' => $versionId, 'scope' => $scope]);
    }

    public function show(Version $version): ProductPanoramaResource
    {
        $version->load(Version::panoramaEagerLoads())
            ->loadCount(['focusGroups', 'installations']);

        return new ProductPanoramaResource($version);
    }

    private function scope(Request $request): string
    {
        $scope = $request->string('scope')->toString() ?: 'available';

        return in_array($scope, ['inactive', 'preparing', 'available', 'discontinued'], true)
            ? $scope
            : 'available';
    }
}

<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\RoadmapAnalystDataService;
use App\Services\RoadmapService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class RoadmapController extends Controller
{
    public function index(Request $request, RoadmapService $roadmap): JsonResponse
    {
        $view = $request->string('view')->toString() === 'games' ? 'games' : 'versions';

        return response()->json($roadmap->payload($view, $request->user()));
    }

    public function analystData(RoadmapAnalystDataService $analyst): JsonResponse
    {
        try {
            return response()->json($analyst->payload());
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 500);
        }
    }
}

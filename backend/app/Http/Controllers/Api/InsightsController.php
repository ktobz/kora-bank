<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\InsightsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InsightsController extends Controller
{
    public function __construct(private readonly InsightsService $insights) {}

    public function show(Request $request): JsonResponse
    {
        $days = (int) $request->query('range', 30);

        return response()->json([
            'insights' => $this->insights->forUser($request->user(), $days),
        ]);
    }
}

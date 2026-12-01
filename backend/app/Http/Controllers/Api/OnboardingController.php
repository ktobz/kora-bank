<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Onboarding\AddressRequest;
use App\Http\Requests\Onboarding\IdentityRequest;
use App\Http\Resources\UserResource;
use App\Services\Kyc\OnboardingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OnboardingController extends Controller
{
    public function __construct(private readonly OnboardingService $onboarding) {}

    public function show(Request $request): JsonResponse
    {
        return response()->json([
            'onboarding' => $this->onboarding->status($request->user()),
        ]);
    }

    public function identity(IdentityRequest $request): JsonResponse
    {
        $user = $this->onboarding->identity($request->user(), $request->validated());

        return response()->json([
            'user' => new UserResource($user),
            'onboarding' => $this->onboarding->status($user),
        ]);
    }

    public function accountType(Request $request): JsonResponse
    {
        $data = $request->validate([
            'accountType' => ['required', 'in:current,savings'],
        ]);

        $user = $this->onboarding->accountType($request->user(), $data['accountType']);

        return response()->json([
            'user' => new UserResource($user),
            'onboarding' => $this->onboarding->status($user),
        ]);
    }

    public function address(AddressRequest $request): JsonResponse
    {
        $user = $this->onboarding->address($request->user(), $request->validated());

        return response()->json([
            'user' => new UserResource($user),
            'onboarding' => $this->onboarding->status($user),
        ]);
    }

    public function complete(Request $request): JsonResponse
    {
        $user = $this->onboarding->complete($request->user());

        return response()->json([
            'user' => new UserResource($user),
            'onboarding' => $this->onboarding->status($user),
        ]);
    }
}

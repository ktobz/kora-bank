<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\RefreshRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\SignInRequest;
use App\Http\Requests\Auth\TwoFactorRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\Auth\TokenService;
use App\Services\Security\AuditLogger;
use App\Services\Security\TotpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function __construct(
        private readonly TokenService $tokens,
        private readonly TotpService $totp,
        private readonly AuditLogger $audit,
    ) {}

    public function register(RegisterRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = User::create([
            'name' => $data['name'],
            'email' => strtolower($data['email']),
            'password' => Hash::make(Str::random(40)),
            'kyc_status' => 'unverified',
            'kyc_tier' => 0,
            'status' => 'active',
            'avatar_color' => 'brass',
            'settings' => [
                'timezone' => 'Africa/Lagos',
                'notifications' => [
                    'email' => true,
                    'push' => true,
                    'sms' => false,
                    'transactions' => true,
                    'security' => true,
                    'marketing' => false,
                ],
            ],
        ]);

        $tokens = $this->tokens->issue(
            $user,
            $data['deviceId'] ?? null,
            $data['deviceName'] ?? null,
            $data['platform'] ?? null,
            (bool) ($data['trustedDevice'] ?? false),
        );

        $user->forceFill(['last_login_at' => now()])->save();
        $this->audit->log($user, 'auth.registered', $user);

        return response()->json([
            'twoFactorRequired' => false,
            'user' => new UserResource($user),
            'tokens' => $tokens,
        ], 201);
    }

    public function signIn(SignInRequest $request): JsonResponse
    {
        $data = $request->validated();
        $user = User::where('email', strtolower($data['email']))->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw new ApiException('The email or password is incorrect.', 'invalid_credentials', 422);
        }

        if ($user->status !== 'active') {
            throw new ApiException('This account is suspended. Contact support.', 'account_suspended', 403);
        }

        if ($user->two_factor_secret === null) {
            $tokens = $this->tokens->issue(
                $user,
                $data['deviceId'] ?? null,
                $data['deviceName'] ?? null,
                $data['platform'] ?? null,
                (bool) ($data['trustedDevice'] ?? false),
            );

            $user->forceFill(['last_login_at' => now()])->save();
            $this->audit->log($user, 'auth.signed_in', $user);

            return response()->json([
                'twoFactorRequired' => false,
                'user' => new UserResource($user),
                'tokens' => $tokens,
            ]);
        }

        $challenge = $this->tokens->challengeToken(
            $user,
            $data['deviceId'] ?? null,
            $data['deviceName'] ?? null,
            $data['platform'] ?? null,
            (bool) ($data['trustedDevice'] ?? false),
        );

        return response()->json([
            'twoFactorRequired' => true,
            'challengeToken' => $challenge,
            'expiresInSeconds' => (int) config('kora.auth.two_factor_challenge_minutes') * 60,
            'hint' => app()->environment(['local', 'testing']) ? 'Demo code: '.config('kora.demo_totp_code') : null,
        ]);
    }

    public function twoFactor(TwoFactorRequest $request): JsonResponse
    {
        $data = $request->validated();
        ['user' => $user, 'payload' => $payload] = $this->tokens->parseChallenge($data['challengeToken']);

        if (! $this->totp->verify((string) $user->two_factor_secret, $data['code'])) {
            $this->audit->log($user, 'auth.two_factor_failed', $user);

            throw new ApiException('That verification code is not valid.', 'invalid_two_factor_code', 422);
        }

        $tokens = $this->tokens->issue(
            $user,
            $payload['device_id'] ?? null,
            $payload['device_name'] ?? null,
            $payload['platform'] ?? null,
            (bool) ($payload['trusted_device'] ?? false),
        );

        $user->forceFill(['last_login_at' => now()])->save();
        $this->audit->log($user, 'auth.signed_in', $user);

        return response()->json([
            'twoFactorRequired' => false,
            'user' => new UserResource($user),
            'tokens' => $tokens,
        ]);
    }

    public function refresh(RefreshRequest $request): JsonResponse
    {
        $data = $request->validated();
        $result = $this->tokens->rotate($data['refreshToken'], $data['deviceName'] ?? null);

        return response()->json([
            'user' => new UserResource($result['user']),
            'tokens' => $result['tokens'],
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => new UserResource($request->user())]);
    }

    public function signOut(Request $request): JsonResponse
    {
        $refreshToken = $request->input('refreshToken');

        if (is_string($refreshToken) && $refreshToken !== '') {
            $this->tokens->revokeCurrent($refreshToken);
        }

        $request->user()->currentAccessToken()?->delete();
        $this->audit->log($request->user(), 'auth.signed_out', $request->user());

        return response()->json(['message' => 'Signed out.']);
    }
}

<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\TwoFactorCodeRequest;
use App\Http\Requests\Settings\UpdateProfileRequest;
use App\Http\Requests\Settings\UpdateSettingsRequest;
use App\Http\Resources\AuditLogResource;
use App\Http\Resources\DeviceResource;
use App\Http\Resources\UserResource;
use App\Models\AuditLog;
use App\Models\Device;
use App\Models\RefreshToken;
use App\Services\Auth\TokenService;
use App\Services\Security\AuditLogger;
use App\Services\Security\TotpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class SettingsController extends Controller
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly TotpService $totp,
        private readonly TokenService $tokens,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'profile' => new UserResource($user),
            'security' => [
                'twoFactorEnabled' => $user->two_factor_secret !== null,
                'lastLoginAt' => $user->last_login_at?->toIso8601String(),
                'activeSessions' => RefreshToken::where('user_id', $user->id)->whereNull('revoked_at')->where('expires_at', '>', now())->count(),
            ],
            'devices' => DeviceResource::collection($user->devices()->orderByDesc('last_seen_at')->get()),
        ]);
    }

    public function updateProfile(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $user->fill($request->validated())->save();

        $this->audit->log($user, 'settings.profile_updated', $user, array_keys($request->validated()));

        return response()->json(['profile' => new UserResource($user->refresh())]);
    }

    public function updateSettings(UpdateSettingsRequest $request): JsonResponse
    {
        $user = $request->user();
        $current = $user->settings ?? [];
        $data = $request->validated();

        if (isset($data['notifications'])) {
            $current['notifications'] = array_merge($current['notifications'] ?? [], $data['notifications']);
        }

        if (isset($data['timezone'])) {
            $current['timezone'] = $data['timezone'];
        }

        $user->forceFill(['settings' => $current])->save();
        $this->audit->log($user, 'settings.preferences_updated', $user, $data);

        return response()->json(['profile' => new UserResource($user->refresh())]);
    }

    public function setupTwoFactor(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->two_factor_secret !== null) {
            throw new ApiException('Two-factor authentication is already enabled.', 'two_factor_enabled', 422);
        }

        $secret = $this->totp->generateSecret();
        Cache::put($this->setupKey($user->id), $secret, now()->addMinutes(10));

        return response()->json([
            'secret' => $secret,
            'otpauthUri' => $this->totp->provisioningUri($secret, $user->email),
            'expiresInSeconds' => 600,
        ]);
    }

    public function enableTwoFactor(TwoFactorCodeRequest $request): JsonResponse
    {
        $user = $request->user();
        $secret = Cache::get($this->setupKey($user->id));

        if (! is_string($secret)) {
            throw new ApiException('Start two-factor setup again.', 'two_factor_setup_expired', 422);
        }

        if (! $this->totp->verify($secret, $request->validated('code'))) {
            throw new ApiException('That verification code is not valid.', 'invalid_two_factor_code', 422);
        }

        $user->forceFill(['two_factor_secret' => $secret])->save();
        Cache::forget($this->setupKey($user->id));
        $this->audit->log($user, 'settings.two_factor_enabled', $user);

        return response()->json(['profile' => new UserResource($user->refresh())]);
    }

    public function disableTwoFactor(TwoFactorCodeRequest $request): JsonResponse
    {
        $user = $request->user();

        if ($user->two_factor_secret === null) {
            throw new ApiException('Two-factor authentication is not enabled.', 'two_factor_disabled', 422);
        }

        if (! $this->totp->verify((string) $user->two_factor_secret, $request->validated('code'))) {
            throw new ApiException('That verification code is not valid.', 'invalid_two_factor_code', 422);
        }

        $user->forceFill(['two_factor_secret' => null])->save();
        $this->audit->log($user, 'settings.two_factor_disabled', $user);

        return response()->json(['profile' => new UserResource($user->refresh())]);
    }

    public function updateDevice(Request $request, Device $device): JsonResponse
    {
        abort_if($device->user_id !== $request->user()->id, 404, 'Device not found.');

        $request->validate(['trusted' => ['required', 'boolean']]);
        $device->forceFill(['trusted' => $request->boolean('trusted')])->save();

        $this->audit->log($request->user(), 'settings.device_trust_updated', $device, [
            'trusted' => $device->trusted,
        ]);

        return response()->json(['device' => new DeviceResource($device)]);
    }

    public function revokeDevice(Request $request, Device $device): JsonResponse
    {
        abort_if($device->user_id !== $request->user()->id, 404, 'Device not found.');

        RefreshToken::where('user_id', $request->user()->id)
            ->where('device_id', $device->device_id)
            ->whereNull('revoked_at')
            ->update(['revoked_at' => now()]);

        $device->delete();
        $this->audit->log($request->user(), 'settings.device_revoked', $device);

        return response()->json(['message' => 'Device signed out.']);
    }

    public function revokeAllSessions(Request $request): JsonResponse
    {
        $user = $request->user();
        $currentTokenId = $user->currentAccessToken()?->id;

        RefreshToken::where('user_id', $user->id)->whereNull('revoked_at')->update(['revoked_at' => now()]);
        $user->tokens()->when($currentTokenId, fn ($query) => $query->where('id', '!=', $currentTokenId))->delete();

        $this->audit->log($user, 'settings.all_sessions_revoked', $user);

        return response()->json(['message' => 'All other sessions have been signed out.']);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        $logs = AuditLog::where('user_id', $request->user()->id)
            ->orderByDesc('id')
            ->limit(50)
            ->get();

        return response()->json([
            'auditLogs' => AuditLogResource::collection($logs),
            'chainValid' => $this->audit->verifyChain(),
        ]);
    }

    private function setupKey(int $userId): string
    {
        return "2fa:setup:{$userId}";
    }
}

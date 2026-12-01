<?php

namespace App\Services\Auth;

use App\Exceptions\ApiException;
use App\Models\Device;
use App\Models\RefreshToken;
use App\Models\User;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Str;

class TokenService
{
    public function issue(
        User $user,
        ?string $deviceId = null,
        ?string $deviceName = null,
        ?string $platform = null,
        bool $trustedDevice = false,
    ): array {
        $accessMinutes = (int) config('kora.auth.access_token_minutes');
        $refreshDays = (int) config('kora.auth.refresh_token_days');

        $access = $user->createToken('kora-access', ['*'], now()->addMinutes($accessMinutes));

        $refreshPlain = Str::random(80);
        $refresh = RefreshToken::create([
            'user_id' => $user->id,
            'device_id' => $deviceId,
            'token_hash' => hash('sha256', $refreshPlain),
            'expires_at' => now()->addDays($refreshDays),
        ]);

        if ($deviceId) {
            $device = Device::firstOrNew([
                'user_id' => $user->id,
                'device_id' => $deviceId,
            ]);

            $device->fill([
                'name' => $deviceName ?: 'Unknown device',
                'platform' => $platform,
                'last_seen_at' => now(),
            ]);

            if ($trustedDevice) {
                $device->trusted = true;
            }

            $device->save();
        }

        return [
            'accessToken' => $access->plainTextToken,
            'accessTokenExpiresAt' => now()->addMinutes($accessMinutes)->toIso8601String(),
            'refreshToken' => $refreshPlain,
            'refreshTokenExpiresAt' => $refresh->expires_at->toIso8601String(),
            'deviceId' => $deviceId,
        ];
    }

    public function rotate(string $refreshPlain, ?string $deviceName = null): array
    {
        $stored = RefreshToken::where('token_hash', hash('sha256', $refreshPlain))->lockForUpdate()->first();

        if (! $stored || $stored->revoked_at !== null || $stored->expires_at->isPast()) {
            if ($stored && $stored->revoked_at !== null) {
                RefreshToken::where('user_id', $stored->user_id)->whereNull('revoked_at')->update(['revoked_at' => now()]);
            }

            throw new ApiException('Your session has expired. Please sign in again.', 'session_expired', 401);
        }

        $user = $stored->user;
        $stored->forceFill(['revoked_at' => now()])->save();

        $tokens = $this->issue($user, $stored->device_id, $deviceName);
        $stored->forceFill(['replaced_by_id' => RefreshToken::where('token_hash', hash('sha256', $tokens['refreshToken']))->value('id')])->save();

        return ['user' => $user, 'tokens' => $tokens];
    }

    public function revokeCurrent(string $refreshPlain): void
    {
        RefreshToken::where('token_hash', hash('sha256', $refreshPlain))
            ->whereNull('revoked_at')
            ->update(['revoked_at' => now()]);
    }

    public function revokeAllFor(User $user): void
    {
        RefreshToken::where('user_id', $user->id)->whereNull('revoked_at')->update(['revoked_at' => now()]);
        $user->tokens()->delete();
    }

    public function challengeToken(
        User $user,
        ?string $deviceId,
        ?string $deviceName,
        ?string $platform,
        bool $trustedDevice = false,
    ): string {
        return Crypt::encryptString(json_encode([
            'user_id' => $user->id,
            'device_id' => $deviceId,
            'device_name' => $deviceName,
            'platform' => $platform,
            'trusted_device' => $trustedDevice,
            'expires_at' => now()->addMinutes((int) config('kora.auth.two_factor_challenge_minutes'))->timestamp,
        ]));
    }

    public function parseChallenge(string $token): array
    {
        try {
            $payload = json_decode(Crypt::decryptString($token), true);
        } catch (\Throwable) {
            throw new ApiException('Invalid verification challenge.', 'invalid_challenge', 401);
        }

        if (! is_array($payload) || ($payload['expires_at'] ?? 0) < now()->timestamp) {
            throw new ApiException('Verification challenge expired.', 'challenge_expired', 401);
        }

        $user = User::find($payload['user_id'] ?? null);

        if (! $user) {
            throw new ApiException('Account not found.', 'invalid_challenge', 401);
        }

        return ['user' => $user, 'payload' => $payload];
    }
}

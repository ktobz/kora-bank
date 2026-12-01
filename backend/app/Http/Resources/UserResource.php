<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $initials = collect(explode(' ', trim($this->name)))
            ->filter()
            ->map(fn ($part) => mb_substr($part, 0, 1))
            ->take(2)
            ->implode('');

        return [
            'id' => $this->public_id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'initials' => strtoupper($initials),
            'avatarColor' => $this->avatar_color ?? 'navy',
            'kycStatus' => $this->kyc_status,
            'kycTier' => (int) $this->kyc_tier,
            'twoFactorEnabled' => $this->two_factor_secret !== null,
            'dateOfBirth' => $this->date_of_birth?->toDateString(),
            'address' => $this->address,
            'city' => $this->city,
            'state' => $this->state,
            'settings' => [
                'timezone' => $this->setting('timezone', 'Africa/Lagos'),
                'notifications' => array_merge([
                    'email' => true,
                    'push' => true,
                    'sms' => false,
                    'transactions' => true,
                    'security' => true,
                    'marketing' => false,
                ], (array) $this->setting('notifications', [])),
            ],
            'createdAt' => $this->created_at?->toIso8601String(),
            'lastLoginAt' => $this->last_login_at?->toIso8601String(),
        ];
    }
}

<?php

namespace Database\Factories;

use App\Services\Security\TotpService;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class UserFactory extends Factory
{
    protected static ?string $password = null;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'phone' => '+23480'.fake()->numerify('#########'),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('Password123!'),
            'remember_token' => Str::random(10),
            'kyc_status' => 'verified',
            'kyc_tier' => 2,
            'status' => 'active',
            'settings' => [
                'timezone' => 'Africa/Lagos',
                'notifications' => ['email' => true, 'push' => true, 'sms' => false],
            ],
        ];
    }

    public function unverifiedKyc(): static
    {
        return $this->state(fn () => ['kyc_status' => 'unverified', 'kyc_tier' => 0]);
    }

    public function withTwoFactor(): static
    {
        return $this->state(fn () => [
            'two_factor_secret' => app(TotpService::class)->generateSecret(),
        ]);
    }

    public function suspended(): static
    {
        return $this->state(fn () => ['status' => 'suspended']);
    }
}

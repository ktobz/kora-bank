<?php

namespace Database\Factories;

use App\Models\Account;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class CardFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'account_id' => Account::factory(),
            'name_on_card' => 'ADA OBI',
            'brand' => 'verve',
            'last4' => fake()->numerify('####'),
            'exp_month' => 9,
            'exp_year' => (int) now()->addYears(3)->format('Y'),
            'status' => 'active',
            'spend_limit_minor' => 50_000_000,
            'controls' => [
                'online' => true,
                'atm' => true,
                'international' => false,
                'contactless' => true,
            ],
        ];
    }

    public function frozen(): static
    {
        return $this->state(fn () => ['status' => 'frozen', 'frozen_at' => now()]);
    }
}

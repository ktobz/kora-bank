<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class AccountFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'name' => 'Kora Everyday',
            'number' => fake()->unique()->numerify('##########'),
            'type' => 'current',
            'currency' => 'NGN',
            'status' => 'active',
            'is_primary' => true,
            'opened_at' => now()->subYear(),
        ];
    }

    public function savings(): static
    {
        return $this->state(fn () => ['name' => 'Kora Reserve', 'type' => 'savings', 'is_primary' => false]);
    }

    public function frozen(): static
    {
        return $this->state(fn () => ['status' => 'frozen']);
    }
}

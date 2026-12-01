<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class BeneficiaryFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'name' => fake()->name(),
            'bank_name' => 'Guaranty Trust Bank',
            'bank_code' => '058',
            'account_number' => fake()->unique()->numerify('##########'),
            'cooling_off_until' => now()->subDays(5),
        ];
    }

    public function coolingOff(): static
    {
        return $this->state(fn () => ['cooling_off_until' => now()->addHours(18)]);
    }
}

<?php

namespace App\Services\Accounts;

use App\Models\Account;
use App\Models\User;

class AccountService
{
    public function createDefaults(User $user): void
    {
        if ($user->accounts()->exists()) {
            return;
        }

        Account::create([
            'user_id' => $user->id,
            'name' => 'Kora Everyday',
            'number' => $this->number(),
            'type' => 'current',
            'status' => 'active',
            'is_primary' => true,
            'opened_at' => now(),
        ]);

        Account::create([
            'user_id' => $user->id,
            'name' => 'Kora Reserve',
            'number' => $this->number(),
            'type' => 'savings',
            'status' => 'active',
            'interest_bps' => 850,
            'opened_at' => now(),
        ]);
    }

    public function number(): string
    {
        do {
            $number = (string) random_int(10_0000_0000, 99_9999_9999);
        } while (Account::where('number', $number)->exists());

        return $number;
    }
}

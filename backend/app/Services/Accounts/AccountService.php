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

        $savings = ($user->account_type ?? 'current') === 'savings';

        Account::create([
            'user_id' => $user->id,
            'name' => $savings ? 'Kora Reserve' : 'Kora Everyday',
            'number' => $this->number(),
            'type' => $savings ? 'savings' : 'current',
            'status' => 'active',
            'interest_bps' => $savings ? 1250 : 0,
            'is_primary' => true,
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

<?php

namespace Tests\Support;

use App\Models\Account;
use App\Models\Beneficiary;
use App\Models\Card;
use App\Models\User;
use App\Services\Ledger\TransactionRecorder;
use Illuminate\Support\Str;

trait KoraTestHelpers
{
    protected function makeUser(array $attributes = []): User
    {
        return User::factory()->create($attributes);
    }

    protected function fundAccount(User $user, int $amountMinor = 100_000_000, array $attributes = []): Account
    {
        $account = Account::factory()->create(array_merge([
            'user_id' => $user->id,
            'number' => (string) random_int(10_0000_0000, 99_9999_9999),
        ], $attributes));

        app(TransactionRecorder::class)->record($account, [
            'type' => 'deposit',
            'direction' => 'credit',
            'status' => 'posted',
            'amount_minor' => $amountMinor,
            'description' => 'Test opening deposit',
            'category' => 'income',
            'reference' => 'TEST-DEP-'.strtoupper(Str::random(8)),
            'occurred_at' => now()->subDay(),
        ]);

        return $account;
    }

    protected function makeBeneficiary(User $user, bool $coolingOff = false): Beneficiary
    {
        return Beneficiary::factory()->create([
            'user_id' => $user->id,
            'account_number' => (string) random_int(10_0000_0000, 99_9999_9999),
            'cooling_off_until' => $coolingOff ? now()->addHours(18) : now()->subDays(3),
        ]);
    }

    protected function makeCard(User $user, Account $account, array $attributes = []): Card
    {
        return Card::factory()->create(array_merge([
            'user_id' => $user->id,
            'account_id' => $account->id,
        ], $attributes));
    }

    protected function revalidate(User $user, Account $account, Beneficiary $beneficiary, int $amountMinor)
    {
        return $this->actingAs($user, 'sanctum')->postJson('/api/v1/transfers/revalidate', [
            'sourceAccountId' => $account->public_id,
            'beneficiaryId' => $beneficiary->public_id,
            'amountMinor' => $amountMinor,
        ]);
    }

    protected function transferPayload(Account $account, Beneficiary $beneficiary, int $amountMinor, string $hash, string $key): array
    {
        return [
            'idempotencyKey' => $key,
            'sourceAccountId' => $account->public_id,
            'beneficiaryId' => $beneficiary->public_id,
            'amountMinor' => $amountMinor,
            'memo' => 'Test transfer',
            'scheduleType' => 'immediate',
            'revalidationHash' => $hash,
        ];
    }

    protected function pendingHold(Account $account, int $amountMinor): void
    {
        app(TransactionRecorder::class)->record($account, [
            'type' => 'card_purchase',
            'direction' => 'debit',
            'status' => 'pending',
            'amount_minor' => $amountMinor,
            'description' => 'Pending card hold',
            'category' => 'shopping',
            'reference' => 'TEST-HOLD-'.strtoupper(Str::random(8)),
            'occurred_at' => now(),
        ]);
    }
}

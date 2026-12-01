<?php

namespace Tests\Feature;

use App\Models\LedgerEntry;
use App\Models\Transaction;
use App\Models\Transfer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\Support\KoraTestHelpers;
use Tests\TestCase;

class ScheduledTransferTest extends TestCase
{
    use KoraTestHelpers, RefreshDatabase;

    public function test_due_scheduled_transfer_is_settled_by_the_queue_command(): void
    {
        $user = $this->makeUser();
        $account = $this->fundAccount($user, 50_000_000);
        $beneficiary = $this->makeBeneficiary($user);
        $scheduledFor = now()->addHour()->toIso8601String();

        $quote = $this->actingAs($user, 'sanctum')->postJson('/api/v1/transfers/revalidate', [
            'sourceAccountId' => $account->public_id,
            'beneficiaryId' => $beneficiary->public_id,
            'amountMinor' => 5_000_000,
            'scheduleType' => 'scheduled',
            'scheduledFor' => $scheduledFor,
        ])->assertOk()->json('quote');

        $this->actingAs($user, 'sanctum')->postJson('/api/v1/transfers', [
            'idempotencyKey' => (string) Str::uuid(),
            'sourceAccountId' => $account->public_id,
            'beneficiaryId' => $beneficiary->public_id,
            'amountMinor' => 5_000_000,
            'memo' => 'Scheduled settlement test',
            'scheduleType' => 'scheduled',
            'scheduledFor' => $scheduledFor,
            'revalidationHash' => $quote['revalidationHash'],
        ])->assertStatus(201);

        $transfer = Transfer::where('user_id', $user->id)->firstOrFail();
        $this->assertSame(2, Transaction::where('transfer_id', $transfer->id)->where('status', 'pending')->count());

        $transfer->forceFill(['scheduled_for' => now()->subMinute()])->save();

        $this->artisan('transfers:settle')->assertSuccessful();

        $this->assertSame(0, Transaction::where('transfer_id', $transfer->id)->where('status', 'pending')->count());
        $this->assertSame(2, Transaction::where('transfer_id', $transfer->id)->where('status', 'posted')->count());
        $this->assertSame(0, LedgerEntry::whereIn('transaction_id', Transaction::where('transfer_id', $transfer->id)->pluck('id'))->where('status', 'pending')->count());
        $this->assertDatabaseHas('transfer_events', ['transfer_id' => $transfer->id, 'state' => 'settled']);
    }

    public function test_future_scheduled_transfers_are_left_pending(): void
    {
        $user = $this->makeUser();
        $account = $this->fundAccount($user, 50_000_000);
        $beneficiary = $this->makeBeneficiary($user);
        $scheduledFor = now()->addHours(3)->toIso8601String();

        $quote = $this->actingAs($user, 'sanctum')->postJson('/api/v1/transfers/revalidate', [
            'sourceAccountId' => $account->public_id,
            'beneficiaryId' => $beneficiary->public_id,
            'amountMinor' => 2_000_000,
            'scheduleType' => 'scheduled',
            'scheduledFor' => $scheduledFor,
        ])->assertOk()->json('quote');

        $this->actingAs($user, 'sanctum')->postJson('/api/v1/transfers', [
            'idempotencyKey' => (string) Str::uuid(),
            'sourceAccountId' => $account->public_id,
            'beneficiaryId' => $beneficiary->public_id,
            'amountMinor' => 2_000_000,
            'scheduleType' => 'scheduled',
            'scheduledFor' => $scheduledFor,
            'revalidationHash' => $quote['revalidationHash'],
        ])->assertStatus(201);

        $this->artisan('transfers:settle')->assertSuccessful();

        $transfer = Transfer::where('user_id', $user->id)->firstOrFail();
        $this->assertSame(2, Transaction::where('transfer_id', $transfer->id)->where('status', 'pending')->count());
        $this->assertDatabaseMissing('transfer_events', ['transfer_id' => $transfer->id, 'state' => 'settled']);
    }
}

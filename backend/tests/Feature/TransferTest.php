<?php

namespace Tests\Feature;

use App\Models\LedgerEntry;
use App\Models\Transaction;
use App\Models\Transfer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\Support\KoraTestHelpers;
use Tests\TestCase;

class TransferTest extends TestCase
{
    use KoraTestHelpers, RefreshDatabase;

    public function test_transfer_is_rejected_when_pending_holds_reduce_available_balance(): void
    {
        $user = $this->makeUser();
        $account = $this->fundAccount($user, 10_000_000);
        $this->pendingHold($account, 9_000_000);
        $beneficiary = $this->makeBeneficiary($user);

        $response = $this->revalidate($user, $account, $beneficiary, 2_000_000);
        $response->assertOk();

        $quote = $response->json('quote');
        $this->assertSame(1_000_000, $quote['availableBalanceMinor']);
        $this->assertSame(9_000_000, $quote['pendingHoldsMinor']);
        $this->assertContains('insufficient_funds', $quote['blockers']);
        $this->assertFalse($quote['canTransfer']);

        $submit = $this->actingAs($user, 'sanctum')->postJson('/api/v1/transfers', $this->transferPayload(
            $account,
            $beneficiary,
            2_000_000,
            $quote['revalidationHash'],
            (string) Str::uuid(),
        ));

        $submit->assertStatus(422)
            ->assertJsonPath('code', 'insufficient_funds')
            ->assertJsonPath('details.available_balance_minor', 1_000_000);

        $this->assertSame(0, Transfer::where('user_id', $user->id)->count());
    }

    public function test_revalidation_mismatch_requires_explicit_acceptance(): void
    {
        $user = $this->makeUser();
        $account = $this->fundAccount($user, 50_000_000);
        $beneficiary = $this->makeBeneficiary($user);

        $first = $this->revalidate($user, $account, $beneficiary, 10_000_000)->json('quote');
        $key = (string) Str::uuid();

        app(\App\Services\Ledger\TransactionRecorder::class)->record($account, [
            'type' => 'card_purchase',
            'direction' => 'debit',
            'status' => 'posted',
            'amount_minor' => 5_000_000,
            'description' => 'Competing purchase',
            'category' => 'shopping',
            'reference' => 'TEST-COMPETE-'.strtoupper(Str::random(6)),
            'occurred_at' => now(),
        ]);

        $stale = $this->actingAs($user, 'sanctum')->postJson('/api/v1/transfers', $this->transferPayload(
            $account,
            $beneficiary,
            10_000_000,
            $first['revalidationHash'],
            $key,
        ));

        $stale->assertStatus(409)->assertJsonPath('code', 'revalidation_required');
        $this->assertNotSame($first['revalidationHash'], $stale->json('details.quote.revalidationHash'));
        $this->assertSame(0, Transfer::where('user_id', $user->id)->count());

        $fresh = $this->revalidate($user, $account, $beneficiary, 10_000_000)->json('quote');
        $this->assertLessThan($first['availableBalanceMinor'], $fresh['availableBalanceMinor']);
        $this->assertSame(45_000_000, $fresh['availableBalanceMinor']);

        $accepted = $this->actingAs($user, 'sanctum')->postJson('/api/v1/transfers', $this->transferPayload(
            $account,
            $beneficiary,
            10_000_000,
            $fresh['revalidationHash'],
            $key,
        ));

        $accepted->assertStatus(201)->assertJsonPath('transfer.status', Transfer::CONFIRMED);
        $this->assertSame(1, Transfer::where('user_id', $user->id)->count());
    }

    public function test_duplicate_submit_with_same_idempotency_key_produces_single_debit(): void
    {
        $user = $this->makeUser();
        $account = $this->fundAccount($user, 50_000_000);
        $beneficiary = $this->makeBeneficiary($user);

        $quote = $this->revalidate($user, $account, $beneficiary, 5_000_000)->json('quote');
        $key = (string) Str::uuid();
        $payload = $this->transferPayload($account, $beneficiary, 5_000_000, $quote['revalidationHash'], $key);

        $first = $this->actingAs($user, 'sanctum')->postJson('/api/v1/transfers', $payload);
        $first->assertStatus(201);

        $second = $this->actingAs($user, 'sanctum')->postJson('/api/v1/transfers', $payload);
        $second->assertStatus(200)->assertJsonPath('replayed', true);

        $this->assertSame($first->json('transfer.id'), $second->json('transfer.id'));
        $this->assertSame(1, Transfer::where('user_id', $user->id)->count());
        $this->assertSame(1, Transaction::where('user_id', $user->id)->where('type', 'transfer')->count());

        $debits = LedgerEntry::where('account_id', $account->id)
            ->where('direction', 'debit')
            ->where('status', 'posted')
            ->sum('amount_minor');

        $this->assertSame(5_000_000 + $quote['feeMinor'], (int) $debits);
    }

    public function test_beneficiary_cooling_off_blocks_immediate_transfer(): void
    {
        $user = $this->makeUser();
        $account = $this->fundAccount($user, 50_000_000);
        $beneficiary = $this->makeBeneficiary($user, coolingOff: true);

        $quote = $this->revalidate($user, $account, $beneficiary, 3_000_000)->json('quote');
        $this->assertTrue($quote['coolingOffActive']);
        $this->assertContains('beneficiary_cooling_off', $quote['blockers']);

        $response = $this->actingAs($user, 'sanctum')->postJson('/api/v1/transfers', $this->transferPayload(
            $account,
            $beneficiary,
            3_000_000,
            $quote['revalidationHash'],
            (string) Str::uuid(),
        ));

        $response->assertStatus(422)->assertJsonPath('code', 'beneficiary_cooling_off');
        $this->assertSame(0, Transfer::where('user_id', $user->id)->count());
    }

    public function test_daily_limit_is_enforced(): void
    {
        config()->set('kora.transfer.daily_limit_minor', 2_000_000);

        $user = $this->makeUser();
        $account = $this->fundAccount($user, 50_000_000);
        $beneficiary = $this->makeBeneficiary($user);

        $quote = $this->revalidate($user, $account, $beneficiary, 2_000_000)->json('quote');

        $response = $this->actingAs($user, 'sanctum')->postJson('/api/v1/transfers', $this->transferPayload(
            $account,
            $beneficiary,
            2_000_000,
            $quote['revalidationHash'],
            (string) Str::uuid(),
        ));

        $response->assertStatus(422)->assertJsonPath('code', 'limit_exceeded');
    }
}

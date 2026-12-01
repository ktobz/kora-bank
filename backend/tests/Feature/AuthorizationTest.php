<?php

namespace Tests\Feature;

use App\Models\Statement;
use App\Models\Transfer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\Support\KoraTestHelpers;
use Tests\TestCase;

class AuthorizationTest extends TestCase
{
    use KoraTestHelpers, RefreshDatabase;

    public function test_unauthenticated_requests_are_rejected(): void
    {
        $this->getJson('/api/v1/accounts')->assertStatus(401)->assertJsonPath('code', 'unauthenticated');
    }

    public function test_user_cannot_access_another_users_accounts_or_transactions(): void
    {
        $owner = $this->makeUser();
        $intruder = $this->makeUser();
        $account = $this->fundAccount($owner, 10_000_000);

        $this->actingAs($intruder, 'sanctum')
            ->getJson('/api/v1/accounts/'.$account->public_id)
            ->assertStatus(404)
            ->assertJsonPath('code', 'not_found');

        $this->actingAs($intruder, 'sanctum')
            ->getJson('/api/v1/accounts/'.$account->public_id.'/transactions')
            ->assertStatus(404);

        $intruderBeneficiary = $this->makeBeneficiary($intruder);

        $this->actingAs($intruder, 'sanctum')
            ->postJson('/api/v1/transfers/revalidate', [
                'sourceAccountId' => $account->public_id,
                'beneficiaryId' => $intruderBeneficiary->public_id,
                'amountMinor' => 100_000,
            ])
            ->assertStatus(404);
    }

    public function test_user_cannot_read_or_freeze_another_users_card(): void
    {
        $owner = $this->makeUser();
        $intruder = $this->makeUser();
        $account = $this->fundAccount($owner, 10_000_000);
        $card = $this->makeCard($owner, $account);

        $this->actingAs($intruder, 'sanctum')
            ->getJson('/api/v1/cards/'.$card->public_id)
            ->assertStatus(404);

        $this->actingAs($intruder, 'sanctum')
            ->postJson('/api/v1/cards/'.$card->public_id.'/freeze')
            ->assertStatus(404);

        $card->refresh();
        $this->assertSame('active', $card->status);
    }

    public function test_user_cannot_access_another_users_statement_or_download_url(): void
    {
        $owner = $this->makeUser();
        $intruder = $this->makeUser();
        $account = $this->fundAccount($owner, 10_000_000);

        $statement = Statement::create([
            'user_id' => $owner->id,
            'account_id' => $account->id,
            'period' => now()->subMonth()->format('Y-m'),
            'status' => 'ready',
            'sha256' => str_repeat('a', 64),
        ]);

        $this->actingAs($intruder, 'sanctum')
            ->getJson('/api/v1/statements/'.$statement->public_id)
            ->assertStatus(404);

        $this->actingAs($intruder, 'sanctum')
            ->postJson('/api/v1/statements/'.$statement->public_id.'/download-url')
            ->assertStatus(404);

        $this->actingAs($intruder, 'sanctum')
            ->getJson('/api/v1/statements/'.$statement->public_id.'/export?format=csv')
            ->assertStatus(404);
    }

    public function test_user_cannot_read_another_users_transfer(): void
    {
        $owner = $this->makeUser();
        $intruder = $this->makeUser();
        $account = $this->fundAccount($owner, 10_000_000);
        $beneficiary = $this->makeBeneficiary($owner);

        $transfer = Transfer::create([
            'user_id' => $owner->id,
            'source_account_id' => $account->id,
            'beneficiary_id' => $beneficiary->id,
            'beneficiary_name' => $beneficiary->name,
            'beneficiary_bank_name' => $beneficiary->bank_name,
            'beneficiary_bank_code' => $beneficiary->bank_code,
            'beneficiary_account_number' => $beneficiary->account_number,
            'amount_minor' => 1_000_000,
            'fee_minor' => 2_500,
            'status' => Transfer::CONFIRMED,
            'idempotency_key' => (string) Str::uuid(),
            'reference' => 'TRF-TEST-'.strtoupper(Str::random(6)),
        ]);

        $this->actingAs($intruder, 'sanctum')
            ->getJson('/api/v1/transfers/'.$transfer->public_id)
            ->assertStatus(404);

        $this->actingAs($owner, 'sanctum')
            ->getJson('/api/v1/transfers/'.$transfer->public_id)
            ->assertOk();
    }
}

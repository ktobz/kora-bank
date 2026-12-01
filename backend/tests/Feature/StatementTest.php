<?php

namespace Tests\Feature;

use App\Models\Statement;
use App\Services\Ledger\TransactionRecorder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\Support\KoraTestHelpers;
use Tests\TestCase;

class StatementTest extends TestCase
{
    use KoraTestHelpers, RefreshDatabase;

    public function test_monthly_statement_is_deterministic_hashed_and_downloadable_via_signed_url(): void
    {
        Storage::fake('private');

        $user = $this->makeUser();
        $account = $this->fundAccount($user, 10_000_000);

        $period = now()->subMonthNoOverflow();
        $start = $period->copy()->startOfMonth();

        $recorder = app(TransactionRecorder::class);
        $recorder->record($account, [
            'type' => 'deposit',
            'direction' => 'credit',
            'status' => 'posted',
            'amount_minor' => 20_000_000,
            'description' => 'Statement month credit',
            'category' => 'income',
            'reference' => 'STMT-'.strtoupper(Str::random(8)),
            'occurred_at' => $start->copy()->addDays(3),
        ]);
        $recorder->record($account, [
            'type' => 'card_purchase',
            'direction' => 'debit',
            'status' => 'posted',
            'amount_minor' => 2_500_000,
            'description' => 'Statement month debit',
            'category' => 'shopping',
            'reference' => 'STMT-'.strtoupper(Str::random(8)),
            'occurred_at' => $start->copy()->addDays(9),
        ]);

        $response = $this->actingAs($user, 'sanctum')->postJson('/api/v1/statements', [
            'accountId' => $account->public_id,
            'period' => $start->format('Y-m'),
        ]);

        $response->assertStatus(202);
        $statement = Statement::where('account_id', $account->id)->firstOrFail();

        $this->assertSame('ready', $statement->status);
        $this->assertSame(64, strlen((string) $statement->sha256));
        $this->assertSame($statement->opening_balance_minor + $statement->credits_minor - $statement->debits_minor, $statement->closing_balance_minor);
        $this->assertGreaterThanOrEqual(2, $statement->transaction_count);

        $urlResponse = $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/statements/'.$statement->public_id.'/download-url')
            ->assertOk();

        $signedUrl = $urlResponse->json('url');
        $this->assertStringContainsString('signature=', $signedUrl);

        $download = $this->get($signedUrl);
        $download->assertOk();
        $this->assertSame('application/pdf', $download->headers->get('Content-Type'));
        $this->assertStringStartsWith('%PDF-1.4', $download->getContent());
        $this->assertSame($statement->sha256, $download->headers->get('X-Content-SHA256'));

        $tampered = $this->get($signedUrl.'0');
        $tampered->assertStatus(403);
    }

    public function test_csv_and_ofx_exports_are_available(): void
    {
        Storage::fake('private');

        $user = $this->makeUser();
        $account = $this->fundAccount($user, 10_000_000);

        $start = now()->subMonthNoOverflow()->startOfMonth();

        app(TransactionRecorder::class)->record($account, [
            'type' => 'deposit',
            'direction' => 'credit',
            'status' => 'posted',
            'amount_minor' => 5_000_000,
            'description' => 'Export credit',
            'category' => 'income',
            'reference' => 'EXP-'.strtoupper(Str::random(8)),
            'occurred_at' => $start->copy()->addDays(2),
        ]);

        $this->actingAs($user, 'sanctum')->postJson('/api/v1/statements', [
            'accountId' => $account->public_id,
            'period' => $start->format('Y-m'),
        ])->assertStatus(202);

        $statement = Statement::where('account_id', $account->id)->firstOrFail();

        $csv = $this->actingAs($user, 'sanctum')
            ->get('/api/v1/statements/'.$statement->public_id.'/export?format=csv');
        $csv->assertOk();
        $this->assertStringContainsString('Date (UTC)', $csv->streamedContent());

        $ofx = $this->actingAs($user, 'sanctum')
            ->get('/api/v1/statements/'.$statement->public_id.'/export?format=ofx');
        $ofx->assertOk();
        $this->assertStringContainsString('<OFX>', $ofx->streamedContent());
    }
}

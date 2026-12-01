<?php

namespace Tests\Feature;

use App\Services\Ledger\TransactionRecorder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\Support\KoraTestHelpers;
use Tests\TestCase;

class InsightsTest extends TestCase
{
    use KoraTestHelpers, RefreshDatabase;

    public function test_insights_are_derived_from_posted_ledger_entries_with_camel_case_keys(): void
    {
        $user = $this->makeUser();
        $account = $this->fundAccount($user, 10_000_000);
        $recorder = app(TransactionRecorder::class);

        $recorder->record($account, [
            'type' => 'salary',
            'direction' => 'credit',
            'status' => 'posted',
            'amount_minor' => 5_000_000,
            'description' => 'Salary',
            'category' => 'income',
            'reference' => 'INS-'.strtoupper(Str::random(8)),
            'occurred_at' => now()->subDays(2),
        ]);

        $recorder->record($account, [
            'type' => 'card_purchase',
            'direction' => 'debit',
            'status' => 'posted',
            'amount_minor' => 1_000_000,
            'description' => 'Groceries',
            'counterparty_name' => 'Shoprite',
            'category' => 'groceries',
            'reference' => 'INS-'.strtoupper(Str::random(8)),
            'occurred_at' => now()->subDay(),
        ]);

        $recorder->record($account, [
            'type' => 'card_purchase',
            'direction' => 'debit',
            'status' => 'posted',
            'amount_minor' => 500_000,
            'description' => 'Uber',
            'counterparty_name' => 'Uber',
            'category' => 'transport',
            'reference' => 'INS-'.strtoupper(Str::random(8)),
            'occurred_at' => now()->subHours(4),
        ]);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/v1/insights?range=30')
            ->assertOk()
            ->assertJsonPath('insights.totalSpendMinor', 1_500_000)
            ->assertJsonPath('insights.totalIncomeMinor', 15_000_000)
            ->assertJsonPath('insights.byCategory.0.amountMinor', 1_000_000)
            ->assertJsonPath('insights.topCounterparties.0.amountMinor', 1_000_000)
            ->assertJsonStructure([
                'insights' => [
                    'rangeDays',
                    'totalSpendMinor',
                    'totalIncomeMinor',
                    'netMinor',
                    'averageDailySpendMinor',
                    'byCategory' => [['category', 'amountMinor', 'count']],
                    'topCounterparties' => [['name', 'amountMinor', 'count']],
                    'monthly' => [['month', 'incomeMinor', 'spendMinor']],
                ],
            ]);
    }
}

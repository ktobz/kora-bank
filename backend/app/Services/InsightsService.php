<?php

namespace App\Services;

use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class InsightsService
{
    public function forUser(User $user, int $days = 30): array
    {
        $days = in_array($days, [7, 30, 90, 365], true) ? $days : 30;
        $start = now()->subDays($days)->startOfDay();

        $transactions = Transaction::where('user_id', $user->id)
            ->where('status', Transaction::POSTED)
            ->where('occurred_at', '>=', $start)
            ->get();

        $spend = (int) $transactions->where('direction', 'debit')->sum('amount_minor');
        $income = (int) $transactions->where('direction', 'credit')->sum('amount_minor');

        $byCategory = $transactions->where('direction', 'debit')
            ->groupBy(fn ($t) => $t->category ?: 'uncategorised')
            ->map(fn ($group, $category) => [
                'category' => $category,
                'amountMinor' => (int) $group->sum('amount_minor'),
                'count' => $group->count(),
            ])
            ->sortByDesc('amountMinor')
            ->values()
            ->all();

        $topCounterparties = $transactions->where('direction', 'debit')
            ->filter(fn ($t) => $t->counterparty_name)
            ->groupBy('counterparty_name')
            ->map(fn ($group, $name) => [
                'name' => $name,
                'amountMinor' => (int) $group->sum('amount_minor'),
                'count' => $group->count(),
            ])
            ->sortByDesc('amountMinor')
            ->take(5)
            ->values()
            ->all();

        $monthExpression = DB::connection()->getDriverName() === 'pgsql'
            ? "to_char(occurred_at, 'YYYY-MM')"
            : "strftime('%Y-%m', occurred_at)";

        $monthly = Transaction::where('user_id', $user->id)
            ->where('status', Transaction::POSTED)
            ->where('occurred_at', '>=', now()->subMonths(5)->startOfMonth())
            ->selectRaw("{$monthExpression} as month")
            ->selectRaw("SUM(CASE WHEN direction = 'credit' THEN amount_minor ELSE 0 END) as income_minor")
            ->selectRaw("SUM(CASE WHEN direction = 'debit' THEN amount_minor ELSE 0 END) as spend_minor")
            ->groupBy('month')
            ->orderBy('month')
            ->get()
            ->map(fn ($row) => [
                'month' => $row->month,
                'incomeMinor' => (int) $row->income_minor,
                'spendMinor' => (int) $row->spend_minor,
            ])
            ->all();

        return [
            'rangeDays' => $days,
            'from' => $start->toIso8601String(),
            'to' => now()->toIso8601String(),
            'totalSpendMinor' => $spend,
            'totalIncomeMinor' => $income,
            'netMinor' => $income - $spend,
            'averageDailySpendMinor' => (int) round($spend / max(1, $days)),
            'byCategory' => $byCategory,
            'topCounterparties' => $topCounterparties,
            'monthly' => $monthly,
        ];
    }
}

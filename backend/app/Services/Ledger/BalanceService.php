<?php

namespace App\Services\Ledger;

use App\Models\Account;
use Illuminate\Support\Facades\DB;

class BalanceService
{
    /**
     * Balances are derived exclusively from the append-only ledger.
     *
     * available = posted credits - posted debits - pending debit holds
     */
    public function snapshot(Account $account): array
    {
        $rows = DB::table('ledger_entries')
            ->selectRaw('direction, status, SUM(amount_minor) as total')
            ->where('account_id', $account->id)
            ->whereIn('status', ['posted', 'pending'])
            ->groupBy('direction', 'status')
            ->get();

        $sums = [
            'posted.credit' => 0,
            'posted.debit' => 0,
            'pending.credit' => 0,
            'pending.debit' => 0,
        ];

        foreach ($rows as $row) {
            $sums[$row->status.'.'.$row->direction] = (int) $row->total;
        }

        $ledgerMinor = $sums['posted.credit'] - $sums['posted.debit'];
        $pendingHoldsMinor = $sums['pending.debit'];

        return [
            'available_balance_minor' => $ledgerMinor - $pendingHoldsMinor,
            'ledger_balance_minor' => $ledgerMinor,
            'pending_holds_minor' => $pendingHoldsMinor,
            'pending_incoming_minor' => $sums['pending.credit'],
            'currency' => $account->currency,
        ];
    }

    public function ledgerBalanceBefore(Account $account, \DateTimeInterface $before): int
    {
        $credits = DB::table('ledger_entries')
            ->where('account_id', $account->id)
            ->where('status', 'posted')
            ->where('direction', 'credit')
            ->where('posted_at', '<', $before)
            ->sum('amount_minor');

        $debits = DB::table('ledger_entries')
            ->where('account_id', $account->id)
            ->where('status', 'posted')
            ->where('direction', 'debit')
            ->where('posted_at', '<', $before)
            ->sum('amount_minor');

        return (int) $credits - (int) $debits;
    }
}

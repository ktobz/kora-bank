<?php

namespace App\Services\Ledger;

use App\Models\Account;
use App\Models\LedgerEntry;
use App\Models\Transaction;
use Illuminate\Support\Str;

class TransactionRecorder
{
    public function record(Account $account, array $attributes): Transaction
    {
        $status = $attributes['status'] ?? Transaction::POSTED;
        $postedAt = $status === Transaction::POSTED ? ($attributes['settled_at'] ?? now()) : null;

        $transaction = Transaction::create([
            'public_id' => (string) Str::uuid(),
            'user_id' => $account->user_id,
            'account_id' => $account->id,
            'transfer_id' => $attributes['transfer_id'] ?? null,
            'type' => $attributes['type'],
            'direction' => $attributes['direction'],
            'status' => $status,
            'amount_minor' => $attributes['amount_minor'],
            'fee_minor' => $attributes['fee_minor'] ?? 0,
            'currency' => $account->currency,
            'description' => $attributes['description'],
            'counterparty_name' => $attributes['counterparty_name'] ?? null,
            'counterparty_account_number' => $attributes['counterparty_account_number'] ?? null,
            'category' => $attributes['category'] ?? null,
            'channel' => $attributes['channel'] ?? 'internal',
            'reference' => $attributes['reference'] ?? 'KRO'.strtoupper(Str::random(12)),
            'balance_after_minor' => $attributes['balance_after_minor'] ?? null,
            'occurred_at' => $attributes['occurred_at'] ?? now(),
            'settled_at' => $status === Transaction::POSTED ? $postedAt : null,
            'metadata' => $attributes['metadata'] ?? null,
        ]);

        LedgerEntry::create([
            'account_id' => $account->id,
            'transaction_id' => $transaction->id,
            'direction' => $attributes['direction'],
            'amount_minor' => $attributes['amount_minor'],
            'status' => $status,
            'posted_at' => $postedAt,
            'created_at' => now(),
        ]);

        return $transaction;
    }

    public function post(Transaction $transaction): void
    {
        $transaction->forceFill([
            'status' => Transaction::POSTED,
            'settled_at' => now(),
        ])->save();

        $transaction->ledgerEntries()->update([
            'status' => Transaction::POSTED,
            'posted_at' => now(),
        ]);
    }

    public function fail(Transaction $transaction): void
    {
        $transaction->forceFill(['status' => Transaction::FAILED])->save();
        $transaction->ledgerEntries()->update(['status' => Transaction::FAILED]);
    }

    public function reverse(Transaction $transaction): void
    {
        $transaction->forceFill(['status' => Transaction::REVERSED])->save();
        $transaction->ledgerEntries()->update(['status' => Transaction::REVERSED]);

        $entry = $transaction->ledgerEntries()->first();
        if ($entry === null) {
            return;
        }

        $reversal = Transaction::create([
            'user_id' => $transaction->user_id,
            'account_id' => $transaction->account_id,
            'transfer_id' => $transaction->transfer_id,
            'type' => 'reversal',
            'direction' => $transaction->direction === 'credit' ? 'debit' : 'credit',
            'status' => Transaction::POSTED,
            'amount_minor' => $transaction->amount_minor,
            'currency' => $transaction->currency,
            'description' => 'Reversal — '.$transaction->description,
            'channel' => 'internal',
            'reference' => 'REV'.strtoupper(Str::random(12)),
            'occurred_at' => now(),
            'settled_at' => now(),
            'metadata' => ['reversal_of' => $transaction->public_id],
        ]);

        LedgerEntry::create([
            'account_id' => $transaction->account_id,
            'transaction_id' => $reversal->id,
            'direction' => $reversal->direction,
            'amount_minor' => $transaction->amount_minor,
            'status' => Transaction::POSTED,
            'posted_at' => now(),
            'created_at' => now(),
        ]);
    }
}

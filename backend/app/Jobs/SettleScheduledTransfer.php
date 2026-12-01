<?php

namespace App\Jobs;

use App\Models\Transaction;
use App\Models\Transfer;
use App\Services\Ledger\BalanceService;
use App\Services\Notifications\NotificationService;
use App\Services\Security\AuditLogger;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class SettleScheduledTransfer implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    public array $backoff = [30, 60, 120, 300];

    public function __construct(public int $transferId)
    {
        $this->onQueue('transfers');
    }

    public function handle(
        BalanceService $balances,
        NotificationService $notifications,
        AuditLogger $audit,
    ): void {
        $transfer = Transfer::with('sourceAccount')->find($this->transferId);

        if (! $transfer || $transfer->status !== Transfer::CONFIRMED || $transfer->schedule_type !== 'scheduled') {
            return;
        }

        if ($transfer->scheduled_for && $transfer->scheduled_for->isFuture()) {
            $this->release(min(300, max(5, now()->diffInSeconds($transfer->scheduled_for))));

            return;
        }

        $settled = DB::transaction(function () use ($transfer, $balances, $audit) {
            $locked = Transfer::whereKey($transfer->id)->lockForUpdate()->firstOrFail();

            $pending = Transaction::where('transfer_id', $locked->id)
                ->where('status', Transaction::PENDING)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($pending->isEmpty()) {
                return false;
            }

            $ledger = $balances->snapshot($locked->sourceAccount)['ledger_balance_minor'];

            foreach ($pending as $transaction) {
                $ledger -= $transaction->amount_minor;

                $transaction->forceFill([
                    'status' => Transaction::POSTED,
                    'settled_at' => now(),
                    'balance_after_minor' => $ledger,
                ])->save();

                $transaction->ledgerEntries()->update([
                    'status' => Transaction::POSTED,
                    'posted_at' => now(),
                ]);
            }

            $locked->events()->create([
                'state' => 'settled',
                'meta' => ['settled_at' => now()->toIso8601String()],
                'created_at' => now(),
            ]);

            $audit->log($locked->user, 'transfer.settled', $locked, [
                'reference' => $locked->reference,
                'transactions' => $pending->count(),
            ]);

            return true;
        });

        if (! $settled) {
            return;
        }

        $notifications->notify(
            $transfer->user,
            'Scheduled transfer settled',
            "{$transfer->beneficiary_name} received ₦".number_format($transfer->amount_minor / 100, 2).'. Ref '.$transfer->reference.'.',
            'transaction',
            ['transfer_id' => $transfer->public_id],
        );
    }

    public function failed(\Throwable $e): void
    {
        Log::error('transfer.settlement.dead_letter', [
            'transfer_id' => $this->transferId,
            'error' => $e->getMessage(),
        ]);
    }
}

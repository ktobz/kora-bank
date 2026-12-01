<?php

namespace App\Console\Commands;

use App\Jobs\SettleScheduledTransfer;
use App\Models\Transfer;
use Illuminate\Console\Command;

class SettleScheduledTransfers extends Command
{
    protected $signature = 'transfers:settle';

    protected $description = 'Settle scheduled transfers whose execution time has arrived';

    public function handle(): int
    {
        $due = Transfer::where('schedule_type', 'scheduled')
            ->where('status', Transfer::CONFIRMED)
            ->whereNotNull('scheduled_for')
            ->where('scheduled_for', '<=', now())
            ->pluck('id');

        $due->each(fn (int $id) => SettleScheduledTransfer::dispatchSync($id));

        $this->info("Settled {$due->count()} scheduled transfer(s).");

        return self::SUCCESS;
    }
}

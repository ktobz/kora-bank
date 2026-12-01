<?php

namespace App\Jobs;

use App\Models\Statement;
use App\Services\Statements\StatementService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class GenerateStatementPdf implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public array $backoff = [15, 60, 180];

    public function __construct(public int $statementId)
    {
        $this->onQueue('statements');
    }

    public function handle(StatementService $statements): void
    {
        $statement = Statement::find($this->statementId);

        if (! $statement || $statement->status === 'ready') {
            return;
        }

        $statements->generateFile($statement);
    }

    public function failed(\Throwable $e): void
    {
        Statement::whereKey($this->statementId)->update([
            'status' => 'failed',
            'failure_reason' => substr($e->getMessage(), 0, 250),
        ]);

        Log::error('statement.dead_letter', [
            'statement_id' => $this->statementId,
            'error' => $e->getMessage(),
        ]);
    }
}

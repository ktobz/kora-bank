<?php

namespace App\Jobs;

use App\Models\KycDocument;
use App\Services\Kyc\KycService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class ScanKycDocument implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public array $backoff = [10, 60, 180];

    public function __construct(public int $documentId)
    {
        $this->onQueue('statements');
    }

    public function handle(KycService $kyc): void
    {
        $document = KycDocument::find($this->documentId);

        if (! $document) {
            return;
        }

        $kyc->scan($document);
    }

    public function failed(\Throwable $e): void
    {
        KycDocument::whereKey($this->documentId)->update([
            'status' => 'rejected',
            'scan_status' => 'error',
            'rejection_reason' => 'Document scan failed. Please upload again.',
        ]);

        Log::error('kyc.scan.dead_letter', [
            'document_id' => $this->documentId,
            'error' => $e->getMessage(),
        ]);
    }
}

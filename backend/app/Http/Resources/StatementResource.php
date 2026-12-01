<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class StatementResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'accountId' => $this->account?->public_id,
            'accountName' => $this->account?->name,
            'accountNumber' => $this->account?->number,
            'period' => $this->period,
            'status' => $this->status,
            'sha256' => $this->sha256,
            'sizeBytes' => (int) $this->size_bytes,
            'transactionCount' => (int) $this->transaction_count,
            'openingBalanceMinor' => (int) $this->opening_balance_minor,
            'closingBalanceMinor' => (int) $this->closing_balance_minor,
            'creditsMinor' => (int) $this->credits_minor,
            'debitsMinor' => (int) $this->debits_minor,
            'generatedAt' => $this->generated_at?->toIso8601String(),
            'failureReason' => $this->failure_reason,
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}

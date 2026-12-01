<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TransactionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'accountId' => $this->account?->public_id,
            'transferId' => $this->transfer?->public_id,
            'type' => $this->type,
            'direction' => $this->direction,
            'status' => $this->status,
            'amountMinor' => (int) $this->amount_minor,
            'feeMinor' => (int) $this->fee_minor,
            'currency' => $this->currency,
            'description' => $this->description,
            'counterpartyName' => $this->counterparty_name,
            'counterpartyAccountNumber' => $this->counterparty_account_number,
            'category' => $this->category,
            'channel' => $this->channel,
            'reference' => $this->reference,
            'balanceAfterMinor' => $this->balance_after_minor,
            'occurredAt' => $this->occurred_at?->toIso8601String(),
            'settledAt' => $this->settled_at?->toIso8601String(),
            'metadata' => $this->metadata,
        ];
    }
}

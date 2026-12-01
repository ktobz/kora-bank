<?php

namespace App\Http\Resources;

use App\Services\Ledger\BalanceService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AccountResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $balance = app(BalanceService::class)->snapshot($this->resource);

        return [
            'id' => $this->public_id,
            'name' => $this->name,
            'number' => $this->number,
            'type' => $this->type,
            'currency' => $this->currency,
            'status' => $this->status,
            'isPrimary' => (bool) $this->is_primary,
            'interestBps' => (int) $this->interest_bps,
            'openedAt' => $this->opened_at?->toIso8601String(),
            'availableBalanceMinor' => $balance['available_balance_minor'],
            'ledgerBalanceMinor' => $balance['ledger_balance_minor'],
            'pendingHoldsMinor' => $balance['pending_holds_minor'],
            'pendingIncomingMinor' => $balance['pending_incoming_minor'],
        ];
    }
}

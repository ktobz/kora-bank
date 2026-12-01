<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TransferResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'reference' => $this->reference,
            'status' => $this->status,
            'sourceAccountId' => $this->sourceAccount?->public_id,
            'beneficiary' => [
                'id' => $this->beneficiary?->public_id,
                'name' => $this->beneficiary_name,
                'bankName' => $this->beneficiary_bank_name,
                'bankCode' => $this->beneficiary_bank_code,
                'accountNumber' => $this->beneficiary_account_number,
            ],
            'amountMinor' => (int) $this->amount_minor,
            'feeMinor' => (int) $this->fee_minor,
            'totalDebitMinor' => (int) $this->amount_minor + (int) $this->fee_minor,
            'currency' => $this->currency,
            'memo' => $this->memo,
            'scheduleType' => $this->schedule_type,
            'scheduledFor' => $this->scheduled_for?->toIso8601String(),
            'availableBalanceMinor' => $this->available_balance_minor,
            'resultingBalanceMinor' => $this->resulting_balance_minor,
            'estimatedArrivalAt' => $this->estimated_arrival_at?->toIso8601String(),
            'failureCode' => $this->failure_code,
            'failureReason' => $this->failure_reason,
            'revalidationHash' => $this->revalidation_hash,
            'acceptedValues' => $this->accepted_values,
            'events' => $this->whenLoaded('events', fn () => $this->events->map(fn ($event) => [
                'state' => $event->state,
                'meta' => $event->meta,
                'createdAt' => $event->created_at?->toIso8601String(),
            ])->values()),
            'submittedAt' => $this->submitted_at?->toIso8601String(),
            'confirmedAt' => $this->confirmed_at?->toIso8601String(),
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}

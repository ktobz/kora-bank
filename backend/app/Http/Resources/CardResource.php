<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CardResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'accountId' => $this->account?->public_id,
            'accountName' => $this->account?->name,
            'nameOnCard' => $this->name_on_card,
            'brand' => $this->brand,
            'cardType' => $this->card_type ?? 'physical',
            'last4' => $this->last4,
            'expMonth' => (int) $this->exp_month,
            'expYear' => (int) $this->exp_year,
            'status' => $this->status,
            'spendLimitMinor' => (int) $this->spend_limit_minor,
            'controls' => $this->controls ?? [
                'online' => true,
                'atm' => true,
                'international' => false,
                'contactless' => true,
            ],
            'travelNotice' => $this->travel_notice,
            'frozenAt' => $this->frozen_at?->toIso8601String(),
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}

<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BeneficiaryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'name' => $this->name,
            'bankName' => $this->bank_name,
            'bankCode' => $this->bank_code,
            'accountNumber' => $this->account_number,
            'nickname' => $this->nickname,
            'status' => $this->status,
            'coolingOffUntil' => $this->cooling_off_until?->toIso8601String(),
            'coolingOffActive' => $this->isCoolingOff(),
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}

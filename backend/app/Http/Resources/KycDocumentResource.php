<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class KycDocumentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'type' => $this->type,
            'status' => $this->status,
            'scanStatus' => $this->scan_status,
            'originalName' => $this->original_name,
            'mime' => $this->mime,
            'sizeBytes' => (int) $this->size_bytes,
            'sha256' => $this->sha256,
            'rejectionReason' => $this->rejection_reason,
            'uploadedAt' => $this->uploaded_at?->toIso8601String(),
            'verifiedAt' => $this->verified_at?->toIso8601String(),
        ];
    }
}

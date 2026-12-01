<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AuditLogResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'action' => $this->action,
            'actor' => $this->actor,
            'subjectType' => $this->subject_type,
            'subjectId' => $this->subject_id,
            'ip' => $this->ip,
            'meta' => $this->meta,
            'hash' => $this->hash,
            'prevHash' => $this->prev_hash,
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}

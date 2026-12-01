<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'title' => $this->title,
            'body' => $this->body,
            'category' => $this->category,
            'readAt' => $this->read_at?->toIso8601String(),
            'meta' => $this->meta,
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}

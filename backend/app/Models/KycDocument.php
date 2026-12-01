<?php

namespace App\Models;

use App\Concerns\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KycDocument extends Model
{
    use HasPublicId;

    protected $fillable = [
        'public_id', 'user_id', 'type', 'status', 'disk', 'file_path',
        'original_name', 'mime', 'size_bytes', 'sha256', 'scan_status',
        'rejection_reason', 'uploaded_at', 'verified_at',
    ];

    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
            'uploaded_at' => 'datetime',
            'verified_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}

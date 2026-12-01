<?php

namespace App\Models;

use App\Concerns\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuditLog extends Model
{
    use HasPublicId;

    public $timestamps = false;

    protected $fillable = [
        'public_id', 'user_id', 'actor', 'action', 'subject_type', 'subject_id',
        'ip', 'user_agent', 'meta', 'prev_hash', 'hash', 'created_at',
    ];

    protected function casts(): array
    {
        return ['meta' => 'array', 'created_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}

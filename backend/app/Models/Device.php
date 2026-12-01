<?php

namespace App\Models;

use App\Concerns\HasPublicId;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Device extends Model
{
    use HasFactory;
    use HasPublicId;

    protected $fillable = [
        'public_id', 'user_id', 'device_id', 'name', 'platform',
        'trusted', 'last_seen_at',
    ];

    protected function casts(): array
    {
        return ['trusted' => 'boolean', 'last_seen_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}

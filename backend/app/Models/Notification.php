<?php

namespace App\Models;

use App\Concerns\HasPublicId;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Notification extends Model
{
    use HasFactory;
    use HasPublicId;

    protected $fillable = [
        'public_id', 'user_id', 'title', 'body', 'category', 'read_at', 'meta',
    ];

    protected function casts(): array
    {
        return ['read_at' => 'datetime', 'meta' => 'array'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}

<?php

namespace App\Models;

use App\Concerns\HasPublicId;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Beneficiary extends Model
{
    use HasFactory;
    use HasPublicId;

    protected $fillable = [
        'public_id', 'user_id', 'name', 'bank_name', 'bank_code',
        'account_number', 'nickname', 'status', 'cooling_off_until',
    ];

    protected function casts(): array
    {
        return ['cooling_off_until' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function transfers(): HasMany
    {
        return $this->hasMany(Transfer::class);
    }

    public function isCoolingOff(): bool
    {
        return $this->cooling_off_until !== null && $this->cooling_off_until->isFuture();
    }
}

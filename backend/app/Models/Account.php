<?php

namespace App\Models;

use App\Concerns\HasPublicId;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Account extends Model
{
    use HasFactory;
    use HasPublicId;

    protected $fillable = [
        'public_id', 'user_id', 'name', 'number', 'type', 'currency',
        'status', 'interest_bps', 'is_primary', 'opened_at',
    ];

    protected $attributes = [
        'currency' => 'NGN',
        'status' => 'active',
        'type' => 'current',
        'interest_bps' => 0,
        'is_primary' => false,
    ];

    protected function casts(): array
    {
        return [
            'is_primary' => 'boolean',
            'opened_at' => 'datetime',
            'interest_bps' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }

    public function ledgerEntries(): HasMany
    {
        return $this->hasMany(LedgerEntry::class);
    }

    public function cards(): HasMany
    {
        return $this->hasMany(Card::class);
    }

    public function statements(): HasMany
    {
        return $this->hasMany(Statement::class);
    }
}

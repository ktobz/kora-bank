<?php

namespace App\Models;

use App\Concerns\HasPublicId;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Card extends Model
{
    use HasFactory;
    use HasPublicId;

    public const ACTIVE = 'active';
    public const FROZEN = 'frozen';
    public const CANCELLED = 'cancelled';

    protected $fillable = [
        'public_id', 'user_id', 'account_id', 'name_on_card', 'brand', 'card_type', 'last4',
        'exp_month', 'exp_year', 'status', 'spend_limit_minor', 'controls',
        'travel_notice', 'frozen_at', 'cancelled_at',
    ];

    protected function casts(): array
    {
        return [
            'controls' => 'array',
            'travel_notice' => 'array',
            'spend_limit_minor' => 'integer',
            'frozen_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }

    public function events(): HasMany
    {
        return $this->hasMany(CardEvent::class);
    }
}

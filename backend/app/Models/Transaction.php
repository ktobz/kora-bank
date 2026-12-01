<?php

namespace App\Models;

use App\Concerns\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Transaction extends Model
{
    use HasPublicId;

    public const PENDING = 'pending';
    public const POSTED = 'posted';
    public const FAILED = 'failed';
    public const REVERSED = 'reversed';

    protected $fillable = [
        'public_id', 'user_id', 'account_id', 'transfer_id', 'type',
        'direction', 'status', 'amount_minor', 'fee_minor', 'currency',
        'description', 'counterparty_name', 'counterparty_account_number',
        'category', 'channel', 'reference', 'balance_after_minor',
        'occurred_at', 'settled_at', 'metadata',
    ];

    protected function casts(): array
    {
        return [
            'amount_minor' => 'integer',
            'fee_minor' => 'integer',
            'balance_after_minor' => 'integer',
            'occurred_at' => 'datetime',
            'settled_at' => 'datetime',
            'metadata' => 'array',
        ];
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function transfer(): BelongsTo
    {
        return $this->belongsTo(Transfer::class);
    }

    public function ledgerEntries(): HasMany
    {
        return $this->hasMany(LedgerEntry::class);
    }

    public function isCredit(): bool
    {
        return $this->direction === 'credit';
    }

    public function signedAmountMinor(): int
    {
        return $this->isCredit() ? $this->amount_minor : -$this->amount_minor;
    }
}

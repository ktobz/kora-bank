<?php

namespace App\Models;

use App\Concerns\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LedgerEntry extends Model
{
    use HasPublicId;

    public $timestamps = false;

    protected $fillable = [
        'public_id', 'account_id', 'transaction_id', 'direction',
        'amount_minor', 'status', 'posted_at', 'created_at',
    ];

    protected function casts(): array
    {
        return [
            'amount_minor' => 'integer',
            'posted_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }

    public function transaction(): BelongsTo
    {
        return $this->belongsTo(Transaction::class);
    }

    public function signedAmountMinor(): int
    {
        return $this->direction === 'credit' ? $this->amount_minor : -$this->amount_minor;
    }
}

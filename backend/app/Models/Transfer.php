<?php

namespace App\Models;

use App\Concerns\HasPublicId;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Transfer extends Model
{
    use HasFactory;
    use HasPublicId;

    public const DRAFT = 'draft';
    public const REVIEWING = 'reviewing';
    public const REVALIDATING = 'revalidating';
    public const AWAITING_ACCEPTANCE = 'awaiting_acceptance';
    public const SUBMITTING = 'submitting';
    public const CONFIRMED = 'confirmed';
    public const FAILED = 'failed';

    protected $fillable = [
        'public_id', 'user_id', 'source_account_id', 'beneficiary_id',
        'beneficiary_name', 'beneficiary_bank_name', 'beneficiary_bank_code',
        'beneficiary_account_number', 'amount_minor', 'fee_minor', 'currency',
        'status', 'idempotency_key', 'revalidation_hash', 'accepted_values',
        'memo', 'schedule_type', 'scheduled_for', 'reference', 'failure_code',
        'failure_reason', 'available_balance_minor', 'resulting_balance_minor',
        'estimated_arrival_at', 'submitted_at', 'confirmed_at',
    ];

    protected function casts(): array
    {
        return [
            'amount_minor' => 'integer',
            'fee_minor' => 'integer',
            'available_balance_minor' => 'integer',
            'resulting_balance_minor' => 'integer',
            'accepted_values' => 'array',
            'scheduled_for' => 'datetime',
            'estimated_arrival_at' => 'datetime',
            'submitted_at' => 'datetime',
            'confirmed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function sourceAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'source_account_id');
    }

    public function beneficiary(): BelongsTo
    {
        return $this->belongsTo(Beneficiary::class);
    }

    public function events(): HasMany
    {
        return $this->hasMany(TransferEvent::class);
    }

    public function transaction(): HasOne
    {
        return $this->hasOne(Transaction::class);
    }

    public function isTerminal(): bool
    {
        return in_array($this->status, [self::CONFIRMED, self::FAILED], true);
    }
}

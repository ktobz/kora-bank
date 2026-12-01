<?php

namespace App\Models;

use App\Concerns\HasPublicId;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Statement extends Model
{
    use HasFactory;
    use HasPublicId;

    protected $fillable = [
        'public_id', 'user_id', 'account_id', 'period', 'status', 'disk',
        'file_path', 'sha256', 'size_bytes', 'transaction_count',
        'opening_balance_minor', 'closing_balance_minor', 'credits_minor',
        'debits_minor', 'generated_at', 'failure_reason',
    ];

    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
            'transaction_count' => 'integer',
            'opening_balance_minor' => 'integer',
            'closing_balance_minor' => 'integer',
            'credits_minor' => 'integer',
            'debits_minor' => 'integer',
            'generated_at' => 'datetime',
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
}

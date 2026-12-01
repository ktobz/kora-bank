<?php

namespace App\Services\Cards;

use App\Exceptions\ApiException;
use App\Exceptions\InsufficientFundsException;
use App\Models\Card;
use App\Models\Transaction;
use App\Models\User;
use App\Services\Ledger\BalanceService;
use App\Services\Ledger\TransactionRecorder;
use App\Services\Notifications\NotificationService;
use App\Services\Security\AuditLogger;
use Illuminate\Support\Facades\DB;

class CardAuthorizationService
{
    public function __construct(
        private readonly CardVelocityService $velocity,
        private readonly BalanceService $balances,
        private readonly TransactionRecorder $recorder,
        private readonly NotificationService $notifications,
        private readonly AuditLogger $audit,
    ) {}

    public function authorize(User $user, Card $card, int $amountMinor, string $merchant, string $channel = 'online', bool $international = false): Transaction
    {
        if ($card->user_id !== $user->id) {
            throw new ApiException('Card not found.', 'not_found', 404);
        }

        if ($card->status !== Card::ACTIVE) {
            throw new ApiException('This card is frozen. Unfreeze it before authorising charges.', 'card_frozen', 423);
        }

        $controls = $card->controls ?? [];

        if ($channel === 'online' && ! ($controls['online'] ?? true)) {
            throw new ApiException('Online payments are disabled for this card.', 'card_control_blocked', 422);
        }

        if ($channel === 'atm' && ! ($controls['atm'] ?? true)) {
            throw new ApiException('ATM withdrawals are disabled for this card.', 'card_control_blocked', 422);
        }

        if ($international && ! ($controls['international'] ?? false)) {
                $hasTravelNotice = $card->travel_notice
                && now()->between(
                    \Illuminate\Support\Carbon::parse($card->travel_notice['startsAt']),
                    \Illuminate\Support\Carbon::parse($card->travel_notice['endsAt']),
                );

            if (! $hasTravelNotice) {
                throw new ApiException('International payments are disabled for this card.', 'card_control_blocked', 422);
            }
        }

        if ($amountMinor > $card->spend_limit_minor) {
            throw new ApiException('This charge exceeds the card spend limit.', 'card_limit_exceeded', 422);
        }

        $this->velocity->record($card);

        return DB::transaction(function () use ($card, $amountMinor, $merchant, $channel, $user, $international) {
            $balance = $this->balances->snapshot($card->account);

            if ($balance['available_balance_minor'] < $amountMinor) {
                throw new InsufficientFundsException([
                    'available_balance_minor' => $balance['available_balance_minor'],
                    'required_minor' => $amountMinor,
                ]);
            }

            $transaction = $this->recorder->record($card->account, [
                'type' => 'card_purchase',
                'direction' => 'debit',
                'status' => 'posted',
                'amount_minor' => $amountMinor,
                'description' => $merchant,
                'counterparty_name' => $merchant,
                'category' => 'card',
                'channel' => 'card',
                'balance_after_minor' => $balance['ledger_balance_minor'] - $amountMinor,
                'metadata' => [
                    'card_id' => $card->public_id,
                    'card_last4' => $card->last4,
                    'channel' => $channel,
                    'international' => $international,
                ],
            ]);

            $card->events()->create([
                'type' => 'authorization',
                'meta' => ['amount_minor' => $amountMinor, 'merchant' => $merchant, 'channel' => $channel],
                'created_at' => now(),
            ]);

            $this->audit->log($user, 'card.authorized', $card, [
                'amount_minor' => $amountMinor,
                'merchant' => $merchant,
                'channel' => $channel,
            ]);

            return $transaction;
        });
    }
}

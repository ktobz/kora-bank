<?php

namespace App\Services\Transfers;

use App\Exceptions\AccountRestrictedException;
use App\Exceptions\CoolingOffException;
use App\Exceptions\InsufficientFundsException;
use App\Exceptions\LimitExceededException;
use App\Exceptions\RevalidationRequiredException;
use App\Jobs\SettleScheduledTransfer;
use App\Models\Account;
use App\Models\Beneficiary;
use App\Models\Transfer;
use App\Models\User;
use App\Services\Ledger\BalanceService;
use App\Services\Ledger\TransactionRecorder;
use App\Services\Notifications\NotificationService;
use App\Services\Security\AuditLogger;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TransferService
{
    public function __construct(
        private readonly BalanceService $balances,
        private readonly TransactionRecorder $recorder,
        private readonly NotificationService $notifications,
        private readonly AuditLogger $audit,
    ) {}

    public function feeFor(int $amountMinor): int
    {
        foreach (config('kora.transfer.fee_tiers') as [$threshold, $fee]) {
            if ($amountMinor >= $threshold) {
                return (int) $fee;
            }
        }

        return 0;
    }

    public function quote(
        User $user,
        Account $account,
        ?Beneficiary $beneficiary,
        int $amountMinor,
        string $scheduleType = 'immediate',
        ?Carbon $scheduledFor = null,
    ): array {
        $balance = $this->balances->snapshot($account);
        $fee = $this->feeFor($amountMinor);
        $totalDebit = $amountMinor + $fee;

        $dailyUsed = $this->usedSince($user, now()->startOfDay());
        $monthlyUsed = $this->usedSince($user, now()->startOfMonth());

        $dailyLimit = (int) config('kora.transfer.daily_limit_minor');
        $monthlyLimit = (int) config('kora.transfer.monthly_limit_minor');
        $minAmount = (int) config('kora.transfer.minimum_amount_minor');
        $maxAmount = (int) config('kora.transfer.maximum_amount_minor');

        $coolingOffActive = $beneficiary !== null
            && $beneficiary->isCoolingOff()
            && ($scheduledFor === null || $scheduledFor->lessThan($beneficiary->cooling_off_until));

        $blockers = [];

        if ($account->status !== 'active') {
            $blockers[] = 'account_restricted';
        }
        if ($amountMinor < $minAmount) {
            $blockers[] = 'below_minimum';
        }
        if ($amountMinor > $maxAmount) {
            $blockers[] = 'above_maximum';
        }
        if ($totalDebit > $balance['available_balance_minor']) {
            $blockers[] = 'insufficient_funds';
        }
        if ($dailyUsed + $totalDebit > $dailyLimit) {
            $blockers[] = 'daily_limit_exceeded';
        }
        if ($monthlyUsed + $totalDebit > $monthlyLimit) {
            $blockers[] = 'monthly_limit_exceeded';
        }
        if ($coolingOffActive) {
            $blockers[] = 'beneficiary_cooling_off';
        }

        $estimatedArrival = $scheduleType === 'scheduled' && $scheduledFor
            ? $scheduledFor->copy()
            : now()->addMinutes((int) config('kora.transfer.estimated_arrival_minutes'));

        $quote = [
            'sourceAccountId' => $account->public_id,
            'beneficiaryId' => $beneficiary?->public_id,
            'beneficiaryName' => $beneficiary?->name,
            'amountMinor' => $amountMinor,
            'feeMinor' => $fee,
            'totalDebitMinor' => $totalDebit,
            'currency' => $account->currency,
            'availableBalanceMinor' => $balance['available_balance_minor'],
            'ledgerBalanceMinor' => $balance['ledger_balance_minor'],
            'pendingHoldsMinor' => $balance['pending_holds_minor'],
            'resultingBalanceMinor' => $balance['available_balance_minor'] - $totalDebit,
            'minimumAmountMinor' => $minAmount,
            'maximumAmountMinor' => $maxAmount,
            'dailyLimitMinor' => $dailyLimit,
            'dailyUsedMinor' => $dailyUsed,
            'dailyRemainingMinor' => max(0, $dailyLimit - $dailyUsed),
            'monthlyLimitMinor' => $monthlyLimit,
            'monthlyUsedMinor' => $monthlyUsed,
            'monthlyRemainingMinor' => max(0, $monthlyLimit - $monthlyUsed),
            'coolingOffActive' => $coolingOffActive,
            'coolingOffUntil' => $beneficiary?->cooling_off_until?->toIso8601String(),
            'scheduleType' => $scheduleType,
            'scheduledFor' => $scheduledFor?->toIso8601String(),
            'estimatedArrivalAt' => $estimatedArrival->toIso8601String(),
            'accountStatus' => $account->status,
            'canTransfer' => $blockers === [],
            'blockers' => $blockers,
            'generatedAt' => now()->toIso8601String(),
        ];

        $quote['revalidationHash'] = $this->hashQuote($quote);

        return $quote;
    }

    public function submit(User $user, array $data): array
    {
        $idempotencyKey = $data['idempotencyKey'];

        $existing = Transfer::where('user_id', $user->id)
            ->where('idempotency_key', $idempotencyKey)
            ->first();

        if ($existing) {
            return ['transfer' => $existing->load('events'), 'replayed' => true];
        }

        $account = Account::where('public_id', $data['sourceAccountId'])
            ->where('user_id', $user->id)
            ->firstOrFail();

        $beneficiary = null;

        if (! empty($data['beneficiaryId'])) {
            $beneficiary = Beneficiary::where('public_id', $data['beneficiaryId'])
                ->where('user_id', $user->id)
                ->firstOrFail();
        } else {
            $recipient = $data['recipient'];
            $beneficiary = Beneficiary::firstOrCreate(
                [
                    'user_id' => $user->id,
                    'bank_code' => $recipient['bankCode'],
                    'account_number' => $recipient['accountNumber'],
                ],
                [
                    'name' => $recipient['name'],
                    'bank_name' => $recipient['bankName'],
                    'nickname' => null,
                    'cooling_off_until' => now()->addHours((int) config('kora.beneficiary_cooling_off_hours')),
                ],
            );
        }

        $scheduleType = $data['scheduleType'] ?? 'immediate';
        $scheduledFor = $scheduleType === 'scheduled' && ! empty($data['scheduledFor'])
            ? Carbon::parse($data['scheduledFor'])
            : null;

        $amountMinor = (int) $data['amountMinor'];

        try {
            $result = DB::transaction(function () use (
                $user, $account, $beneficiary, $amountMinor, $scheduleType,
                $scheduledFor, $data, $idempotencyKey
            ) {
                $locked = Account::whereKey($account->id)->lockForUpdate()->firstOrFail();

                $quote = $this->quote($user, $locked, $beneficiary, $amountMinor, $scheduleType, $scheduledFor);

                if (! hash_equals($quote['revalidationHash'], (string) ($data['revalidationHash'] ?? ''))) {
                    throw new RevalidationRequiredException($quote);
                }

                $this->assertCanTransfer($quote);

                $transfer = Transfer::create([
                    'user_id' => $user->id,
                    'source_account_id' => $locked->id,
                    'beneficiary_id' => $beneficiary?->id,
                    'beneficiary_name' => $beneficiary->name,
                    'beneficiary_bank_name' => $beneficiary->bank_name,
                    'beneficiary_bank_code' => $beneficiary->bank_code,
                    'beneficiary_account_number' => $beneficiary->account_number,
                    'amount_minor' => $amountMinor,
                    'fee_minor' => $quote['feeMinor'],
                    'currency' => $locked->currency,
                    'status' => Transfer::CONFIRMED,
                    'idempotency_key' => $idempotencyKey,
                    'revalidation_hash' => $quote['revalidationHash'],
                    'accepted_values' => $data['acceptedValues'] ?? $this->acceptedValues($quote),
                    'memo' => $data['memo'] ?? null,
                    'schedule_type' => $scheduleType,
                    'scheduled_for' => $scheduledFor,
                    'reference' => 'TRF'.strtoupper(Str::random(14)),
                    'available_balance_minor' => $quote['availableBalanceMinor'],
                    'resulting_balance_minor' => $quote['resultingBalanceMinor'],
                    'estimated_arrival_at' => Carbon::parse($quote['estimatedArrivalAt']),
                    'submitted_at' => now(),
                    'confirmed_at' => now(),
                ]);

                $this->event($transfer, Transfer::SUBMITTING, ['quote' => $this->acceptedValues($quote)]);

                $isScheduled = $scheduleType === 'scheduled';
                $status = $isScheduled ? 'pending' : 'posted';

                $this->recorder->record($locked, [
                    'type' => 'transfer',
                    'direction' => 'debit',
                    'status' => $status,
                    'amount_minor' => $amountMinor,
                    'transfer_id' => $transfer->id,
                    'description' => 'Transfer to '.$beneficiary->name,
                    'counterparty_name' => $beneficiary->name,
                    'counterparty_account_number' => $beneficiary->account_number,
                    'category' => 'transfers',
                    'channel' => 'kora_transfer',
                    'balance_after_minor' => $isScheduled ? null : $quote['ledgerBalanceMinor'] - $quote['totalDebitMinor'],
                    'metadata' => ['transfer_reference' => $transfer->reference, 'bank' => $beneficiary->bank_name],
                ]);

                if ($quote['feeMinor'] > 0) {
                    $this->recorder->record($locked, [
                        'type' => 'transfer_fee',
                        'direction' => 'debit',
                        'status' => $status,
                        'amount_minor' => $quote['feeMinor'],
                        'transfer_id' => $transfer->id,
                        'description' => 'Transfer fee',
                        'category' => 'fees',
                        'channel' => 'kora_transfer',
                        'balance_after_minor' => $isScheduled ? null : $quote['ledgerBalanceMinor'] - $amountMinor,
                        'metadata' => ['transfer_reference' => $transfer->reference],
                    ]);
                }

                $this->event($transfer, Transfer::CONFIRMED, [
                    'reference' => $transfer->reference,
                    'scheduled' => $isScheduled,
                ]);

                $this->audit->log($user, 'transfer.submitted', $transfer, [
                    'amount_minor' => $amountMinor,
                    'fee_minor' => $quote['feeMinor'],
                    'beneficiary' => $beneficiary->name,
                    'idempotency_key' => $idempotencyKey,
                ]);

                return $transfer;
            }, 3);
        } catch (\Illuminate\Database\QueryException $e) {
            if ($this->isUniqueViolation($e)) {
                $existing = Transfer::where('user_id', $user->id)
                    ->where('idempotency_key', $idempotencyKey)
                    ->firstOrFail();

                return ['transfer' => $existing->load('events'), 'replayed' => true];
            }

            throw $e;
        }

        $this->notifications->notify(
            $user,
            'Transfer confirmed',
            "{$result->beneficiary_name} received ₦".number_format($amountMinor / 100, 2).". Ref {$result->reference}.",
            'transaction',
            ['transfer_id' => $result->public_id],
        );

        if ($result->schedule_type === 'scheduled' && config('queue.default') !== 'sync') {
            SettleScheduledTransfer::dispatch($result->id)
                ->delay($result->scheduled_for ?? now());
        }

        return ['transfer' => $result->load('events'), 'replayed' => false];
    }

    private function assertCanTransfer(array $quote): void
    {
        foreach ($quote['blockers'] as $blocker) {
            match ($blocker) {
                'insufficient_funds' => throw new InsufficientFundsException([
                    'available_balance_minor' => $quote['availableBalanceMinor'],
                    'required_minor' => $quote['totalDebitMinor'],
                    'shortfall_minor' => max(0, $quote['totalDebitMinor'] - $quote['availableBalanceMinor']),
                    'pending_holds_minor' => $quote['pendingHoldsMinor'],
                ]),
                'daily_limit_exceeded' => throw new LimitExceededException('daily', [
                    'limit_minor' => $quote['dailyLimitMinor'],
                    'used_minor' => $quote['dailyUsedMinor'],
                    'remaining_minor' => $quote['dailyRemainingMinor'],
                ]),
                'monthly_limit_exceeded' => throw new LimitExceededException('monthly', [
                    'limit_minor' => $quote['monthlyLimitMinor'],
                    'used_minor' => $quote['monthlyUsedMinor'],
                    'remaining_minor' => $quote['monthlyRemainingMinor'],
                ]),
                'beneficiary_cooling_off' => throw new CoolingOffException([
                    'cooling_off_until' => $quote['coolingOffUntil'],
                ]),
                'account_restricted' => throw new AccountRestrictedException(),
                'below_minimum' => throw new LimitExceededException('minimum', [
                    'minimum_minor' => $quote['minimumAmountMinor'],
                ]),
                'above_maximum' => throw new LimitExceededException('maximum', [
                    'maximum_minor' => $quote['maximumAmountMinor'],
                ]),
                default => null,
            };
        }
    }

    private function usedSince(User $user, Carbon $since): int
    {
        return (int) Transfer::where('user_id', $user->id)
            ->where('status', Transfer::CONFIRMED)
            ->where('created_at', '>=', $since)
            ->sum(DB::raw('amount_minor + fee_minor'));
    }

    private function acceptedValues(array $quote): array
    {
        return [
            'availableBalanceMinor' => $quote['availableBalanceMinor'],
            'feeMinor' => $quote['feeMinor'],
            'totalDebitMinor' => $quote['totalDebitMinor'],
            'resultingBalanceMinor' => $quote['resultingBalanceMinor'],
            'estimatedArrivalAt' => $quote['estimatedArrivalAt'],
            'dailyRemainingMinor' => $quote['dailyRemainingMinor'],
            'monthlyRemainingMinor' => $quote['monthlyRemainingMinor'],
            'coolingOffActive' => $quote['coolingOffActive'],
        ];
    }

    public function hashQuote(array $quote): string
    {
        $canonical = [
            'v' => 1,
            'account' => $quote['sourceAccountId'],
            'beneficiary' => $quote['beneficiaryId'],
            'amount' => $quote['amountMinor'],
            'fee' => $quote['feeMinor'],
            'available' => $quote['availableBalanceMinor'],
            'ledger' => $quote['ledgerBalanceMinor'],
            'holds' => $quote['pendingHoldsMinor'],
            'daily_remaining' => $quote['dailyRemainingMinor'],
            'monthly_remaining' => $quote['monthlyRemainingMinor'],
            'cooling_off' => $quote['coolingOffActive'],
            'cooling_off_until' => $quote['coolingOffUntil'],
            'schedule_type' => $quote['scheduleType'],
            'scheduled_for' => $quote['scheduledFor'],
            'account_status' => $quote['accountStatus'],
            'blockers' => $quote['blockers'],
        ];

        return hash('sha256', json_encode($canonical, JSON_UNESCAPED_SLASHES));
    }

    private function event(Transfer $transfer, string $state, array $meta = []): void
    {
        $transfer->events()->create([
            'state' => $state,
            'meta' => $meta,
            'created_at' => now(),
        ]);
    }

    private function isUniqueViolation(\Illuminate\Database\QueryException $e): bool
    {
        $message = strtolower($e->getMessage());

        return str_contains($message, 'unique') || str_contains($message, 'duplicate');
    }
}

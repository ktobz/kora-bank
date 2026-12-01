<?php

namespace Database\Seeders;

use App\Models\Account;
use App\Models\Beneficiary;
use App\Models\Card;
use App\Models\Device;
use App\Models\Notification;
use App\Models\Statement;
use App\Models\Transfer;
use App\Models\User;
use App\Services\Ledger\TransactionRecorder;
use App\Services\Security\AuditLogger;
use App\Services\Security\TotpService;
use App\Services\Statements\StatementService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $user = User::firstOrCreate(
            ['email' => 'ada@kora.ng'],
            [
                'name' => 'Ada Obi',
                'phone' => '+2348025550142',
                'password' => Hash::make('Password123!'),
                'bvn' => '22345678901',
                'nin' => '09876543210',
                'date_of_birth' => '1994-03-12',
                'address' => '14 Bourdillon Road, Ikoyi',
                'city' => 'Lagos',
                'state' => 'Lagos',
                'kyc_status' => 'verified',
                'kyc_tier' => 3,
                'avatar_color' => 'brass',
                'two_factor_secret' => app(TotpService::class)->generateSecret(),
                'status' => 'active',
                'last_login_at' => now()->subHours(3),
                'settings' => [
                    'timezone' => 'Africa/Lagos',
                    'notifications' => [
                        'email' => true,
                        'push' => true,
                        'sms' => false,
                        'transactions' => true,
                        'security' => true,
                        'marketing' => false,
                    ],
                ],
            ],
        );

        if ($user->accounts()->exists()) {
            $this->command?->info('Kora demo data already present. Skipping seed.');

            return;
        }

        $current = Account::create([
            'user_id' => $user->id,
            'name' => 'Kora Everyday',
            'number' => '0148927365',
            'type' => 'current',
            'status' => 'active',
            'is_primary' => true,
            'opened_at' => now()->subMonths(18),
        ]);

        $reserve = Account::create([
            'user_id' => $user->id,
            'name' => 'Kora Reserve',
            'number' => '0173456208',
            'type' => 'savings',
            'status' => 'active',
            'interest_bps' => 850,
            'opened_at' => now()->subMonths(14),
        ]);

        $beneficiaries = collect([
            ['name' => 'Tunde Adeyemi', 'bank_name' => 'Guaranty Trust Bank', 'bank_code' => '058', 'account_number' => '0123456789', 'nickname' => 'Tunde'],
            ['name' => 'Amina Bello', 'bank_name' => 'Zenith Bank', 'bank_code' => '057', 'account_number' => '2109876543', 'nickname' => 'Amina'],
            ['name' => 'Folake Johnson', 'bank_name' => 'Access Bank', 'bank_code' => '044', 'account_number' => '0987654321', 'nickname' => 'Folake'],
            ['name' => 'Emeka Nwosu', 'bank_name' => 'United Bank for Africa', 'bank_code' => '033', 'account_number' => '2233445566', 'nickname' => 'Emeka'],
            ['name' => 'Chinedu Obi', 'bank_name' => 'First Bank of Nigeria', 'bank_code' => '011', 'account_number' => '3030405060', 'nickname' => 'Chinedu', 'cooling' => true],
            ['name' => 'Lagos Water Corporation', 'bank_name' => 'Keystone Bank', 'bank_code' => '082', 'account_number' => '4455667788', 'nickname' => 'Water bill'],
        ])->mapWithKeys(function ($data) use ($user) {
            $beneficiary = Beneficiary::create([
                'user_id' => $user->id,
                'name' => $data['name'],
                'bank_name' => $data['bank_name'],
                'bank_code' => $data['bank_code'],
                'account_number' => $data['account_number'],
                'nickname' => $data['nickname'] ?? null,
                'cooling_off_until' => ($data['cooling'] ?? false)
                    ? now()->addHours(18)
                    : now()->subDays(30),
            ]);

            return [$data['nickname'] ?? $data['name'] => $beneficiary];
        });

        $recorder = app(TransactionRecorder::class);

        $entries = [
            [180, 'credit', 120000000, 'Opening balance', null, 'income', 'deposit', 'internal', 'posted', 'SEED-OPENING'],
            [93, 'credit', 95000000, 'Salary — Northwind Studios', 'Northwind Studios', 'income', 'salary', 'bank_transfer', 'posted', 'SEED-SALARY-AUG'],
            [62, 'credit', 95000000, 'Salary — Northwind Studios', 'Northwind Studios', 'income', 'salary', 'bank_transfer', 'posted', 'SEED-SALARY-SEP'],
            [45, 'debit', 85000000, 'Rent — Bourdillon apartment', 'Ikoyi Property Co.', 'housing', 'bill_payment', 'bank_transfer', 'posted', 'SEED-RENT'],
            [39, 'debit', 4835000, 'Shoprite Lekki', 'Shoprite', 'groceries', 'card_purchase', 'card', 'posted', 'SEED-SHOPRITE'],
            [35, 'debit', 12500000, 'Transfer to Tunde Adeyemi', 'Tunde Adeyemi', 'transfers', 'transfer', 'kora_transfer', 'posted', 'TRF-SEED-TUNDE'],
            [35, 'debit', 5000, 'Transfer fee', 'Kora Bank', 'fees', 'transfer_fee', 'kora_transfer', 'posted', 'FEE-SEED-TUNDE'],
            [32, 'credit', 95000000, 'Salary — Northwind Studios', 'Northwind Studios', 'income', 'salary', 'bank_transfer', 'posted', 'SEED-SALARY-OCT'],
            [32, 'debit', 650000, 'Netflix subscription', 'Netflix', 'subscriptions', 'card_purchase', 'card', 'posted', 'SEED-NETFLIX'],
            [31, 'debit', 1240000, 'Uber trip — VI to Ikoyi', 'Uber', 'transport', 'card_purchase', 'card', 'posted', 'SEED-UBER-1'],
            [30, 'debit', 50000000, 'Auto-save to Kora Reserve', 'Kora Reserve', 'savings', 'internal_transfer', 'internal', 'posted', 'SEED-AUTOSAVE'],
            [28, 'debit', 3800000, 'TotalEnergies fuel', 'TotalEnergies', 'transport', 'card_purchase', 'card', 'posted', 'SEED-FUEL'],
            [27, 'debit', 1920000, 'DSTV subscription', 'DSTV', 'subscriptions', 'bill_payment', 'card', 'posted', 'SEED-DSTV'],
            [24, 'debit', 7500000, 'Transfer to Amina Bello', 'Amina Bello', 'transfers', 'transfer', 'kora_transfer', 'posted', 'TRF-SEED-AMINA'],
            [24, 'debit', 2500, 'Transfer fee', 'Kora Bank', 'fees', 'transfer_fee', 'kora_transfer', 'posted', 'FEE-SEED-AMINA'],
            [21, 'debit', 2375000, 'HealthPlus Pharmacy', 'HealthPlus', 'health', 'card_purchase', 'card', 'posted', 'SEED-PHARMACY'],
            [19, 'debit', 9680000, 'Amazon — office monitor', 'Amazon', 'shopping', 'card_purchase', 'card', 'posted', 'SEED-AMAZON'],
            [17, 'debit', 4120000, 'Dinner at Nok by Alara', 'Nok by Alara', 'dining', 'card_purchase', 'card', 'posted', 'SEED-DINING'],
            [15, 'debit', 6500000, 'Ikeja Electric — prepaid', 'Ikeja Electric', 'utilities', 'bill_payment', 'bank_transfer', 'posted', 'SEED-IKEJA'],
            [13, 'credit', 9500000, 'Client payment — Brand sprint', 'Studio Nine', 'income', 'incoming_transfer', 'bank_transfer', 'posted', 'SEED-CLIENT'],
            [12, 'debit', 5890000, 'Jumia — home office chair', 'Jumia', 'shopping', 'card_purchase', 'card', 'posted', 'SEED-JUMIA'],
            [10, 'debit', 15000000, 'Transfer to Folake Johnson', 'Folake Johnson', 'transfers', 'transfer', 'kora_transfer', 'posted', 'TRF-SEED-FOLAKE'],
            [10, 'debit', 5000, 'Transfer fee', 'Kora Bank', 'fees', 'transfer_fee', 'kora_transfer', 'posted', 'FEE-SEED-FOLAKE'],
            [9, 'debit', 500000, 'Airtime top-up', 'MTN', 'utilities', 'airtime', 'card', 'posted', 'SEED-AIRTIME'],
            [8, 'debit', 860000, 'Uber trip — Airport', 'Uber', 'transport', 'card_purchase', 'card', 'posted', 'SEED-UBER-2'],
            [7, 'credit', 32000000, 'Incoming transfer — Chinedu Obi', 'Chinedu Obi', 'income', 'incoming_transfer', 'bank_transfer', 'posted', 'SEED-INCOMING-CHINEDU'],
            [6, 'debit', 7230000, 'Walmart groceries', 'Walmart', 'groceries', 'card_purchase', 'card', 'posted', 'SEED-WALMART'],
            [5, 'debit', 2450000, 'Starlink internet', 'Starlink', 'utilities', 'bill_payment', 'card', 'posted', 'SEED-STARLINK'],
            [4, 'debit', 30000000, 'Attempted transfer — declined', 'Kora Bank', 'transfers', 'transfer', 'kora_transfer', 'failed', 'SEED-FAILED-TRANSFER'],
            [3, 'debit', 6400000, 'Apple Store — AirPods', 'Apple Store', 'shopping', 'card_purchase', 'card', 'posted', 'SEED-APPLE'],
            [2, 'debit', 20000000, 'Transfer to Emeka Nwosu', 'Emeka Nwosu', 'transfers', 'transfer', 'kora_transfer', 'posted', 'TRF-SEED-EMEKA'],
            [2, 'debit', 5000, 'Transfer fee', 'Kora Bank', 'fees', 'transfer_fee', 'kora_transfer', 'posted', 'FEE-SEED-EMEKA'],
            [1, 'debit', 4500000, 'POS hold — Mega Plaza', 'Mega Plaza POS', 'shopping', 'card_purchase', 'card', 'pending', 'SEED-POS-HOLD'],
            [1, 'debit', 480000, 'Coffee — Artisan Lounge', 'Artisan Lounge', 'dining', 'card_purchase', 'card', 'posted', 'SEED-COFFEE'],
        ];

        usort($entries, fn ($a, $b) => $b[0] <=> $a[0]);

        $runningCurrent = 0;
        $runningReserve = 0;
        $transferTransactions = [];

        foreach ($entries as [$daysAgo, $direction, $amount, $description, $counterparty, $category, $type, $channel, $status, $reference]) {
            if ($status === 'posted') {
                $runningCurrent += $direction === 'credit' ? $amount : -$amount;
            }

            $transaction = $recorder->record($current, [
                'type' => $type,
                'direction' => $direction,
                'status' => $status,
                'amount_minor' => $amount,
                'description' => $description,
                'counterparty_name' => $counterparty,
                'category' => $category,
                'channel' => $channel,
                'reference' => $reference,
                'balance_after_minor' => $status === 'posted' ? $runningCurrent : null,
                'occurred_at' => now()->subDays($daysAgo)->subHours(2),
                'settled_at' => $status === 'posted' ? now()->subDays($daysAgo)->subHours(2) : null,
                'metadata' => ['seeded' => true],
            ]);

            if (str_starts_with($reference, 'TRF-')) {
                $transferTransactions[$reference] = $transaction;
            }
        }

        $recorder->record($reserve, [
            'type' => 'deposit',
            'direction' => 'credit',
            'status' => 'posted',
            'amount_minor' => 120000000,
            'description' => 'Opening balance',
            'category' => 'income',
            'channel' => 'internal',
            'reference' => 'SEED-RESERVE-OPENING',
            'occurred_at' => now()->subMonths(14),
            'balance_after_minor' => 120000000,
        ]);

        $recorder->record($reserve, [
            'type' => 'internal_transfer',
            'direction' => 'credit',
            'status' => 'posted',
            'amount_minor' => 50000000,
            'description' => 'Auto-save from Kora Everyday',
            'category' => 'savings',
            'channel' => 'internal',
            'reference' => 'SEED-RESERVE-AUTOSAVE',
            'occurred_at' => now()->subDays(30),
            'balance_after_minor' => 170000000,
        ]);

        $recorder->record($reserve, [
            'type' => 'interest',
            'direction' => 'credit',
            'status' => 'posted',
            'amount_minor' => 850000,
            'description' => 'Monthly interest — 8.5% p.a.',
            'category' => 'income',
            'channel' => 'internal',
            'reference' => 'SEED-RESERVE-INTEREST',
            'occurred_at' => now()->subDays(3),
            'balance_after_minor' => 170850000,
        ]);

        $transferSeeds = [
            ['key' => 'TRF-SEED-TUNDE', 'beneficiary' => 'Tunde', 'amount' => 12500000, 'fee' => 5000, 'days' => 35, 'memo' => 'School fees contribution'],
            ['key' => 'TRF-SEED-AMINA', 'beneficiary' => 'Amina', 'amount' => 7500000, 'fee' => 2500, 'days' => 24, 'memo' => 'Weekend stay'],
            ['key' => 'TRF-SEED-FOLAKE', 'beneficiary' => 'Folake', 'amount' => 15000000, 'fee' => 5000, 'days' => 10, 'memo' => 'Project deposit'],
            ['key' => 'TRF-SEED-EMEKA', 'beneficiary' => 'Emeka', 'amount' => 20000000, 'fee' => 5000, 'days' => 2, 'memo' => 'Equipment split'],
        ];

        foreach ($transferSeeds as $seed) {
            $beneficiary = $beneficiaries[$seed['beneficiary']];
            $occurredAt = now()->subDays($seed['days'])->subHours(2);

            $transfer = Transfer::create([
                'user_id' => $user->id,
                'source_account_id' => $current->id,
                'beneficiary_id' => $beneficiary->id,
                'beneficiary_name' => $beneficiary->name,
                'beneficiary_bank_name' => $beneficiary->bank_name,
                'beneficiary_bank_code' => $beneficiary->bank_code,
                'beneficiary_account_number' => $beneficiary->account_number,
                'amount_minor' => $seed['amount'],
                'fee_minor' => $seed['fee'],
                'status' => Transfer::CONFIRMED,
                'idempotency_key' => (string) Str::uuid(),
                'revalidation_hash' => hash('sha256', $seed['key']),
                'accepted_values' => ['feeMinor' => $seed['fee']],
                'memo' => $seed['memo'],
                'schedule_type' => 'immediate',
                'reference' => $seed['key'],
                'available_balance_minor' => $seed['amount'] + $seed['fee'] + 500000000,
                'resulting_balance_minor' => 500000000 + $seed['fee'],
                'estimated_arrival_at' => $occurredAt,
                'submitted_at' => $occurredAt,
                'confirmed_at' => $occurredAt,
                'created_at' => $occurredAt,
                'updated_at' => $occurredAt,
            ]);

            $transfer->events()->create(['state' => Transfer::SUBMITTING, 'meta' => ['seeded' => true], 'created_at' => $occurredAt]);
            $transfer->events()->create(['state' => Transfer::CONFIRMED, 'meta' => ['reference' => $seed['key']], 'created_at' => $occurredAt]);

            $transferTransactions[$seed['key']]?->forceFill(['transfer_id' => $transfer->id])->save();
        }

        $scheduledAt = now()->addDay()->setTime(10, 0);
        $scheduledBeneficiary = $beneficiaries['Tunde'];
        $scheduled = Transfer::create([
            'user_id' => $user->id,
            'source_account_id' => $current->id,
            'beneficiary_id' => $scheduledBeneficiary->id,
            'beneficiary_name' => $scheduledBeneficiary->name,
            'beneficiary_bank_name' => $scheduledBeneficiary->bank_name,
            'beneficiary_bank_code' => $scheduledBeneficiary->bank_code,
            'beneficiary_account_number' => $scheduledBeneficiary->account_number,
            'amount_minor' => 7500000,
            'fee_minor' => 2500,
            'status' => Transfer::CONFIRMED,
            'idempotency_key' => (string) Str::uuid(),
            'revalidation_hash' => hash('sha256', 'TRF-SEED-SCHEDULED'),
            'accepted_values' => ['feeMinor' => 2500],
            'memo' => 'Rent contribution',
            'schedule_type' => 'scheduled',
            'scheduled_for' => $scheduledAt,
            'reference' => 'TRF-SEED-SCHEDULED',
            'available_balance_minor' => 300000000,
            'resulting_balance_minor' => 292497500,
            'estimated_arrival_at' => $scheduledAt,
            'submitted_at' => now()->subHours(6),
            'confirmed_at' => now()->subHours(6),
        ]);

        $scheduled->events()->create(['state' => Transfer::SUBMITTING, 'meta' => ['seeded' => true], 'created_at' => now()->subHours(6)]);
        $scheduled->events()->create(['state' => Transfer::CONFIRMED, 'meta' => ['scheduled' => true], 'created_at' => now()->subHours(6)]);

        $recorder->record($current, [
            'type' => 'transfer',
            'direction' => 'debit',
            'status' => 'pending',
            'amount_minor' => 7500000,
            'transfer_id' => $scheduled->id,
            'description' => 'Scheduled transfer to Tunde Adeyemi',
            'counterparty_name' => 'Tunde Adeyemi',
            'counterparty_account_number' => '0123456789',
            'category' => 'transfers',
            'channel' => 'kora_transfer',
            'reference' => 'SEED-SCHEDULED-HOLD',
            'occurred_at' => now()->subHours(6),
            'metadata' => ['scheduled_for' => $scheduledAt->toIso8601String()],
        ]);

        Card::create([
            'user_id' => $user->id,
            'account_id' => $current->id,
            'name_on_card' => 'ADA OBI',
            'brand' => 'verve',
            'card_type' => 'physical',
            'last4' => '4821',
            'exp_month' => 9,
            'exp_year' => (int) now()->addYears(3)->format('Y'),
            'status' => 'active',
            'spend_limit_minor' => 50000000,
            'controls' => ['online' => true, 'atm' => true, 'international' => true, 'contactless' => true],
            'travel_notice' => null,
        ]);

        Card::create([
            'user_id' => $user->id,
            'account_id' => $reserve->id,
            'name_on_card' => 'ADA OBI',
            'brand' => 'mastercard',
            'card_type' => 'virtual',
            'last4' => '7734',
            'exp_month' => 4,
            'exp_year' => (int) now()->addYears(2)->format('Y'),
            'status' => 'frozen',
            'frozen_at' => now()->subDays(4),
            'spend_limit_minor' => 20000000,
            'controls' => ['online' => false, 'atm' => true, 'international' => false, 'contactless' => true],
        ]);

        Device::create([
            'user_id' => $user->id,
            'device_id' => 'seed-macbook',
            'name' => "Ada's MacBook Pro",
            'platform' => 'macOS · Chrome',
            'trusted' => true,
            'last_seen_at' => now()->subHours(2),
        ]);

        Device::create([
            'user_id' => $user->id,
            'device_id' => 'seed-iphone',
            'name' => 'iPhone 15 Pro',
            'platform' => 'iOS · Kora app',
            'trusted' => true,
            'last_seen_at' => now()->subHours(8),
        ]);

        Device::create([
            'user_id' => $user->id,
            'device_id' => 'seed-unknown',
            'name' => 'Chrome on Windows',
            'platform' => 'Windows · Chrome',
            'trusted' => false,
            'last_seen_at' => now()->subDays(6),
        ]);

        $notifications = [
            ['Transfer confirmed', 'Emeka Nwosu received ₦200,000.00. Ref TRF-SEED-EMEKA.', 'transaction', null],
            ['New device sign-in', 'A Chrome browser on Windows signed in from Lagos. Was this you?', 'security', now()->subHours(2)],
            ['Salary received', 'Northwind Studios paid ₦950,000.00 into Kora Everyday.', 'transaction', now()->subDays(32)],
            ['Card frozen', 'Your Mastercard ending 7734 was frozen by you.', 'security', now()->subDays(4)],
            ['Statement ready', 'Your October statement is ready to download.', 'statement', now()->subDays(20)],
            ['Auto-save successful', 'We moved ₦500,000.00 into Kora Reserve.', 'account', now()->subDays(30)],
        ];

        foreach ($notifications as [$title, $body, $category, $readAt]) {
            Notification::create([
                'user_id' => $user->id,
                'title' => $title,
                'body' => $body,
                'category' => $category,
                'read_at' => $readAt,
            ]);
        }

        $statementService = app(StatementService::class);

        foreach ([2, 1] as $monthsAgo) {
            $period = now()->subMonths($monthsAgo)->format('Y-m');

            $statement = Statement::firstOrCreate(
                ['account_id' => $current->id, 'period' => $period],
                ['user_id' => $user->id, 'status' => 'queued', 'disk' => config('kora.statements.disk')],
            );

            $statementService->generateFile($statement);
        }

        $audit = app(AuditLogger::class);
        $audit->log($user, 'auth.signed_in', $user, ['device' => 'seed-macbook'], 'user');
        $audit->log($user, 'transfer.submitted', $scheduled, ['reference' => $scheduled->reference]);
        $audit->log($user, 'card.frozen', Card::where('last4', '7734')->first(), ['reason' => 'user_request']);

        $this->command?->info('Seeded Kora demo data.');
        $this->command?->line('Sign in: ada@kora.ng / Password123!');
        $this->command?->line('TOTP demo code: '.config('kora.demo_totp_code'));
    }
}

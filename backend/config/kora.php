<?php

return [
    'currency' => 'NGN',
    'currency_symbol' => '₦',

    'transfer' => [
        // [minimum amount minor, fee minor], highest threshold wins
        'fee_tiers' => [
            [10_000_000, 5_000],
            [1_000_000, 2_500],
            [0, 1_000],
        ],
        'minimum_amount_minor' => 10_000,
        'maximum_amount_minor' => 100_000_000,
        'daily_limit_minor' => 200_000_000,
        'monthly_limit_minor' => 2_000_000_000,
        'estimated_arrival_minutes' => 5,
    ],

    'beneficiary_cooling_off_hours' => 24,

    'card' => [
        'default_spend_limit_minor' => 50_000_000,
        'velocity' => [
            'minute' => 5,
            'hour' => 20,
            'day' => 60,
        ],
    ],

    'auth' => [
        'access_token_minutes' => 15,
        'refresh_token_days' => 30,
        'two_factor_challenge_minutes' => 10,
    ],

    'demo_totp_code' => env('KORA_DEMO_OTP', '000000'),

    'statements' => [
        'disk' => env('KORA_STATEMENT_DISK', 'private'),
        'signed_url_minutes' => 10,
    ],

    'kyc' => [
        'disk' => env('KORA_KYC_DISK', 'private'),
    ],

    'kyc_virus_scan' => [
        'driver' => env('KORA_VIRUS_SCAN_DRIVER', 'stub'),
        'test_signature' => env('KORA_TEST_MALWARE_SIGNATURE', 'KORA-MALWARE-SIGNATURE'),
    ],

    'trace_header' => 'traceparent',
];

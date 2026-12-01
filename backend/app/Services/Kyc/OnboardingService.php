<?php

namespace App\Services\Kyc;

use App\Exceptions\ApiException;
use App\Models\User;
use App\Services\Accounts\AccountService;
use App\Services\Notifications\NotificationService;
use App\Services\Security\AuditLogger;
use Illuminate\Support\Carbon;

class OnboardingService
{
    public function __construct(
        private readonly KycService $kyc,
        private readonly AccountService $accounts,
        private readonly NotificationService $notifications,
        private readonly AuditLogger $audit,
    ) {}

    public function status(User $user): array
    {
        $documents = $user->kycDocuments()->latest()->get();

        return [
            'kycStatus' => $user->kyc_status,
            'kycTier' => $user->kyc_tier,
            'accountType' => $user->account_type ?? 'current',
            'identity' => [
                'bvnCaptured' => $user->bvn !== null,
                'ninCaptured' => $user->nin !== null,
                'dateOfBirth' => $user->date_of_birth?->toDateString(),
            ],
            'address' => [
                'completed' => $user->address !== null && $user->city !== null && $user->state !== null,
                'address' => $user->address,
                'city' => $user->city,
                'state' => $user->state,
            ],
            'documents' => $documents,
            'verifiedTypes' => $this->kyc->verifiedTypes($user),
            'requiredTypes' => ['id_card', 'selfie'],
        ];
    }

    public function identity(User $user, array $data): User
    {
        $bvn = (string) $data['bvn'];

        if (! preg_match('/^\d{11}$/', $bvn)) {
            throw new ApiException('BVN must be exactly 11 digits.', 'invalid_bvn', 422, [], ['bvn' => ['BVN must be exactly 11 digits.']]);
        }

        if (! empty($data['nin']) && ! preg_match('/^\d{11}$/', (string) $data['nin'])) {
            throw new ApiException('NIN must be exactly 11 digits.', 'invalid_nin', 422, [], ['nin' => ['NIN must be exactly 11 digits.']]);
        }

        $dob = Carbon::parse($data['dateOfBirth']);

        if ($dob->age < 18) {
            throw new ApiException('You must be at least 18 years old.', 'underage', 422, [], ['dateOfBirth' => ['You must be at least 18 years old.']]);
        }

        $user->forceFill([
            'account_type' => $data['accountType'] ?? $user->account_type ?? 'current',
            'bvn' => $bvn,
            'nin' => $data['nin'] ?? null,
            'date_of_birth' => $dob->toDateString(),
            'kyc_status' => $user->kyc_status === 'verified' ? 'verified' : 'pending',
            'kyc_tier' => max(1, $user->kyc_tier),
        ])->save();

        $this->audit->log($user, 'onboarding.identity_submitted', $user, ['bvn_last4' => substr($bvn, -4)]);

        return $user;
    }

    public function accountType(User $user, string $accountType): User
    {
        $user->forceFill(['account_type' => $accountType])->save();

        $this->audit->log($user, 'onboarding.account_type_selected', $user, [
            'account_type' => $accountType,
        ]);

        return $user;
    }

    public function address(User $user, array $data): User
    {
        $user->forceFill([
            'address' => $data['address'],
            'city' => $data['city'],
            'state' => $data['state'],
        ])->save();

        $this->audit->log($user, 'onboarding.address_submitted', $user);

        return $user;
    }

    public function complete(User $user): User
    {
        $verified = $this->kyc->verifiedTypes($user);

        foreach (['id_card', 'selfie'] as $required) {
            if (! in_array($required, $verified, true)) {
                throw new ApiException(
                    'Upload and verify both a government ID and a liveness selfie before completing onboarding.',
                    'kyc_documents_required',
                    422,
                    ['verified_types' => $verified, 'required_types' => ['id_card', 'selfie']],
                );
            }
        }

        if ($user->bvn === null || $user->address === null) {
            throw new ApiException('Complete your identity and address steps first.', 'onboarding_incomplete', 422);
        }

        $user->forceFill([
            'kyc_status' => 'verified',
            'kyc_tier' => 3,
        ])->save();

        $this->accounts->createDefaults($user);

        $this->notifications->notify(
            $user,
            'Verification complete',
            'Your Kora identity is verified. Your accounts are ready to use.',
            'account',
        );

        $this->audit->log($user, 'onboarding.completed', $user);

        return $user;
    }
}

<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class OnboardingTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_new_customer_can_complete_kyc_with_signed_direct_uploads(): void
    {
        Storage::fake('private');

        $user = User::factory()->unverifiedKyc()->create();
        $this->actingAs($user, 'sanctum');

        $this->postJson('/api/v1/onboarding/identity', [
            'bvn' => '22345678901',
            'nin' => '09876543210',
            'dateOfBirth' => '1994-03-12',
        ])->assertOk()
            ->assertJsonPath('user.kycStatus', 'pending');

        $this->postJson('/api/v1/onboarding/address', [
            'address' => '14 Bourdillon Road',
            'city' => 'Lagos',
            'state' => 'Lagos',
        ])->assertOk();

        $this->uploadDocument('id_card', 'government-id.png', 'image/png', 'fake-id-card-bytes');
        $this->uploadDocument('selfie', 'selfie.png', 'image/png', 'fake-selfie-bytes');

        $onboarding = $this->getJson('/api/v1/onboarding')->assertOk()->json('onboarding');
        $this->assertContains('id_card', $onboarding['verifiedTypes']);
        $this->assertContains('selfie', $onboarding['verifiedTypes']);

        $this->postJson('/api/v1/onboarding/complete')
            ->assertOk()
            ->assertJsonPath('user.kycStatus', 'verified')
            ->assertJsonPath('user.kycTier', 3)
            ->assertJsonPath('onboarding.kycStatus', 'verified');

        $this->assertSame(1, $user->refresh()->accounts()->count());
        $this->assertSame('current', $user->accounts()->first()->type);
    }

    public function test_savings_selection_creates_the_high_yield_reserve_account(): void
    {
        Storage::fake('private');

        $user = User::factory()->unverifiedKyc()->create();
        $this->actingAs($user, 'sanctum');

        $this->postJson('/api/v1/onboarding/identity', [
            'bvn' => '22345678901',
            'dateOfBirth' => '1994-03-12',
            'accountType' => 'savings',
        ])->assertOk()
            ->assertJsonPath('onboarding.accountType', 'savings');

        $this->postJson('/api/v1/onboarding/address', [
            'address' => '14 Bourdillon Road',
            'city' => 'Lagos',
            'state' => 'Lagos',
        ])->assertOk();

        $this->uploadDocument('id_card', 'government-id.png', 'image/png', 'fake-id-card-bytes');
        $this->uploadDocument('selfie', 'selfie.png', 'image/png', 'fake-selfie-bytes');

        $this->postJson('/api/v1/onboarding/complete')
            ->assertOk()
            ->assertJsonPath('user.kycTier', 3)
            ->assertJsonPath('onboarding.kycStatus', 'verified');

        $account = $user->refresh()->accounts()->firstOrFail();
        $this->assertSame('Kora Reserve', $account->name);
        $this->assertSame('savings', $account->type);
        $this->assertSame(1250, $account->interest_bps);
    }

    public function test_malware_signature_is_rejected_by_the_scan(): void
    {
        Storage::fake('private');

        $user = User::factory()->unverifiedKyc()->create();
        $this->actingAs($user, 'sanctum');

        $signature = (string) config('kora.kyc_virus_scan.test_signature').' detected';
        $document = $this->uploadDocument('id_card', 'infected.png', 'image/png', $signature);

        $this->assertSame('rejected', $document['status']);
        $this->assertSame('infected', $document['scanStatus']);
    }

    private function uploadDocument(string $type, string $name, string $mime, string $contents): array
    {
        $presign = $this->postJson('/api/v1/kyc/uploads/presign', [
            'type' => $type,
            'fileName' => $name,
            'mime' => $mime,
            'sizeBytes' => strlen($contents),
        ])->assertStatus(201);

        $url = $presign->json('upload.url');
        $this->assertNotEmpty($url);

        $this->call(
            'PUT',
            $url,
            [],
            [],
            [],
            ['CONTENT_TYPE' => $mime, 'HTTP_ACCEPT' => 'application/json'],
            $contents,
        )->assertOk();

        return $this->getJson('/api/v1/kyc/documents/'.$presign->json('document.id'))
            ->assertOk()
            ->json('document');
    }
}

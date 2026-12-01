<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_sign_in_requires_two_factor_and_issues_rotating_tokens(): void
    {
        $user = \App\Models\User::factory()->withTwoFactor()->create([
            'email' => 'ada@example.com',
        ]);

        $signIn = $this->postJson('/api/v1/auth/sign-in', [
            'email' => 'ada@example.com',
            'password' => 'Password123!',
            'deviceId' => 'device-1',
            'deviceName' => 'Test browser',
            'platform' => 'web',
        ]);

        $signIn->assertOk()->assertJsonPath('twoFactorRequired', true);
        $challengeToken = $signIn->json('challengeToken');
        $this->assertNotEmpty($challengeToken);

        $challenge = $this->postJson('/api/v1/auth/two-factor-challenge', [
            'challengeToken' => $challengeToken,
            'code' => '000000',
        ]);

        $challenge->assertOk()->assertJsonPath('twoFactorRequired', false);
        $accessToken = $challenge->json('tokens.accessToken');
        $refreshToken = $challenge->json('tokens.refreshToken');
        $this->assertNotEmpty($accessToken);
        $this->assertNotEmpty($refreshToken);

        $this->withToken($accessToken)->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.email', 'ada@example.com');

        $refresh = $this->postJson('/api/v1/auth/refresh', ['refreshToken' => $refreshToken]);
        $refresh->assertOk();
        $this->assertNotSame($refreshToken, $refresh->json('tokens.refreshToken'));

        $this->postJson('/api/v1/auth/refresh', ['refreshToken' => $refreshToken])
            ->assertStatus(401)
            ->assertJsonPath('code', 'session_expired');
    }

    public function test_sign_in_rejects_bad_credentials_and_invalid_two_factor_codes(): void
    {
        $user = \App\Models\User::factory()->withTwoFactor()->create([
            'email' => 'ada@example.com',
        ]);

        $this->postJson('/api/v1/auth/sign-in', [
            'email' => 'ada@example.com',
            'password' => 'wrong-password',
        ])->assertStatus(422)->assertJsonPath('code', 'invalid_credentials');

        $challenge = $this->postJson('/api/v1/auth/sign-in', [
            'email' => 'ada@example.com',
            'password' => 'Password123!',
        ]);

        $challenge->assertOk()->assertJsonPath('twoFactorRequired', true);

        $this->postJson('/api/v1/auth/two-factor-challenge', [
            'challengeToken' => $challenge->json('challengeToken'),
            'code' => '123456',
        ])->assertStatus(422)->assertJsonPath('code', 'invalid_two_factor_code');
    }

    public function test_suspended_users_cannot_sign_in(): void
    {
        \App\Models\User::factory()->suspended()->create(['email' => 'ada@example.com']);

        $this->postJson('/api/v1/auth/sign-in', [
            'email' => 'ada@example.com',
            'password' => 'Password123!',
        ])->assertStatus(403)->assertJsonPath('code', 'account_suspended');
    }
}
